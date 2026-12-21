import { describe, it, expect } from "vitest"
import { B, terms } from "../src/data/balance"
import { people } from "../src/data/copy"
import { newGame } from "../src/engine"
import { seats } from "../src/engine/grid"
import {
  coverage,
  repairStats,
  pmBonus,
  missingRoles,
  refillBoard,
  availableLevel,
} from "../src/engine/projects"
import { employee } from "../src/engine/staff"
import type { Game, Level, Role, Piece, Employee } from "../src/engine/types"
import { CHUNK, DAY, E, FIX, PP, TEST } from "../src/engine/util"
import { addCode, jobFor, production, risk, work } from "../src/engine/work"
import { go, denied } from "./helpers"

const initial = () => go(newGame(11), { type: "accept", id: 4 })
function prepare(g: Game, role: Role, level: Level = "mid") {
  const e = employee(
    people.find(
      (p) => p.role === role && p.level === level && p.id > 0 && !g.staff.some((a) => a.id === p.id),
    )!.id,
  )
  const desk = g.furniture[g.staff.length]
  Object.assign(e, {
    activity: "desk",
    cell: seats(desk)[0],
    target: seats(desk)[0],
    desk: desk.id,
    project: 1,
    item: desk.id,
  })
  g.staff.push(e)
  return e
}
const piece = (bug = true): Piece => ({ bug, tech: "fe", tested: 0, fixed: 0, found: false })
const finish = (p: Game["projects"][number]) => Object.values(p.tech).forEach((s) => (s.done = s.need))

it("postęp napraw uwzględnia zamknięte poprawki, pomija błędy ukryte i inne specjalizacje", () => {
  const p = initial().game.projects[0]
  p.pieces = [piece(), { ...piece(), tech: "be", found: true }]
  expect(repairStats(p, "fe")).toEqual({ pending: 0, percent: 0 })
  p.pieces.push({ ...piece(), found: true, fixed: FIX / 2 }, { ...piece(), found: true })
  expect(repairStats(p, "fe")).toEqual({ pending: 2, percent: 25 })
  p.pieces[2].fixed = FIX
  expect(repairStats(p, "fe")).toEqual({ pending: 1, percent: 50 })
  p.pieces[3].fixed = FIX
  expect(repairStats(p, "fe")).toEqual({ pending: 0, percent: 100 })
  expect(repairStats(p, "be")).toEqual({ pending: 1, percent: 0 })
})

describe("Wydajność i ryzyko", () => {
  it.each([
    ["junior", 300, 60, 80, 30, 10, 56],
    ["mid", 500, 90, 120, 18, 15, 38],
    ["senior", 800, 120, 160, 8, 20, 19],
  ] as const)("%s — tabela stawek, energia i premie", (lvl, salary, code, test, riskPct, pm, daily) => {
    const g = initial().game,
      dev = prepare(g, "fe", lvl),
      qa = prepare(g, "qa", lvl)
    expect(B.levels[lvl]).toEqual({ salary, work: code, test, risk: riskPct, pm, daily })
    expect((production(dev, 0) * DAY) / PP).toBe(code)
    expect((production(qa, 0) * DAY) / PP).toBe(test)
    expect(risk(dev, 0)).toBe(riskPct * 10000)
    dev.energy = 50 * E
    expect((production(dev, 20) * DAY) / PP).toBeCloseTo(code * 0.75 * 1.2)
    expect(risk(dev, 0)).toBe(riskPct * 15000)
    dev.energy = 0
    expect(production(dev, 20)).toBe(0)
    expect(risk(dev, 0)).toBe(riskPct * 20000)
  })
  it("ważenie ryzyka przez wkład, podział porcji, jedno losowanie na 10 pp", () => {
    const g = initial().game,
      p = g.projects[0],
      seed = g.seed
    addCode(g, p, "fe", 6 * PP, 300000)
    addCode(g, p, "fe", 3 * PP, 80000)
    expect(p.tech.fe.riskSum).toBe(PP * (6 * 300000 + 3 * 80000))
    expect(p.pieces).toHaveLength(0)
    expect(g.seed).toBe(seed)
    addCode(g, p, "fe", 2 * PP, 100000)
    expect(p.pieces).toHaveLength(1)
    expect(g.seed).not.toBe(seed)
    expect(p.tech.fe.riskSum).toBe(PP * 100000)
    addCode(g, p, "be", 2 * CHUNK, 1000000)
    expect(p.pieces.slice(1).every((f) => f.bug && !f.found)).toBe(true)
    expect(coverage(p)).toBe(0)
  })
  it("dwie osoby sumują pracę, limit zakresu i brak drugiego zadania w kroku", () => {
    const g = initial().game,
      p = g.projects[0],
      a = prepare(g, "fe"),
      b = prepare(g, "fe", "senior")
    const total = production(a, 0) + production(b, 0)
    work(g)
    expect(p.tech.fe.done).toBe(total)
    expect(a.energy).toBe(100 * E - 0.015 * E)
    const bug = { ...piece(), found: true }
    p.pieces = [bug]
    p.tech.fe.done = p.tech.fe.need - 1
    work(g)
    expect(p.tech.fe.done).toBe(p.tech.fe.need)
    expect(bug.fixed).toBe(0)
    work(g)
    expect(bug.fixed).toBeGreaterThan(0)
  })
  it("PM działa także poza stanowiskiem, nie ma dwóch PM-ów", () => {
    const s = initial(),
      g = s.game,
      p = g.projects[0],
      pm = prepare(g, "pm", "senior"),
      e = prepare(g, "be")
    expect(pmBonus(g, p)).toBe(20)
    const expected = production(e, 20)
    work(g)
    expect(p.tech.be.done).toBe(expected)
    expect(pm.energy).toBe(100 * E - 0.015 * E)
    pm.energy = 0
    pm.activity = "coffee"
    expect(pmBonus(g, p)).toBe(20)
    const other = employee(people.find((a) => a.role === "pm" && a.level === "junior")!.id)
    g.staff.push(other)
    denied(s, { type: "assign", id: other.id, project: 1 }, "pmAlreadyAssigned")
    pm.desk = null
    expect(pmBonus(g, p)).toBe(0)
  })
  it("designer po technice, limit i bez błędów", () => {
    const g = initial().game,
      p = g.projects[0],
      d = prepare(g, "design")
    finish(p)
    const seed = g.seed
    work(g)
    expect(p.design).toBeGreaterThan(0)
    p.design = terms[p.template].design * PP - 1
    work(g)
    expect(p.design).toBe(150 * PP)
    expect(jobFor(g, d, p)).toBe("complete")
    expect(g.seed).toBe(seed)
  })
  it("warunki pracy, role i bezczynność", () => {
    const g = initial().game,
      e = prepare(g, "mobile"),
      p = g.projects[0]
    expect(jobFor(g, e, p)).toBe("wrongRole")
    expect(jobFor(g, e, undefined)).toBe("noProject")
    expect(missingRoles(g, p)).toEqual(["fe", "be", "ops"])
    const bad: Partial<Employee>[] = [
      { cell: null },
      { next: 12 },
      { activity: "couch" },
      { activity: "meeting" },
      { desk: 2 },
      { energy: 0 },
    ]
    bad.forEach((change) => {
      const a = { ...e, ...change }
      expect(["away", "exhausted"]).toContain(jobFor(g, a, p))
    })
    e.desk = null
    expect(jobFor(g, e, p)).toBe("noDesk")
    work(g)
    expect(e.energy).toBe(100 * E)
  })
})

describe("Testy, naprawy i oddanie", () => {
  it("test trwa 10 pp, nadwyżka idzie do kolejnego wolnego fragmentu", () => {
    const g = initial().game,
      p = g.projects[0],
      a = prepare(g, "qa"),
      b = prepare(g, "qa", "senior")
    expect(jobFor(g, a, p)).toBe("noTests")
    p.pieces = [{ ...piece(), tested: TEST - 10 }, { ...piece(false), tech: "be" }, piece()]
    p.tech.fe.done = 25 * PP
    p.tech.be.done = 10 * PP
    const aRate = production(a, 0),
      bRate = production(b, 0)
    work(g)
    expect(p.pieces.map((f) => f.tested)).toEqual([10 * PP, bRate, aRate - 10])
    expect(p.pieces.map((f) => f.found)).toEqual([true, false, false])
    expect(coverage(p)).toBe(28)
    p.pieces[1].tested = TEST - 1
    work(g)
    expect(p.pieces[1].found).toBe(false)
  })
  it("QA ujawnia błąd, developer zaczyna naprawę dopiero w następnym kroku", () => {
    const g = initial().game,
      p = g.projects[0]
    prepare(g, "qa")
    prepare(g, "fe")
    finish(p)
    p.pieces = [{ ...piece(), tested: TEST - 1 }]
    work(g)
    expect(p.pieces[0]).toMatchObject({ found: true, fixed: 0 })
    work(g)
    expect(p.pieces[0].fixed).toBeGreaterThan(0)
  })
  it("naprawy po 5 pp niezależnie, jedna osoba na błąd, wyłącznie swój zakres", () => {
    const g = initial().game,
      p = g.projects[0],
      a = prepare(g, "fe"),
      b = prepare(g, "fe", "senior")
    finish(p)
    p.pieces = [
      { ...piece(), tech: "be", found: true },
      { ...piece(), found: true },
      { ...piece(), found: true },
    ]
    const x = production(a, 0),
      y = production(b, 0)
    work(g)
    expect(p.pieces.map((f) => f.fixed)).toEqual([0, x, y])
    p.pieces[1].fixed = FIX - 1
    work(g)
    expect(p.pieces[1].fixed).toBe(5 * PP)
    const remaining = p.pieces[2].fixed,
      only = production(a, 0)
    work(g)
    expect(p.pieces[2].fixed).toBe(remaining + only)
  })
  it("raport liczy błędy ukryte i wykryte, kary nie zjadają zaliczki", () => {
    const s = initial(),
      p = s.game.projects[0]
    prepare(s.game, "fe")
    finish(p)
    p.pieces = [piece(), { ...piece(), found: true }, { ...piece(), found: true, fixed: FIX }]
    s.game.day = p.due + 2
    s.game.rep = 1
    const end = go(s, { type: "deliver", id: 1 })
    expect(end.game.archive[0]).toMatchObject({
      bugs: 2,
      hidden: 1,
      repaired: 1,
      timing: -6,
      quality: 3,
      delta: -3,
      payout: 10100,
      after: 0,
    })
    expect(end.game.staff[0]).toMatchObject({ project: null, desk: 1 })
  })
  it("przy terminie o 17:00 i podczas wyjścia bez kary, reputacja do 100", () => {
    const s = initial(),
      p = s.game.projects[0]
    finish(p)
    s.game.day = p.due
    s.game.phase = "exit"
    s.game.rep = 99
    const end = go(s, { type: "deliver", id: 1 })
    expect(end.game.archive[0]).toMatchObject({ timing: 4, payout: 10500, after: 100 })
  })
})

it("progi tablicy, bez odświeżania starych ofert i ponowne użycie najdawniej oddanych", () => {
  expect([0, 1, 2, 3, 4].map(availableLevel)).toEqual([1, 2, 2, 3, 3])
  const s = initial(),
    p = s.game.projects[0]
  finish(p)
  const g = go(s, { type: "deliver", id: p.id }).game
  const keep = g.board
  refillBoard(g)
  expect(g.board.slice(0, 2)).toEqual(keep)
  expect(g.board).not.toContain(4)
  g.archive = Array.from({ length: 19 }, (_, i) => ({ ...g.archive[0], template: (i + 6) % 19 }))
  g.board = []
  refillBoard(g)
  expect(g.board).toEqual([6, 7, 8])
})
