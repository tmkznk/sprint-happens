import { B, eventRules, type EventRule, type EventEffect } from "../data/balance"
import { book } from "./economy"
import { interruptBreaks } from "./needs"
import { bathroomOpen, grid } from "./grid"
import { startOutbreak } from "./toilet"
import type { Game, Project, Refusal, Session } from "./types"
import { CHUNK, DAY, PP, clamp, draw, moodAll, pick, ticks } from "./util"

const rules = B.events

/** Losujemy porę rano, a warunki i listę projektów ustalamy dopiero o tej porze.
 * Przyjęcie lub oddanie projektu w ciągu dnia ma zatem znaczenie. */
export function planEvent(g: Game) {
  g.event = null
  g.eventTick = null
  if (!g.chapter || g.day < rules.first || draw(g, 100) >= rules.chance) return
  const from = Math.ceil((rules.min * DAY) / 100)
  const to = Math.floor((rules.max * DAY) / 100)
  g.eventTick = from + draw(g, to - from + 1)
}

export function eligible(g: Game, id: number): number[] | null {
  const rule: EventRule = eventRules[id]
  if (!rule || !g.chapter || g.day < rules.first) return null
  if (rule.chapter && rule.chapter !== g.chapter) return null
  if (rule.staff !== undefined && g.staff.length < rule.staff) return null
  if (rule.cash !== undefined && g.cash < rule.cash) return null
  if (rule.coffee && (g.broken || !g.furniture.some((f) => f.kind === "coffee"))) return null
  if (rule.outbreak) {
    const map = grid(g)
    if (g.outbreak || !map.bathrooms.some((b) => bathroomOpen(map, b))) return null
  }
  if (g.day - g.eventDays[id] < rules.gap) return null
  if (rule.scope) {
    const scope = rule.scope
    const projects = g.projects.filter((p) =>
      scope === "noMobile"
        ? p.tech.mobile.need === 0
        : p.tech[scope].need > 0 && p.tech[scope].need >= (rule.minimum ?? 0) * PP,
    )
    return projects.length ? projects.map((p) => p.id) : null
  }
  if (rule.recent !== undefined) {
    const limit = g.day - rule.recent
    const list = g.archive.filter((p) => p.day >= limit && p.day <= g.day)
    return list.length ? list.map((p) => p.id) : null
  }
  return []
}

export function triggerEvent(g: Game) {
  g.eventTick = null
  const valid = eventRules.flatMap((_, id) => {
    const targets = eligible(g, id)
    return targets ? [{ id, targets }] : []
  })
  if (!valid.length) return
  // Jedno losowanie zdarzenia niezależne od liczby projektów w danej grupie.
  const { id, targets } = pick(g, valid)
  g.event = { id, project: targets.length ? pick(g, targets) : null }
  g.eventDays = { ...g.eventDays, [id]: g.day }
}

export function extraVolume(p: Project, effect: EventEffect) {
  return effect.frontendPercent
    ? Math.max(1, Math.round((p.tech.fe.need * effect.frontendPercent) / (CHUNK * 100))) * CHUNK
    : 0
}
export function extraPay(p: Project, effect: EventEffect) {
  return Math.round(((effect.extraPay ?? 0) * p.pay) / 100)
}
export function chooseEvent(s: Session, option: number): Refusal | undefined {
  const g = s.game,
    event = g.event
  if (!event) return "noPendingEvent"
  const effect = eventRules[event.id].options[option]
  if (!Number.isInteger(option) || !effect) return "unknownEventOption"
  if (effect.cash) {
    const error = book(g, "event-" + g.day, "event", effect.cash, event.id)
    if (error) return error
  }
  if (effect.rep) g.rep = clamp(g.rep + effect.rep)
  if (effect.mood) moodAll(g, effect.mood)
  if (eventRules[event.id].outbreak) startOutbreak(g)
  if (effect.pause) g.blockedUntil = g.tick + ticks(effect.pause)
  if (effect.breakCoffee) {
    g.broken = true
    interruptBreaks(g, null)
  }
  const p = g.projects.find((p) => p.id === event.project)
  if (p) {
    p.pay += extraPay(p, effect)
    p.tech.fe.need += extraVolume(p, effect)
    p.tech.mobile.need += (effect.mobile ?? 0) * PP
    p.due += effect.days ?? 0
    if (effect.audit) {
      let left = effect.audit
      for (const f of p.pieces)
        if (left && f.tech === "be" && f.bug && !f.found) {
          f.found = true
          left--
        }
    }
  }
  g.event = null
  s.speed = s.preferred
}
