import * as T from "three"
import { describe, expect, it, vi } from "vitest"
import { emptyLevel, example, gardenExample, inspect } from "../src/editor/model"
import { newGame } from "../src/engine"
import { at, cellAt } from "../src/engine/grid"
import { doorways, features, isWall, walls, type Level } from "../src/engine/level"
import { employee } from "../src/engine/staff"
import { OfficeCamera } from "../src/scene/camera"
import { character } from "../src/scene/character"
import { people } from "../src/data/copy"
import { halfCell } from "../src/scene/clearance"
import { updateDoors } from "../src/scene/doors"
import { buildLevel } from "../src/scene/level"
import { wallLayers } from "../src/scene/glazing"

vi.mock("../src/scene/kit", async (original) => ({
  ...(await original<typeof import("../src/scene/kit")>()),
  texture: () => new T.Texture(),
  shadow: () => new T.Mesh(undefined, new T.MeshBasicMaterial({ transparent: true })),
  vapor: () => new T.Sprite(new T.SpriteMaterial()),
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
  it.each(walls)(
    "działówki z materiału %s kończą się na wysokości elewacji, także nad oknami i drzwiami",
    (wall) => {
      const level = emptyLevel(15, 13)
      for (let x = 1; x < 14; x++) level.tiles[6][x] = { wall }
      for (let y = 1; y < 12; y++) level.tiles[y][7] = { wall }
      level.tiles[6][3] = { wall, feature: "door" }
      level.tiles[6][11] = { wall, feature: "door" }
      level.tiles[3][7] = { wall, feature: "door" }
      level.tiles[9][7] = { wall, feature: "window" }
      expect(inspect(level).issues).toEqual([])
      const { root, doors } = buildLevel(level)
      root.updateMatrixWorld(true)
      const ray = new T.Raycaster()
      ray.layers.enableAll()
      const top = (x: number, z: number) => {
        ray.set(new T.Vector3(x, 10, z), new T.Vector3(0, -1, 0))
        return ray.intersectObject(root, true)[0].point.y
      }
      const facade = top(4, 0)
      expect(facade).toBeGreaterThan(3.5)
      for (const [x, z] of [
        [0.2, 6],
        [13.8, 6],
        [7, 0.2],
        [7, 11.8],
        [4, 6],
        [7, 2],
        [7, 6],
        [7, 9],
        [7, 3],
        [3, 6],
        [11, 6],
      ]) {
        expect(top(x, z)).toBeCloseTo(facade, 5)
      }
      for (const d of doors) {
        const leaf = new T.Box3().setFromObject(d.panel, true)
        expect(leaf.max.y).toBeGreaterThan(2.5)
        expect(leaf.max.y).toBeLessThan(facade - 0.8)
      }
    },
  )

  it("lustro znika z właściwą elewacją, a na wewnętrznej ścianie mieści się pod listwą", () => {
    const l = emptyLevel()
    l.fixtures = [
      { kind: "sink", x: 4, y: 1, rotation: 0 },
      { kind: "sink", x: 1, y: 4, rotation: 270 },
      { kind: "sink", x: 4, y: 10, rotation: 180 },
      { kind: "sink", x: 14, y: 4, rotation: 90 },
      { kind: "sink", x: 6, y: 6, rotation: 0 },
      { kind: "sink", x: 9, y: 6, rotation: 0 },
    ]
    for (let x = 5; x <= 10; x++) l.tiles[5][x] = { wall: x < 8 ? "timber" : "glass" }
    expect(inspect(l).issues).toEqual([])
    const { root } = buildLevel(l)
    root.updateMatrixWorld()
    const panels = root.getObjectsByProperty("name", "wc-mirror")
    expect(panels).toHaveLength(6)
    for (const [i, panel] of panels.entries()) {
      const layer = wallLayers.at(i) ?? 0
      panel.traverse((o) => expect(o.layers.isEnabled(layer)).toBe(true))
      if (layer === 0) {
        const bounds = new T.Box3().setFromObject(panel, true)
        expect(bounds.min.y).toBeGreaterThan(1.2)
        expect(bounds.max.y).toBeLessThan(2.5)
      }
    }
  })
  it.each(walls)("umywalka i tafla przylegają do obu stron działówki z materiału %s", (wall) => {
    const level = emptyLevel()
    for (let x = 4; x < 11; x++) level.tiles[5][x] = { wall }
    level.fixtures = [
      { kind: "sink", x: 7, y: 6, rotation: 0 },
      { kind: "sink", x: 7, y: 4, rotation: 180 },
    ]
    const { root, mirrors } = buildLevel(level)
    root.updateMatrixWorld()
    const partition = root.getObjectByName("level-partitions")!
    expect(mirrors).toHaveLength(2)
    for (const mirror of mirrors) {
      const back = mirror.getWorldDirection(new T.Vector3()).negate()
      const face = mirror.getWorldPosition(new T.Vector3())
      const frame = new T.Box3().setFromObject(mirror.parent!, true)
      const basin = new T.Box3().setFromObject(mirror.parent!.parent!, true)
      // Próbki na szerokości ramy uwzględniają fugi i przerwy między lamelami.
      const distances = []
      for (let i = -10; i <= 10; i++) {
        const from = face.clone()
        from.x += 0.031 * i
        const ray = new T.Raycaster(from, back)
        ray.layers.enableAll()
        const hit = ray.intersectObject(partition, true)[0]
        if (hit) distances.push(hit.distance)
      }
      const z = face.z + back.z * Math.min(...distances)
      expect(Math.abs((back.z < 0 ? frame.min.z : frame.max.z) - z)).toBeLessThan(0.012)
      expect(Math.abs((back.z < 0 ? basin.min.z : basin.max.z) - z)).toBeLessThan(0.018)
    }
  })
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
  it("dłoń trafia w klamkę po obrocie działówki lub przeniesieniu zawiasów", () => {
    const level = room()
    const { doors } = buildLevel(level)
    const e = employee(0)
    const game = { ...newGame(21).game, furniture: [], level, staff: [e] }
    const actor = character(people[e.id])
    for (const door of doors) {
      for (const from of [door.front, 2 * door.cell - door.front]) {
        Object.assign(e, { cell: from, next: door.cell, moving: 1, opening: 2 })
        updateDoors([door], [], 0, true)
        updateDoors([door], [e], 0.22, false, 0.2)
        actor.pose(game, e, 0.2, 0, false, false, door.action)
        const hand = actor.root.getObjectByName(door.action!.hand > 0 ? "wrist.L" : "wrist.R")!
        const wrist = hand.getWorldPosition(new T.Vector3())
        expect(wrist.distanceTo(door.action!.point)).toBeLessThan(0.01)
        expect(Math.abs(door.lever.rotation.z)).toBeGreaterThan(0.45)
      }
    }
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
