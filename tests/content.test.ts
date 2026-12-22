import { it, expect } from "vitest"
import { readFileSync, existsSync } from "node:fs"
import { B, cardRules, eventRules, terms, smokeCounts } from "../src/data/balance"
import {
  cards,
  contracts,
  events,
  faq,
  faqIntro,
  goals,
  locks,
  people,
  prologueBio,
  refusals,
  steps,
  stories,
  tips,
} from "../src/data/copy"
import { pictures, version } from "../src/data/labels"
import { techRoles, levels, roles } from "../src/engine/types"

it("treści A–C · 4 ilustracje i przerywniki, pełny rynek oraz zgodność zakresów", () => {
  expect(stories).toHaveLength(4)
  for (const [i, s] of stories.entries()) {
    expect(existsSync("public/" + pictures[i])).toBe(true)
    expect(s.body.length).toBeGreaterThanOrEqual(3)
    expect(s.action.length).toBeGreaterThan(3)
  }
  expect(people).toHaveLength(67)
  expect(Object.keys(smokeCounts)).toHaveLength(16)
  expect(people.reduce((sum, p) => sum + p.smokes, 0)).toBe(79)
  for (const [i, p] of people.entries()) {
    expect(p.id).toBe(i)
    expect(p.bio.length).toBeGreaterThan(40)
    expect(p.skin).toMatch(/^#[a-f0-9]{6}$/i)
    expect(p.hair).toMatch(/^#[a-f0-9]{6}$/i)
  }
  for (const role of roles)
    for (const level of levels) {
      expect(people.filter((p) => p.id && p.role === role && p.level === level)).toHaveLength(
        role === "sm" ? 1 : 3,
      )
    }
  expect(prologueBio).toContain("Jeszcze nie poznał Mirka.")
  expect(contracts).toHaveLength(21)
  expect(contracts).toHaveLength(terms.length)
  expect(contracts[B.board.starter].name).toBe("R.I.P. — Rezerwacje Internetowe Pogrzebów")
  for (const [i, t] of terms.entries()) {
    expect(contracts[i].description.length).toBeGreaterThan(120)
    expect(t.pay).toBeGreaterThanOrEqual(t.advance)
    expect(techRoles.some((r) => t.tech[r] > 0)).toBe(true)
    for (const r of techRoles) expect(t.tech[r] % B.work.chunk).toBe(0)
  }
})
it("treści D–H · każda decyzja ma opis, efekt i zgodną regułę, 8 części FAQ", () => {
  expect(cards.length).toBe(cardRules.length)
  expect(events).toHaveLength(eventRules.length)
  for (const [i, e] of events.entries()) {
    expect(e.options).toHaveLength(eventRules[i].options.length)
    for (const op of e.options) expect(op.name && op.effect).toBeTruthy()
  }
  expect(steps).toHaveLength(8)
  for (const step of steps) {
    expect(step.task && step.title && step.action).toBeTruthy()
    expect(step.life.length).toBeGreaterThanOrEqual(1)
  }
  expect(goals).toHaveLength(5)
  expect(Object.keys(locks)).toHaveLength(7)
  expect(tips.scenes).toHaveLength(5)
  expect(tips.ceremonies).toHaveLength(3)
  expect(Object.values(refusals).every((v) => v.length > 10)).toBe(true)
  expect(faqIntro).toContain("40 slajdów")
  expect(faq).toHaveLength(8)
  expect(faq.flatMap((s) => s.items)).toHaveLength(32)
  for (const q of faq.flatMap((s) => s.items)) expect(q.q && q.a[0]).toBeTruthy()
  expect(JSON.parse(readFileSync("package.json", "utf8")).version).toBe(version)
})
