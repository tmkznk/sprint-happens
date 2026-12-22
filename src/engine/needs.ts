import { B } from "../data/balance"
import { people } from "../data/copy"
import { distance, grid, seats } from "./grid"
import { inBathroom } from "./bathrooms"
import { bathroomBreaks } from "./toilet"
import { aim, home } from "./motion"
import { changeDesk } from "./staff"
import type { Cell, Command, Employee, Game, QueueEntry, Refusal } from "./types"
import { clamp, DAY, E, ready, ticks } from "./util"

type Rest = "coffee" | "couch"
type Spot = { cell: Cell; item: number | null; kind: Rest | "smoke" }
const ec = B.energy

export function smokeTimes(id: number) {
  const count = people[id].smokes
  // Stała kolejność dla konkretnej osoby, także po zmianie rozdziału i zapisu.
  const shift = (((id * 37) % 101) / 50 - 1) * ec.smokeOffset
  return Array.from({ length: count }, (_, i) => Math.round((DAY * (i + 0.5 + shift)) / count))
}
const times = people.map((p) => smokeTimes(p.id))
function spots(g: Game, kind: Spot["kind"], item: number | null = null): Spot[] {
  if (kind === "smoke") return grid(g).smoke.map((cell) => ({ cell, kind, item: null }))
  if (kind === "coffee" && g.broken) return []
  return g.furniture
    .filter((f) => f.kind === kind && (item === null || f.id === item))
    .flatMap((f) => seats(f).map((cell) => ({ cell, kind, item: f.id })))
}
function free(g: Game, e: Employee, places: Spot[]) {
  const available = places.filter(
    (p) => !g.staff.some((a) => a !== e && (a.target === p.cell || a.cell === p.cell || a.next === p.cell)),
  )
  return available.sort((a, b) => distance(e.cell!, a.cell) - distance(e.cell!, b.cell))[0]
}
function reserve(e: Employee, p: Spot, manual: boolean) {
  aim(e, p.kind, p.cell, p.item)
  e.orderedRest = manual
  if (p.kind === "smoke") e.smokeDue = false
}
function line(g: Game, e: Employee, kind: QueueEntry["kind"], item: number | null = null, manual = false) {
  e.queue = { kind, item, index: g.nextQueue++, manual }
}
function serve(g: Game) {
  const waiting = g.staff.filter((a) => a.queue).sort((a, b) => a.queue!.index - b.queue!.index)
  for (const a of waiting) {
    const { kind, item, manual } = a.queue!
    if (kind === "pee" || kind === "poop") continue
    const places = kind === "any" ? [...spots(g, "coffee"), ...spots(g, "couch")] : spots(g, kind, item)
    if (!places.length) {
      home(g, a)
      continue
    }
    const slot = free(g, a, places)
    if (slot) reserve(a, slot, manual)
  }
}
function decide(g: Game, e: Employee) {
  const energy = e.energy
  // Nie zaczynaj kolejnej przerwy tuż przed pilnym wyjściem do WC.
  if (g.outbreak && e.nextBathroom !== undefined && e.nextBathroom <= g.tick + ticks(5)) return
  if (e.crunch && energy > ec.exhausted * E) return
  if (energy <= ec.light * E) {
    const coffee = spots(g, "coffee")
    const waiting = g.staff.some((a) => a.queue && (a.queue.kind === "coffee" || a.queue.kind === "any"))
    const coffeeSlot = free(g, e, coffee)
    if (energy <= ec.tired * E) {
      const couch = spots(g, "couch")
      const sofaSlot = free(g, e, couch)
      if (energy <= ec.exhausted * E && sofaSlot) return reserve(e, sofaSlot, false)
      if (coffeeSlot) return reserve(e, coffeeSlot, false)
      if (energy > ec.exhausted * E && !waiting && coffee.length) return line(g, e, "coffee")
      if (sofaSlot) return reserve(e, sofaSlot, false)
      if (coffee.length || couch.length) return line(g, e, "any")
    } else if (!waiting && coffeeSlot) return reserve(e, coffeeSlot, false)
  }
  if (e.smokeDue && g.chapter !== 0) {
    const s = free(g, e, spots(g, "smoke"))
    if (s) reserve(e, s, false)
    else line(g, e, "smoke")
  }
}

function rest(g: Game, e: Employee) {
  if (e.activity === "smoke") {
    if (++e.elapsed >= ticks(ec.smokeTime)) home(g, e)
    return
  }
  e.crunch = false
  e.elapsed++
  const coffee = e.activity === "coffee"
  const gain = coffee ? (E * ec.coffeeGain) / ticks(ec.coffeeTime) : (E * ec.couchGain) / ticks(1)
  e.energy = clamp(e.energy + gain, B.cap * E)
  const enough = e.energy >= ec.couchEnd * E && (!e.orderedRest || e.elapsed >= ticks(ec.orderedMin))
  if (coffee ? e.elapsed >= ticks(ec.coffeeTime) : enough || e.elapsed >= ticks(ec.couchMax)) home(g, e)
}

export function needs(g: Game) {
  bathroomBreaks(g)
  serve(g)
  for (const e of g.staff) {
    while (times[e.id][e.nextSmoke] <= g.tick && g.chapter !== 0 && grid(g).smoke.length) {
      e.nextSmoke++
      e.smokeDue = true
    }
    if (!ready(e) || e.queue || e.activity === "meeting" || inBathroom(e)) continue
    if (e.activity === "coffee" || e.activity === "couch" || e.activity === "smoke") rest(g, e)
    else decide(g, e)
  }
}

export function interruptBreaks(g: Game, id: number | null) {
  for (const e of g.staff) {
    const active =
      id === null
        ? e.activity === "coffee"
        : e.item === id && (e.activity === "coffee" || e.activity === "couch")
    const queued = e.queue && (id === null ? e.queue.kind === "coffee" : e.queue.item === id)
    if (active || queued) home(g, e)
  }
}
export function order(
  g: Game,
  e: Employee,
  target: Extract<Command, { type: "order" }>["target"],
): Refusal | undefined {
  if (e.cell === null) return "employeeAway"
  if (inBathroom(e)) return "bathroomBusy"
  const map = grid(g)
  if ("cell" in target) {
    if (
      !map.reachable.has(target.cell) ||
      map.privateArea.has(target.cell) ||
      map.chairs.has(target.cell) ||
      g.staff.some(
        (a) => a !== e && (a.cell === target.cell || a.next === target.cell || a.target === target.cell),
      )
    )
      return "unreachableTarget"
    aim(e, "floor", target.cell)
  } else {
    const f = g.furniture.find((f) => f.id === target.item)
    if (!f) return "unknownFurniture"
    if (f.kind === "desk") {
      const error = changeDesk(g, e, f.id)
      if (error) return error
      home(g, e)
    } else if (f.kind === "coffee" || f.kind === "couch") {
      if (f.kind === "coffee" && g.broken) return "coffeeBroken"
      aim(e, "idle", e.next ?? e.cell)
      const place = free(g, e, spots(g, f.kind, f.id))
      if (
        place &&
        !g.staff.some(
          (a) =>
            a.queue &&
            (a.queue.kind === "any" || a.queue.kind === f.kind) &&
            (a.queue.item === f.id || a.queue.item === null),
        )
      )
        reserve(e, place, true)
      else line(g, e, f.kind, f.id, true)
    } else return "noAction"
  }
  if (g.meeting && g.meeting.invited.includes(e.id) && !g.meeting.excluded.includes(e.id)) {
    g.meeting.excluded.push(e.id)
    e.daily = false
  }
  e.crunch = true
  e.smokeDue = false
  while (times[e.id][e.nextSmoke] <= g.tick) e.nextSmoke++
}
