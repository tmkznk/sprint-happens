import * as T from "three"
import { describe, expect, it, vi } from "vitest"
import { emptyLevel, example, gardenExample, inspect } from "../src/editor/model"
import { at, cellAt } from "../src/engine/grid"
import { doorways, features, isWall, type Level } from "../src/engine/level"
import { employee } from "../src/engine/staff"
import { OfficeCamera } from "../src/scene/camera"
import { halfCell } from "../src/scene/clearance"
import { updateDoors } from "../src/scene/doors"
import { buildLevel } from "../src/scene/level"
import { wallLayers } from "../src/scene/glazing"

vi.mock("../src/scene/kit", async (original) => ({
  ...(await original<typeof import("../src/scene/kit")>()),
  texture: () => new T.Texture(),
  shadow: () => new T.Mesh(undefined, new T.MeshBasicMaterial({ transparent: true })),
}))

function room() {
  const l = emptyLevel(17, 14)
  for (let i = 1; i < 13; i++) l.tiles[i][8] = { wall: "warm" }
  for (let i = 1; i < 16; i++) l.tiles[7][i] = { wall: "teal" }
  l.tiles[7][3] = { wall: "glass", feature: "door" }
  l.tiles[7][12] = { wall: "teal", feature: "door", flip: true }
  l.tiles[4][8] = { wall: "warm", feature: "door" }
  l.tiles[10][8] = { wall: "warm", feature: "door", flip: true }
  features
    .filter((f) => f !== "door" && f !== "exit")
    .forEach((feature, i) => {
      l.tiles[0][i + 1] = { wall: "timber", feature }
      l.tiles[13][i + 1] = { wall: "brick", feature }
      l.tiles[i < 6 ? i + 1 : 8][16] = { wall: "teal", feature }
    })
  l.tiles[2][8] = { wall: "glass", feature: "lamp", flip: true }
  l.tiles[7][6] = { wall: "timber", feature: "ivy" }
  l.tiles[10][16] = { wall: "warm", feature: "window" }
  l.tiles[11][16] = { wall: "warm", feature: "window" }
  return l
}

function marginViolations(l: Level) {
  const { root, updateView } = buildLevel(l)
  root.updateMatrixWorld()
  updateView(0, 1)
  const bad = new Set<string>()
  const v = new T.Vector3()
  for (const piece of root.children) {
    if (piece.name !== "level-partitions" && !wallLayers.some((layer) => piece.layers.isEnabled(layer)))
      continue
    piece.traverse((obj) => {
      if (!(obj instanceof T.Mesh) || !obj.material.vertexColors) return
      const points = obj.geometry.getAttribute("position")
      for (let i = 0; i < points.count; i++) {
        v.fromBufferAttribute(points, i).applyMatrix4(obj.matrixWorld)
        const x = Math.round(v.x),
          y = Math.round(v.z)
        const tile = l.tiles[y]?.[x]
        if (typeof tile === "string") bad.add(`pole ${x},${y}`)
        if (isWall(tile) && tile.feature && tile.feature !== "door") {
          const depth = x === 0 || x === l.width - 1 || x === 8 ? Math.abs(v.x - x) : Math.abs(v.z - y)
          if (depth > halfCell + 0.0001) bad.add(`${tile.feature} ${x},${y}`)
        }
      }
    })
  }
  return [...bad]
}
describe("Geometria edytowanego biura", () => {
  it("biuro L ma sześć narożników, taras, popielniczkę i dokładnie tyle roślin, ile na planie", () => {
    const l = gardenExample()
    const { root, doors, updateView } = buildLevel(l)
    expect(root.getObjectsByProperty("name", "corner-post")).toHaveLength(6)
    expect(root.getObjectsByProperty("name", "ashtray")).toHaveLength(1)
    const p = l.yard!.ashtray!
    expect(root.getObjectByName("ashtray")!.position).toMatchObject({ x: p.x, z: p.y })
    expect(doors).toHaveLength(3)
    for (const kind of ["bush", "planter", "pine"]) {
      const m = root.getObjectByName("landscape-" + kind) as T.InstancedMesh
      expect(m.count).toBe(l.yard!.plants.filter((o) => o.kind === kind).length)
    }
    const ray = new T.Raycaster()
    root.updateMatrixWorld()
    for (const [y, row] of l.tiles.entries())
      for (const [x, t] of row.entries()) {
        if (isWall(t)) continue
        ray.set(new T.Vector3(x, 10, y), new T.Vector3(0, -1, 0))
        const hits = (name: string) => ray.intersectObject(root.getObjectByName(name)!).length > 0
        expect(hits("room-floor")).toBe(typeof t === "string")
        expect(hits("terrace-floor")).toBe(typeof t === "object" && t.ground === "deck")
      }
    for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) expect(updateView(a, 0.55)).toHaveLength(4)
  })
  it("dekoracje, ramy okienne i listwy pozostają w pasie ściany", () => {
    expect(marginViolations(room())).toEqual([])
  })
  it("otwarte skrzydła działówek pokrywają się z rezerwacjami różnych osi i kierunków", () => {
    const l = room(),
      openings = doorways(l)
    expect(inspect(l).issues).toEqual([])
    const { root, doors, clocks } = buildLevel(l)
    expect(doors.length).toBe(5)
    expect(clocks.length).toBe(3)
    expect(root.getObjectsByProperty("name", "window-glass")).toHaveLength(4)
    for (const [i, d] of doors.entries()) {
      const e = employee(0)
      e.cell = d.cell
      updateDoors(doors, [e], i, true)
      root.updateMatrixWorld()
      const box = new T.Box3().setFromObject(d.panel, true)
      const center = box.getCenter(new T.Vector3())
      expect(cellAt(openings[i].leaf)).toEqual(at(Math.round(center.x), Math.round(center.z)))
      expect(d.panel.rotation.y).toBeCloseTo(d.angle)
    }
  })
  it("podłoga wypełnia dokładnie prostokąt między osiami elewacji", () => {
    const l = example()
    const { root } = buildLevel(l)
    const floor = root.getObjectByName("room-floor")!
    const { min, max } = new T.Box3().setFromObject(floor, true)
    expect(min.x).toBeCloseTo(0)
    expect(min.z).toBeCloseTo(0)
    expect(max.x).toBeCloseTo(l.width - 1)
    expect(max.z).toBeCloseTo(l.depth - 1)
  })
  it.each([
    [5, 5],
    [48, 48],
    [48, 8],
    [6, 42],
  ])("kamera obejmuje narożniki dla %i × %i", (w, d) => {
    const l = emptyLevel(w, d)
    const view = new OfficeCamera(2, l)
    for (const [width, height] of [
      [1280, 720],
      [320, 385],
    ]) {
      view.size(width, height)
      for (const x of [0, w - 1])
        for (const y of [0, 3.8])
          for (const z of [0, d - 1]) {
            const p = view.project(new T.Vector3(x, y, z))
            expect(p.x).toBeGreaterThan(0)
            expect(p.x).toBeLessThan(width)
            expect(p.y).toBeGreaterThan(0)
            expect(p.y).toBeLessThan(height)
          }
    }
  })
})
