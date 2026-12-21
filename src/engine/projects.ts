import { B, terms } from "../data/balance"
import { people } from "../data/copy"
import { book } from "./economy"
import type { Game, Refusal, Project, Role, Delivery, Employee, Piece, Scope, Tech } from "./types"
import { techRoles } from "./types"
import { pick, PP, TEST, FIX, CHUNK, clamp, isTech, levelOf } from "./util"

export const availableLevel = (total: number) =>
  total >= B.board.third ? 3 : total >= B.board.second ? 2 : 1
export const designRating = (design: number) =>
  Math.min(B.work.maxDesign, Math.ceil(design / B.work.designStep))
export const technical = (p: Project) => techRoles.reduce((sum, r) => sum + p.tech[r].need, 0)
export const completed = (p: Project) => techRoles.reduce((sum, r) => sum + p.tech[r].done, 0)
export const complete = (p: Project) => techRoles.every((r) => p.tech[r].done === p.tech[r].need)
export const designSize = (p: Project) => terms[p.template].design * PP
export const coverage = (p: Project) => {
  const done = completed(p)
  return done ? Math.floor((100 * p.pieces.filter((f) => f.tested === TEST).length * CHUNK) / done) : 0
}
export const outstanding = (f: Piece) => f.found && f.fixed < FIX
/** Udział wykonanych napraw w całej wykrytej pracy dla specjalizacji.
 * Zakończenie jednej z kilku poprawek nie zeruje paska postępu. */
export function repairStats(p: Project, tech: Tech) {
  let pending = 0,
    known = 0,
    fixed = 0
  for (const f of p.pieces) {
    if (f.tech !== tech || !f.found) continue
    known++
    fixed += f.fixed
    if (outstanding(f)) pending++
  }
  return { pending, percent: known ? Math.floor((100 * fixed) / (known * FIX)) : 0 }
}
export function needsRole(p: Project, role: Role) {
  if (isTech(role)) return p.tech[role].need > 0
  return role === "design" ? designSize(p) > 0 : role !== "sm"
}
export function missingRoles(g: Game, p: Project) {
  return techRoles.filter(
    (r) =>
      (p.tech[r].need > p.tech[r].done || p.pieces.some((f) => f.tech === r && outstanding(f))) &&
      !g.staff.some((e) => people[e.id].role === r && e.project === p.id && e.desk !== null),
  )
}
export function pmBonus(g: Game, p: Project) {
  const pm = g.staff.find((e) => e.project === p.id && e.desk !== null && people[e.id].role === "pm")
  return pm ? levelOf(pm).pm : 0
}

export function refillBoard(g: Game) {
  if (g.chapter === 0) return
  const level = availableLevel(g.archive.length)
  const fresh: number[] = [],
    repeat: number[] = []
  // Ostatnie oddanie określa wiek szablonu także po wielokrotnym użyciu.
  const history = new Map(g.archive.map((v, i) => [v.template, i]))
  for (let id = 0; id < B.board.garageFirst; id++) {
    if (terms[id].level > level || g.board.includes(id) || g.projects.some((p) => p.template === id)) continue
    ;(history.has(id) ? repeat : fresh).push(id)
  }
  repeat.sort((a, b) => history.get(a)! - history.get(b)!)
  while (g.board.length < B.board.size && (fresh.length || repeat.length)) {
    const id = fresh.length ? pick(g, fresh) : repeat.shift()!
    if (fresh.length) fresh.splice(fresh.indexOf(id), 1)
    g.board = [...g.board, id]
  }
}

export const scope = (pp: number): Scope => ({ need: pp * PP, done: 0, riskSum: 0 })
export function accept(g: Game, template: number): Refusal | undefined {
  if (!g.board.includes(template)) return "unknownOffer"
  const { tech, days, pay, advance } = terms[template]
  const id = g.nextProject++
  const error = book(g, "advance-" + id, "advance", advance, template)
  if (error) return error
  g.projects = [
    ...g.projects,
    {
      id,
      template,
      start: g.day,
      due: g.day + days,
      pay,
      design: 0,
      pieces: [],
      tech: { fe: scope(tech.fe), be: scope(tech.be), mobile: scope(tech.mobile), ops: scope(tech.ops) },
    },
  ]
  g.board = g.board.filter((t) => t !== template)
}

export function projectError(g: Game, id: number): Refusal {
  return g.archive.some((p) => p.id === id) ? "projectClosed" : "unknownProject"
}
export function assign(g: Game, e: Employee, id: number | null): Refusal | undefined {
  const role = people[e.id].role
  if (role === "sm") return "notAssignable"
  if (id !== null) {
    if (!g.projects.some((p) => p.id === id)) return projectError(g, id)
    if (role === "pm" && g.staff.some((a) => a.id !== e.id && a.project === id && people[a.id].role === "pm"))
      return "pmAlreadyAssigned"
  }
  e.project = id
}

export const lateness = (p: Project, day: number) => Math.max(0, day - p.due)
export function payout(p: Project, day: number) {
  const t = terms[p.template]
  return Math.max(0, p.pay - t.advance - lateness(p, day) * t.penalty)
}

export function qualityScore(bugs: number, volume: number) {
  const c = B.work
  // Całkowity licznik eliminuje błąd IEEE-754 na granicy zaokrąglenia.
  const denominator = volume * c.worstRate
  const qualityNumerator = Math.max(0, denominator - bugs * c.defectBasis)
  return (
    Math.round(
      (c.qualityWeight * (100 * qualityNumerator - c.neutralQuality * denominator)) / (100 * denominator),
    ) || 0
  )
}

export function designScore(p: Project) {
  const full = designSize(p)
  return full ? Math.round((designRating(terms[p.template].design) * p.design) / full) : 0
}

function summarize(g: Game, p: Project): Delivery {
  const late = lateness(p, g.day),
    volume = technical(p) / PP
  const bugs = p.pieces.filter((f) => f.bug && f.fixed < FIX).length
  const hidden = p.pieces.filter((f) => f.bug && !f.found).length
  const repaired = p.pieces.filter((f) => f.fixed === FIX).length
  const timing = late ? B.work.late * late : B.work.onTime
  const quality = qualityScore(bugs, volume),
    design = designScore(p)
  const delta = timing + quality + design
  return {
    id: p.id,
    template: p.template,
    start: p.start,
    due: p.due,
    day: g.day,
    pay: p.pay,
    late,
    payout: payout(p, g.day),
    bugs,
    hidden,
    repaired,
    coverage: coverage(p),
    volume,
    timing,
    quality,
    design,
    delta,
    before: g.rep,
    after: clamp(g.rep + delta),
  }
}

export function deliver(g: Game, id: number): Refusal | undefined {
  const p = g.projects.find((p) => p.id === id)
  if (!p) return projectError(g, id)
  if (!complete(p)) return "projectIncomplete"
  const result = summarize(g, p)
  const error = book(g, "payout-" + id, "payout", result.payout, p.template)
  if (error) return error
  g.rep = result.after
  g.delivered++
  g.archive = [...g.archive, result]
  g.projects = g.projects.filter((p) => p.id !== id)
  for (const a of g.staff) if (a.project === id) a.project = null
  if (g.sprint?.goal === id) g.sprint.delivered = true
}
