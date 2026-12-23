import { readFileSync } from "node:fs"
import * as T from "three"
import { describe, expect, it, vi } from "vitest"
import { B, offices } from "../src/data/balance"
import { people } from "../src/data/copy"
import { newGame } from "../src/engine"
import { access } from "../src/engine/bathrooms"
import {
  at,
  facingAt,
  findPlacement,
  footprint,
  grid,
  layoutValid,
  placed,
  seats,
  xOf,
  yOf,
} from "../src/engine/grid"
import { aim, home, motion } from "../src/engine/motion"
import { employee } from "../src/engine/staff"
import { ticks } from "../src/engine/util"
import type { Cell, Employee, Furniture, Game, Session } from "../src/engine/types"
import { officeHeight } from "../src/scene/architecture"
import { fittings } from "../src/scene/bathroom"
import { createDoors, leverDepth, leverLength, updateDoors } from "../src/scene/doors"
import { character, poseAt } from "../src/scene/character"
import { halfCell } from "../src/scene/clearance"
import { blossoms, leafy, vine } from "../src/scene/garden"
import { wallLayers } from "../src/scene/glazing"
import { landscaping } from "../src/scene/ground"
import { alignModel, model, sofa, updateChairs } from "../src/scene/props"
import { buildLocation } from "../src/scene/rooms"
import { conferenceTop, station, type ChairStep } from "../src/scene/seat"

vi.mock("../src/scene/kit", async (original) => ({
  ...(await original<typeof import("../src/scene/kit")>()),
  texture: () => new T.Texture(),
  shadow: () => new T.Mesh(undefined, new T.MeshBasicMaterial({ transparent: true })),
  vapor: () => new T.Sprite(new T.SpriteMaterial()),
}))

const scenes: Session[] = JSON.parse(
  readFileSync(new URL("../tools/podglad/moments.json", import.meta.url), "utf8"),
)

// Mierzymy wierzchołki faktycznie wyświetlanych brył, także po scaleniu geometrii.
// Płaskie cienie, poświaty i para mogą wystawać poza zarezerwowane pola.
function vertices(root: T.Object3D, visit: (v: T.Vector3) => void) {
  root.updateWorldMatrix(true, true)
  const v = new T.Vector3()
  root.traverseVisible((o) => {
    if (!(o instanceof T.Mesh) || o.material.transparent) return
    const positions = o.geometry.getAttribute("position")
    for (let i = 0; i < positions.count; i++)
      visit(v.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld))
  })
}

function duringAnimation(g: Game, e: Employee, include = (_v: T.Vector3) => true) {
  const actor = character(people[e.id])
  const bounds = new T.Box3()
  for (let i = 0; i <= 64; i++) {
    actor.pose(g, e, 0, i / 8, false)
    vertices(actor.root, (v) => {
      if (include(v)) bounds.expandByPoint(v)
    })
  }
  expect(bounds.isEmpty()).toBe(false)
  return bounds
}

// Dwa polecenia w normalnej symulacji. Zachowujemy także ostatnią
// część kroku, kiedy pole źródłowe jest już zwolnione w silniku.
function roundTrip(
  game: Game,
  worker: Employee,
  neighbor: Cell,
  visit: (body: T.Group, turns: ReadonlyMap<Cell, ChairStep>) => void,
) {
  const e = { ...worker }
  const g = { ...game, staff: [e] }
  const actor = character(people[e.id])
  const turns = new Map<Cell, ChairStep>()
  actor.pose(g, e, 0, 0, false)
  let frame = 0
  for (const target of [neighbor, worker.cell!]) {
    if (target === neighbor) aim(e, "floor", target)
    else aim(e, worker.activity, target, worker.item)
    for (let i = 0; i < 48; i++) {
      if (i % 6 === 0) motion(g)
      const step = actor.pose(g, e, (i % 6) / 6, ++frame / 60, false)
      turns.clear()
      if (step) turns.set(step.cell, step)
      visit(actor.root, turns)
    }
    expect(e.cell).toBe(target)
  }
}

// Obrys zamkniętego skrzydła z szybą w układzie zawiasu.
function doorBounds(panel: T.Group, includeHandle = true) {
  panel.updateWorldMatrix(true, true)
  const inverse = panel.matrixWorld.clone().invert()
  // Do klamki wolno dotknąć dłonią. Płaszczyznę skrzydła mierzymy
  // na scalonej ramie, bez wystających z niej dwóch rękojeści.
  const frame = includeHandle ? panel : panel.children.find((o) => o instanceof T.Mesh)!
  const leaf = new T.Box3().setFromObject(frame, true).applyMatrix4(inverse)
  return { inverse, leaf }
}

describe("Drzwi i narożniki", () => {
  it.each([0, 1, 2] as const)("posadzki dochodzą do ścian i łączą się bez progu w lokacji %i", (chapter) => {
    const { root } = buildLocation(chapter)
    root.updateMatrixWorld(true)
    const { rooms, doors } = offices[chapter]
    const floors = root.getObjectsByProperty("name", "room-floor")
    expect(floors).toHaveLength(rooms.length)
    rooms.forEach(([x, z, width, depth], i) => {
      const { min, max } = new T.Box3().setFromObject(floors[i], true)
      expect(min.x).toBeCloseTo(x - 1)
      expect(min.z).toBeCloseTo(z - 1)
      expect(max.x).toBeCloseTo(x + width)
      expect(max.z).toBeCloseTo(z + depth)
    })
    // Poniżej skrzydła, na całej szerokości otworu, widoczna jest
    // tylko posadzka odpowiedniej strony. Druga bryła powodowałaby migotanie.
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.018)
    const surface = (x: number, z: number) => {
      ray.ray.origin.set(x, 0.02, z)
      const hits = new Set(ray.intersectObject(root).map((hit) => hit.object))
      expect(hits.size).toBe(1)
      return [...hits][0]
    }
    const landing = root.getObjectByName("terrace-floor")
    doors.forEach(([x, z], i) => {
      for (const offset of [-0.69, 0, 0.69]) {
        if (i === 0) {
          expect(surface(x + 0.08, z + offset)).toBe(floors[0])
          if (chapter) expect(surface(x - 0.08, z + offset)).toBe(landing)
        } else {
          expect(surface(x + offset, z - 0.08)).toBe(floors[i])
          expect(surface(x + offset, z + 0.08)).toBe(floors[0])
        }
      }
    })
  })

  it.each([0, 1, 2] as const)(
    "skrzydła w lokacji %i mają po 1,5 pola i obracają się na krawędzi",
    (chapter) => {
      const { doors, root, updateView } = buildLocation(chapter)
      const corners = root.children.filter((node) => node.name === "corner-post")
      expect(corners).toHaveLength(4)
      for (const azimuth of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const walls = updateView!(azimuth, 0.7)
        expect(corners.filter((c) => c.layers.isEnabled(walls[0].layer))).toHaveLength(2)
      }
      expect(doors.map((d) => d.cell)).toEqual(offices[chapter].doors.map(([x, z]) => at(x, z)))
      for (const door of doors) {
        const { cell, panel, entry } = door
        const axis = entry ? "z" : "x"
        const center = entry ? yOf(cell) : xOf(cell)
        root.updateMatrixWorld(true)
        const bounds = new T.Box3().setFromObject(panel, true)
        expect(bounds.min[axis]).toBeCloseTo(center - 0.75)
        expect(bounds.max[axis]).toBeCloseTo(center + 0.75)
        expect(bounds.getSize(new T.Vector3())[entry ? "x" : "z"]).toBeGreaterThan(0.11)
        const glass = panel.getObjectByName("door-glass") as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
        if (chapter && door === doors.at(-1)) {
          expect(panel.name).toBe("wc-door")
          expect(glass).toBeUndefined()
        } else {
          expect(glass.material).toMatchObject({ map: null, depthWrite: false, transparent: true })
          expect(glass.material.opacity).toBeGreaterThan(0.15)
          expect(glass.material.opacity).toBeLessThan(0.4)
        }
        const hinge = panel.getWorldPosition(new T.Vector3())
        expect(Math.abs(hinge[axis] - center)).toBeCloseTo(0.75)
        const person = { ...scenes[0].game.staff[0], cell, next: null }
        updateDoors([door], [person], 0)
        expect(Math.abs(panel.rotation.y)).toBeCloseTo(Math.PI / 2)
        expect(panel.getWorldPosition(new T.Vector3()).distanceTo(hinge)).toBeCloseTo(0)
      }
    },
  )

  it.each([1, 2] as const)("zamknięte drzwi licują ze ścianką w biurze %i", (chapter) => {
    const { doors, root } = buildLocation(chapter)
    root.updateMatrixWorld(true)
    const panes = root
      .getObjectsByProperty("name", "partition-glass")
      .map((pane) => new T.Box3().setFromObject(pane, true))
      .filter((bounds) => bounds.max.z - bounds.min.z < 1e-6)
    for (const { panel, cell } of doors.slice(1, -1)) {
      const glass = new T.Box3().setFromObject(panel.getObjectByName("door-glass")!, true)
      const sides = panes.filter(
        (p) => Math.abs(p.min.x - xOf(cell)) < 1 || Math.abs(p.max.x - xOf(cell)) < 1,
      )
      expect(sides).toHaveLength(2)
      for (const side of sides) {
        expect(glass.min.z).toBeCloseTo(side.min.z, 6)
        expect(glass.max.z).toBeCloseTo(side.max.z, 6)
        expect(glass.min.y).toBeCloseTo(side.min.y, 6)
        expect(glass.max.y).toBeCloseTo(side.max.y, 6)
      }
    }
  })

  it.each([1, 2] as const)(
    "w biurze %i wszystkie działówki i nadproża dochodzą do linii elewacji",
    (chapter) => {
      const { root, doors } = buildLocation(chapter)
      root.updateMatrixWorld(true)
      const ray = new T.Raycaster()
      ray.layers.enableAll()
      const top = (x: number, z: number) => {
        ray.set(new T.Vector3(x, 10, z), new T.Vector3(0, -1, 0))
        return ray.intersectObject(root, true)[0].point.y
      }
      const height = top(2, 0)
      expect(height).toBeGreaterThan(3.5)
      const { size, doors: thresholds } = offices[chapter]
      const cut = thresholds[1][1]
      // Krótkie łączniki między ostatnim słupkiem a elewacją.
      expect(top(0.134, cut)).toBeCloseTo(height, 5)
      expect(top(size[0] - 1 - 0.24, cut)).toBeCloseTo(height, 5)
      for (const [i, d] of doors.entries()) {
        if (d.entry) continue
        const [x, y] = offices[chapter].doors[i]
        const [left] = offices[chapter].rooms[i]
        expect(top(x, y)).toBeCloseTo(height, 5)
        expect(top(x + 1, y)).toBeCloseTo(height, 5)
        if (i > 1) {
          expect(top(left - 1, 0.16)).toBeCloseTo(height, 5)
          expect(top(left - 1, 2)).toBeCloseTo(height, 5)
          expect(top(left - 1, cut)).toBeCloseTo(height, 5)
        }
        const leaf = new T.Box3().setFromObject(d.panel, true)
        expect(leaf.max.y).toBeGreaterThan(2.5)
        expect(leaf.max.y).toBeLessThan(height - 0.8)
      }
    },
  )

  it("czeka na rękę przy klamce, stoi na pauzie i domyka po odejściu ostatniej osoby", () => {
    const door = createDoors(1)[1]
    const staff = [{ ...scenes[0].game.staff[0], cell: at(3, 7), next: at(3, 6), target: at(4, 6) }]
    const step = (time: number, fraction = 0) => {
      updateDoors([door], staff, time, false, fraction)
      return door.panel.rotation.y
    }
    expect(step(0)).toBe(0)
    expect(step(0.3)).toBe(0)
    staff[0].target = at(3, 3)
    expect(step(0.44)).toBe(0)
    Object.assign(staff[0], { cell: at(3, 6), next: door.cell, moving: 1, opening: ticks(B.openDoor) })
    expect(step(0.5)).toBe(0)
    expect(door.lever.rotation.z).toBe(0)
    staff[0].opening = 2
    expect(step(0.72, 0.2)).toBe(0)
    const press = door.lever.rotation.z
    expect(Math.abs(press)).toBeGreaterThan(0.25)
    expect(step(0.72)).toBe(0)
    expect(door.lever.rotation.z).toBe(press)
    delete staff[0].opening
    const half = step(0.9)
    expect(half).toBeGreaterThan(door.angle * 0.4)
    expect(half).toBeLessThan(door.angle * 0.6)
    expect(step(0.9)).toBe(half)
    staff[0].moving = 3
    expect(step(1.1)).toBeCloseTo(door.angle)
    expect(door.lever.rotation.z).toBeCloseTo(0)
    staff[0].cell = at(3, 4)
    staff[0].next = at(3, 3)
    expect(step(1.7)).toBeCloseTo(door.angle)
    staff.length = 0
    expect(step(1.8)).toBeCloseTo(door.angle)
    const release = door.holdUntil
    expect(step(release + 0.224)).toBeCloseTo(door.angle / 2)
    expect(step(release + 0.336)).toBeCloseTo(0)
    expect(door.closeFrom).toBe(1)
    const rebound = step(release + 0.453)
    expect(T.MathUtils.radToDeg(rebound)).toBeCloseTo(8.19)
    expect(step(release + 0.453)).toBe(rebound)
    expect(step(release + 0.571)).toBe(0)
    expect(door.closeFrom).toBe(0)
    // Po domknięciu ostatnich drzwi obrót kamery znów używa zegara
    // zatrzymanego na chwili wyjścia.
    expect(step(1.75)).toBe(0)
    expect(door.amount).toBe(0)
  })

  it("sprężyna wejścia działa przy pominiętych klatkach i ustępuje kolejnej osobie", () => {
    const door = createDoors(1)[0]
    const person = { ...scenes[0].game.staff[0], cell: door.cell, next: null }
    updateDoors([door], [person], 0)
    const release = door.holdUntil
    // Nawet jeśli nie narysowano klatki uderzenia, odbicie ma właściwy znak.
    updateDoors([door], [], release + 0.453)
    expect(T.MathUtils.radToDeg(door.panel.rotation.y)).toBeCloseTo(-8.19)
    updateDoors([door], [person], release + 0.5)
    expect(door.panel.rotation.y).toBe(door.angle)
    updateDoors([door], [], release + 0.6)
    expect(door.panel.rotation.y).toBe(door.angle)
    // Ograniczony ruch pomija odbicie i domyka od razu.
    updateDoors([door], [], release + 0.7, true)
    expect(door.closeFrom).toBe(0)
    expect(Math.abs(door.panel.rotation.y)).toBe(0)
  })

  it("osoba dochodząca podczas odbicia łapie klamkę, zanim drzwi otworzą się ponownie", () => {
    const door = createDoors(1)[1]
    const first = { ...employee(0), cell: door.cell }
    updateDoors([door], [first], 0)
    const t = door.holdUntil + 0.453
    updateDoors([door], [], t - 0.15)
    const next = { ...employee(1), cell: at(3, 6), next: door.cell, moving: 1, opening: ticks(B.openDoor) }
    updateDoors([door], [next], t)
    const angle = door.panel.rotation.y
    expect(T.MathUtils.radToDeg(angle)).toBeCloseTo(8.19)
    expect(door.action?.id).toBe(next.id)
    next.opening -= 2
    updateDoors([door], [next], t + 0.2)
    expect(door.panel.rotation.y).toBeCloseTo(0)
    expect(Math.abs(door.lever.rotation.z)).toBeGreaterThan(0.25)
    next.opening--
    updateDoors([door], [next], t + 0.3)
    expect(door.panel.rotation.y).toBeGreaterThan(angle)
  })

  it("w podglądach skrzydła omijają wyposażenie i zieleń na całym łuku", () => {
    for (const { game } of scenes) {
      const { doors } = buildLocation(game.chapter)
      const garden = new T.Group()
      const [w, d] = offices[game.chapter].size
      landscaping(garden, game.chapter, w, d)
      const items = game.furniture.map((f) => model(f))
      for (const { panel, angle, entry } of doors) {
        const { inverse, leaf } = doorBounds(panel)
        const hinge = panel.getWorldPosition(new T.Vector3())
        const nearby: T.Vector3[] = []
        for (const item of entry ? [garden] : items)
          vertices(item, (v) => {
            if (v.y >= hinge.y && Math.hypot(v.x - hinge.x, v.z - hinge.z) < 1.52) nearby.push(v.clone())
          })
        const local = new T.Vector3()
        for (let i = 0; i <= 90; i++) {
          panel.rotation.y = (angle * i) / 90
          panel.updateWorldMatrix(true, false)
          inverse.copy(panel.matrixWorld).invert()
          expect(nearby.some((v) => leaf.containsPoint(local.copy(v).applyMatrix4(inverse)))).toBe(false)
        }
      }
    }
  })

  it.each([0, 1, 2, 3])("dłoń podąża za klamką po obu stronach drzwi nr %i", (index) => {
    const door = buildLocation(1).doors[index]
    const g = newGame(21, 1).game
    g.furniture = []
    for (const pull of [false, true]) {
      const e = employee(0)
      const actor = character(people[e.id])
      g.staff = [e]
      e.cell = pull ? door.front : 2 * door.cell - door.front
      aim(e, "floor", door.cell)
      let tick = -1
      function pose(t: number) {
        const step = (t * 1000) / B.stepMs
        while (tick < Math.floor(step)) {
          motion(g)
          tick++
        }
        updateDoors([door], g.staff, t, false, step - tick)
        actor.pose(g, e, step - tick, t, false, false, door.action)
      }
      pose(0)
      expect(e.opening).toBe(ticks(B.openDoor))
      const surface = pull ? -door.face : door.face
      const wrist = actor.root.getObjectByName(surface * door.side > 0 ? "wrist.L" : "wrist.R")!
      const heights: number[] = []
      for (const t of [0.15, 0.19, 0.222]) {
        pose(t)
        const hand = wrist.getWorldPosition(new T.Vector3())
        const handle = door.lever.worldToLocal(hand.clone())
        expect(handle.x * door.side).toBeGreaterThan(0.1)
        expect(handle.x * door.side).toBeLessThan(leverLength)
        expect(handle.z * surface).toBeCloseTo(leverDepth + 0.036)
        expect(handle.y).toBeCloseTo(0.064)
        expect(door.panel.rotation.y).toBeCloseTo(0)
        heights.push(hand.y)
      }
      expect(heights[0] - heights[2]).toBeGreaterThan(0.07)
      pose(0.36)
      expect(Math.abs(door.panel.rotation.y)).toBeGreaterThan(0.4)
      pose(0.61)
      expect(door.lever.rotation.z).toBeCloseTo(0)
      expect(door.panel.rotation.y).toBeCloseTo(door.angle)
    }
  })

  it.each([1, 2, 4])("skrzydło mija pracownika w drodze z gabinetu i z powrotem przy %i×", (speed) => {
    const g = newGame(21, 1).game
    const desk = g.furniture[1]
    const chair = seats(desk)[0]
    const person = { ...scenes[0].game.staff[0], cell: chair, desk: desk.id }
    g.staff = [person]
    home(g, person)
    const actor = character(people[person.id])
    const door = buildLocation(1).doors[1]
    const panel = door.panel
    const { inverse, leaf } = doorBounds(panel, false)
    updateDoors([door], g.staff, 0)
    actor.pose(g, person, 0, 0, false)
    let frame = 0,
      tick = -1
    for (const goal of [at(4, 6), chair]) {
      if (goal === chair) home(g, person)
      else aim(person, "floor", goal)
      for (let i = 0; i < 156 + 60 * B.openDoor; i += speed, frame += speed) {
        const time = frame / 60
        const step = (time * 1000) / B.stepMs
        while (tick < Math.floor(step)) {
          motion(g)
          tick++
        }
        updateDoors([door], g.staff, time, false, step - tick)
        actor.pose(g, person, step - tick, time, false, false, door.action)
        panel.updateWorldMatrix(true, false)
        inverse.copy(panel.matrixWorld).invert()
        vertices(actor.root, (v) => {
          if (leaf.containsPoint(v.applyMatrix4(inverse))) throw Error(`Kolizja skrzydła w klatce ${frame}`)
        })
      }
      expect(person.cell).toBe(goal)
      expect(door.amount).toBe(0)
    }
  })

  it("przy zawracaniu do klamki i odsuwaniu się od skrzydła przynajmniej jeden but dotyka podłogi", () => {
    const g = newGame(23).game
    const door = buildLocation(1).doors[1]
    const e = employee(0)
    e.cell = door.front
    e.facing = 180
    g.staff = [e]
    const actor = character(people[e.id])
    const shoes = ["ankle.L", "ankle.R"].map((name) => actor.root.getObjectByName(name)!)
    const box = new T.Box3()
    actor.pose(g, e, 0, 1, false)
    aim(e, "floor", door.cell)
    for (let i = 0; i < 84; i++) {
      if (i % 12 === 0) motion(g)
      const time = 1 + i / 120
      const fraction = (i % 12) / 12
      updateDoors([door], g.staff, time, false, fraction)
      actor.pose(g, e, fraction, time, false, false, door.action)
      actor.root.updateMatrixWorld(true)
      const floor = Math.min(...shoes.map((shoe) => box.setFromObject(shoe, true).min.y))
      expect(floor).toBeGreaterThanOrEqual(0.003)
      expect(floor).toBeLessThan(0.008)
    }
  })
})

describe("Wyposażenie łazienki", () => {
  it.each([1, 2] as const)("w biurze %i kafelki na obu ścianach sięgają sufitu", (chapter) => {
    const { root } = buildLocation(chapter)
    root.updateMatrixWorld(true)
    const [north, , , east] = wallLayers
    const ray = new T.Raycaster()
    // Patrzymy od strony łazienki, między fugami, omijając sprzęty i lustro.
    const from = new T.Vector3(offices[chapter].size[0] - 2.84, 0, 1.34)
    for (const layer of [north, east]) {
      ray.layers.set(layer)
      const direction = layer === north ? new T.Vector3(0, 0, -1) : new T.Vector3(1, 0, 0)
      const sample = (y: number) => {
        ray.set(from.setY(y), direction)
        const hit = ray.intersectObject(root, true)[0]
        const material = (hit.object as T.Mesh).geometry.getAttribute("surface")
        return { depth: hit.distance, finish: material.getZ(hit.face!.a) }
      }
      const bottom = sample(0.25)
      for (const y of [1.85, 2.55, officeHeight - 0.02]) {
        const tile = sample(y)
        expect(tile.finish).toBe(bottom.finish)
        expect(tile.depth).toBeCloseTo(bottom.depth, 5)
      }
    }
  })

  it.each(["pee", "poop"] as const)(
    "klapa WC otwiera się przed siadaniem i opada po wstaniu (%s)",
    (visit) => {
      const root = new T.Group()
      const toilet = { kind: "toilet", x: 4, y: 3, rotation: 0 } as const
      const { updateFittings } = fittings(root, [toilet, { ...toilet, x: 8 }])
      const [lid, other] = root.getObjectsByProperty("name", "wc-lid")
      const cell = access(toilet)
      const e = employee(1)
      e.cell = at(4, 5)
      aim(e, visit, cell)
      updateFittings([e], 0)
      root.updateMatrixWorld()
      const above = new T.Raycaster(new T.Vector3(4, 2, 3.116), new T.Vector3(0, -1, 0))
      const cover = above.intersectObject(lid, true)[0]
      expect(cover.point.y).toBeGreaterThan(0.59)
      const color = (cover.object as T.Mesh).geometry.getAttribute("color")
      expect(new T.Vector3().fromBufferAttribute(color, cover.face!.a).toArray()).toEqual([1, 1, 1])
      expect(lid.rotation.x).toBeCloseTo(0)
      e.next = cell
      updateFittings([e], 0.14)
      expect(lid.rotation.x).toBeGreaterThan(-Math.PI / 2)
      expect(lid.rotation.x).toBeLessThan(-0.2)
      updateFittings([e], 0.31)
      expect(lid.rotation.x).toBeLessThan(-Math.PI / 2)
      e.cell = cell
      e.next = null
      const end = B.bathroom[visit] + 0.4
      updateFittings([e], end)
      root.updateMatrixWorld()
      expect(above.intersectObject(lid, true)).toHaveLength(0)
      expect(other.rotation.x).toBeCloseTo(0)
      aim(e, "wash", at(6, 4))
      updateFittings([e], end + 0.25)
      expect(lid.rotation.x).toBeLessThan(-Math.PI / 2)
      updateFittings([e], end + 0.55)
      const angle = lid.rotation.x
      expect(angle).toBeGreaterThan(-Math.PI / 2)
      expect(angle).toBeLessThan(0)
      updateFittings([e], end + 0.55)
      expect(lid.rotation.x).toBe(angle)
      updateFittings([e], end + 0.8)
      expect(lid.rotation.x).toBeCloseTo(0)
      // Po wczytaniu wizyty i przy ograniczeniu ruchu stan ma być od razu właściwy.
      aim(e, visit, cell)
      updateFittings([e], 0)
      expect(lid.rotation.x).toBeLessThan(-Math.PI / 2)
      updateFittings([], 0, true)
      expect(lid.rotation.x).toBeCloseTo(0)
    },
  )

  it("plecy i długie włosy pozostają przed podniesioną klapą", () => {
    const g = newGame(1).game
    g.chapter = 1
    g.furniture = []
    const room = grid(g).bathrooms[0]
    const e = employee(25)
    e.cell = room.wc
    aim(e, "poop", room.wc)
    e.elapsed = ticks(1.2)
    g.staff = [e]
    const root = new T.Group()
    const { updateFittings } = fittings(root, [room.toilet])
    updateFittings(g.staff, 0)
    root.updateMatrixWorld()
    const lid = new T.Box3().setFromObject(root.getObjectByName("wc-lid")!, true)
    const body = duringAnimation(
      g,
      e,
      (v) => v.y >= lid.min.y && v.y <= lid.max.y && v.x >= lid.min.x && v.x <= lid.max.x,
    )
    expect(body.min.z).toBeGreaterThan(lid.max.z)
    // Pierwsza klatka wstawania powinna kontynuować pochylenie tułowia.
    const actor = character(people[e.id])
    const head = actor.root.getObjectByName("head")!
    actor.pose(g, e, 0, 4.29, false)
    const before = head.getWorldPosition(new T.Vector3())
    aim(e, "wash", room.basin!)
    actor.pose(g, e, 0, 4.3, false)
    expect(head.getWorldPosition(new T.Vector3()).distanceTo(before)).toBeLessThan(0.01)
    // Kolejny krok wiedzie w bok. Zmiana kierunku nie może obrócić
    // postaci skokowo w chwili wybrania nowego pola.
    e.next = at(room.toilet.x + 1, room.toilet.y + 1)
    e.moving = 1
    actor.pose(g, e, 0, 4.4, false)
    expect(Math.abs(actor.root.rotation.y)).toBeLessThan(0.05)
    e.moving = 2
    actor.pose(g, e, 0.4, 4.54, false)
    expect(actor.root.rotation.y).toBeCloseTo(Math.PI / 2)
  })

  it("sucha umywalka ma białe ceramiczne dno i osadzony w nim odpływ", () => {
    const root = new T.Group()
    const { updateFittings } = fittings(root, [{ kind: "sink", x: 1, y: 2, rotation: 0 }])
    updateFittings([], 0)
    root.updateMatrixWorld()
    const water = root.getObjectByName("wc-water")!
    expect(water.visible).toBe(false)
    const ray = new T.Raycaster()
    const sample = (x: number) => {
      ray.set(water.localToWorld(new T.Vector3(x, 1, 0.408)), new T.Vector3(0, -1, 0))
      return ray.intersectObject(root, true).find((h) => h.object.parent !== water)!
    }
    const bottom = sample(0.12)
    expect(bottom.point.y).toBeLessThan(0.855)
    const color = (bottom.object as T.Mesh).geometry.getAttribute("color")
    expect(new T.Vector3().fromBufferAttribute(color, bottom.face!.a).toArray()).toEqual([1, 1, 1])
    expect(Math.abs(sample(0.005).point.y - bottom.point.y)).toBeLessThan(0.01)
  })

  it.each([0, 90, 180, 270] as const)(
    "przy obrocie %i° toaleta mieści się na jednym polu, a umywalka wisi przy ścianie",
    (rotation) => {
      const root = new T.Group()
      const toilet = { kind: "toilet", x: 4, y: 3, rotation } as const
      const sink = { kind: "sink", x: 8, y: 7, rotation } as const
      fittings(root, [toilet, sink])
      const wc = new T.Box3().setFromObject(root.getObjectByName("wc-toilet")!, true)
      expect(wc.min.x).toBeGreaterThan(toilet.x - 0.5)
      expect(wc.max.x).toBeLessThan(toilet.x + 0.5)
      expect(wc.min.z).toBeGreaterThan(toilet.y - 0.5)
      expect(wc.max.z).toBeLessThan(toilet.y + 0.5)
      expect(wc.max.y).toBeLessThan(1.1)

      // Oś głębokości od pola umywalki do osi ściany. Pod syfonem jest wolna podłoga.
      const dx = sink.x - xOf(access(sink)),
        dz = sink.y - yOf(access(sink))
      const bounds = new T.Box3(),
        mirror = new T.Box3()
      const local = (v: T.Vector3) =>
        new T.Vector3(
          (v.x - sink.x) * dz - (v.z - sink.y) * dx,
          v.y,
          (v.x - sink.x) * dx + (v.z - sink.y) * dz,
        )
      vertices(root.getObjectByName("wc-sink")!, (v) => bounds.expandByPoint(local(v)))
      vertices(root.getObjectByName("wc-mirror")!, (v) => mirror.expandByPoint(local(v)))
      expect(bounds.min.y).toBeGreaterThan(0.25)
      expect(bounds.min.x).toBeGreaterThan(-0.5)
      expect(bounds.max.x).toBeLessThan(0.5)
      expect(bounds.max.z).toBeLessThan(1)
      expect(mirror.min.z).toBeGreaterThan(0.65)
      expect(mirror.min.y).toBeGreaterThan(1.15)
    },
  )

  it.each([1, 2] as const)(
    "w biurze %i postać siada na toalecie, a woda płynie dopiero przy umywalce",
    (chapter) => {
      const { root, updateFittings } = buildLocation(chapter)
      const g = newGame(1).game
      g.chapter = chapter
      g.furniture = []
      const room = grid(g).bathrooms[0]
      const e = employee(1)
      const water = root.getObjectByName("wc-water")!
      e.cell = room.wc
      aim(e, "poop", room.wc)
      const sitting = poseAt(g, e, 0)
      expect(sitting.sitting).toBe(true)
      expect(sitting.x).toBeCloseTo(room.toilet.x)
      expect(Math.abs(sitting.z - room.toilet.y)).toBeLessThan(0.2)
      aim(e, "wash", room.basin!)
      updateFittings([e], 0)
      expect(water.visible).toBe(false)
      e.cell = room.basin!
      updateFittings([e], 1)
      expect(water.visible).toBe(true)
      expect(poseAt(g, e, 0)).toMatchObject({ sitting: false, washing: true, x: room.sink!.x })
      const actor = character(people[e.id])
      const stream = new T.Box3().setFromObject(water, true)
      const center = stream.getCenter(new T.Vector3())
      const start = new T.Vector3(xOf(e.cell), 0, yOf(e.cell))
      const last = start.clone()
      const duration = ticks(B.bathroom.wash)
      const head = actor.root.getObjectByName("head")!
      for (let i = 0; i <= 2 * duration; i++) {
        e.elapsed = Math.floor(i / 2)
        actor.pose(g, e, (i % 2) / 2, i / 20, false)
        expect(last.distanceTo(actor.root.position)).toBeLessThan(0.18)
        last.copy(actor.root.position)
        if (i === duration) expect(Math.abs(head.getWorldDirection(new T.Vector3()).y)).toBeLessThan(0.08)
        if (i < 0.4 * duration || i > 1.6 * duration) continue
        // Dłonie dochodzą do strumienia, tuż pod wylotem baterii.
        for (const hand of ["wrist.L", "wrist.R"]) {
          let distance = Infinity
          let top = -Infinity
          vertices(actor.root.getObjectByName(hand)!, (v) => {
            const d = Math.hypot(v.x - center.x, v.z - center.z)
            distance = Math.min(d, distance)
            if (d < 0.036) top = Math.max(top, v.y)
          })
          expect(distance).toBeLessThan(0.036)
          expect(top).toBeLessThan(stream.max.y)
          expect(top).toBeGreaterThan(stream.min.y)
        }
      }
      expect(last.distanceTo(start)).toBeCloseTo(0)
      home(g, e)
      updateFittings([e], 4)
      expect(water.visible).toBe(false)
    },
  )
})

describe("Odstępy między bryłami w biurze", () => {
  it.each(["coffee", "plant", "couch", "desk", "table"] as const)(
    "%s mieści się na zarezerwowanych polach po każdym obrocie",
    (kind) => {
      const f: Furniture = { id: 1, kind, x: 1, y: 1, rotation: 0 }
      const root = model(f)
      const margin = 0.5 - halfCell - 1e-6
      const offsets = [-margin, margin]
      expect(margin).toBeGreaterThan(0)
      for (const rotation of [0, 90, 180, 270] as const) {
        const item = { ...f, rotation }
        alignModel(root, item)
        const cells = new Set(footprint(item))
        if (kind === "desk" || kind === "table") for (const c of seats(item)) cells.add(c)
        vertices(root, ({ x, z }) => {
          for (const dx of offsets)
            for (const dz of offsets)
              if (!cells.has(at(Math.round(x + dx), Math.round(z + dz))))
                throw Error(`${kind} ${rotation}° poza obrysem w (${x}, ${z})`)
        })
      }
    },
  )

  it.each([0, 1, 2] as const)("ściany i wyposażenie nie zajmują podłogi w lokacji %i", (chapter) => {
    const { root, doors } = buildLocation(chapter)
    const [w, d] = offices[chapter].size
    const inward = [
      (v: T.Vector3) => v.z,
      (v: T.Vector3) => v.x,
      (v: T.Vector3) => d - 1 - v.z,
      (v: T.Vector3) => w - 1 - v.x,
    ]
    for (const [i, layer] of wallLayers.entries()) {
      const wall = root.children.find((o) => o.layers.isEnabled(layer))!
      let depth = -Infinity
      vertices(wall, (v) => {
        if (v.y <= 2.5) depth = Math.max(depth, inward[i](v))
      })
      expect(depth).toBeGreaterThan(0)
      expect(depth).toBeLessThanOrEqual(halfCell + 1e-6)
    }

    // Nawet przy pierwszej wyrenderowanej klatce kroku w drzwiach.
    for (const door of doors) {
      const x = xOf(door.cell),
        z = yOf(door.cell)
      const e = { ...scenes[0].game.staff[0], cell: x ? at(x, z + 1) : at(1, z), next: door.cell }
      updateDoors(doors, [e], 0)
      const opening = new T.Box3(
        new T.Vector3(x - halfCell, 0.04, z - halfCell),
        new T.Vector3(x + halfCell, 2.5, z + halfCell),
      )
      expect(opening.intersectsBox(new T.Box3().setFromObject(door.panel, true))).toBe(false)
    }
  })

  it.each([0, 1, 2] as const)("przejścia od tarasu po pokoje są wolne w lokacji %i", (chapter) => {
    const { root, doors } = buildLocation(chapter)
    const { walk } = grid({ chapter, furniture: [] })
    const staff = doors.map(({ cell }) => ({ ...scenes[0].game.staff[0], cell, next: null }))
    updateDoors(doors, staff, 0)
    // Sprawdzamy całe przejście, łącznie z ościeżnicami i narożnikami
    // balustrady. Podłoga kończy się tuż pod podeszwami (y = 0,004).
    vertices(root, ({ x, y, z }) => {
      if (y < 0.004 || y > 2.5) return
      const i = Math.round(x),
        j = Math.round(z)
      if (Math.max(Math.abs(x - i), Math.abs(z - j)) >= 0.5 - 1e-6) return
      if (walk.has(at(i, j))) throw Error(`Przeszkoda na polu (${i}, ${j}) w punkcie (${x}, ${y}, ${z})`)
    })
  })

  it("rośliny na parapetach i półkach zostawiają miejsce na ramę, ścianę i przednią krawędź półki", () => {
    const root = new T.Group()
    // Najgłębsze okno, półka nad tablicą i węższa półka na listwach.
    leafy(root, 4.434, 0, 0.38, 0.564, undefined, 0.18)
    blossoms(root, 1.217, 0, 0.38, 0.56)
    const board = vine(root, 8.895, 0, 0.38, 0.782)
    const trim = vine(root, 6, 0, 0.39, 0.689, 0.11)
    const all = new T.Box3().setFromObject(root, true)
    expect(all.min.z).toBeGreaterThan(0.198)
    expect(all.max.z).toBeLessThan(0.66)
    expect(new T.Box3().setFromObject(trim, true).min.z).toBeGreaterThan(0.279)
    const trailing = new T.Box3()
    vertices(board, (v) => {
      if (v.y < 0 && v.y > -0.081) trailing.expandByPoint(v)
    })
    expect(trailing.isEmpty()).toBe(false)
    expect(trailing.min.z).toBeGreaterThan(0.33 + 0.378 / 2)
  })

  it.each([0, 1, 2] as const)("zieleń przed budynkiem omija elewację w lokacji %i", (chapter) => {
    const [w, d] = offices[chapter].size
    const garden = new T.Group()
    landscaping(garden, chapter, w, d)
    let gap = Infinity
    vertices(garden, ({ x, y, z }) => {
      if (y > 0.1) gap = Math.min(gap, Math.max(-x, -z, x - (w - 1), z - (d - 1)))
    })
    expect(gap).toBeGreaterThan(0.1)
    expect(gap).toBeLessThan(0.5)
  })

  it("poduszka dotyka siedziska i omija oparcie oraz obie osoby podczas przerwy", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "couch"))!.game
    const f = g.furniture.find((item) => item.kind === "couch")!
    const root = new T.Group()
    alignModel(root, f)
    const parts = sofa(root)
    root.updateMatrixWorld(true)
    const pillow = new T.Box3().setFromObject(parts.pillow, true)
    expect(pillow.min.y).toBeCloseTo(new T.Box3().setFromObject(parts.seats, true).max.y, 5)
    expect(pillow.intersectsBox(new T.Box3().setFromObject(parts.backs, true))).toBe(false)
    const table = new T.Box3()
    // Blat i nogi stolika, bez filiżanki stojącej wyżej.
    vertices(parts.table, (v) => {
      if (v.y < 0.6) table.expandByPoint(v)
    })
    const team = g.staff.filter((e) => e.item === f.id)
    expect(team).toHaveLength(2)
    for (const e of team) {
      const legs = new T.Box3()
      const body = duringAnimation(g, e, (v) => {
        if (v.y <= table.max.y) legs.expandByPoint(v)
        return v.y >= pillow.min.y && v.y <= pillow.max.y
      })
      expect(pillow.intersectsBox(body)).toBe(false)
      expect(table.intersectsBox(legs)).toBe(false)
    }
  })

  it("przy zejściu z obu stron kanapy skręt następuje poza stolikiem", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "couch"))!.game
    const f = g.furniture.find((item) => item.kind === "couch")!
    const root = new T.Group()
    alignModel(root, f)
    const { table, pillow } = sofa(root)
    root.updateMatrixWorld(true)
    const cushion = new T.Box3().setFromObject(pillow, true)
    const top = new T.Box3()
    vertices(table, (v) => {
      if (v.y > 0.45 && v.y < 0.55) top.expandByPoint(v)
    })
    const center = top.getCenter(new T.Vector3())
    const radius = top.max.x - center.x
    let nearest = Infinity
    for (const e of g.staff.filter((e) => e.item === f.id))
      roundTrip(g, e, at(f.x + 1, f.y + 2), (body) => {
        vertices(body, (v) => {
          if (cushion.containsPoint(v)) throw Error("Postać weszła w poduszkę")
          if (v.y >= top.min.y && v.y <= top.max.y)
            nearest = Math.min(nearest, Math.hypot(v.x - center.x, v.z - center.z))
        })
      })
    expect(nearest).toBeGreaterThan(radius)
    expect(nearest).toBeLessThan(1)
  })

  it.each(["desk", "meeting"] as const)("przy siadaniu i wstawaniu fotel omija tułów (%s)", (activity) => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === activity))!.game
    const e = g.staff.find((e) => e.activity === activity && (activity === "desk" || e.cell === at(10, 1)))!
    const f = g.furniture.find((item) => item.id === e.item)!
    const furniture = model(f)
    const pose = poseAt(g, e, 0)
    const seat = furniture.children.find((o) => {
      if (o.name !== "chair") return false
      const p = o.getWorldPosition(new T.Vector3())
      return Math.hypot(pose.x - p.x, pose.z - p.z) < 0.001
    })!
    // Oparcie mierzymy we własnych osiach i obracamy razem z fotelem.
    const back = new T.Box3()
    const local = seat.matrixWorld.clone().invert()
    const center = seat.getWorldPosition(new T.Vector3())
    let radius = 0
    vertices(seat, (v) => {
      radius = Math.max(radius, Math.hypot(v.x - center.x, v.z - center.z))
      v.applyMatrix4(local)
      if (v.y > 0.62 && v.z > 0.29) back.expandByPoint(v)
    })
    // Cały obrót, także między badanymi klatkami.
    expect(radius).toBeLessThanOrEqual(halfCell)
    expect(back.isEmpty()).toBe(false)
    const parked = seat.position.clone()
    const yaw = seat.rotation.y
    let turn = 0
    const neighbor = activity === "desk" ? at(2, 4) : at(9, 1)
    roundTrip(g, e, neighbor, (body, turns) => {
      updateChairs(furniture, turns)
      seat.updateWorldMatrix(true, false)
      local.copy(seat.matrixWorld).invert()
      turn = Math.max(turn, Math.abs(seat.rotation.y - yaw))
      vertices(body, (v) => {
        if (v.y < 0.0029) throw Error("But poniżej podłogi")
        if (v.z < 0.5) throw Error("Postać na polu ściany")
        if (back.containsPoint(v.applyMatrix4(local))) throw Error("Postać w oparciu")
      })
    })
    expect(turn).toBeCloseTo(Math.PI)
    expect(seat.position).toEqual(parked)
    expect(seat.rotation.y).toBe(yaw)
  })

  it("w podglądzie zespołu Paweł siedzi przy biurku proponowanym w prologu", () => {
    const start = newGame(21, 0).game
    const desk = placed(start, findPlacement(start, { kind: "desk" }))
    const [cell] = seats(desk)
    const team = scenes[0].game
    expect(team.furniture).toEqual([...start.furniture, desk])
    expect(team.staff.find((e) => e.desk === desk.id)).toMatchObject({
      cell,
      target: cell,
      facing: facingAt(desk, cell),
    })
  })

  it("w garażu rękawy przechodzą nad krawędzią biurka", () => {
    const g = scenes.find(({ game }) => game.chapter === 0)!.game
    const edge = station.chairZ - (station.centerZ + station.depth / 2)
    for (const e of g.staff) {
      const { x, z, rot } = poseAt(g, e, 0)
      const dx = Math.sin(rot),
        dz = Math.cos(rot)
      const sleeve = duringAnimation(g, e, (v) => v.y > 0.75 && (v.x - x) * dx + (v.z - z) * dz > edge)
      expect(sleeve.min.y).toBeGreaterThan(station.top)
    }
  })

  it("w zapisanym planowaniu sprintu głowy i ręce omijają tablicę w całym cyklu gestów", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "meeting"))!.game
    const north = buildLocation(g.chapter).root.children.find((o) => o.layers.isEnabled(wallLayers[0]))!
    const board = new T.Box3()
    vertices(north, (v) => {
      if (v.x > 9.5 && v.x < 13.1 && v.y > 0.9 && v.y < 2.3) board.expandByPoint(v)
    })
    expect(board.isEmpty()).toBe(false)
    const team = g.staff.filter((e) => e.activity === "meeting")
    expect(team.filter((e) => yOf(e.cell!) === 1)).toHaveLength(2)
    for (const e of team) {
      let sleeve = Infinity
      const edge = 1.5 - conferenceTop.depth / 2
      const x = xOf(e.cell!)
      const bounds = duringAnimation(g, e, (v) => {
        if (v.y > 0.74 && Math.abs(v.x - x) > edge) sleeve = Math.min(sleeve, v.y)
        return true
      })
      expect(sleeve).toBeGreaterThan(conferenceTop.top)
      expect(sleeve).toBeLessThan(1.1)
      expect(bounds.min.z).toBeGreaterThan(board.max.z)
      expect(bounds.min.z).toBeGreaterThan(yOf(e.cell!) - 0.5)
      expect(bounds.max.z).toBeLessThan(yOf(e.cell!) + 0.5)
    }
  })

  it("zespół mija się w drzwiach po planowaniu i wraca na miejsca bez kolizji", () => {
    const g = structuredClone(
      scenes.find(({ game }) => game.staff.some((e) => e.activity === "meeting"))!.game,
    )
    expect(g.staff.filter((e) => e.activity === "meeting")).toHaveLength(8)
    const doors = buildLocation(g.chapter).doors
    const panel = doors[2].panel
    const { inverse, leaf } = doorBounds(panel, false)
    const team = g.staff.map((e) => ({
      e,
      actor: character(people[e.id]),
      seat: e.cell,
      table: e.item,
      // Jedna bryła dla całego ciała dawałaby fałszywe kolizje,
      // np. między wysuniętym butem jednej osoby i ramieniem drugiej.
      bands: Array.from({ length: 10 }, () => new T.Box3()),
    }))
    let tick = 0
    for (const returning of [false, true]) {
      for (const { e, seat, table } of team) {
        if (returning) aim(e, "meeting", seat, table)
        else home(g, e)
      }
      // Po zwolnieniu ostatniego pola dokończ animację siadania.
      let settled = 0
      for (let i = 0; i < 300 && settled < 5; i++) {
        motion(g)
        tick++
        const time = (tick * B.stepMs) / 1000
        updateDoors(doors, g.staff, time)
        panel.updateWorldMatrix(true, false)
        inverse.copy(panel.matrixWorld).invert()
        for (const [j, { e, actor, bands }] of team.entries()) {
          actor.pose(g, e, 0, time, false, false, doors.find((d) => d.action?.id === e.id)?.action)
          for (const box of bands) box.makeEmpty()
          vertices(actor.root, (v) => {
            bands[Math.floor(v.y * 4)].expandByPoint(v)
            if (leaf.containsPoint(v.applyMatrix4(inverse)))
              throw Error(`Kolizja z drzwiami sali w kroku ${tick}`)
          })
          for (let k = 0; k < j; k++)
            if (bands.some((box, level) => box.intersectsBox(team[k].bands[level])))
              throw Error(`Kolizja osób ${e.id} i ${team[k].e.id} w kroku ${tick}`)
        }
        settled = g.staff.every((e) => e.cell === e.target) ? settled + 1 : 0
      }
      expect(settled).toBe(5)
    }
  })

  it("kubek i dłoń omijają ekspres podczas podnoszenia i opuszczania", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "coffee"))!.game
    const e = g.staff.find((e) => e.activity === "coffee")!
    const f = g.furniture.find((item) => item.id === e.item)!
    // Przekroje na wysokości szafki, kolby, pokręteł i filiżanek.
    // Kubek może znaleźć się nad blatem, ale nie wewnątrz ekspresu.
    const levels = [1.1, 1.3, 1.47, 1.55, Infinity]
    const fronts = levels.map(() => -Infinity)
    const level = (v: T.Vector3) => levels.findIndex((height) => v.y < height)
    vertices(model(f), (v) => {
      const i = level(v)
      fronts[i] = Math.max(fronts[i], v.z)
    })
    let gap = Infinity
    const check = (v: T.Vector3) => {
      gap = Math.min(gap, v.z - fronts[level(v)])
      return true
    }
    const body = duringAnimation(g, e, check)
    let serving = false
    roundTrip(g, e, at(f.x + 1, f.y + 1), (actor) => {
      if (!actor.getObjectByName("mug")!.visible) return
      serving = true
      vertices(actor, (v) => {
        check(v)
        body.expandByPoint(v)
      })
    })
    expect(serving).toBe(true)
    expect(gap).toBeGreaterThan(0)
    expect(body.min.x).toBeGreaterThan(f.x - 0.5)
    expect(body.max.x).toBeLessThan(f.x + 0.5)
  })

  it("na tarasie postać i przedmiot w dłoni mieszczą się między sąsiadami", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "smoke"))!.game
    const worker = g.staff.find((e) => e.activity === "smoke")!
    const cell = worker.target!
    for (const id of [worker.id, 17]) {
      const body = duringAnimation(g, { ...worker, id, cell, next: null, moving: 0 })
      expect(body.min.x).toBeGreaterThan(xOf(cell) - 0.5)
      expect(body.max.x).toBeLessThan(xOf(cell) + 0.5)
      expect(body.min.z).toBeGreaterThan(yOf(cell) - 0.5)
      expect(body.max.z).toBeLessThan(yOf(cell) + 0.5)
    }
  })

  it.each([1, 4])("skraca wykrok przy skręcie pod oknem garażu przy prędkości %i×", (speed) => {
    const { game: g } = newGame(52, 0)
    const e = g.staff[0]
    // Jedyne dojście do celu prowadzi przez (4,1), a potem w prawo wzdłuż ściany.
    g.furniture = [...g.furniture, { id: 3, kind: "plant", x: 5, y: 2, rotation: 0 }]
    e.cell = at(5, 5)
    aim(e, "floor", at(5, 1))
    const actor = character(people[e.id])
    const bounds = new T.Box3()
    let tick = -1
    for (let frame = 0; frame <= 180; frame += speed) {
      const time = frame / 60
      const step = (time * 1000) / B.stepMs
      while (tick < Math.floor(step)) {
        motion(g)
        tick++
      }
      actor.pose(g, e, step - tick, time, false)
      vertices(actor.root, (v) => bounds.expandByPoint(v))
    }
    expect(e.cell).toBe(at(5, 1))
    expect(bounds.min.z).toBeGreaterThan(0.5)
    expect(bounds.min.x).toBeGreaterThan(3.5)
    expect(bounds.max.x).toBeLessThan(5.5)
  })

  it("ustala pozycję z mebla także przy nieaktualnym kierunku w zapisie", () => {
    for (const { game: g } of scenes) {
      expect(layoutValid(g.chapter, g.furniture, g.staff)).toBe(true)
      for (const e of g.staff) {
        if (e.cell === null || (!grid(g).chairs.has(e.cell) && e.activity !== "couch")) continue
        const pose = poseAt(g, e, 0)
        expect(pose.sitting).toBe(true)
        for (const facing of [0, 90, 180, 270] as const) expect(poseAt(g, { ...e, facing }, 0)).toEqual(pose)
      }
    }
  })
})
