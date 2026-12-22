import { readFileSync } from "node:fs"
import { Resvg } from "@resvg/resvg-js"
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import { windowFrame } from "../src/scene/architecture"
import { garageDoor } from "../src/scene/workshop"
import { OfficeCamera } from "../src/scene/camera"
import { divider, dividerLayer, elevations, wallLayers, wallOpacity } from "../src/scene/glazing"

const degrees = Math.PI / 180

describe("Okna z widokiem na otoczenie biura", () => {
  function throughPane(frame: Group, x: number, y: number) {
    frame.updateMatrixWorld(true)
    const ray = new Raycaster(new Vector3(x, y, 1.5), new Vector3(0, 0, -1))
    const hits = new Set(ray.intersectObject(frame, true).map((hit) => hit.object))
    expect([...hits].map((n) => n.name)).toEqual(["window-glass"])
    for (const node of hits) {
      const material = (node as Mesh).material as MeshBasicMaterial
      expect(material.map).toBeNull()
      expect(material.depthWrite).toBe(false)
      expect(material.transparent).toBe(true)
      expect(material.opacity).toBeGreaterThan(0.15)
      expect(material.opacity).toBeLessThan(0.4)
      expect(node.castShadow).toBe(false)
    }
  }

  it("za żadną kwaterą okna nie ma obrazu ani nieprzejrzystej płyty", () => {
    for (const garage of [false, true]) {
      const side = new Group()
      windowFrame(side, { x: 0, w: 3, bottom: 1, top: 3 }, 3, garage, garage)
      for (const x of [-1, 0, 1]) for (const y of [1.73, 2.4]) throughPane(side, x, y)
    }
  })

  it("przez cztery szybki w bramie widać na zewnątrz", () => {
    const gate = new Group()
    garageDoor(gate, 0)
    for (let i = 0; i < 4; i++) throughPane(gate, (i - 1.5) * 1.235, 2.13)
  })
})

describe("Przezroczystość ścian podczas obrotu", () => {
  it("pozostawia cztery pełne elewacje wraz z oknami, o stałej wysokości i we własnych warstwach", () => {
    const surfaces = new MeshBasicMaterial()
    const sides = wallLayers.map(() => {
      const wall = new Group()
      const box = new Mesh(new BoxGeometry(12, 3.4, 0.19), surfaces)
      box.castShadow = true
      wall.add(box)
      const window = new Group()
      window.add(new Mesh(new BoxGeometry(2, 1, 0.04), surfaces))
      wall.add(window)
      return wall
    })
    const update = elevations(sides[0], sides[1], sides[2], sides[3])
    for (let a = 0; a <= 360; a += 5) {
      const walls = update(a * degrees, 33 * degrees)
      expect(walls).toHaveLength(4)
      expect(walls.map((s) => s.facing)).toEqual(walls.map((s) => s.facing).sort((a, b) => b - a))
      expect(walls[0].opacity).toBe(1)
      for (const wall of walls) if (wall.facing <= 1e-6) expect(wall.opacity).toBe(0)
      expect(walls.every((s) => s.opacity >= 0 && s.opacity <= 1)).toBe(true)
      sides.forEach((side, i) => {
        side.traverse((node) => {
          expect(node.visible).toBe(true)
          expect(node.scale.y).toBe(1)
          expect(node.layers.mask).toBe(1 << wallLayers[i])
        })
        expect(side.children[0].castShadow).toBe(true)
      })
    }
    expect(surfaces.opacity).toBe(1)
    expect(surfaces.depthWrite).toBe(true)
  })

  it("zmienia strony po półobrocie, zachowuje ciągłość przy 0° i usuwa obrys z góry", () => {
    const update = elevations(new Group(), new Group(), new Group(), new Group())
    const values = (a: number, b = 35) =>
      [...update(a * degrees, b * degrees)].sort((a, b) => a.layer - b.layer).map((s) => s.opacity)
    expect(values(0)).toEqual([1, 0, 0, 0])
    expect(values(90)).toEqual([0, 1, 0, 0])
    expect(values(180)).toEqual([0, 0, 1, 0])
    expect(values(270)).toEqual([0, 0, 0, 1])
    expect(values(45)).toEqual([1, 1, 0, 0])
    expect(values(225)).toEqual([0, 0, 1, 1])
    expect(values(45, 90)).toEqual(wallLayers.map(() => 0))
    const left = values(359.9999),
      right = values(0.0001)
    expect(Math.max(...left.map((n, i) => Math.abs(right[i] - n)))).toBeLessThan(0.0001)
    for (let a = -1; a < 1; a += 0.001) {
      const delta = wallOpacity(a + 0.001, 0.61) - wallOpacity(a, 0.61)
      if (delta < 0 || delta > 0.005) throw Error("Skok krycia przy " + a)
    }
  })

  it("krycie wewnętrznych drzwi nie zmienia skali, pozycji ani przezroczystości bazowej szkła", () => {
    const g = new Group()
    const frame = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ vertexColors: true }))
    const pane = new Mesh(new BoxGeometry(), new MeshBasicMaterial({ transparent: true, opacity: 0.32 }))
    pane.position.set(1, 1.3, 1)
    g.add(frame, pane)
    const adjust = divider(g)
    expect(frame.layers.mask).toBe(1 << dividerLayer)
    expect(pane.layers.mask).toBe(1 << dividerLayer)
    expect(frame.renderOrder).toBeLessThan(pane.renderOrder)
    for (const amount of [1, 0.99999, 0.6, 0.18, 1]) {
      adjust(amount)
      expect(frame.material.depthWrite).toBe(true)
    }
    adjust(0.3)
    expect(frame.material.opacity).toBeCloseTo(0.3)
    expect(pane.material.opacity).toBeCloseTo(0.096)
    adjust(0.3)
    expect(pane.material.opacity).toBeCloseTo(0.096)
    adjust(1)
    expect(pane.material.opacity).toBeCloseTo(0.32)
    expect(pane.position.toArray()).toEqual([1, 1.3, 1])
    expect(g.scale.toArray()).toEqual([1, 1, 1])
  })
})

describe("Pełne płótno pod interfejsem", () => {
  it("dopasowuje kadr po obróceniu telefonu i zachowuje własne przybliżenie gracza", () => {
    const c = new OfficeCamera(1)
    const portrait = () => c.size(390, 450, { x: 0, y: 140, width: 390, height: 844 })
    const landscape = () => c.size(490, 277, { x: 0, y: 52, width: 844, height: 390 })
    portrait()
    const vertical = c.zoom
    landscape()
    expect(c.zoom).toBeLessThan(vertical)
    portrait()
    expect(c.zoom).toBeCloseTo(vertical)
    c.magnify(1.33)
    const chosen = c.zoom
    landscape()
    expect(c.zoom).toBeCloseTo(chosen)
    c.reset()
    portrait()
    expect(c.zoom).toBe(1)
  })
  it("rozszerza projekcję na cały obszar bez zmiany osi, proporcji i wyboru pola", () => {
    for (const n of [0, 1, 2] as const) {
      const camera = new OfficeCamera(n)
      camera.size(853.5, 463.25)
      camera.reset()
      camera.shift(93, -23)
      camera.orbit(2.84, 0.12)
      camera.magnify(1.7)
      const point = new Vector3(3.43, 0, 2.4)
      const start = camera.project(point)
      const center = camera.capture().point
      const scale = camera.scale
      const area = { x: 116, y: 169.75, width: 1280, height: 720 }
      camera.size(853.5, 463.25, area)
      const now = camera.project(point)
      expect(now.x).toBeCloseTo(start.x, 8)
      expect(now.y).toBeCloseTo(start.y, 8)
      expect(camera.scale).toBeCloseTo(scale, 8)
      expect(camera.capture().point.distanceTo(center)).toBeLessThan(1e-8)
      const rendered = point.clone().project(camera.view)
      expect(((rendered.x + 1) * area.width) / 2).toBeCloseTo(area.x + now.x, 8)
      expect(((1 - rendered.y) * area.height) / 2).toBeCloseTo(area.y + now.y, 8)
      for (const p of [
        { x: -81, y: 101 },
        { x: 177, y: -79 },
        { x: 1004, y: 289 },
        { x: 751, y: 509 },
      ]) {
        const hit = camera.project(camera.cast(p))
        expect(hit.x).toBeCloseTo(p.x, 8)
        expect(hit.y).toBeCloseTo(p.y, 8)
      }
    }
  })
  it("zachowuje punkt pod palcami w narożniku kadru po zbliżeniu i obrocie z góry", () => {
    const c = new OfficeCamera(1)
    c.size(390, 375, { x: 0, y: 122.25, width: 390, height: 844 })
    c.toggleTop()
    const p = { x: 91, y: -32 }
    const anchor = c.cast(p)
    c.magnify(1.26, p)
    expect(c.cast(p).distanceTo(anchor)).toBeLessThan(1e-8)
    c.orbit(0.4, 0, p)
    expect(c.cast(p).distanceTo(anchor)).toBeLessThan(1e-8)
  })
})

it("rysuje każdą chmurę w całości z zapasem wokół brzegów ilustracji", () => {
  const svg = readFileSync(new URL("../public/clouds.svg", import.meta.url))
  const { pixels, width, height } = new Resvg(svg).render()
  let ink = 0,
    border = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!pixels[(y * width + x) * 4 + 3]) continue
      ink++
      if (x < 8 || x >= width - 8 || y < 8 || y >= height - 8) border++
    }
  expect(ink).toBeGreaterThan(20_000)
  expect(border).toBe(0)
})
