import { B } from "../data/balance"
import { people } from "../data/copy"
import { enter, home, spawnCell } from "./motion"
import type { Game, Employee, Role, Level, Refusal, Departure } from "./types"
import { roles, levels } from "./types"
import { E, M, clamp, pick, ticks, warning } from "./util"

export const janusz = 0
export const pawel = people.findIndex((a) => a.name === "Paweł Schematowski")
export const master = (g: Game) => g.staff.find((a) => people[a.id].role === "sm")
export const owner = (g: Game, id: number) => g.staff.find((e) => e.desk === id)
export const freeDesks = (g: Game) => g.furniture.filter((f) => f.kind === "desk" && !owner(g, f.id))

export function employee(id: number): Employee {
  return {
    id,
    desk: null,
    project: null,
    energy: B.cap * E,
    mood: B.mood.normal * M,
    badTicks: 0,
    lowTicks: 0,
    cell: null,
    next: null,
    moving: 0,
    facing: 0,
    activity: "idle",
    target: null,
    item: null,
    elapsed: 0,
    wait: 0,
    yieldTicks: 0,
    pathError: null,
    queue: null,
    crunch: false,
    orderedRest: false,
    nextSmoke: 0,
    smokeDue: false,
    daily: false,
  }
}
function candidate(g: Game, role: Role, level: Level) {
  const pool = people.filter(
    (p) =>
      p.id !== janusz &&
      p.role === role &&
      p.level === level &&
      !g.staff.some((a) => a.id === p.id) &&
      !g.departed.some((a) => a.id === p.id),
  )
  return pool.length ? pick(g, pool).id : null
}
export function refreshMarket(g: Game) {
  g.market = []
  for (const role of roles)
    for (const level of levels) {
      if (role === "sm" && g.chapter !== 2) continue
      const id = candidate(g, role, level)
      if (id !== null) g.market.push(id)
    }
}

export function hire(g: Game, id: number): Refusal | undefined {
  if (!g.market.includes(id)) return "unknownCandidate"
  if (g.cash < 0) return "inDebt"
  const p = people[id]
  if (p.role === "sm" && master(g)) return "scrumMasterExists"
  const cell = spawnCell(g)
  if (cell === undefined) return "noRoomToEnter"
  const e = employee(id)
  e.desk = freeDesks(g)[0]?.id ?? null
  g.staff.push(e)
  g.payroll = [...g.payroll, id]
  enter(g, e, cell)
  const next = g.chapter ? candidate(g, p.role, p.level) : null
  g.market = g.market.flatMap((i) => (i === id ? (next === null ? [] : [next]) : [i]))
}

export function remove(g: Game, e: Employee, reason: Departure["reason"]) {
  g.staff = g.staff.filter((a) => a.id !== e.id)
  g.departed = [...g.departed, { id: e.id, day: g.day, reason }]
}
export function changeDesk(g: Game, e: Employee, id: number | null): Refusal | undefined {
  if (id !== null) {
    const desk = g.furniture.find((f) => f.id === id)
    if (!desk) return "unknownFurniture"
    if (desk.kind !== "desk") return "notADesk"
    const current = owner(g, id)
    if (current && current !== e) return "deskTaken"
  }
  e.desk = id
  if (e.activity === "idle" || e.activity === "desk" || e.activity === "floor") home(g, e)
}
export function badConditions(e: Employee) {
  const resting =
    (e.activity === "coffee" || e.activity === "couch") && e.target === e.cell && e.next === null
  return (
    e.desk === null ||
    !!(e.queue && e.queue.kind !== "smoke") ||
    (!resting && e.energy <= B.energy.exhausted * E)
  )
}
export function moodStep(g: Game) {
  const config = B.mood,
    target = config.normal * M
  for (const e of g.staff) {
    if (badConditions(e)) {
      if (++e.badTicks > ticks(config.tolerate)) {
        e.mood = clamp(e.mood - (M * config.fall) / ticks(60), B.cap * M)
      }
    } else {
      e.badTicks = 0
      e.mood +=
        Math.sign(target - e.mood) * Math.min(Math.abs(target - e.mood), (M * config.recover) / ticks(60))
    }
    e.lowTicks = warning(e) ? e.lowTicks + 1 : 0
    if (e.lowTicks >= ticks(config.quit)) remove(g, e, "quit")
  }
}
