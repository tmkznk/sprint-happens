import { adjacent, at, cellAt, footprint, rect, seats, xOf, yOf } from "../engine/grid"
import {
  doorways,
  edge,
  isBuilding,
  isDoor,
  isLand,
  isWall,
  mounting,
  plants,
  quad,
  yardOf,
  type Level,
  type Plant,
  type Point,
  type Yard,
} from "../engine/level"
import type { Cell } from "../engine/types"
import type { Brush, Edit, Loss, Tool } from "./model"
import { fixtureFits } from "./bathroom"

export type Landscape = Plant | "ashtray"
export type Surface = "building" | "grass" | "deck"
export const gardenTool = (t: Tool): t is Landscape => t === "ashtray" || plants.some((k) => k === t)
export const surfaceTool = (t: Tool): t is Surface => t === "building" || t === "grass" || t === "deck"
export const same = (a: Point | undefined, b: Point) => a?.x === b.x && a.y === b.y
export function gardenAt(l: Level, p: Point): Landscape | undefined {
  const { ashtray, plants } = yardOf(l)
  if (same(ashtray, p)) return "ashtray"
  return plants.find((v) => same(v, p))?.kind
}

export function gardenError(l: Level) {
  const { ashtray, plants } = yardOf(l)
  const occupied = new Set<Cell>()
  if (ashtray) {
    const t = l.tiles[ashtray.y]?.[ashtray.x]
    if (!isLand(t) || t.line || t.ground !== "deck") return "Popielniczka wymaga wolnego pola na tarasie."
    occupied.add(cellAt(ashtray))
  }
  for (const p of plants) {
    const t = l.tiles[p.y]?.[p.x]
    if (!isLand(t) || t.line) return "Wybierz teren na zewnątrz. Możesz wyznaczyć go narzędziem Trawnik."
    if (t.ground === "deck" && p.kind !== "planter")
      return "Na tarasie ustaw skrzynkę z kwiatami. Krzew i sosna wymagają trawnika."
    if (occupied.has(cellAt(p))) return "To miejsce na zewnątrz jest już zajęte."
    occupied.add(cellAt(p))
  }
  for (const d of doorways(l))
    if (d.exterior) {
      if (occupied.has(cellAt(d.front)) || occupied.has(cellAt(d.leaf)))
        return "Zostaw wolne miejsce na przejście i otwarcie drzwi."
    }
}

export function placeInGarden(l: Level, kind: Landscape, cells: Cell[], moving?: Point): Level {
  const yard = { ...yardOf(l) }
  if (kind === "ashtray") yard.ashtray = { x: xOf(cells[0]), y: yOf(cells[0]) }
  else {
    const targets = new Set(cells)
    yard.plants = yard.plants.filter((p) =>
      moving ? !same(p, moving) : !(p.kind === kind && targets.has(cellAt(p))),
    )
    for (const c of cells) yard.plants.push({ x: xOf(c), y: yOf(c), kind })
  }
  return { ...l, yard }
}
export function eraseFromGarden(l: Level, cells: Set<Cell>): Yard {
  const { plants, ashtray } = yardOf(l)
  return {
    plants: plants.filter((p) => !cells.has(cellAt(p))),
    ashtray: ashtray && cells.has(cellAt(ashtray)) ? undefined : ashtray,
  }
}

// Nie zostawiamy ściany bez żadnej posadzki ani dwóch brył
// stykających się wyłącznie jednym narożnikiem.
export function outlineError(l: Level, x: number, y: number) {
  const a = quad(l, x - 1, y - 1),
    b = quad(l, x, y - 1),
    c = quad(l, x, y),
    d = quad(l, x - 1, y)
  if ((!a && !b && !c && !d) || (a === c && b === d && a !== b))
    return "Zostaw szerszy fragment budynku. Ściany nie mogą łączyć się samym narożnikiem."
}

function autoAshtray(l: Level) {
  const doors = doorways(l).filter((d) => d.exterior)
  const busy = new Set([
    ...doors.flatMap((d) => [cellAt(d.front), cellAt(d.leaf)]),
    ...yardOf(l).plants.map(cellAt),
  ])
  const deck = new Set<Cell>()
  for (const [y, row] of l.tiles.entries())
    for (const [x, t] of row.entries())
      if (isLand(t) && t.ground === "deck" && !t.line && !busy.has(at(x, y))) deck.add(at(x, y))
  let best = -1,
    score = -Infinity
  for (const c of deck) {
    const around = adjacent(c)
    if (!around.some((n) => deck.has(n))) continue
    // Preferuj narożnik z dala od elewacji, tak aby środek pozostał wolny.
    const rank = around.reduce(
      (s, n) => s - Number(deck.has(n)) - 2 * Number(isBuilding(l.tiles[yOf(n)]?.[xOf(n)])),
      0,
    )
    if (rank >= score) {
      best = c
      score = rank
    }
  }
  if (best !== -1) return { x: xOf(best), y: yOf(best) }
}

export function keepItems(level: Level, removed: Loss[]) {
  if (level.fixtures) {
    level.fixtures = level.fixtures.filter((f) => {
      if (fixtureFits(level, f)) return true
      removed.push({ kind: f.kind, point: f })
      return false
    })
  }
  level.furniture = level.furniture.filter((f) => {
    if ([...footprint(f), ...seats(f)].every((c) => typeof level.tiles[yOf(c)]?.[xOf(c)] === "string"))
      return true
    removed.push({ kind: f.kind, point: { x: f.x, y: f.y } })
    return false
  })
  const { plants, ashtray } = yardOf(level)
  const yard: Yard = {
    plants: plants.filter((p) => {
      const t = level.tiles[p.y]?.[p.x]
      if (isLand(t) && !t.line && (t.ground === "grass" || p.kind === "planter")) return true
      removed.push({ kind: p.kind, point: p })
      return false
    }),
  }
  if (ashtray) {
    const t = level.tiles[ashtray.y]?.[ashtray.x]
    if (isLand(t) && !t.line && t.ground === "deck") yard.ashtray = ashtray
    else removed.push({ kind: "ashtray", point: ashtray })
  }
  level.yard = yard
}

// Przeciągnięcie zmienia przeznaczenie całego prostokąta. Obrys
// przeliczamy dopiero po zmianie ostatniego pola, również w zakrętach.
export function paintSurface(l: Level, brush: Brush, tool: Surface, from: Point, to: Point): Edit {
  const cells = rect([
    Math.min(from.x, to.x),
    Math.min(from.y, to.y),
    Math.abs(to.x - from.x) + 1,
    Math.abs(to.y - from.y) + 1,
  ])
  const level: Level = { ...l, tiles: l.tiles.map((row) => row.slice()) }
  const removed: Loss[] = []
  for (const c of cells) {
    const x = xOf(c),
      y = yOf(c),
      old = l.tiles[y][x]
    if (tool !== "building")
      level.tiles[y][x] = isLand(old) && old.line ? { ground: tool, line: old.line } : { ground: tool }
    else if (isLand(old)) level.tiles[y][x] = brush.floor
  }
  for (const [y, row] of level.tiles.entries())
    for (const [x, t] of row.entries()) {
      if (isLand(t)) continue
      const old = l.tiles[y][x]
      const draft = isLand(old) && old.line
      if (edge(level, x, y)) {
        if (!isWall(t)) row[x] = { wall: draft || brush.wall }
      } else if (draft) {
        removed.push({ kind: "facade", point: { x, y } })
      } else if (isWall(t) && edge(l, x, y)) {
        const neighbor = adjacent(at(x, y))
          .map((c) => l.tiles[yOf(c)]?.[xOf(c)])
          .find((v) => typeof v === "string")
        row[x] = neighbor ?? brush.floor
      }
    }
  for (const [y, row] of l.tiles.entries())
    for (const [x, t] of row.entries()) {
      if (!isWall(t) || !t.feature) continue
      const next = level.tiles[y][x]
      const axis = isWall(next) ? mounting(level, x, y) : undefined
      if (axis && (!isDoor(t.feature) || axis.exterior === edge(l, x, y))) continue
      if (isWall(next)) level.tiles[y][x] = { wall: next.wall }
      removed.push({ kind: t.feature, point: { x, y } })
    }
  keepItems(level, removed)
  // Taras można też układać po jednym polu. Dodajemy popielniczkę, gdy po raz
  // pierwszy jest na nią miejsce, bez odtwarzania usuniętej przy powiększaniu.
  if (tool === "deck" && !level.yard!.ashtray && !autoAshtray(l)) level.yard!.ashtray = autoAshtray(level)
  return { level, cells, removed, focus: to }
}

// Wypełnienie od brzegów działki. Przeciek po przekątnej oznacza,
// że w obrysie brakuje narożnika i nadal jest to otwarty szkic.
function surrounding(c: Cell) {
  const [right, down, left, up] = adjacent(c)
  return [right, down, left, up, down + 1, down - 1, up + 1, up - 1]
}
function outside(l: Level) {
  const reachable = new Set<Cell>()
  const visit = (x: number, y: number) => {
    const t = l.tiles[y]?.[x]
    if (isLand(t) && !t.line) reachable.add(at(x, y))
  }
  for (let x = 0; x < l.width; x++) {
    visit(x, 0)
    visit(x, l.depth - 1)
  }
  for (let y = 1; y < l.depth - 1; y++) {
    visit(0, y)
    visit(l.width - 1, y)
  }
  for (const c of reachable) for (const n of surrounding(c)) if (!reachable.has(n)) visit(xOf(n), yOf(n))
  return reachable
}

export function drawExterior(l: Level, brush: Brush, cells: Cell[], focus: Point): Edit {
  const level: Level = { ...l, tiles: l.tiles.map((row) => row.slice()) }
  const removed: Loss[] = []
  let added = false
  for (const c of cells) {
    const x = xOf(c),
      y = yOf(c),
      tile = l.tiles[y][x]
    if (isLand(tile)) {
      level.tiles[y][x] = { ...tile, line: brush.wall }
      if (!tile.line) added = true
    } else if (isWall(tile) && edge(l, x, y)) {
      level.tiles[y][x] = tile.gap ? { wall: brush.wall } : { ...tile, wall: brush.wall }
    } else return { level: l, cells, error: "W środku biura użyj ściany działowej. Obrys rysuj na zewnątrz." }
  }
  if (added) {
    const open = outside(level)
    const boundary = new Set<Cell>()
    // Wypełniamy wyłącznie nowo zamknięte pola. Wcześniejszy dziedziniec
    // lub taras wewnętrzny pozostaje na miejscu.
    for (const c of outside(l)) {
      const x = xOf(c),
        y = yOf(c),
        t = level.tiles[y][x]
      if (open.has(c) || !isLand(t) || t.line) continue
      if (t.ground === "deck") removed.push({ kind: "deck", point: { x, y } })
      level.tiles[y][x] = brush.floor
      for (const n of surrounding(c)) boundary.add(n)
    }
    for (const c of boundary) {
      const x = xOf(c),
        y = yOf(c),
        t = level.tiles[y]?.[x]
      if (isLand(t) && t.line) {
        if (t.ground === "deck") removed.push({ kind: "deck", point: { x, y } })
        level.tiles[y][x] = { wall: t.line }
      }
    }
    for (const c of boundary) {
      const x = xOf(c),
        y = yOf(c),
        t = level.tiles[y]?.[x]
      if (isWall(t) && t.gap && !edge(level, x, y)) level.tiles[y][x] = brush.floor
    }
    keepItems(level, removed)
  }
  return { level, cells, removed, focus }
}
