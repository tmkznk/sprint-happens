import { B, cardRules } from "../data/balance"
import { inBathroom } from "./bathrooms"
import { adjacent, distance, flood, grid, seats, standing } from "./grid"
import { aim, home } from "./motion"
import { projectError } from "./projects"
import { master } from "./staff"
import type { Cell, Ceremony, Command, Employee, Furniture, Game, Meeting, Refusal, Session } from "./types"
import { DAY, clamp, draw, levelOf, moodAll, ready, ticks } from "./util"
import { bonuses } from "./work"

const c = B.scrum
export const morningTick = Math.round((DAY * (c.hour - B.fromHour)) / (B.toHour - B.fromHour))
export const tableFor = (g: Game) => g.furniture.find((f) => f.kind === "table")
export const sprintDay = (g: Game) => (g.sprint ? g.day - g.sprint.start + 1 : 0)
export const lastDay = (g: Game) => sprintDay(g) === c.length
export function ceremonyDuration(g: Game, kind: Ceremony) {
  const sm = master(g)
  if (!sm) return 0
  const factor = kind === "daily" ? 1 : c.longFactor
  return Math.round((ticks(levelOf(sm).daily) * factor * (100 + bonuses(g).duration)) / 100)
}
export const retroTick = (g: Game) =>
  Math.min(Math.floor((DAY * c.retroAt) / 100), DAY - ceremonyDuration(g, "retro") - ticks(c.walkLimit))
export const atTable = (e: Employee) => e.activity === "meeting" && ready(e)
export const meetingEnd = (m: Meeting) =>
  Math.min(
    DAY,
    (m.first ?? m.start + ticks(c.walkLimit)) + m.duration,
    m.start + ticks(c.walkLimit) + m.duration,
  )

export function startMorning(g: Game) {
  if (g.chapter !== 2) return
  const sm = master(g)
  if (!sm || !tableFor(g)) return
  const bonus = bonuses(g).mood
  if (bonus) moodAll(g, bonus)
  if (g.sprint) g.sprint.morningDone = g.sprint.retroDone = false
  else if (sm.desk !== null)
    g.sprint = {
      start: g.day,
      goal: null,
      pending: true,
      delivered: false,
      morningDone: false,
      retroDone: false,
    }
}
export function chooseGoal(s: Session, project: number | null): Refusal | undefined {
  const { game: g } = s
  if (!g.sprint?.pending) return "noPendingGoal"
  if (project !== null && !g.projects.some((p) => p.id === project)) return projectError(g, project)
  g.sprint.goal = project
  g.sprint.pending = false
  s.speed = s.preferred
}
export function settleGoal(g: Game) {
  if (!g.sprint || !lastDay(g)) return null
  const { goal, delivered } = g.sprint
  g.sprint = null
  if (goal === null) return null
  g.rep = clamp(g.rep + (delivered ? c.gainRep : c.loseRep))
  moodAll(g, delivered ? c.gainMood : c.loseMood)
  return delivered ? ("won" as const) : ("lost" as const)
}
export function chooseCard(s: Session, choice: Extract<Command, { type: "retro" }>): Refusal | undefined {
  const g = s.game
  if (!g.retro) return "noPendingRetro"
  const { card, replace } = choice
  if (card !== null) {
    if (!g.retro.includes(card) || g.cards.includes(card)) return "unknownCard"
    if (g.cards.length >= c.limit) {
      if (replace === undefined || !g.cards.includes(replace)) return "cardLimit"
      g.cards = g.cards.map((id) => (id === replace ? card : id))
    } else g.cards = [...g.cards, card]
  }
  g.retro = null
  s.speed = s.preferred
}
function drawCards(g: Game) {
  const pool = cardRules.map((_, i) => i).filter((i) => !g.cards.includes(i))
  g.retro = Array.from(
    { length: Math.min(c.choices, pool.length) },
    () => pool.splice(draw(g, pool.length), 1)[0],
  )
}

/** Krzesła są obowiązkowe. Przydział pozycji stojącej nie może zamknąć
 * jedynej drogi do krzesła, innego stanowiska ani do drzwi. */
export function meetingPlaces(g: Game, table: Furniture) {
  const map = grid(g),
    entrance = map.entry
  const seated = seats(table).sort((a, b) => distance(entrance, b) - distance(entrance, a))
  const extra: Cell[] = []
  const reserved = new Set(map.seats.keys())
  const options = standing(table).filter((p) => map.floor.has(p) && map.walk.has(p) && !reserved.has(p))
  for (const p of options) {
    reserved.add(p)
    const accessible = flood(map, entrance, reserved)
    if (
      map.doors.every((d) => accessible.has(d)) &&
      [...reserved].every((place) => adjacent(place).some((q) => accessible.has(q)))
    ) {
      extra.push(p)
    } else reserved.delete(p)
  }
  return [...seated, ...extra]
}
function invite(g: Game, m: Meeting) {
  for (const [index, id] of m.invited.entries()) {
    if (m.excluded.includes(id)) continue
    const a = g.staff.find((e) => e.id === id)
    if (
      !a ||
      a.queue ||
      a.cell === null ||
      inBathroom(a) ||
      ["coffee", "couch", "smoke"].includes(a.activity)
    )
      continue
    const cell = m.places[index]
    if (a.activity !== "meeting" || a.target !== cell || a.item !== m.table) aim(a, "meeting", cell, m.table)
  }
}
function begin(g: Game, now: number, type: Ceremony) {
  const table = tableFor(g),
    sm = master(g)
  if (!sm || !table || !g.sprint) return
  if (type === "retro") g.sprint.retroDone = true
  else g.sprint.morningDone = true
  const places = meetingPlaces(g, table)
  const invited = [sm.id, ...g.staff.filter((a) => a !== sm && a.project !== null).map((a) => a.id)].slice(
    0,
    places.length,
  )
  g.meeting = {
    type,
    table: table.id,
    start: now,
    first: null,
    duration: ceremonyDuration(g, type),
    invited,
    excluded: [],
    places,
  }
}
function end(g: Game, abort = false) {
  const m = g.meeting
  if (!m) return
  for (const e of g.staff) {
    if (e.activity !== "meeting") continue
    if (!abort && m.type !== "retro" && atTable(e) && !m.excluded.includes(e.id)) e.daily = true
    home(g, e)
  }
  if (m.type === "retro" && !abort) drawCards(g)
  g.meeting = null
}
export function maintainSprint(g: Game, layoutChanged = false) {
  if (!g.sprint) return
  if (!master(g) || !tableFor(g)) {
    end(g, true)
    g.sprint = null
    g.retro = null
    return
  }
  const m = g.meeting
  if (layoutChanged && m) {
    const table = g.furniture.find((f) => f.id === m.table) ?? tableFor(g)!
    m.table = table.id
    m.places = meetingPlaces(g, table)
    for (const id of m.invited.slice(m.places.length)) {
      const a = g.staff.find((e) => e.id === id)
      if (a?.activity === "meeting") home(g, a)
    }
    m.invited = m.invited.slice(0, m.places.length)
    invite(g, m)
  }
}
export function ceremonies(g: Game) {
  if (!g.sprint || g.sprint.pending) return
  const now = g.tick + 1
  if (!g.meeting) {
    if (!g.sprint.morningDone && now >= morningTick) begin(g, now, sprintDay(g) === 1 ? "planning" : "daily")
    else if (lastDay(g) && !g.sprint.retroDone && now >= retroTick(g)) begin(g, now, "retro")
  }
  const m = g.meeting
  if (!m) return
  invite(g, m)
  if (m.first === null && g.staff.some(atTable)) m.first = now
  if (now >= meetingEnd(m)) end(g)
}
