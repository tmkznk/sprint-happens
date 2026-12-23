import type { B, furnitureSpec } from "../data/balance"
import type { people, refusals } from "../data/copy"
import type { Level as OfficeLevel } from "./level"
import type { PlayerProfile } from "./profile"

export type Chapter = 0 | 1 | 2
export type Speed = (typeof B.speeds)[number]
export type Phase = "arrival" | "work" | "exit" | "closed" | "settled"
export type Refusal = keyof typeof refusals
export type Person = Omit<(typeof people)[number], "name" | "skin" | "hair" | "bio"> & {
  name: string
  skin: string
  hair: string
  bio: string
  profile?: PlayerProfile
}
export type Role = Person["role"]
export type Level = Person["level"]
export const techRoles = ["fe", "be", "mobile", "ops"] as const
export type Tech = (typeof techRoles)[number]
export const roles: Role[] = [...techRoles, "qa", "design", "pm", "sm"]
export const levels: Level[] = ["junior", "mid", "senior"]
export type Item = keyof typeof furnitureSpec
export type Rotation = 0 | 90 | 180 | 270
export type Cell = number
export interface Furniture {
  id: number
  kind: Item
  x: number
  y: number
  rotation: Rotation
}
export type Visit = "pee" | "poop"
export type Activity =
  "idle" | "desk" | "coffee" | "couch" | "smoke" | "meeting" | "exit" | "floor" | Visit | "wash" | "wcQueue"
export interface QueueEntry {
  kind: "coffee" | "couch" | "any" | "smoke" | Visit
  item: number | null
  index: number
  manual: boolean
}
export interface Employee {
  id: number
  desk: number | null
  project: number | null
  energy: number
  mood: number
  badTicks: number
  lowTicks: number
  cell: Cell | null
  next: Cell | null
  moving: number
  /** Tyknięcia do pierwszego kroku po naciśnięciu klamki. Przy wejściu z zewnątrz obejmują też dojście do progu. */
  opening?: number
  facing: Rotation
  activity: Activity
  target: Cell | null
  item: number | null
  elapsed: number
  wait: number
  yieldTicks: number
  pathError: "blocked" | "noPath" | null
  queue: QueueEntry | null
  crunch: boolean
  orderedRest: boolean
  nextSmoke: number
  smokeDue: boolean
  nextBathroom?: number
  daily: boolean
}
export interface Scope {
  need: number // mikro-pp
  done: number
  riskSum: number // ważona suma dla jeszcze niegotowego fragmentu
}
export interface Piece {
  tech: Tech
  bug: boolean
  found: boolean
  tested: number
  fixed: number
}
export interface Project {
  id: number
  template: number
  start: number
  due: number
  pay: number
  tech: Record<Tech, Scope>
  pieces: Piece[] // w kolejności ukończenia
  design: number
}
export interface Delivery {
  id: number
  template: number
  day: number
  start: number
  due: number
  pay: number
  late: number
  payout: number
  bugs: number
  hidden: number
  repaired: number
  coverage: number
  volume: number
  timing: number
  quality: number
  design: number
  delta: number
  before: number
  after: number
}
export interface Entry {
  key: string
  amount: number
  day: number
  type: "capital" | "advance" | "payout" | "buy" | "sale" | "salary" | "rent" | "event"
  subject: number | null
}
export interface DailyReport {
  day: number
  income: number
  expense: number
  salary: number
  rent: number
  balance: number
  goal: "won" | "lost" | null
}
export interface Departure {
  id: number
  day: number
  reason: "quit" | "fired"
}
export interface PendingEvent {
  id: number
  project: number | null
}
export type Ceremony = "planning" | "daily" | "retro"
export interface Meeting {
  type: Ceremony
  table: number
  start: number
  duration: number
  first: number | null
  places: Cell[]
  invited: number[]
  excluded: number[]
}
export interface Sprint {
  start: number
  goal: number | null
  pending: boolean
  delivered: boolean
  morningDone: boolean
  retroDone: boolean
}
export interface Game {
  chapter: Chapter
  profile?: PlayerProfile
  /** Tylko w odrębnej rozgrywce z edytora. Nie trafia do zapisu kampanii. */
  level?: OfficeLevel
  seed: number
  day: number
  tick: number
  phase: Phase
  travel: number
  result: null | "won" | "lost" | "tutorial"
  tutorial: number
  cash: number
  rep: number
  deadline: number | null
  payroll: number[]
  ledger: Entry[]
  report: DailyReport | null
  market: number[]
  staff: Employee[]
  departed: Departure[]
  furniture: Furniture[]
  storage: Furniture[]
  nextFurniture: number
  nextQueue: number
  board: number[]
  projects: Project[]
  nextProject: number
  archive: Delivery[]
  delivered: number // tylko w bieżącym rozdziale
  eventTick: number | null
  event: PendingEvent | null
  eventDays: Record<number, number>
  broken: boolean
  outbreak?: boolean
  blockedUntil: number
  sprint: Sprint | null
  meeting: Meeting | null
  cards: number[]
  retro: number[] | null
}
/** Tempo jest stanem odtwarzania, poza stanem świata porównywanym w powtórkach. */
export interface Session {
  game: Game
  speed: Speed
  preferred: Exclude<Speed, 0>
}
export type Placement = {
  kind: Item
  x: number
  y: number
  rotation: Rotation
  move?: number
  storage?: number
}
export type Command =
  | { type: "speed"; speed: Speed }
  | { type: "settle" | "nextDay" }
  | { type: "hire"; id: number }
  | { type: "fire"; id: number }
  | { type: "desk"; id: number; desk: number | null }
  | { type: "assign"; id: number; project: number | null }
  | { type: "order"; id: number; target: { cell: Cell } | { item: number } }
  | { type: "place"; placement: Placement }
  | { type: "sell"; id: number; storage?: boolean }
  | { type: "accept"; id: number }
  | { type: "deliver"; id: number }
  | { type: "event"; option: number }
  | { type: "goal"; project: number | null }
  | { type: "retro"; card: number | null; replace?: number }
export type Result = { ok: true; value: Session } | { ok: false; code: Refusal }
