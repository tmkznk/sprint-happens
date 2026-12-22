import { B, furnitureSpec, offices } from "../data/balance"
import { doorways, isLand, yardOf, type Level } from "./level"
import type { Cell, Chapter, Employee, Furniture, Game, Placement, Refusal, Rotation } from "./types"

import { stride, at, xOf, yOf, adjacent, distance, rect, cellAt } from "./cells"
import { access, bathroomLayout, type Bathroom, type BathroomLayout } from "./bathrooms"
export { at, xOf, yOf, adjacent, distance, direction, rect, cellAt } from "./cells"

// Wejście otwiera się na zewnątrz, gabinet i łazienka do środka. W kuchni
// i sali spotkań skrzydło wychodzi na korytarz, z dala od mebli.
export function doorSwing(cell: Cell, index: number, bathroom = false) {
  const side = index === 1 || bathroom ? -1 : 1
  const front = cell + (index === 0 ? -1 : side * stride)
  const leaf = front + (index === 0 ? -stride : side)
  return { side, front, leaf }
}
export interface Grid extends BathroomLayout {
  floor: Set<Cell>
  doors: Cell[]
  swings: Set<Cell>
  entry: Cell
  outdoor: Set<Cell>
  smoke: Cell[]
  walk: Set<Cell>
  reachable: Set<Cell>
  lanes: Set<Cell>
  objects: Map<Cell, number>
  seats: Map<Cell, number>
  chairs: Set<Cell>
  neighbors: Map<Cell, Cell[]>
}
const base = offices.map((o) => {
  const floor = new Set(o.rooms.flatMap(rect))
  const doors = o.doors.map(([x, y]) => at(x, y))
  const outdoor = new Set(o.outdoor.flatMap(rect))
  if ("ashtray" in o) outdoor.delete(at(o.ashtray[0], o.ashtray[1]))
  const swings = new Set(doors.map((cell, i) => doorSwing(cell, i, i > 0 && i === doors.length - 1).leaf))
  const layout = bathroomLayout(floor, doors, swings, "fixtures" in o ? o.fixtures : [])
  return { floor, doors, swings, entry: doors[0], outdoor, smoke: o.smoke.flatMap(rect), ...layout }
})

function levelBase(level: Level) {
  const floor = new Set<Cell>()
  const outdoor = new Set<Cell>()
  const deck = new Set<Cell>()
  level.tiles.forEach((row, y) =>
    row.forEach((tile, x) => {
      if (typeof tile === "string") floor.add(at(x, y))
      if (isLand(tile) && !tile.line) {
        outdoor.add(at(x, y))
        if (tile.ground === "deck") deck.add(at(x, y))
      }
    }),
  )
  const openings = doorways(level)
  const entrance = openings.find((d) => d.entry)
  const { ashtray, plants } = yardOf(level)
  for (const p of plants) outdoor.delete(cellAt(p))
  if (ashtray) outdoor.delete(cellAt(ashtray))
  const hinges = new Set(openings.flatMap((d) => [cellAt(d.front), cellAt(d.leaf)]))
  const smoke = ashtray
    ? adjacent(cellAt(ashtray)).filter((c) => deck.has(c) && outdoor.has(c) && !hinges.has(c))
    : []
  const doors = openings.map(cellAt)
  const swings = new Set(openings.map((d) => cellAt(d.leaf)))
  return {
    floor,
    doors,
    ...bathroomLayout(floor, doors, hinges, level.fixtures ?? []),
    outdoor,
    smoke,
    swings,
    entry: entrance ? cellAt(entrance) : -1,
  }
}
export const dimensions = (f: Pick<Furniture, "rotation" | "kind">) => {
  const { w, h } = furnitureSpec[f.kind]
  return f.rotation % 180 ? { w: h, h: w } : { w, h }
}
export const footprint = (f: Furniture) => {
  const { w, h } = dimensions(f)
  return rect([f.x, f.y, w, h])
}
function rotatePoint(f: Furniture, [x, y]: readonly number[]) {
  const { w, h } = furnitureSpec[f.kind]
  switch (f.rotation) {
    case 0:
      return at(f.x + x, f.y + y)
    case 90:
      return at(f.x + h - 1 - y, f.y + x)
    case 180:
      return at(f.x + w - 1 - x, f.y + h - 1 - y)
    case 270:
      return at(f.x + y, f.y + w - 1 - x)
  }
}
export const seats = (f: Furniture) => furnitureSpec[f.kind].use.map((p) => rotatePoint(f, p))
const hasChairs = (f: Furniture) => f.kind === "desk" || f.kind === "table"

/** Kierunek przy meblu zależy od miejsca, także gdy pracownik już na nim
 * stał w chwili wydania polecenia i nie zrobił ostatniego kroku. */
export function facingAt(f: Furniture, cell: Cell): Rotation {
  if (f.kind !== "table") return ((f.rotation + 180) % 360) as Rotation
  const { w } = dimensions(f)
  if (xOf(cell) < f.x) return 270
  if (xOf(cell) >= f.x + w) return 90
  return yOf(cell) < f.y ? 0 : 180
}
export const standing = (f: Furniture) =>
  f.kind === "table" ? furnitureSpec.table.stand.map((p) => rotatePoint(f, p)) : []
export const makeFurniture = (chapter: Chapter): Furniture[] =>
  offices[chapter].initial.map(([kind, x, y, rotation], i) => ({ id: i + 1, kind, x, y, rotation }))

function build(layout: (typeof base)[number], items: Furniture[]): Grid {
  const walk = new Set([...layout.floor, ...layout.doors, ...layout.outdoor])
  for (const c of layout.fixtures.keys()) walk.delete(c)
  const objects = new Map<Cell, number>(),
    use = new Map<Cell, number>(),
    chairs = new Set<Cell>()
  for (const f of items) {
    for (const c of footprint(f)) {
      walk.delete(c)
      objects.set(c, f.id)
    }
    for (const c of seats(f)) {
      use.set(c, f.id)
      if (hasChairs(f)) chairs.add(c)
    }
  }
  const neighbors = new Map<Cell, Cell[]>()
  for (const cell of walk)
    neighbors.set(
      cell,
      // Nawet przy zmianie stanowiska najpierw trzeba wyjść na podłogę.
      adjacent(cell).filter((c) => walk.has(c) && !(chairs.has(cell) && chairs.has(c))),
    )
  const map = {
    ...layout,
    walk,
    objects,
    seats: use,
    chairs,
    neighbors,
    lanes: new Set<Cell>(),
    reachable: new Set<Cell>(),
  }
  map.reachable = flood(map, map.entry)
  // Po zajęciu wszystkich stanowisk korytarze nadal mają łączyć drzwi
  // i co najmniej jednego sąsiada każdego miejsca korzystania.
  map.lanes = flood(map, map.entry, new Set(use.keys()))
  return map
}
// Każdy projekt ma własną pamięć podręczną, nawet gdy edycja ściany zachowała listę mebli.
const maps = base.map(() => new WeakMap<Furniture[], Grid>())
const custom = new WeakMap<
  Level,
  { layout: ReturnType<typeof levelBase>; cache: WeakMap<Furniture[], Grid> }
>()
export function grid(g: Pick<Game, "furniture" | "chapter" | "level">) {
  let plan = g.level && custom.get(g.level)
  if (g.level && !plan) {
    plan = { layout: levelBase(g.level), cache: new WeakMap() }
    custom.set(g.level, plan)
  }
  const cache = plan?.cache ?? maps[g.chapter]
  const found = cache.get(g.furniture)
  if (found) return found
  const result = build(plan?.layout ?? base[g.chapter], g.furniture)
  cache.set(g.furniture, result)
  return result
}
export const placed = (g: Game, p: Placement): Furniture => ({
  id: p.move ?? p.storage ?? g.nextFurniture,
  kind: p.kind,
  x: p.x,
  y: p.y,
  rotation: p.rotation,
})
export function occupied(staff: Employee[]) {
  const cells = new Map<Cell, Employee>()
  for (const e of staff) {
    if (e.cell !== null) cells.set(e.cell, e)
    if (e.next !== null) cells.set(e.next, e)
  }
  return cells
}
export function flood(map: Grid, from: Cell, skip: Set<Cell> = new Set()) {
  const result = new Set<Cell>()
  if (!map.walk.has(from) || skip.has(from)) return result
  result.add(from)
  for (const c of result) {
    // Fotel jest końcem drogi, a nie skrótem przez stanowisko.
    if (c !== from && map.chairs.has(c)) continue
    for (const d of map.neighbors.get(c)!) if (!skip.has(d)) result.add(d)
  }
  return result
}
/** Wolno czekać na zajmowanym już fotelu, np. w kolejce po kawę.
 * Nowa trasa do fotela wymaga polecenia skorzystania z tego stanowiska. */
export function blockedTarget(map: Grid, e: Employee) {
  const c = e.target
  if (c === null) return false
  return (
    !map.reachable.has(c) ||
    (map.chairs.has(c) && map.seats.get(c) !== e.item && c !== e.cell && c !== e.next)
  )
}

// Sprawdzamy mały objazd wokół każdego nowego miejsca. Sąsiednie pola
// korytarza muszą pozostać połączone, a krzesła i reszta kolejki mieć wyjście.
// Inaczej następna osoba czeka na swoją kolej tam, gdzie jest, np. przy biurku.
export function canStand(map: Grid, used: ReadonlySet<Cell | null>, c: Cell) {
  const open = (n: Cell) => n !== c && map.lanes.has(n) && !used.has(n)
  const around = adjacent(c)
  const lanes = around.filter(open)
  if (!lanes.length || around.some((n) => (used.has(n) || map.seats.has(n)) && !adjacent(n).some(open)))
    return false
  const seen = new Set([lanes[0]])
  for (const n of seen) {
    for (const p of adjacent(n)) if (open(p) && distance(c, p) <= 2) seen.add(p)
  }
  return lanes.every((n) => seen.has(n))
}

export const blockedDoor = (map: Grid, c: Cell) =>
  !map.lanes.has(c) || adjacent(c).some((n) => map.floor.has(n) && !map.lanes.has(n))
export const blockedSeat = (map: Grid, c: Cell) =>
  !map.floor.has(c) || !map.walk.has(c) || !adjacent(c).some((n) => map.lanes.has(n))

export function bathroomOpen(map: Grid, b: Bathroom) {
  return (
    map.lanes.has(b.door) &&
    map.lanes.has(b.outside) &&
    map.lanes.has(b.wc) &&
    (b.basin === undefined || map.lanes.has(b.basin))
  )
}

// Roślina nie wymaga stanowiska ani nie przyciąga innych osób do zajętej łazienki.
function reservedForBathroom(map: Grid, f: Furniture, cell: Cell) {
  return map.fixtures.has(cell) || (map.privateArea.has(cell) && (f.kind !== "plant" || map.swings.has(cell)))
}

function clearAccess(map: Grid, staff: Employee[], accessible = map.reachable, oldOffice = false) {
  // Traktujemy wszystkie obowiązkowe miejsca jako jednocześnie zajęte.
  const path = map.lanes
  if (map.doors.some((c) => !path.has(c) && !(oldOffice && map.privateArea.has(c)))) return false
  if (!oldOffice) {
    if (map.bathrooms.some((b) => !bathroomOpen(map, b))) return false
    for (const f of map.fixtures.values()) if (!path.has(access(f))) return false
  }
  for (const seat of map.seats.keys()) {
    if (blockedSeat(map, seat)) return false
  }
  return staff.every(
    (e) => (e.cell === null || accessible.has(e.cell)) && (e.next === null || accessible.has(e.next)),
  )
}
export function layoutValid(chapter: Chapter, items: Furniture[], staff: Employee[], legacy = false) {
  const map = grid({ chapter, furniture: items })
  const accessible = legacy ? flood({ ...map, chairs: new Set() }, map.entry) : map.reachable
  // W starszym zapisie meble mogły szczelnie wypełniać ostatnią kolumnę.
  // Zachowaj ich położenie. WC ruszy po udrożnieniu przejścia przez gracza.
  const oldOffice =
    legacy &&
    chapter > 0 &&
    items.every((f) => [...footprint(f), ...seats(f)].every((c) => xOf(c) < map.bathrooms[0].toilet.x - 1))
  return (
    items.every(
      (f) =>
        footprint(f).every(
          (c) => map.floor.has(c) && !reservedForBathroom(map, f, c) && map.objects.get(c) === f.id,
        ) && seats(f).every((c) => !reservedForBathroom(map, f, c) && map.seats.get(c) === f.id),
    ) && clearAccess(map, staff, accessible, oldOffice)
  )
}
export function placementError(g: Game, p: Placement): Refusal | undefined {
  if (![0, 90, 180, 270].includes(p.rotation)) return "invalidRotation"
  if (!Object.hasOwn(furnitureSpec, p.kind) || (p.kind === "table" && g.chapter !== 2)) return "notAvailable"
  if (p.move !== undefined && !g.furniture.some((f) => f.id === p.move && f.kind === p.kind))
    return "unknownFurniture"
  if (
    p.storage !== undefined &&
    (p.move !== undefined || !g.storage.some((f) => f.id === p.storage && f.kind === p.kind))
  )
    return "notInStorage"
  if (p.move === undefined && p.storage === undefined) {
    if (g.cash < 0) return "inDebt"
    if (g.cash < furnitureSpec[p.kind].price) return "insufficientFunds"
  }
  const [w, h] = g.level ? [g.level.width, g.level.depth] : offices[g.chapter].size
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y) || p.x < 0 || p.y < 0 || p.x >= w || p.y >= h)
    return "outOfFloor"
  const f = placed(g, p),
    map = grid(g),
    area = footprint(f)
  if (area.some((c) => !map.floor.has(c))) return "outOfFloor"
  if ([...area, ...seats(f)].some((c) => reservedForBathroom(map, f, c))) return "blocksAccess"
  if (g.level && [...area, ...seats(f)].some((c) => map.swings.has(c))) return "blocksAccess"
  if (
    [...area, ...seats(f)].some((c) =>
      [map.objects.get(c), map.seats.get(c)].some((id) => id !== undefined && id !== p.move),
    )
  )
    return "collision"
  const busy = occupied(g.staff)
  if (area.some((c) => busy.has(c))) return "occupiedByPerson"
  if (hasChairs(f) && seats(f).some((c) => busy.has(c) && map.seats.get(c) !== f.id))
    return "occupiedByPerson"
  const next = grid({
    chapter: g.chapter,
    level: g.level,
    furniture: [...g.furniture.filter((v) => v.id !== p.move), f],
  })
  if (g.level && next.doors.some((c) => blockedDoor(next, c))) return "blocksAccess"
  if (!clearAccess(next, g.staff)) return "blocksAccess"
}
export const resale = (f: Furniture) => Math.round((furnitureSpec[f.kind].price * B.resale) / 100)

type Choice = Omit<Placement, "x" | "y" | "rotation">

/** Szybki wybór na podłodze zachowuje pole wskazane przez gracza.
 * Jeśli żadna orientacja tu nie pasuje, pozostaje czerwony podgląd z powodem. */
export function placementAt(g: Game, choice: Choice, cell: Cell): Placement {
  const variants: Placement[] = []
  for (const rotation of [0, 90, 180, 270] as const) {
    const { w, h } = dimensions({ ...choice, rotation })
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++)
        variants.push({
          ...choice,
          rotation,
          x: xOf(cell) - i,
          y: yOf(cell) - j,
        })
  }
  const score = (p: Placement) => {
    const { w, h } = dimensions(p)
    return Math.abs(xOf(cell) - p.x - (w - 1) / 2) + Math.abs(yOf(cell) - p.y - (h - 1) / 2)
  }
  variants.sort((a, b) => score(a) - score(b))
  return variants.find((p) => !placementError(g, p)) ?? variants[0]
}

export function findPlacement(g: Game, choice: Choice): Placement {
  const initial = g.furniture.find((f) => f.id === choice.move)
  if (initial) return { ...choice, x: initial.x, y: initial.y, rotation: initial.rotation }
  const office = offices[g.chapter]
  const room = g.level
    ? [1, 1, g.level.width - 2, g.level.depth - 2]
    : choice.kind === "table" && g.chapter === 2
      ? offices[2].rooms[2]
      : g.chapter && (choice.kind === "coffee" || choice.kind === "couch")
        ? office.rooms.at(-2)!
        : office.rooms[0]
  if (
    g.chapter === 0 &&
    choice.kind === "desk" &&
    g.furniture.filter((f) => f.kind === "desk").length === 1
  ) {
    // Drugi narożnik garażu, po przekątnej od stanowiska Janusza.
    const [x, y, width, height] = room
    const { w, h } = furnitureSpec.desk
    const corner: Placement = { ...choice, x: x + width - w, y: y + height - h, rotation: 180 }
    if (!placementError(g, corner)) return corner
  }
  const center = at(room[0] + Math.floor(room[2] / 2), room[1] + Math.floor(room[3] / 2))
  const options = [...grid(g).floor].sort((a, b) => distance(a, center) - distance(b, center))
  const fallback: Placement = { ...choice, x: xOf(center) - 1, y: yOf(center), rotation: 0 }
  if (["inDebt", "insufficientFunds", "notAvailable"].includes(placementError(g, fallback) ?? ""))
    return fallback
  // Najpierw szukaj we właściwym pokoju we wszystkich orientacjach.
  const inside = new Set(rect(room))
  for (const local of [true, false])
    for (const rotation of [0, 90, 180, 270] as const)
      for (const cell of options) {
        if (inside.has(cell) !== local) continue
        const p = { ...choice, x: xOf(cell), y: yOf(cell), rotation }
        if (!placementError(g, p)) return p
      }
  return fallback
}
