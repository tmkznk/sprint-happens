import { describe, expect, it } from "vitest"
import { offices } from "../src/data/balance"
import { people } from "../src/data/copy"
import { smokeTimes } from "../src/engine/needs"
import { advance, command, newGame } from "../src/engine"
import { at, cellAt, grid, placementError, seats, xOf, yOf } from "../src/engine/grid"
import { buildingBounds, doorways, floorStrips, type Level } from "../src/engine/level"
import {
  edit,
  emptyLevel,
  emptyPlot,
  example,
  gardenExample,
  initialBrush,
  inspect,
  levelGrid,
  maxSize,
  minSize,
  resize,
  resizePlot,
  rotate,
  structureError,
  template,
  type Tool,
} from "../src/editor/model"
import { parseLevel } from "../src/editor/projects"
import { levelSession } from "../src/editor/session"

function draw(l: Level, tool: Tool, x: number, y: number, u = x, v = y) {
  const change = edit(l, { ...initialBrush, tool }, { x, y }, { x: u, y: v })
  expect(change.error).toBeUndefined()
  return change.level
}

function withBathroom(l: Level) {
  const walls = draw(l, "room", 8, 0, 12, 5)
  const door = edit(walls, { ...initialBrush, tool: "door", rotation: 180 }, { x: 10, y: 5 }).level
  const wc = draw(door, "toilet", 9, 1)
  return draw(wc, "sink", 11, 1)
}

describe("Plany biur", () => {
  it("zwykły pokój z toaletą zachowuje wykończenie i wyposażenie przy powiększeniu działki", () => {
    const level = emptyLevel()
    const l = withBathroom(level)
    expect(level.fixtures).toBeUndefined()
    expect(inspect(l).issues).toEqual([])
    const { bathrooms, privateArea } = levelGrid(l)
    expect(bathrooms).toHaveLength(1)
    expect(bathrooms[0]).toMatchObject({
      door: at(10, 5),
      outside: at(10, 6),
      wc: at(9, 2),
      basin: at(11, 2),
    })
    expect([...bathrooms[0].cells].every((c) => l.tiles[yOf(c)][xOf(c)] === "honey")).toBe(true)
    expect(privateArea.size).toBe(13)
    expect(parseLevel(JSON.stringify(l))).toEqual(l)
    const changed = resizePlot(l, 20, 16)
    expect(changed.removed).toEqual([])
    expect(levelGrid(changed.level).bathrooms[0]).toMatchObject({
      door: at(12, 7),
      wc: at(11, 4),
      basin: at(13, 4),
    })
    expect(inspect(changed.level).issues).toEqual([])
    const shortened = resize(l, 10, 12)
    expect(shortened.removed.some((f) => f.kind === "sink")).toBe(true)
  })

  it("wyposaża wydzielony pokój, zachowuje istniejące drzwi, obraca i przenosi urządzenia", () => {
    const room = draw(emptyLevel(), "room", 0, 0, 5, 5)
    const before = draw(room, "door", 5, 2)
    const built = draw(before, "toilet", 2, 2)
    expect(doorways(built).map(cellAt)).toEqual(doorways(before).map(cellAt))
    expect(inspect(built).issues).toEqual([])
    expect(levelGrid(built).bathrooms[0].toilet).toMatchObject({ x: 2, y: 2, rotation: 0 })
    expect(rotate(built, { x: 2, y: 2 }).level.fixtures![0].rotation).toBe(90)
    expect(inspect(draw(room, "toilet", 3, 2)).issues[0].message).toContain("drzwi")
    const manual = draw(before, "toilet", 1, 1)
    expect(inspect(manual).issues).toEqual([])
    expect(levelGrid(manual).bathrooms[0].sink).toBeUndefined()
    const complete = draw(manual, "sink", 4, 1)
    expect(inspect(complete).issues).toEqual([])
    const rotated = rotate(complete, { x: 1, y: 1 })
    expect(rotated.error).toBeUndefined()
    expect(levelGrid(rotated.level).bathrooms[0].wc).toBe(at(2, 1))
    const moved = draw(rotated.level, "select", 4, 1, 3, 4)
    expect(levelGrid(moved).bathrooms[0].sink).toMatchObject({ x: 3, y: 4, rotation: 180 })
    expect(levelGrid(moved).bathrooms[0].basin).toBe(at(3, 3))
    const erased = draw(moved, "erase", 3, 4)
    expect(erased.fixtures).toHaveLength(1)
    expect(inspect(erased).issues).toEqual([])
    expect(levelGrid(erased).bathrooms[0].basin).toBeUndefined()
    const missing = draw(moved, "erase", 5, 2)
    expect(inspect(missing).issues[0].message).toContain("jedne drzwi")
    expect(edit(before, { ...initialBrush, tool: "sink" }, { x: 3, y: 3 }).error).toContain("wolnej ściany")
    const post = draw(emptyLevel(), "wall", 6, 4)
    expect(edit(post, { ...initialBrush, tool: "sink" }, { x: 6, y: 5 }).error).toContain("wolnej ściany")
    expect(edit(complete, { ...initialBrush, tool: "window" }, { x: 4, y: 0 }).error).toContain(
      "wolnej ściany",
    )
    expect(() =>
      parseLevel(JSON.stringify({ ...moved, fixtures: [...moved.fixtures!, moved.fixtures![0]] })),
    ).toThrow()
    expect(() =>
      parseLevel(JSON.stringify({ ...moved, fixtures: [{ x: 1, y: 1, kind: "sink", rotation: 45 }] })),
    ).toThrow()
  })

  it("odrzuca zablokowane dojścia, drugie wejście oraz skrzydło drzwi wchodzące w toaletę", () => {
    const l = withBathroom(emptyLevel())
    const decorated = draw(l, "plant", 11, 3)
    expect(inspect(decorated).issues).toEqual([])
    expect(placementError(levelSession(l).game, { kind: "plant", rotation: 0, x: 11, y: 3 })).toBeUndefined()
    expect(placementError(levelSession(l).game, { kind: "plant", rotation: 0, x: 9, y: 4 })).toBe(
      "blocksAccess",
    )
    const door = draw(l, "door", 12, 2)
    expect(inspect(door).issues[0].message).toContain("jedne drzwi")
    const leaf = draw(l, "select", 9, 1, 9, 4)
    expect(inspect(leaf).issues.some((i) => i.message.includes("skrzydło"))).toBe(true)
    expect(edit(l, { ...initialBrush, tool: "plant" }, { x: 11, y: 2 }).error).toBeTruthy()
    const g = levelSession(l).game
    expect(placementError(g, { kind: "desk", x: 9, y: 2, rotation: 0 })).toBe("blocksAccess")
  })
  it("montuje umywalkę przy podwójnej ścianie w wąskim pokoju", () => {
    let l = draw(emptyLevel(6, 11), "room", 0, 1, 4, 5)
    l = draw(l, "door", 2, 5)
    l = draw(l, "toilet", 1, 2)
    l = draw(l, "sink", 3, 2)
    expect(levelGrid(l).bathrooms[0].basin).toBe(at(3, 3))
    expect(inspect(l).issues).toEqual([])
  })
  it("zaczyna od samej zieleni i zapisuje też otwarty obrys", () => {
    const plot = emptyPlot(18, 14)
    expect(
      plot.tiles.flat().every((t) => typeof t === "object" && "ground" in t && t.ground === "grass"),
    ).toBe(true)
    expect(levelGrid(plot).outdoor.size).toBe(18 * 14)
    expect(levelGrid(plot).floor.size).toBe(0)
    expect(doorways(plot)).toHaveLength(0)
    expect(parseLevel(JSON.stringify(plot))).toEqual(plot)
    let l = draw(plot, "facade", 1, 1, 16, 1)
    l = draw(l, "facade", 16, 1, 16, 6)
    l = draw(l, "facade", 16, 6, 9, 6)
    l = draw(l, "facade", 9, 6, 9, 12)
    l = draw(l, "facade", 9, 12, 1, 12)
    l = draw(l, "facade", 1, 12, 1, 3)
    expect(inspect(l).unfinished.length).toBeGreaterThan(0)
    expect(levelGrid(l).floor.size).toBe(0)
    expect(parseLevel(JSON.stringify(l))).toEqual(l)
    expect(draw(l, "erase", 1, 12).tiles[12][1]).toEqual({ ground: "grass" })
    l = draw(l, "facade", 1, 2)
    expect(inspect(l).unfinished).toEqual([])
    expect(levelGrid(l).floor.size).toBe(14 * 10 - 7 * 6)
    expect(inspect(l).issues[0].message).toContain("drzwi")
    l = draw(draw(l, "door", 1, 5), "window", 4, 1, 8, 1)
    l = draw(l, "deck", 10, 7, 16, 11)
    l = draw(l, "exit", 9, 9)
    expect(inspect(l).issues).toEqual([])
    expect(parseLevel(JSON.stringify(l))).toEqual(l)
    const gap = draw(l, "erase", 6, 12)
    expect(inspect(gap).unfinished).toEqual([at(6, 12)])
    expect(parseLevel(JSON.stringify(gap))).toEqual(gap)
    expect(inspect(draw(gap, "facade", 6, 12)).issues).toEqual([])
  })
  it("domknięcie wymaga narożnika i działa także na samej krawędzi działki", () => {
    let l = emptyPlot(8, 7)
    l = draw(l, "facade", 0, 0, 7, 0)
    l = draw(l, "facade", 7, 1, 7, 6)
    l = draw(l, "facade", 0, 6, 7, 6)
    l = draw(l, "facade", 0, 5, 0, 0)
    expect(levelGrid(l).floor.size).toBe(30)
    let partial = emptyPlot(8, 7)
    for (const [x, y, a, b] of [
      [0, 0, 7, 0],
      [7, 1, 7, 5],
      [6, 6, 0, 6],
      [0, 6, 0, 0],
    ])
      partial = draw(partial, "facade", x, y, a, b)
    expect(levelGrid(partial).floor.size).toBe(0)
    expect(draw(partial, "facade", 7, 6)).toEqual(l)
  })
  it("zmiana terenu pod szkicem zachowuje odcinki, a gumka odsłania nowe podłoże", () => {
    let l = draw(emptyPlot(12, 9), "facade", 2, 1, 2, 7)
    l = draw(l, "deck", 0, 3, 2, 6)
    expect(l.tiles[4][2]).toEqual({ ground: "deck", line: "glass" })
    expect(l.yard!.ashtray!.x).toBeLessThan(2)
    expect(draw(l, "erase", 2, 4).tiles[4][2]).toEqual({ ground: "deck" })
    l = draw(l, "grass", 2, 3, 2, 6)
    expect(inspect(l).unfinished).toHaveLength(7)
    const fill = edit(l, { ...initialBrush, tool: "building", wall: "brick" }, { x: 2, y: 1 }, { x: 9, y: 7 })
    expect(fill.removed).toEqual([])
    expect(fill.level.tiles[4][2]).toEqual({ wall: "glass" })
    expect(fill.level.tiles[4][9]).toEqual({ wall: "brick" })
    expect(inspect(fill.level).unfinished).toEqual([])
    const larger = edit(l, { ...initialBrush, tool: "building" }, { x: 1, y: 1 }, { x: 9, y: 7 })
    expect(larger.removed).toContainEqual({ kind: "facade", point: { x: 2, y: 4 } })
    expect(parseLevel(JSON.stringify(l))).toEqual(l)
  })
  it("ustawia popielniczkę przy układaniu tarasu po jednym polu i pamięta jej usunięcie", () => {
    let l = draw(emptyPlot(), "deck", 2, 1)
    expect(l.yard!.ashtray).toBeUndefined()
    l = draw(l, "deck", 2, 2)
    const ashtray = l.yard!.ashtray!
    expect(ashtray).toEqual({ x: 2, y: 2 })
    l = draw(l, "erase", ashtray.x, ashtray.y)
    l = draw(l, "deck", 3, 1, 4, 2)
    expect(l.yard!.ashtray).toBeUndefined()
    expect(l.tiles[2][2]).toEqual({ ground: "deck" })
  })
  it("po imporcie starszego projektu nadaje wolne identyfikatory i pozwala zapisać kolejne meble", () => {
    const l = draw(emptyLevel(), "desk", 1, 1)
    l.furniture[0].id = 1_000_000_000
    delete l.yard
    const level = draw(parseLevel(JSON.stringify(l)), "plant", 5, 6)
    expect(level.yard).toEqual({ plants: [] })
    expect(level.furniture.map((f) => f.id)).toEqual([1_000_000_000, 1])
    expect(parseLevel(JSON.stringify(level))).toEqual(level)
  })
  it("odrzuca nieprawidłowy teren, roślinę na szkicu i popielniczkę na trawie", () => {
    const l = draw(emptyPlot(8, 8), "facade", 2, 1, 2, 7)
    for (const yard of [
      { plants: [], ashtray: { x: 1, y: 1 } },
      { plants: [{ kind: "pine", x: 2, y: 3 }] },
      { plants: [{ kind: "bush", x: 9, y: 7 }] },
    ])
      expect(() => parseLevel(JSON.stringify({ ...l, yard }))).toThrow()
    l.tiles[2][1] = { ground: "grass", line: "brick" }
    expect(() => parseLevel(JSON.stringify(l).replace("brick", "unknown"))).toThrow()
  })
  it("pracownik wychodzi przez drzwi na taras i wraca do biurka, a bez popielniczki nie czeka w kolejce", () => {
    const level = gardenExample()
    const id = people.find((p) => p.smokes === 8)!.id
    const atDesk = (l: Level) => {
      const start = levelSession(l, true)
      start.game.staff[0].id = id
      start.game.payroll = [id]
      const ready = advance({ ...start, speed: 1 }, 160)
      ready.game.tick = smokeTimes(id)[0]
      return ready
    }
    let s = atDesk(level)
    const map = grid(s.game),
      c = s.game.staff[0].cell
    const visited = new Set()
    for (let i = 0; i < 600; i++) {
      s = advance(s)
      const e = s.game.staff[0]
      expect(e.pathError).toBeNull()
      if (e.activity === "smoke") visited.add(e.cell)
      if (visited.size && e.activity === "desk" && e.cell === c) break
    }
    const exit = doorways(level).find((d) => d.exterior && !d.entry)!
    expect(visited.has(cellAt(exit))).toBe(true)
    expect(map.smoke.some((n) => visited.has(n))).toBe(true)
    expect(s.game.staff[0]).toMatchObject({ cell: c, activity: "desk", queue: null })
    const noDeck = draw(emptyLevel(), "desk", 5, 2)
    expect(advance(atDesk(noDeck), 100).game.staff[0]).toMatchObject({
      activity: "desk",
      queue: null,
      smokeDue: false,
    })
  })
  it("oferuje gotowe biuro z ogrodem i niezależnym wyjściem na taras", () => {
    const level = gardenExample()
    expect(structureError(level)).toBeUndefined()
    expect(inspect(level).issues).toEqual([])
    expect(buildingBounds(level)).toMatchObject({ width: 20, depth: 16 })
    expect(level).toMatchObject({ width: 24, depth: 20 })
    expect(parseLevel(JSON.stringify(level))).toEqual(level)
  })
  it.each([1, 2] as const)("przenosi siatkę lokacji %i, razem z fotelami i progami", (chapter) => {
    const level = template(chapter),
      map = levelGrid(level)
    const source = grid({ chapter, furniture: level.furniture })
    expect(structureError(level)).toBeUndefined()
    expect(map.floor).toEqual(source.floor)
    expect(map.doors).toEqual(source.doors)
    expect(map.seats).toEqual(source.seats)
    expect(map.entry).toEqual(source.entry)
    expect(map.swings).toEqual(source.swings)
    expect(inspect(level).rooms).toHaveLength(offices[chapter].rooms.length)
    expect(inspect(level).issues).toEqual([])
    expect(parseLevel(JSON.stringify(level))).toEqual(level)
  })
  it("pozwala rozegrać projekt przykładowy i usiąść w gabinecie", () => {
    const l = example()
    expect(structureError(l)).toBeUndefined()
    expect(inspect(l).issues).toEqual([])
    const game = levelSession(l, true)
    const first = game.game.staff[0]
    expect(first.cell).toBe(grid(game.game).entry)
    const next = advance({ ...game, speed: 1 }, 240)
    expect(next.game.staff[0].cell).toBe(seats(l.furniture[0])[0])
    expect(next.game.level).toBe(l)
    expect(grid(newGame(11).game).entry).toBe(at(0, 10))
  })
  it.each([
    [minSize, minSize],
    [11, 8],
    [maxSize, maxSize],
    [maxSize, 6],
  ])("tworzy budynek %i × %i wraz z obrysem", (w, d) => {
    const l = emptyLevel(w, d),
      { map, issues } = inspect(l)
    expect(issues).toEqual([])
    expect(map.floor.size).toBe((w - 2) * (d - 2))
    expect(map.walk.size).toBe(map.floor.size + 1 + map.outdoor.size)
    expect(map.reachable).toEqual(map.walk)
    for (const c of map.walk) expect(at(xOf(c), yOf(c))).toBe(c)
    expect(parseLevel(JSON.stringify(l))).toEqual(l)
    expect(resize(l, 0, d).error).toBeTruthy()
    expect(resize(l, w, maxSize + 1).error).toBeTruthy()
  })
  it("dochodzi posadzką do osi każdej ściany, także pod drzwiami i w złączach T", () => {
    const l = template(2),
      counts = new Map<string, number>()
    const quarters = new Set<string>()
    for (const [style, strips] of floorStrips(l)) {
      for (const { x, y, width } of strips) {
        counts.set(style, (counts.get(style) ?? 0) + width / 2)
        for (let i = x; i < x + width; i += 0.5) {
          expect(quarters.has(i + "," + y)).toBe(false)
          quarters.add(i + "," + y)
        }
      }
    }
    expect(quarters.size).toBe(4 * (l.width - 1) * (l.depth - 1))
    expect([...counts.entries()].sort()).toEqual([
      ["aqua", 4 * 6],
      ["carpet", 24 * 9],
      ["kitchen", 5 * 6],
      ["oak", 6 * 6],
      ["slate", 9 * 6],
    ])
    const l2 = draw(draw(emptyLevel(12, 10), "wall", 6, 1, 6, 8), "door", 6, 3)
    const painted = draw(l2, "floor", 8, 5)
    expect(painted.tiles[3][5]).toBe("honey")
    expect(painted.tiles[3][7]).toBe("oak")
    expect(
      floorStrips(painted)
        .get("oak")!
        .every((s) => s.x === 6),
    ).toBe(true)
  })
  it("oddziela pomieszczenia, pozwala wybić drzwi i ułożyć trasę na drugą stronę", () => {
    const l = emptyLevel(13, 11)
    const split = draw(l, "wall", 6, 1, 6, 9)
    expect(levelGrid(l).floor.has(at(6, 5))).toBe(true)
    expect(levelGrid(split).floor.has(at(6, 5))).toBe(false)
    expect(inspect(split).issues.length).toBeGreaterThan(0)
    const opened = draw(split, "door", 6, 5)
    expect(inspect(opened).rooms).toHaveLength(2)
    expect(inspect(opened).issues).toEqual([])
    const d = doorways(opened)[1]
    expect(d.front).toEqual({ x: 7, y: 5 })
    expect(d.leaf).toEqual({ x: 7, y: 4 })
    expect(placementError(levelSession(opened).game, { x: 7, y: 4, kind: "plant", rotation: 0 })).toBe(
      "blocksAccess",
    )
    const flipped = rotate(opened, { x: 6, y: 5 }).level
    expect(doorways(flipped)[1].leaf).toEqual({ x: 5, y: 6 })
    expect(levelGrid(opened).reachable.has(at(10, 6))).toBe(true)
    const furnished = draw(opened, "desk", 8, 2)
    const s = levelSession(furnished, true)
    const after = advance({ ...s, speed: 1 }, 260)
    expect(after.game.staff[0].cell).toBe(at(9, 4))
    const result = command(after, { type: "speed", speed: 0 })
    expect(result.ok).toBe(true)
    expect(levelGrid(draw(opened, "erase", 6, 5)).reachable.has(at(10, 6))).toBe(false)
  })
  it("rozpoznaje pokój w środku biura i zmianę kierunku skrzydła", () => {
    const room = draw(emptyLevel(), "room", 4, 2, 11, 8)
    expect(inspect(room).rooms.map((r) => r.size)).toEqual([84, 30])
    const level = draw(room, "door", 6, 8)
    expect(inspect(level).issues).toEqual([])
    const f = draw(level, "plant", 5, 7)
    const swing = rotate(f, { x: 6, y: 8 }).level
    expect(inspect(swing).issues[0].message).toContain("skrzydło")
    expect(inspect(draw(swing, "erase", 5, 7)).issues).toEqual([])
  })
  it("zabezpiecza pas przy ścianie i wszystkie miejsca dostępu, także po obrocie", () => {
    const l = emptyLevel()
    const desk = draw(l, "desk", 1, 1)
    expect(edit(l, { ...initialBrush, tool: "desk" }, { x: 0, y: 1 }).error).toContain("ścianie")
    expect(edit(desk, { ...initialBrush, tool: "plant" }, { x: 2, y: 3 }).error).toContain("mebel")
    expect(edit(desk, { ...initialBrush, tool: "wall" }, { x: 2, y: 3 }).error).toContain("dojście")
    expect(rotate(desk, { x: 1, y: 2 }).error).toContain("krzesło")
    const moved = draw(desk, "select", 2, 3, 7, 5)
    expect(moved.furniture[0]).toMatchObject({ x: 6, y: 3 })
    expect(seats(rotate(moved, { x: 6, y: 3 }).level.furniture[0])).toEqual([at(5, 4)])
    expect(draw(moved, "erase", 7, 5).furniture).toHaveLength(0)
    expect(desk.furniture).toHaveLength(1)
    for (const pos of [
      { x: 2, y: 0 },
      { x: 2, y: 10 },
    ])
      expect(edit(l, { ...initialBrush, tool: "table" }, pos).error).toBeDefined()
  })
  it.each([
    [4, 0],
    [0, 3],
    [15, 5],
    [6, 11],
  ])("przenosi wejście na ścianę w punkcie %i, %i bez dodawania podestu", (x, y) => {
    const level = draw(emptyLevel(), "door", x, y)
    const map = levelGrid(level),
      [door] = doorways(level)
    expect(door.exterior).toBe(true)
    expect(map.entry).toBe(at(x, y))
    expect(map.outdoor.size).toBe(0)
    expect(map.smoke).toEqual([])
    expect(map.swings.has(cellAt(door.leaf))).toBe(true)
    expect(inspect(level).issues).toEqual([])
  })
  it("wycina ogród w narożniku i zachowuje prostokątną działkę oraz marginesy biura L", () => {
    const l = draw(emptyLevel(), "grass", 15, 11, 10, 6)
    expect(buildingBounds(l)).toEqual({ left: 0, top: 0, right: 15, bottom: 11, width: 16, depth: 12 })
    expect(l.tiles[6][9]).toHaveProperty("wall")
    expect(l.tiles[5][9]).toHaveProperty("wall")
    expect(l.tiles[5][10]).toHaveProperty("wall")
    expect(levelGrid(l).outdoor.size).toBe(36)
    expect(levelGrid(l).floor.size).toBe(14 * 10 - 36)
    expect(inspect(l).issues).toEqual([])
    const strips = floorStrips(l)
    const area = (material: "grass" | "honey") =>
      strips.get(material)!.reduce((sum, r) => sum + r.width / 2, 0)
    expect(area("honey")).toBe(15 * 11 - 6 * 6)
    expect(area("grass")).toBe(6.5 * 6.5)
    const restored = draw(l, "building", 10, 6, 15, 11)
    expect(levelGrid(restored).floor).toEqual(levelGrid(emptyLevel()).floor)
    expect(inspect(restored).issues).toEqual([])
  })
  it("łączy taras z ogrodem, blokuje przejście przez rośliny i rezerwuje wolne miejsca przy popielniczce", () => {
    const garden = draw(emptyLevel(), "grass", 10, 6, 15, 11)
    const deck = draw(garden, "deck", 10, 6, 15, 9)
    expect(inspect(deck).issues[0].message).toContain("taras")
    expect(deck.yard!.ashtray).toBeDefined()
    const l = draw(draw(draw(deck, "exit", 9, 8), "pine", 14, 11), "bush", 10, 11, 12, 11)
    const potted = draw(l, "planter", 12, 7)
    const moved = draw(potted, "ashtray", 14, 8)
    const { map, issues } = inspect(moved)
    expect(issues).toEqual([])
    expect(map.entry).toBe(at(0, 7))
    expect(map.outdoor.has(at(14, 11))).toBe(false)
    expect(map.outdoor.has(at(12, 7))).toBe(false)
    expect(map.outdoor.has(at(14, 8))).toBe(false)
    expect(map.reachable.has(at(10, 8))).toBe(true)
    expect(map.smoke.length).toBeGreaterThan(0)
    expect(map.smoke.every((c) => map.lanes.has(c))).toBe(true)
    expect(edit(moved, { ...initialBrush, tool: "ashtray" }, { x: 10, y: 8 }).error).toContain("drzwi")
    expect(edit(moved, { ...initialBrush, tool: "bush" }, { x: 13, y: 7 }).error).toContain("trawnika")
    expect(parseLevel(JSON.stringify(moved))).toEqual(moved)
    expect(draw(moved, "select", 14, 8, 12, 9).yard!.ashtray).toEqual({ x: 12, y: 9 })
    expect(levelGrid(draw(moved, "erase", 14, 8)).smoke).toEqual([])
  })
  it("rozszerza osobno działkę i biuro, zachowując położenie ogrodu", () => {
    const original = draw(emptyLevel(12, 10), "desk", 1, 1)
    const expanded = resizePlot(original, 18, 14)
    expect(expanded.error).toBeUndefined()
    expect(expanded.level.furniture[0]).toMatchObject({ x: 4, y: 3 })
    expect(levelGrid(expanded.level).floor.size).toBe(80)
    const garden = draw(expanded.level, "pine", 16, 1)
    const resized = resize(garden, 16, 11)
    expect(resized.error).toBeUndefined()
    expect(resized.level).toMatchObject({ width: 18, depth: 14 })
    expect(buildingBounds(resized.level)).toMatchObject({ width: 16, depth: 11 })
    expect(resized.level.yard!.plants[0]).toMatchObject({ x: 16, y: 1 })
    expect(resize(garden, 20, 10).error).toContain("działka")
    expect(resizePlot(garden, 11, 10).error).toBeTruthy()
    const cut = resizePlot(garden, 12, 10)
    expect(cut.removed[0].kind).toBe("pine")
    expect(cut.level.tiles).toEqual(original.tiles)
  })
  it("przy zmianie wymiarów zachowuje okna, drzwi i zamknięte pokoje", () => {
    let l = draw(emptyLevel(), "door", 15, 8)
    l = draw(l, "wall", 7, 1, 7, 10)
    l = draw(l, "window", 10, 11, 13, 11)
    l = draw(l, "plant", 11, 2)
    const grown = resize(l, 20, 16)
    expect(grown.error).toBeUndefined()
    expect(grown.level.tiles[15][11]).toMatchObject({ feature: "window" })
    expect(levelGrid(grown.level).entry).toEqual(at(19, 8))
    expect(inspect(grown.level).rooms).toHaveLength(2)
    expect(resize(l, 9, 12).removed.map((r) => r.kind)).toContain("window")
    expect(resize(draw(emptyLevel(), "desk", 5, 2), 8, 12).removed[0].kind).toBe("desk")
    expect(levelGrid(resize(emptyLevel(), 7, 6).level).entry).toBe(at(0, 4))
    expect(parseLevel(JSON.stringify(grown.level))).toEqual(grown.level)
  })
  it("odrzuca wadliwe dane wejściowe oraz elementy w narożnikach i na progach", () => {
    const l = emptyLevel()
    for (const text of [
      "{",
      "{}",
      JSON.stringify({ ...l, version: 2 }),
      JSON.stringify({ ...l, width: 3 }),
      JSON.stringify({ ...l, tiles: [[]] }),
    ])
      expect(() => parseLevel(text)).toThrow()
    expect(edit(l, { ...initialBrush, tool: "clock" }, { x: 0, y: 0 }).error).toContain("skrzyżowaniem")
    expect(edit(l, { ...initialBrush, tool: "window" }, { x: 0, y: 6 }).error).toContain("futryny")
    expect(edit(l, { ...initialBrush, tool: "lamp" }, { x: 5, y: 4 }).error).toContain("ściany")
    const missing = draw(l, "erase", 0, 7)
    expect(inspect(missing).issues).toHaveLength(1)
    expect(parseLevel(JSON.stringify(missing))).toEqual(missing)
    expect(() =>
      parseLevel(JSON.stringify({ ...l, furniture: [{ x: 1, y: 1, id: 1, kind: "plant", rotation: 22 }] })),
    ).toThrow()
  })
})
