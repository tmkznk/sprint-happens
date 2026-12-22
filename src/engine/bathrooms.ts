import { adjacent, cellAt, stride, xOf, yOf } from "./cells"
import { solid, wallAxis, type Fixture, type Level } from "./level"
import type { Cell, Employee, Visit } from "./types"

export interface Bathroom {
  cells: Set<Cell>
  door: Cell
  outside: Cell
  toilet: Fixture
  sink?: Fixture
  wc: Cell
  basin?: Cell
}
export interface BathroomLayout {
  fixtures: Map<Cell, Fixture>
  bathrooms: Bathroom[]
  privateArea: Set<Cell>
  bathroomIssues: { message: string; cells: Cell[] }[]
}

export const inBathroom = (e: Employee): e is Employee & { activity: Visit | "wash" } =>
  e.activity === "pee" || e.activity === "poop" || e.activity === "wash"
export const awaitingBathroom = (e: Employee) => e.queue?.kind === "pee" || e.queue?.kind === "poop"

export function access(f: Fixture) {
  return cellAt(f) + [stride, -1, -stride, 1][f.rotation / 90]
}

// Lustro potrzebuje odcinka ściany, tak samo jak zegar lub plakat.
export function sinkWall(level: Level, f: Fixture) {
  const back = 2 * cellAt(f) - access(f)
  const x = xOf(back),
    y = yOf(back)
  const tile = level.tiles[y]?.[x]
  if (!solid(tile) || tile.feature) return
  const axis = wallAxis(level, x, y)
  if (axis) return { face: axis.face, material: tile.wall }
}

export function connectedFloor(floor: Set<Cell>, start: Cell) {
  const room = new Set<Cell>()
  if (floor.has(start)) room.add(start)
  for (const c of room) for (const n of adjacent(c)) if (floor.has(n)) room.add(n)
  return room
}

// Funkcja pokoju wynika z jego wyposażenia. Po przesunięciu ściany lub drzwi
// granice łazienki i dojście od strony korytarza wyznaczamy z tej samej siatki.
export function bathroomLayout(
  floor: Set<Cell>,
  doors: Cell[],
  swings: Set<Cell>,
  pieces: readonly Fixture[],
): BathroomLayout {
  const bathrooms: Bathroom[] = []
  const fixtures = new Map(pieces.map((f) => [cellAt(f), f]))
  const privateArea = new Set<Cell>()
  const bathroomIssues: BathroomLayout["bathroomIssues"] = []
  const done = new Set<Cell>()
  const thresholds = new Set(doors)
  for (const c of fixtures.keys()) {
    if (done.has(c)) continue
    const cells = connectedFloor(floor, c)
    const parts: Fixture[] = []
    const entries = new Set<Cell>()
    for (const n of cells) {
      done.add(n)
      const part = fixtures.get(n)
      if (part) parts.push(part)
      for (const d of adjacent(n)) if (thresholds.has(d)) entries.add(d)
    }
    const warn = (message: string) => bathroomIssues.push({ message, cells: parts.map(cellAt) })
    const toilet = parts.find((p) => p.kind === "toilet")
    const sink = parts.find((p) => p.kind === "sink")
    if (!toilet) continue
    if (parts.filter((f) => f.kind === "toilet").length > 1) {
      warn("Wydziel osobny pokój z drzwiami dla każdej toalety.")
      continue
    }
    const [door] = entries
    const outside = door && adjacent(door).find((n) => floor.has(n) && !cells.has(n))
    if (entries.size !== 1 || !outside) {
      warn("Wydziel łazienkę ścianami i zostaw jedne drzwi do pozostałej części biura.")
      continue
    }
    const wc = access(toilet),
      basin = sink ? access(sink) : undefined
    if (wc === basin || parts.map(access).some((n) => !cells.has(n) || fixtures.has(n) || swings.has(n))) {
      warn("Zostaw wolne pole przed każdym urządzeniem, poza zasięgiem drzwi.")
      continue
    }
    bathrooms.push({ cells, door, outside, toilet, sink, wc, basin })
    for (const n of cells) privateArea.add(n)
    privateArea.add(door)
  }
  return { bathrooms, fixtures, privateArea, bathroomIssues }
}
