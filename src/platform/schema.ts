import { z } from "zod"
import { B, cardRules, eventRules, terms } from "../data/balance"
import { people } from "../data/copy"
import { bathroomOpen, distance, grid, layoutValid } from "../engine/grid"
import { awaitingBathroom, inBathroom } from "../engine/bathrooms"
import { restoreAccess } from "../engine/motion"
import {
  companyLimit,
  cuts,
  faces,
  genders,
  hairColors,
  legs,
  nameLimit,
  skinColors,
  torsos,
} from "../engine/profile"
import { techRoles, type Game, type Session } from "../engine/types"
import { CHUNK, DAY, E, FIX, M, PP, TEST, TILE, ticks } from "../engine/util"

export const FORMAT = 1
export type Story = 0 | 1 | 2 | 3 | "end" | null
/** Karta opowieści i ostatni otwarty raport są częścią sesji, ale nie wpływają na symulację. */
export interface Snapshot {
  session: Session
  story: Story
  delivery: number | null
}
export interface Envelope {
  version: number
  payload: string
  check: number
}

const integer = z.int()
const count = integer.nonnegative()
const id = integer.positive()
const person = count.lt(people.length)
const template = count.lt(terms.length)
const event = count.lt(eventRules.length)
const card = count.lt(cardRules.length)
const rep = count.lte(B.cap)
const opt = id.nullable()
const bool = z.boolean()
const tick = count.lte(DAY)
const rotation = z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])
const furniture = z.object({
  id,
  kind: z.enum(["desk", "coffee", "plant", "table", "couch"]),
  x: count,
  y: count,
  rotation,
})
const employee = z.object({
  id: person,
  desk: opt,
  project: opt,
  energy: count.lte(B.cap * E),
  mood: count.lte(B.cap * M),
  badTicks: count,
  lowTicks: count,
  cell: opt,
  next: opt,
  moving: count.lte(TILE),
  opening: id.lte(ticks(B.openDoor) + TILE).optional(),
  facing: rotation,
  activity: z.enum([
    "idle",
    "desk",
    "coffee",
    "couch",
    "smoke",
    "meeting",
    "exit",
    "floor",
    "pee",
    "poop",
    "wash",
    "wcQueue",
  ]),
  target: opt,
  item: opt,
  elapsed: count,
  wait: count,
  yieldTicks: count,
  pathError: z.enum(["blocked", "noPath"]).nullable(),
  queue: z
    .object({
      kind: z.enum(["coffee", "couch", "any", "smoke", "pee", "poop"]),
      item: opt,
      index: id,
      manual: bool,
    })
    .nullable(),
  crunch: bool,
  orderedRest: bool,
  nextSmoke: count,
  smokeDue: bool,
  nextBathroom: tick.optional(),
  daily: bool,
})
const scope = z.object({ need: count, done: count, riskSum: count })
const piece = z.object({
  tech: z.enum(techRoles),
  bug: bool,
  found: bool,
  tested: count.lte(TEST),
  fixed: count.lte(FIX),
})
const project = z.object({
  id,
  template,
  start: id,
  due: id,
  pay: count,
  tech: z.object({ fe: scope, be: scope, mobile: scope, ops: scope }),
  pieces: z.array(piece),
  design: count,
})
const delivery = z.object({
  id,
  template,
  day: id,
  start: id,
  due: id,
  pay: count,
  late: count,
  payout: count,
  bugs: count,
  hidden: count,
  repaired: count,
  coverage: rep,
  volume: id,
  timing: integer,
  quality: integer,
  design: count,
  delta: integer,
  before: rep,
  after: rep,
})
const entry = z.object({
  key: z.string().min(1),
  amount: integer,
  day: id,
  type: z.enum(["capital", "advance", "payout", "buy", "sale", "salary", "rent", "event"]),
  subject: count.nullable(),
})
const report = z.object({
  day: id,
  income: count,
  expense: count,
  salary: count,
  rent: count,
  balance: integer,
  goal: z.enum(["won", "lost"]).nullable(),
})
const game = z.object({
  chapter: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  profile: z
    .object({
      name: z.string().trim().min(1).max(nameLimit),
      company: z.string().trim().min(1).max(companyLimit),
      gender: z.enum(genders),
      face: z.enum(faces),
      cut: z.enum(cuts),
      hair: z.enum(hairColors),
      skin: z.enum(skinColors),
      torso: z.enum(torsos),
      legs: z.enum(legs),
    })
    .optional(),
  seed: count.lte(0xffffffff),
  day: id,
  tick,
  phase: z.enum(["arrival", "work", "exit", "closed", "settled"]),
  travel: count.lte(ticks(B.travelLimit)),
  result: z.enum(["won", "lost", "tutorial"]).nullable(),
  tutorial: count.lte(B.prologue.last + 1),
  cash: integer,
  rep,
  deadline: opt,
  payroll: z.array(person),
  ledger: z.array(entry).min(1),
  report: report.nullable(),
  market: z.array(person),
  staff: z.array(employee),
  departed: z.array(z.object({ id: person, day: id, reason: z.enum(["quit", "fired"]) })),
  furniture: z.array(furniture),
  storage: z.array(furniture),
  nextFurniture: id,
  nextQueue: id,
  board: z.array(template).max(B.board.size),
  projects: z.array(project),
  nextProject: id,
  archive: z.array(delivery),
  delivered: count,
  eventTick: tick.nullable(),
  event: z.object({ id: event, project: opt }).nullable(),
  eventDays: z.record(z.string(), id),
  broken: bool,
  outbreak: bool.optional(),
  blockedUntil: count,
  sprint: z
    .object({ start: id, goal: opt, pending: bool, delivered: bool, morningDone: bool, retroDone: bool })
    .nullable(),
  meeting: z
    .object({
      type: z.enum(["daily", "planning", "retro"]),
      table: id,
      start: tick,
      duration: id,
      first: tick.nullable(),
      places: z.array(id),
      invited: z.array(person),
      excluded: z.array(person),
    })
    .nullable(),
  cards: z.array(card).max(B.scrum.limit),
  retro: z.array(card).length(B.scrum.choices).nullable(),
})
const speed = z.union([z.literal(1), z.literal(2), z.literal(4)])
const snapshot: z.ZodType<Snapshot> = z.object({
  session: z.object({ game, speed: z.union([z.literal(0), speed]), preferred: speed }),
  story: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal("end")]).nullable(),
  delivery: opt,
})
const unique = <T>(values: T[]) => values.length === new Set(values).size
const ids = (list: { id: number }[]) => list.map((x) => x.id)

function coherent(g: Game) {
  if (g.ledger.reduce((sum, e) => sum + e.amount, 0) !== g.cash || !unique(g.ledger.map((e) => e.key)))
    return false
  if (
    g.ledger.some(
      (e) =>
        e.day > g.day ||
        (["advance", "payout"].includes(e.type) && (e.subject === null || !terms[e.subject])),
    )
  )
    return false
  if (!unique([...ids(g.staff), ...ids(g.departed), ...g.market]) || !unique(g.payroll)) return false
  if (g.delivered > g.archive.length || (g.chapter === 0) !== g.tutorial > 0) return false
  if (g.chapter === 0 && (g.tutorial === B.prologue.last + 1) !== (g.result === "tutorial")) return false
  if (g.phase === "arrival" && g.tick !== 0) return false
  if (["closed", "exit", "settled"].includes(g.phase) !== (g.tick === DAY)) return false
  if (g.phase === "settled" && (g.report?.day !== g.day || g.report.balance !== g.cash)) return false
  if ((g.result === "won" || g.result === "lost") && g.phase !== "settled") return false
  const furnishings = [...g.furniture, ...g.storage]
  if (!unique(ids(furnishings)) || furnishings.some((f) => f.id >= g.nextFurniture)) return false
  if (!layoutValid(g.chapter, g.furniture, g.staff) && !layoutValid(g.chapter, g.furniture, g.staff, true))
    return false
  const all = [...g.projects, ...g.archive]
  if (
    !unique(ids(all)) ||
    all.some((p) => p.id >= g.nextProject) ||
    !unique([...g.board, ...g.projects.map((p) => p.template)])
  )
    return false
  if ([...g.board, ...all.map((p) => p.template)].some((i) => i >= B.board.garageFirst !== (g.chapter === 0)))
    return false
  if (
    !unique(g.staff.flatMap((e) => [e.cell, e.next].filter((v) => v !== null))) ||
    !unique(g.staff.flatMap((e) => (e.desk === null ? [] : [e.desk])))
  )
    return false
  const map = grid(g)
  const active = map.bathrooms.filter((b) => bathroomOpen(map, b))
  if (g.outbreak && !active.length) return false
  const claimed = new Set<number>()
  const positions = g.staff.flatMap((a) => (a.queue ? [a.queue.index] : []))
  if (!unique(positions) || positions.some((index) => index >= g.nextQueue)) return false
  for (const a of g.staff) {
    if ((a.activity === "wcQueue") !== awaitingBathroom(a)) return false
    if (inBathroom(a) || awaitingBathroom(a)) {
      if (!active.length || a.cell === null || a.target === null || a.item !== null || g.phase !== "work")
        return false
      if (inBathroom(a)) {
        const room = active.find((b) => (a.activity === "wash" ? b.basin : b.wc) === a.target)
        if (!room || claimed.has(room.door) || a.queue || a.elapsed >= ticks(B.bathroom[a.activity]))
          return false
        claimed.add(room.door)
      } else if (a.queue?.manual || a.queue?.item !== null || map.privateArea.has(a.target)) return false
    }
    if (!g.payroll.includes(a.id)) return false
    if (a.next !== null && (a.cell === null || distance(a.cell, a.next) !== 1)) return false
    if (a.opening) {
      if (a.next === null) {
        if ((g.phase !== "arrival" && g.phase !== "work") || a.cell !== map.entry || a.moving !== 0)
          return false
      } else if (a.moving !== 1 || !map.doors.includes(a.next) || a.opening > ticks(B.openDoor)) return false
    }
    if (a.desk !== null && !g.furniture.some((f) => f.id === a.desk && f.kind === "desk")) return false
    if (a.project !== null && !g.projects.some((p) => p.id === a.project)) return false
  }
  for (const p of g.projects) {
    if (p.design > terms[p.template].design * PP || p.start > g.day) return false
    for (const role of techRoles) {
      const t = p.tech[role]
      if (
        t.need < t.done ||
        t.need % CHUNK ||
        Math.floor(t.done / CHUNK) !== p.pieces.filter((f) => f.tech === role).length
      )
        return false
    }
    if (p.pieces.some((f) => (f.found && !f.bug) || (f.fixed && !f.found))) return false
  }
  if (g.chapter === 0 && g.storage.length) return false
  if (g.chapter !== 2 && (g.cards.length || g.sprint || g.retro || g.meeting)) return false
  if (!unique([...g.cards, ...(g.retro ?? [])])) return false
  if (g.meeting && (!g.sprint || !g.furniture.some((f) => f.id === g.meeting?.table && f.kind === "table")))
    return false
  if (g.sprint && g.sprint.goal !== null && !all.some((p) => p.id === g.sprint!.goal)) return false
  if (g.event && g.event.project !== null && !all.some((p) => p.id === g.event!.project)) return false
  return true
}

/** Suma kontrolna wykrywa przypadkowe uszkodzenia tekstu w pamięci urządzenia. */
function checksum(text: string) {
  let n = 0
  for (let i = 0; i < text.length; i++) n = (Math.imul(31, n) + text.charCodeAt(i)) >>> 0
  return n
}
export function encode(value: Snapshot): Envelope {
  const payload = JSON.stringify(value)
  return { version: FORMAT, payload, check: checksum(payload) }
}
export function decode(raw: unknown): Snapshot | null {
  try {
    if (!raw || typeof raw !== "object") return null
    const { version, payload, check } = raw as Partial<Envelope>
    if (version !== FORMAT || typeof payload !== "string" || checksum(payload) !== check) return null
    const r = snapshot.safeParse(JSON.parse(payload))
    if (!r.success) return null
    const data = r.data,
      g = data.session.game
    if (!coherent(g) || !restoreAccess(g)) return null
    if (data.delivery !== null && !g.archive.some((d) => d.id === data.delivery)) return null
    if (
      data.story !== null &&
      (data.story === 3 || data.story === "end"
        ? g.chapter !== 2 || g.result !== "won"
        : data.story !== g.chapter)
    )
      return null
    return data
  } catch {
    return null
  }
}
