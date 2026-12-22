import { offices } from "../data/balance"
import { access, connectedFloor } from "../engine/bathrooms"
import { editFixture, fixtureAt, fixtureFits, isFixture } from "./bathroom"
import {
  adjacent,
  at,
  blockedDoor,
  blockedSeat,
  cellAt,
  footprint,
  grid,
  makeFurniture,
  seats,
  xOf,
  yOf,
} from "../engine/grid"
import {
  buildingBounds,
  doorways,
  edge,
  isDoor,
  isLand,
  isWall,
  mounting,
  yardOf,
  type Block,
  type Feature,
  type FixtureKind,
  type Floor,
  type Level,
  type Point,
  type Wall,
} from "../engine/level"
import {
  drawExterior,
  eraseFromGarden,
  gardenAt,
  gardenError,
  gardenTool,
  keepItems,
  outlineError,
  paintSurface,
  placeInGarden,
  surfaceTool,
  type Landscape,
  type Surface,
} from "./terrain"
import type { Cell, Furniture, Item, Rotation } from "../engine/types"

export const minSize = 5,
  maxSize = 48
export const point = (c: Cell): Point => ({ x: xOf(c), y: yOf(c) })
export const nextRotation = (rotation: Rotation) => ((rotation + 90) % 360) as Rotation
export const levelGrid = (level: Level) => grid({ chapter: 2, level, furniture: level.furniture })
export const tileAt = (l: Level, p: Point) => l.tiles[p.y]?.[p.x]
export function itemAt(l: Level, p: Point) {
  const map = levelGrid(l),
    c = cellAt(p)
  const id = map.objects.get(c) ?? map.seats.get(c)
  return l.furniture.find((f) => f.id === id)
}

export function emptyPlot(width = 20, depth = 16): Level {
  return {
    version: 1,
    name: "Nowe biuro",
    width,
    depth,
    furniture: [],
    yard: { plants: [] },
    tiles: Array.from({ length: depth }, () => Array.from({ length: width }, () => ({ ground: "grass" }))),
  }
}

export function emptyLevel(width = 16, depth = 12): Level {
  return {
    version: 1,
    name: "Nowe biuro",
    width,
    depth,
    furniture: [],
    yard: { plants: [] },
    tiles: Array.from({ length: depth }, (_, y) =>
      Array.from({ length: width }, (_, x) => {
        if (x === 0 && y === Math.floor(depth * 0.65)) return { wall: "teal", feature: "door" }
        return x === 0 || y === 0 || x === width - 1 || y === depth - 1 ? { wall: "warm" } : "honey"
      }),
    ),
  }
}

export function template(chapter: 1 | 2): Level {
  const office = offices[chapter],
    big = chapter === 2
  const [width, depth] = office.size
  const l = emptyLevel(width, depth)
  l.name = big ? "Duże biuro" : "Małe biuro"
  l.furniture = makeFurniture(chapter)
  l.fixtures = office.fixtures.map((f) => ({ ...f }))
  const styles: Floor[] = big
    ? ["carpet", "oak", "slate", "kitchen", "aqua"]
    : ["honey", "oak", "kitchen", "aqua"]
  l.tiles = l.tiles.map((row, y) =>
    row.map((_, x) => {
      if (!edge(l, x, y)) return { wall: x >= width - 5 && y <= office.doors[1][1] ? "teal" : "glass" }
      if (x === 0) return { wall: big ? "teal" : "brick" }
      if (y === 0 && x <= 6) return { wall: big ? "warm" : "brick" }
      if (big && y === 0 && x < 15) return { wall: "timber" }
      return { wall: "warm" }
    }),
  )
  office.rooms.forEach(([left, top, w, h], i) => {
    for (let y = top; y < top + h; y++) l.tiles[y].fill(styles[i], left, left + w)
  })
  const add = (x: number, y: number, feature: Feature, flip = false) => {
    const t = l.tiles[y][x]
    if (isWall(t)) l.tiles[y][x] = { ...t, feature, flip }
  }
  office.doors.forEach(([x, y], i) => add(x, y, "door", i === 1 || i === office.doors.length - 1))
  for (let x = 1; x <= 5; x++) add(x, 0, "window")
  for (let x = big ? 16 : 9; x < (big ? 20 : 12); x++) add(x, 0, "window")
  for (let y = 1; y <= 4; y++) add(0, y, "window")
  for (let y = 1; y < depth - 1; y++) {
    if (y > office.doors[1][1] && y !== 10) add(width - 1, y, "window")
  }
  for (let x = 1; x < width - 1; x++) if (x % 5) add(x, depth - 1, "window")
  add(0, office.doors[0][1] - 2, "board")
  add(0, depth - 3, "poster")
  add(big ? 8 : 13, 0, "clock")
  add(7, 0, "lamp")
  add(big ? 14 : 8, 0, big ? "ivy" : "poster")
  return l
}

// Gotowy przykład pokazuje miejsca pracy, salę spotkań i strefę odpoczynku.
// Szablony kampanii zachowują oryginalną listę mebli (w tym puste duże biuro).
export function example() {
  const l = template(2)
  l.name = "Biuro projektowe"
  const furnishings: Omit<Furniture, "id">[] = [
    { kind: "desk", x: 2, y: 1, rotation: 0 },
    { kind: "table", x: 10, y: 1, rotation: 90 },
    { kind: "coffee", x: 16, y: 1, rotation: 0 },
    { kind: "couch", x: 18, y: 2, rotation: 90 },
    { kind: "plant", x: 1, y: 1, rotation: 0 },
    { kind: "plant", x: 14, y: 1, rotation: 0 },
    { kind: "plant", x: 19, y: 1, rotation: 0 },
    { kind: "desk", x: 3, y: 8, rotation: 0 },
    { kind: "desk", x: 7, y: 8, rotation: 0 },
    { kind: "desk", x: 3, y: 13, rotation: 180 },
    { kind: "desk", x: 7, y: 13, rotation: 180 },
    { kind: "plant", x: 1, y: 14, rotation: 0 },
    { kind: "couch", x: 16, y: 12, rotation: 180 },
    { kind: "plant", x: 19, y: 13, rotation: 0 },
  ]
  l.furniture = furnishings.map((f, i) => ({ ...f, id: i + 1 }))
  return l
}

export function roomAt(l: Level, start: Cell) {
  return connectedFloor(levelGrid(l).floor, start)
}

// Błędy budowy blokują pojedynczy ruch i import. Braki w dojściach są
// dozwolone w szkicu, aby można było dorysować drzwi po zamknięciu pokoju.
export function structureError(l: Level): string | undefined {
  let entrances = 0
  for (const [y, row] of l.tiles.entries())
    for (const [x, t] of row.entries()) {
      if (isLand(t)) continue
      if (edge(l, x, y)) {
        if (!isWall(t)) return "Budynek musi mieć pełny obrys."
        const error = outlineError(l, x, y)
        if (error) return error
      }
      if (!isWall(t)) continue
      if (t.gap && (t.feature || !edge(l, x, y))) return "Przerwa w obrysie nie może zawierać wyposażenia."
      if (!t.feature) continue
      const axis = mounting(l, x, y)
      if (!axis)
        return `Element na polu (${x}, ${y}) wymaga prostej ściany, poza narożnikiem i skrzyżowaniem.`
      if (isDoor(t.feature)) {
        if (t.feature === "exit" && !axis.exterior) return "Wyjście na zewnątrz wymaga elewacji."
        if (t.feature === "exit" && !isLand(tileAt(l, axis.offset(0, -1))))
          return "Wstaw wyjście przy trawniku lub tarasie."
        if (axis.exterior && t.feature === "door") entrances++
        for (const i of [-1, 1]) {
          const neighbor = tileAt(l, axis.offset(i, 0))
          if (isWall(neighbor) && neighbor.feature)
            return "Zostaw wolny fragment ściany po obu stronach futryny."
        }
      }
    }
  if (entrances > 1) return "Biuro może mieć jedno główne wejście. Do ogrodu dodaj wyjście."
  const outside = gardenError(l)
  if (outside) return outside
  const taken = new Set<Cell>(),
    ids = new Set<number>()
  for (const f of l.fixtures ?? []) {
    if (!fixtureFits(l, f))
      return f.kind === "sink"
        ? "Umywalka z lustrem wymaga wolnej ściany oraz pola przed urządzeniem."
        : "Zostaw wolne pole przed toaletą."
    for (const c of [cellAt(f), access(f)]) {
      if (taken.has(c)) return "Każde urządzenie łazienkowe potrzebuje osobnego pola i dojścia."
      taken.add(c)
    }
  }
  for (const f of l.furniture) {
    if (ids.has(f.id)) return "Powtarzający się identyfikator mebla."
    ids.add(f.id)
    const area = footprint(f)
    for (const c of [...area, ...seats(f)]) {
      if (taken.has(c)) return "Tu stoi już mebel lub jest miejsce potrzebne do korzystania z niego."
      if (typeof tileAt(l, point(c)) !== "string")
        return area.includes(c)
          ? "Mebel musi w całości stać na podłodze, poza pasem przy ścianie."
          : "Zostaw miejsce na krzesło lub dojście do mebla."
      taken.add(c)
    }
  }
}

export interface Issue {
  message: string
  cells: Cell[]
}
export function inspect(l: Level) {
  const map = levelGrid(l)
  const rooms: Set<Cell>[] = []
  const pending = new Set(map.floor)
  for (const c of pending) {
    const room = roomAt(l, c)
    rooms.push(room)
    for (const n of room) pending.delete(n)
  }
  const issues: Issue[] = [...map.bathroomIssues]
  const add = (message: string, cells: Cell[]) => issues.push({ message, cells })
  const unfinished: Cell[] = []
  for (const [y, row] of l.tiles.entries())
    for (const [x, t] of row.entries()) {
      if ((isLand(t) && t.line) || (isWall(t) && t.gap)) unfinished.push(at(x, y))
    }
  if (unfinished.length) add("Domknij obrys ścian zewnętrznych albo usuń zbędne odcinki gumką.", unfinished)
  if (!rooms.length && !unfinished.length) add("Narysuj zamknięty obrys budynku z miejscem na podłogę.", [])
  if (rooms.length && map.entry === -1) add("Wstaw drzwi na zewnętrznej ścianie.", [])
  const wings = new Set<Cell>()
  for (const d of doorways(l)) {
    const leaf = cellAt(d.leaf)
    if (
      (d.exterior ? inside(l, d.leaf) && !map.outdoor.has(leaf) : !map.floor.has(leaf)) ||
      map.objects.has(leaf) ||
      map.seats.has(leaf) ||
      map.fixtures.has(leaf) ||
      wings.has(leaf)
    )
      add("Brak miejsca na skrzydło drzwi. Zaznacz drzwi i obróć je klawiszem R.", [cellAt(d), leaf])
    wings.add(leaf)
  }
  if (map.entry !== -1) {
    for (const b of map.bathrooms) {
      if (![b.wc, b.outside].every((c) => map.lanes.has(c)))
        add("Zapewnij dojście do toalety oraz wolne pole przed drzwiami.", [b.wc, b.door])
    }
    const officeItems = l.furniture
      .filter((f) => f.kind !== "plant")
      .flatMap((f) => [...footprint(f), ...seats(f)])
      .filter((c) => map.privateArea.has(c))
    if (officeItems.length) add("Przenieś wyposażenie biurowe poza łazienkę.", officeItems)
    for (const f of map.fixtures.values()) {
      if (f.kind === "sink" && !map.lanes.has(access(f)))
        add("Zapewnij dojście do umywalki.", [cellAt(f), access(f)])
    }
    const blocked = map.doors.filter((c) => blockedDoor(map, c))
    if (blocked.length) add("Odblokuj przejście po obu stronach drzwi.", blocked)
    const blockedSeats = [...map.seats.keys()].filter((c) => blockedSeat(map, c))
    if (blockedSeats.length) add("Zapewnij dojście do zaznaczonych miejsc przy meblach.", blockedSeats)
    for (const room of rooms) {
      if (![...room].some((c) => map.lanes.has(c)))
        add("Brak dojścia do pomieszczenia. Dodaj drzwi lub usuń przeszkodę.", [...room])
    }
    const inaccessible = [...map.outdoor].filter((c) => {
      const t = tileAt(l, point(c))
      return isLand(t) && t.ground === "deck" && !map.lanes.has(c)
    })
    if (inaccessible.length)
      add("Zapewnij dojście na taras. Wstaw wyjście w elewacji lub odblokuj przejście.", inaccessible)
    const { ashtray } = yardOf(l)
    if (ashtray && !map.smoke.some((c) => map.lanes.has(c)))
      add("Zostaw dostępne pole tarasu przy popielniczce, poza zasięgiem drzwi.", [cellAt(ashtray)])
  }
  return { map, rooms, issues, unfinished }
}

export type Tool =
  | "select"
  | "pan"
  | "erase"
  | "wall"
  | "room"
  | "floor"
  | "facade"
  | Surface
  | Landscape
  | FixtureKind
  | Feature
  | Item
export interface Brush {
  tool: Tool
  floor: Floor
  wall: Wall
  rotation: Rotation
  single: boolean
}
export const initialBrush: Brush = { tool: "select", floor: "oak", wall: "glass", rotation: 0, single: false }
export const furnishing = (tool: Tool): tool is Item =>
  tool === "desk" || tool === "coffee" || tool === "table" || tool === "plant" || tool === "couch"
export const inside = (l: Level, p: Point) => p.x >= 0 && p.x < l.width && p.y >= 0 && p.y < l.depth
function line(from: Point, to: Point, box: boolean) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const width = box || Math.abs(dx) >= Math.abs(dy) ? Math.abs(dx) : 0
  const height = box || !width ? Math.abs(dy) : 0
  const cells: Cell[] = []
  for (let i = 0; i <= width; i++)
    for (let j = 0; j <= height; j++)
      if (!i || !j || i === width || j === height)
        cells.push(at(from.x + i * Math.sign(dx), from.y + j * Math.sign(dy)))
  return cells
}

export interface Loss {
  kind: Feature | Item | Landscape | FixtureKind | "deck" | "facade"
  point: Point
}
export interface Edit {
  level: Level
  cells: Cell[]
  error?: string
  focus?: Point
  item?: Furniture
  removed?: Loss[]
}
const copyTiles = (l: Level) => ({ ...l, tiles: l.tiles.map((row) => row.slice()) })
function editItem(l: Level, f: Furniture): Edit {
  const furniture = l.furniture.slice()
  const index = furniture.findIndex((v) => v.id === f.id)
  if (index < 0) furniture.push(f)
  else furniture[index] = f
  const level = { ...l, furniture }
  const cells = [...footprint(f), ...seats(f)]
  const error =
    structureError(level) ??
    (cells.some((c) => levelGrid(l).swings.has(c)) ? "To pole jest potrzebne do otwarcia drzwi." : undefined)
  return { level, cells, error, item: f, focus: { x: f.x, y: f.y } }
}

export function edit(l: Level, brush: Brush, from: Point, to = from): Edit {
  const { tool, rotation } = brush
  const start = cellAt(from),
    end = cellAt(to)
  const fail = (error: string, cells = [end]): Edit => ({ level: l, error, cells })
  if (!inside(l, to) || !inside(l, from)) return fail("Wybierz pole wewnątrz planu.")
  const moving = tool === "select" && start !== end ? fixtureAt(l, from) : undefined
  if (moving || isFixture(tool)) {
    const result = editFixture(
      l,
      moving ? moving.kind : (tool as FixtureKind),
      to,
      moving?.rotation ?? rotation,
      moving,
    )
    return { ...result, error: result.error ?? structureError(result.level) }
  }
  if (tool === "facade") {
    const result = drawExterior(l, brush, line(from, to, false), to)
    if (result.error) return result
    return { ...result, error: structureError(result.level) }
  }
  if (surfaceTool(tool)) {
    const result = paintSurface(l, brush, tool, from, to)
    return { ...result, error: structureError(result.level) }
  }
  const outdoor = tool === "select" && start !== end ? gardenAt(l, from) : undefined
  function gardenEdit(kind: Landscape) {
    const cells = kind === "bush" && !outdoor ? line(from, to, false) : [end]
    const level = placeInGarden(l, kind, cells, outdoor ? from : undefined)
    return { level, cells, focus: to, error: gardenError(level) }
  }
  if (outdoor) return gardenEdit(outdoor)
  if (gardenTool(tool)) return gardenEdit(tool)
  if (furnishing(tool)) {
    const used = new Set(l.furniture.map((f) => f.id))
    let id = 1
    while (used.has(id)) id++
    return editItem(l, { kind: tool, rotation, id, x: to.x, y: to.y })
  }
  const level = copyTiles(l)
  let cells = [end]
  const target = tileAt(l, to)
  if (tool === "select" || tool === "pan") {
    const item = itemAt(l, from)
    const source = tileAt(l, from)
    if (start === end || tool === "pan") return { level: l, cells, focus: from }
    if (item) return editItem(l, { ...item, x: item.x + to.x - from.x, y: item.y + to.y - from.y })
    if (!isWall(source) || !source.feature) return { level: l, cells, focus: from }
    if (!isWall(target) || target.gap || target.feature) return fail("Przenieś element na wolną ścianę.")
    level.tiles[from.y][from.x] = { wall: source.wall }
    level.tiles[to.y][to.x] = { ...source, wall: target.wall }
  } else if (tool === "floor") {
    if (typeof target !== "string") return fail("Wybierz pole podłogi.")
    if (!brush.single) cells = [...roomAt(l, end)]
    for (const c of cells) level.tiles[yOf(c)][xOf(c)] = brush.floor
  } else if (tool === "erase") {
    cells = line(from, to, false)
    level.yard = eraseFromGarden(l, new Set(cells))
    if (l.fixtures) {
      const area = new Set(cells)
      level.fixtures = l.fixtures.filter((f) => !area.has(cellAt(f)))
    }
    const removed = new Set<number>()
    for (const c of cells) {
      const p = point(c),
        item = itemAt(l, p),
        tile = tileAt(l, p)
      if (item) removed.add(item.id)
      else if (isLand(tile) && tile.line) level.tiles[p.y][p.x] = { ground: tile.ground }
      else if (isLand(tile) && tile.ground === "deck" && !gardenAt(l, p))
        level.tiles[p.y][p.x] = { ground: "grass" }
      else if (isWall(tile)) {
        if (tile.feature) level.tiles[p.y][p.x] = { wall: tile.wall }
        else if (edge(l, p.x, p.y)) level.tiles[p.y][p.x] = { wall: tile.wall, gap: true }
        else {
          const neighbor = adjacent(c)
            .map((n) => tileAt(l, point(n)))
            .find((t) => typeof t === "string")
          level.tiles[p.y][p.x] = neighbor ?? brush.floor
        }
      }
    }
    level.furniture = l.furniture.filter((f) => !removed.has(f.id))
  } else if (tool === "room" || tool === "wall") {
    cells = line(from, to, tool === "room")
    if (tool === "room" && (Math.abs(to.x - from.x) < 2 || Math.abs(to.y - from.y) < 2))
      return fail("Przeciągnij po przekątnej. Pokój ze ścianami zajmuje co najmniej 3 × 3 pola.", cells)
    for (const c of cells) {
      const p = point(c),
        tile = tileAt(l, p)
      if (isLand(tile)) return fail("Wybierz pole budynku lub rozszerz jego obrys w zakładce Teren.", cells)
      if (
        edge(l, p.x, p.y) &&
        (tool === "room" ||
          (p.x !== from.x && (p.x === 0 || p.x === l.width - 1)) ||
          (p.y !== from.y && (p.y === 0 || p.y === l.depth - 1)))
      )
        continue
      level.tiles[p.y][p.x] = isWall(tile) ? { ...tile, wall: brush.wall } : { wall: brush.wall }
    }
  } else {
    if (tool === "window") cells = line(from, to, false)
    if (tool === "door" && edge(l, to.x, to.y)) {
      for (const d of doorways(l))
        if (d.entry) {
          const old = l.tiles[d.y][d.x] as Block
          level.tiles[d.y][d.x] = { wall: old.wall }
        }
    }
    for (const c of cells) {
      const { x, y } = point(c),
        tile = l.tiles[y][x]
      if (isLand(tile) && tile.line) return fail("Najpierw domknij obrys budynku.", cells)
      if (!isWall(tile) || tile.gap) return fail("Ten element wymaga ściany.", cells)
      if (tile.feature && tile.feature !== tool)
        return fail("Na ścianie jest już element. Usuń go gumką.", cells)
      level.tiles[y][x] = { wall: tile.wall, feature: tool, flip: rotation !== 0 }
    }
  }
  return { level, cells, error: structureError(level), focus: to }
}

export function rotate(l: Level, p: Point): Edit {
  const fixture = fixtureAt(l, p)
  if (fixture) {
    const result = editFixture(l, fixture.kind, p, nextRotation(fixture.rotation), fixture)
    return { ...result, error: result.error ?? structureError(result.level) }
  }
  const f = itemAt(l, p)
  if (f) return editItem(l, { ...f, rotation: nextRotation(f.rotation) })
  const tile = tileAt(l, p)
  if (
    isWall(tile) &&
    tile.feature &&
    tile.feature !== "window" &&
    (isDoor(tile.feature) || !edge(l, p.x, p.y))
  ) {
    const level = copyTiles(l)
    level.tiles[p.y][p.x] = { ...tile, flip: !tile.flip }
    return { level, cells: [cellAt(p)], focus: p, error: gardenError(level) }
  }
  return { level: l, cells: [], error: "Możesz obrócić mebel albo element ściany działowej." }
}

export interface Resize extends Edit {
  removed: Loss[]
}
function sizeError(l: Level, error: string): Resize {
  return { level: l, error, cells: [], removed: [] }
}
const fits = (width: number, depth: number) =>
  [width, depth].every((n) => Number.isInteger(n) && n >= minSize && n <= maxSize)
const dimensionsError = `Każdy wymiar działki musi mieć od ${minSize} do ${maxSize} pól.`

// Zmiana działki dodaje trawnik dookoła biura. Przy zmniejszaniu
// najpierw obcinamy szerszą z dwóch przeciwległych rabat.
export function resizePlot(l: Level, width: number, depth: number): Resize {
  if (!fits(width, depth)) return sizeError(l, dimensionsError)
  const b = buildingBounds(l)
  if (width < b.width || depth < b.depth)
    return sizeError(l, `Działka musi pomieścić budynek ${b.width} × ${b.depth}. Najpierw zmniejsz budynek.`)
  const shift = (delta: number, before: number, after: number) =>
    delta >= 0
      ? Math.floor(delta / 2)
      : Math.min(0, Math.max(delta, Math.floor((delta + after - before) / 2)))
  const dx = shift(width - l.width, b.left, l.width - 1 - b.right)
  const dy = shift(depth - l.depth, b.top, l.depth - 1 - b.bottom)
  const move = <P extends Point>(p: P) => ({ ...p, x: p.x + dx, y: p.y + dy })
  const level: Level = {
    ...l,
    width,
    depth,
    tiles: Array.from({ length: depth }, (_, y) =>
      Array.from({ length: width }, (_, x) => l.tiles[y - dy]?.[x - dx] ?? { ground: "grass" }),
    ),
    furniture: l.furniture.map(move),
    fixtures: l.fixtures?.map(move),
    yard: { plants: [] },
  }
  const removed: Loss[] = []
  const yard = yardOf(l)
  for (const p of yard.plants) {
    if (inside(level, move(p))) level.yard!.plants.push(move(p))
    else removed.push({ kind: p.kind, point: p })
  }
  if (yard.ashtray) {
    if (inside(level, move(yard.ashtray))) level.yard!.ashtray = move(yard.ashtray)
    else removed.push({ kind: "ashtray", point: yard.ashtray })
  }
  l.tiles.forEach((row, y) =>
    row.forEach((t, x) => {
      if (isLand(t) && t.ground === "deck" && !inside(level, move({ x, y })))
        removed.push({ kind: "deck", point: { x, y } })
      if (isLand(t) && t.line && !inside(level, move({ x, y })))
        removed.push({ kind: "facade", point: { x, y } })
    }),
  )
  return { level, removed, cells: [], error: structureError(level) }
}

// Na działce z ogrodem zmiana wymiarów dotyczy samego budynku.
// Przy braku miejsca od wschodu lub południa przesuwamy go razem z meblami.
// Tylko szablon wypełniający działkę po brzegi zmienia oba wymiary naraz.
export function resize(l: Level, buildingWidth: number, buildingDepth: number): Resize {
  const b = buildingBounds(l)
  if (!b.width) return sizeError(l, "Narysuj obrys budynku lub zmień wymiary działki.")
  if (!fits(buildingWidth, buildingDepth))
    return sizeError(l, `Każdy wymiar budynku musi mieć od ${minSize} do ${maxSize} pól.`)
  const full = !l.tiles.some((row) => row.some(isLand))
  const width = full ? buildingWidth : l.width,
    depth = full ? buildingDepth : l.depth
  if (buildingWidth > width || buildingDepth > depth)
    return sizeError(l, "Za mała działka. Zwiększ jej wymiary przed powiększeniem budynku.")
  const dx = buildingWidth - b.width,
    dy = buildingDepth - b.depth
  const left = Math.min(b.left, width - buildingWidth),
    top = Math.min(b.top, depth - buildingDepth)
  const right = left + buildingWidth - 1,
    bottom = top + buildingDepth - 1
  const moved = (p: Point) => ({
    x: p.x === b.right ? right : p.x + left - b.left,
    y: p.y === b.bottom ? bottom : p.y + top - b.top,
  })
  const cut = (x: number, y: number) =>
    (x >= b.right + dx && x < b.right) || (y >= b.bottom + dy && y < b.bottom)
  const removed: Loss[] = []
  const level: Level = {
    ...l,
    width,
    depth,
    tiles: Array.from({ length: depth }, (_, y) =>
      Array.from({ length: width }, (_, x) => {
        const old = l.tiles[y]?.[x]
        if (x >= left && x <= right && y >= top && y <= bottom) {
          const u = x === right ? b.right : Math.min(b.right - 1, b.left + x - left)
          const v = y === bottom ? b.bottom : Math.min(b.bottom - 1, b.top + y - top)
          const source = l.tiles[v][u]
          if (!isLand(source)) {
            if (isLand(old) && old.ground === "deck") removed.push({ kind: "deck", point: { x, y } })
            if (isLand(old) && old.line) removed.push({ kind: "facade", point: { x, y } })
            return isWall(source) ? { wall: source.wall, gap: source.gap } : source
          }
        }
        return isLand(old) ? old : { ground: "grass" }
      }),
    ),
    furniture: l.furniture.map((f) => ({ ...f, x: f.x + left - b.left, y: f.y + top - b.top })),
    fixtures: l.fixtures?.map((f) => ({ ...f, x: f.x + left - b.left, y: f.y + top - b.top })),
  }
  for (const [y, row] of level.tiles.entries())
    for (const [x, t] of row.entries()) {
      if (typeof t === "string" && edge(level, x, y)) row[x] = { wall: "warm" }
    }
  for (const [y, row] of l.tiles.entries())
    for (const [x, t] of row.entries()) {
      if (isLand(t) && !inside(level, { x, y })) {
        if (t.ground === "deck") removed.push({ kind: "deck", point: { x, y } })
        if (t.line) removed.push({ kind: "facade", point: { x, y } })
      }
      if (!isWall(t) || !t.feature) continue
      const { x: u, y: v } = moved({ x, y })
      const axis = !cut(x, y) && mounting(level, u, v)
      if (axis && axis.exterior === edge(l, x, y)) level.tiles[v][u] = t
      else removed.push({ kind: t.feature, point: { x, y } })
    }
  keepItems(level, removed)
  const entrance = doorways(l).find((d) => d.entry)
  if (entrance && !doorways(level).some((d) => d.entry)) {
    const n = entrance.nx ? depth : width
    for (let i = n - 2; i > 0; i--) {
      const x = entrance.nx ? moved(entrance).x : i
      const y = entrance.ny ? moved(entrance).y : i
      const axis = mounting(level, x, y)
      if (
        !isWall(level.tiles[y]?.[x]) ||
        !axis ||
        axis.face !== entrance.face ||
        [-1, 0, 1].some((k) => (tileAt(level, axis.offset(k, 0)) as Block).feature)
      )
        continue
      level.tiles[y][x] = l.tiles[entrance.y][entrance.x]
      const index = removed.findIndex((r) => r.point.x === entrance.x && r.point.y === entrance.y)
      if (index !== -1) removed.splice(index, 1)
      break
    }
  }
  return { level, cells: [], removed, error: structureError(level) }
}

// Własny przykład całej działki. Korzysta z tych samych operacji co
// przybornik, więc można go modyfikować od razu po otwarciu.
export function gardenExample() {
  let l = emptyLevel(20, 16)
  const put = (tool: Tool, x: number, y: number, u = x, v = y, options: Partial<Brush> = {}) => {
    const result = edit(l, { ...initialBrush, tool, ...options }, { x, y }, { x: u, y: v })
    if (result.error) throw new Error(result.error)
    l = result.level
  }
  put("grass", 12, 9, 19, 15, { wall: "teal" })
  put("deck", 12, 9, 17, 13)
  put("exit", 11, 11)
  put("window", 13, 8, 17, 8)
  put("wall", 7, 1, 7, 6)
  put("wall", 1, 6, 6, 6)
  put("door", 4, 6)
  put("facade", 1, 0, 6, 0, { wall: "brick" })
  put("facade", 8, 0, 18, 0, { wall: "timber" })
  put("window", 1, 0, 5, 0)
  put("window", 9, 0, 12, 0)
  put("window", 19, 2, 19, 6)
  put("window", 2, 15, 8, 15)
  put("floor", 2, 3)
  put("floor", 9, 10, 9, 10, { floor: "carpet" })
  put("board", 0, 8)
  put("poster", 0, 3)
  put("clock", 14, 0)
  put("lamp", 15, 0)
  put("ivy", 17, 0)
  put("desk", 2, 1)
  put("table", 9, 3)
  put("coffee", 17, 1)
  put("couch", 15, 4)
  put("desk", 2, 12, 2, 12, { rotation: 180 })
  put("desk", 6, 12, 6, 12, { rotation: 180 })
  put("plant", 1, 1)
  put("plant", 18, 1)
  put("plant", 1, 14)
  put("bush", 12, 14, 17, 14)
  put("pine", 18, 13)
  put("pine", 19, 14)
  put("planter", 15, 9)
  put("planter", 16, 9)
  l = resizePlot(l, 24, 20).level
  put("pine", 0, 4)
  put("pine", 1, 5)
  put("bush", 1, 7, 1, 10)
  put("bush", 4, 18, 8, 18)
  put("bush", 16, 1, 20, 1)
  put("pine", 22, 2)
  put("pine", 22, 5)
  return { ...l, name: "Biuro z ogrodem" }
}
