import { B } from "../data/balance"
import { awaitingBathroom, inBathroom, type Bathroom } from "./bathrooms"
import { stride } from "./cells"
import { adjacent, bathroomOpen, canStand, cellAt, direction, distance, flood, grid, type Grid } from "./grid"
import { aim, home } from "./motion"
import type { Cell, Employee, Game, Visit } from "./types"
import { clamp, DAY, E, ready, ticks } from "./util"

const wc = B.bathroom

// Plan nie pobiera liczb z generatora losującego projekty i błędy. Przy
// zatrudnieniu w środku dnia nie nadrabiamy wizyt z wcześniejszych godzin.
export function bathroomTime(id: number, day: number) {
  return ticks(wc.first + ((id * 97 + day * 127) % wc.spread))
}

function nextVisit(g: Game, e: Employee, from: number) {
  if (g.outbreak)
    return Math.min(DAY, from + ticks(wc.outbreakInterval + ((e.id * 17 + g.day) % wc.outbreakSpread)))
  const due = bathroomTime(e.id, g.day)
  return due >= from ? due : DAY
}

export function startOutbreak(g: Game) {
  g.outbreak = true
  for (const [i, e] of g.staff.entries()) {
    // Pierwsza fala rusza w ciągu kilku sekund, później każdy ma własny rytm.
    if (!inBathroom(e) && !awaitingBathroom(e)) e.nextBathroom = Math.min(DAY, g.tick + ticks(i % 6))
  }
}

function occupied(room: Bathroom, e: Employee) {
  const inside = (c: Cell | null) => c !== null && (c === room.door || room.cells.has(c))
  return inside(e.target) || inside(e.cell) || inside(e.next)
}

export function occupant(g: Game, room: Bathroom) {
  return g.staff.find((e) => occupied(room, e))
}

// Kto pierwszy, ten pierwszy. Miejsca do czekania wyznaczamy na korytarzu,
// wzdłuż ściany, z wolnym progiem i zapasem na skrzydło drzwi.
const queues = new WeakMap<Grid, Map<Bathroom, Cell[]>>()

function lineFor(map: Grid, room: Bathroom, used: Set<Cell>) {
  const queue: Cell[] = []
  const free = (c: Cell) =>
    map.lanes.has(c) &&
    map.floor.has(c) &&
    !map.privateArea.has(c) &&
    !map.swings.has(c) &&
    !used.has(c) &&
    !map.doors.some((d) => distance(c, d) <= 1)
  const take = (c: Cell) => {
    if (!free(c) || !canStand(map, used, c)) return
    used.add(c)
    queue.push(c)
  }
  const tangent = Math.abs(room.door - room.outside) === 1 ? stride : 1
  const side = (step: number) => {
    const row: Cell[] = []
    for (let c = room.outside + step; free(c); c += step) row.push(c)
    return row
  }
  const left = side(-tangent),
    right = side(tangent)
  for (const c of (left.length >= right.length ? left : right).slice(0, 5)) take(c)
  const seen = new Map([[room.outside, 0]])
  for (const [c, d] of seen) {
    if (queue.length >= 5) break
    take(c)
    if (d === 5) continue
    for (const n of adjacent(c))
      if (!seen.has(n) && map.lanes.has(n) && !map.privateArea.has(n) && !map.outdoor.has(n))
        seen.set(n, d + 1)
  }
  return queue
}

export function waitingCells(map: Grid) {
  let cache = queues.get(map)
  if (!cache) {
    const used = new Set<Cell>()
    cache = new Map(map.bathrooms.map((b) => [b, lineFor(map, b, used)]))
    queues.set(map, cache)
  }
  return cache
}

function serve(g: Game, map: Grid, waiting: Employee[]) {
  waiting.sort((a, b) => a.queue!.index - b.queue!.index)
  const reserved = new Set(g.staff.filter((e) => !awaitingBathroom(e)).map((e) => e.target))
  const held = new Map(waiting.map((e) => [e.target, e]))
  const available = map.bathrooms.filter((b) => bathroomOpen(map, b) && !occupant(g, b))
  // Po zwolnieniu progu poprzednia osoba może jeszcze wychodzić
  // wąskim korytarzem. Nie wysyłajmy następnej prosto na nią.
  const moving = new Set<Cell>()
  for (const a of g.staff) {
    if (awaitingBathroom(a) || ready(a) || a.cell === null) continue
    moving.add(a.cell)
    if (a.next !== null) moving.add(a.next)
  }
  const routes = new Map(available.map((r) => [r, moving.size ? flood(map, r.wc, moving) : map.reachable]))
  const ordered = (e: Employee, rooms: Bathroom[]) =>
    [...rooms].sort((a, b) => distance(e.cell!, a.door) - distance(e.cell!, b.door))
  for (const e of waiting) {
    const { kind } = e.queue!
    if (kind !== "pee" && kind !== "poop") continue
    const room = ordered(e, available).find((r) => routes.get(r)!.has(e.cell!))
    if (room) {
      available.splice(available.indexOf(room), 1)
      held.delete(e.target)
      aim(e, kind, room.wc)
      continue
    }
    // Pierwszeństwo zachowuje najstarsze zgłoszenie.
    available.length = 0
    const nearest = ordered(e, map.bathrooms)
    const line = nearest.flatMap((r) => waitingCells(map).get(r)!)
    const own = e.target !== null && line.includes(e.target) && !reserved.has(e.target) ? e.target : null
    // Kolejka przesuwa się o jedno pole. Nie wysyłamy ludzi z jednej
    // strony wąskiego przejścia na drugą tylko dlatego, że ktoś wszedł.
    const target = line.find(
      (c) =>
        !reserved.has(c) && (!held.has(c) || held.get(c) === e) && (own === null || distance(own, c) <= 1),
    )
    if (target === undefined) continue
    held.delete(e.target)
    reserved.add(target)
    if (e.target !== target) {
      e.target = target
      e.wait = 0
      e.pathError = null
    }
    if (ready(e)) {
      const door = nearest[0].door
      const step = adjacent(target).find((c) => distance(c, door) < distance(target, door))
      if (step !== undefined) e.facing = direction(target, step)
    }
  }
}

function visit(g: Game, e: Employee, map: Grid) {
  const kind = e.activity
  if (kind !== "pee" && kind !== "poop" && kind !== "wash") return
  const room = map.bathrooms.find((r) => r.cells.has(e.cell!))
  if (!room || (kind === "wash" && !room.sink)) {
    home(g, e)
    return
  }
  const fixture = kind === "wash" ? room.sink! : room.toilet
  // Na desce pracownik siedzi plecami do spłuczki. Zachowuje ten
  // kierunek przy wstawaniu, zanim wykona pierwszy krok do umywalki.
  e.facing = kind === "wash" ? direction(e.cell!, cellAt(fixture)) : fixture.rotation
  if (++e.elapsed < ticks(wc[kind])) return
  if (kind !== "wash" && room.basin !== undefined) {
    aim(e, "wash", room.basin)
    return
  }
  // Zwykła przerwa daje chwilę wytchnienia. Pilne wyjścia w czasie
  // choroby nie zastępują odpoczynku, nawet przy częstych wizytach.
  if (!g.outbreak) e.energy = clamp(e.energy + wc.energy * E, B.cap * E)
  e.nextBathroom = g.outbreak ? nextVisit(g, e, g.tick + 1) : DAY
  home(g, e)
}

export function bathroomBreaks(g: Game) {
  if (!g.chapter || !g.staff.length) return
  const map = grid(g)
  if (!map.bathrooms.some((b) => bathroomOpen(map, b))) return
  const waiting: Employee[] = []
  for (const e of g.staff) {
    if (e.cell === null) continue
    if (inBathroom(e)) {
      if (ready(e)) visit(g, e, map)
      continue
    }
    if (awaitingBathroom(e)) {
      waiting.push(e)
      continue
    }
    e.nextBathroom ??= nextVisit(g, e, g.tick)
    if (e.nextBathroom > g.tick || e.queue || !ready(e) || e.activity === "meeting") continue
    if (e.activity === "couch" || e.activity === "coffee" || e.activity === "smoke") continue
    // Na co dzień pracownik może dokończyć pracę przy biurku, aż zwolni
    // się toaleta. Podczas jelitówki od razu idzie czekać pod drzwiami.
    if (!g.outbreak && !map.bathrooms.some((b) => bathroomOpen(map, b) && !occupant(g, b))) continue
    const kind: Visit = g.outbreak || (e.id + g.day) % 3 === 1 ? "poop" : "pee"
    aim(e, "wcQueue", e.cell)
    e.queue = { kind, index: g.nextQueue++, item: null, manual: false }
    waiting.push(e)
  }
  if (waiting.length) serve(g, map, waiting)
}
