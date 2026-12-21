import { B, cardRules, type Modifier } from "../data/balance"
import { people } from "../data/copy"
import { designSize, needsRole, outstanding, pmBonus } from "./projects"
import type { Game, Employee, Piece, Project, Tech } from "./types"
import { CHUNK, DAY, E, FIX, PP, TEST, clamp, draw, isTech, levelOf, ready, ticks } from "./util"

export function bonuses(g: Game): Required<Modifier> {
  const effects = { risk: 0, work: 0, test: 0, energy: 0, mood: 0, duration: 0 }
  if (
    g.chapter === 2 &&
    g.staff.some((a) => people[a.id].role === "sm") &&
    g.furniture.some((f) => f.kind === "table")
  ) {
    for (const id of g.cards)
      for (const key of Object.keys(effects) as (keyof Modifier)[]) {
        effects[key] += cardRules[id][key] ?? 0
      }
  }
  return effects
}

export type Job = "code" | "test" | "repair" | "design" | "coordinate"
export type NoJob =
  "noDesk" | "noProject" | "wrongRole" | "complete" | "noTests" | "away" | "exhausted" | "interrupted"
export function jobFor(g: Game, e: Employee, p: Project | undefined): Job | NoJob {
  if (e.desk === null) return "noDesk"
  if (!p) return "noProject"
  if (e.queue || e.activity !== "desk" || e.item !== e.desk || !ready(e) || g.phase !== "work") return "away"
  if (!e.energy) return "exhausted"
  if (g.blockedUntil > g.tick) return "interrupted"
  const role = people[e.id].role
  if (!needsRole(p, role)) return "wrongRole"
  if (role === "pm") return "coordinate"
  if (role === "qa") return p.pieces.some((f) => f.tested < TEST) ? "test" : "noTests"
  if (role === "design") return p.design < designSize(p) ? "design" : "complete"
  if (isTech(role)) {
    const scope = p.tech[role]
    if (scope.done < scope.need) return "code"
    if (p.pieces.some((f) => f.tech === role && outstanding(f))) return "repair"
  }
  return "complete"
}

export function production(e: Employee, bonus: number) {
  if (e.energy <= 0) return 0
  const level = levelOf(e)
  const base = ((people[e.id].role === "qa" ? level.test : level.work) * PP) / DAY
  const factor = B.work.energyFloor + ((100 - B.work.energyFloor) * e.energy) / (B.cap * E)
  return Math.round((base * factor * (100 + bonus)) / 10000)
}

const riskScale = 1_000_000
export function risk(e: Employee, modifier: number) {
  return clamp(
    Math.round((levelOf(e).risk * (B.work.tiredRisk - e.energy / E) * (100 + modifier) * riskScale) / 1e6),
    riskScale,
  )
}

export function addCode(g: Game, p: Project, tech: Tech, amount: number, probability: number) {
  const scope = p.tech[tech]
  while (amount > 0 && scope.done < scope.need) {
    const part = Math.min(CHUNK - (scope.done % CHUNK), scope.need - scope.done, amount)
    scope.done += part
    scope.riskSum += probability * part
    amount -= part
    if (scope.done % CHUNK === 0) {
      const bug = draw(g, riskScale) * CHUNK < scope.riskSum
      p.pieces.push({ tech, bug, found: false, tested: 0, fixed: 0 })
      scope.riskSum = 0
    }
  }
}

interface Task {
  e: Employee
  p: Project
  amount: number
  piece?: Piece
}
function take(p: Project, reserved: Set<Piece>, tech?: Tech) {
  const piece = p.pieces.find(
    (f) => !reserved.has(f) && (tech ? f.tech === tech && outstanding(f) : f.tested < TEST),
  )
  if (piece) reserved.add(piece)
  return piece
}

export function work(g: Game) {
  if (g.blockedUntil > g.tick || !g.staff.length || !g.projects.length) return
  const effects = bonuses(g)
  const drain = Math.round((B.energy.use * E * (100 + effects.energy)) / (100 * ticks(1)))
  const plan: Record<Job, Task[]> = { code: [], test: [], repair: [], design: [], coordinate: [] }
  const testing = new Set<Piece>(),
    repairing = new Set<Piece>()
  const byId = new Map(g.projects.map((p) => [p.id, p]))
  const boost = new Map<number, number>()
  for (const e of g.staff) {
    const p = e.project !== null ? byId.get(e.project) : undefined
    if (!p) continue
    const action = jobFor(g, e, p)
    if (!(action in plan)) continue
    const job = action as Job
    const piece =
      job === "test"
        ? take(p, testing)
        : job === "repair"
          ? take(p, repairing, people[e.id].role as Tech)
          : undefined
    if (!piece && (job === "test" || job === "repair")) continue
    if (!boost.has(p.id)) boost.set(p.id, pmBonus(g, p) + (g.sprint?.goal === p.id ? B.scrum.goalBonus : 0))
    const bonus =
      boost.get(p.id)! +
      (e.daily ? B.scrum.dailyBonus : 0) +
      effects.work +
      (job === "test" ? effects.test : 0)
    plan[job].push({ e, p, amount: production(e, bonus), piece })
  }
  const spend = (e: Employee) => {
    e.energy = Math.max(0, e.energy - drain)
  }
  for (const { e, p, amount } of plan.code) {
    const tech = people[e.id].role as Tech
    if (p.tech[tech].done >= p.tech[tech].need) continue
    addCode(g, p, tech, amount, risk(e, effects.risk))
    spend(e)
  }
  for (const task of plan.test) {
    let { piece, amount } = task
    while (piece && amount > 0) {
      const used = Math.min(amount, TEST - piece.tested)
      piece.tested += used
      amount -= used
      if (piece.tested === TEST && piece.bug) piece.found = true
      if (amount > 0) piece = take(task.p, testing)
    }
    spend(task.e)
  }
  for (const { e, amount, piece } of plan.repair) {
    piece!.fixed = Math.min(FIX, piece!.fixed + amount)
    spend(e)
  }
  for (const { e, p, amount } of plan.design) {
    if (p.design === designSize(p)) continue
    p.design = Math.min(designSize(p), p.design + amount)
    spend(e)
  }
  for (const { e } of plan.coordinate) spend(e)
}
