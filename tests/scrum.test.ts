import { describe, it, expect } from "vitest"
import { cards, people } from "../src/data/copy"
import { newGame, advance } from "../src/engine"
import { at, grid, seats } from "../src/engine/grid"
import { finishArrival } from "../src/engine/motion"
import {
  atTable,
  ceremonies,
  ceremonyDuration,
  meetingEnd,
  meetingPlaces,
  morningTick,
  retroTick,
  sprintDay,
  startMorning,
  tableFor,
} from "../src/engine/scrum"
import { employee, master, refreshMarket } from "../src/engine/staff"
import type { Game, Level, Session } from "../src/engine/types"
import { DAY, E, M, PP, ticks } from "../src/engine/util"
import { bonuses, production, risk, work } from "../src/engine/work"
import { encode, decode } from "../src/platform/schema"
import { denied, find, go, run } from "./helpers"
import { Player } from "./player"

function company(level: Level = "senior") {
  const s = newGame(8)
  const g = s.game
  g.chapter = 2
  g.furniture = []
  refreshMarket(g)
  const b = new Player(s)
  b.act({ type: "accept", id: 4 })
  expect(b.buy({ kind: "table" })).toBe(true)
  b.add("sm", level)
  b.add("fe")
  b.add("be")
  b.add("qa")
  b.buy({ kind: "coffee" })
  b.assign()
  finishArrival(b.g)
  return b.s
}
function start(level: Level = "senior", goal: number | null = 1) {
  const s = company(level)
  startMorning(s.game)
  return go(s, { type: "goal", project: goal })
}
function skipToLast(s: Session) {
  s.game.day = 5
  s.game.sprint!.morningDone = true
  s.game.tick = retroTick(s.game) - 1
  return s
}
const roundTrip = (s: Session) => decode(encode({ session: s, story: null, delivery: null }))!.session

describe("Początek sprintu, cele i warunki", () => {
  it("24 pary, jeden Scrum Master, z biurkiem i stołem od rana, bez przydziału", () => {
    const s = company(),
      g = s.game
    const sm = master(g)!,
      table = tableFor(g)!
    expect(sm.desk).not.toBeNull()
    expect(g.sprint).toBeNull()
    expect(table.x).toBeGreaterThanOrEqual(7)
    expect(table.y).toBeLessThan(6)
    denied(s, { type: "assign", id: sm.id, project: 1 }, "notAssignable")
    denied(s, { type: "hire", id: find(s, "sm", "mid") }, "scrumMasterExists")
    for (const cmd of [
      { type: "desk", id: sm.id, desk: null },
      { type: "sell", id: table.id },
      { type: "fire", id: sm.id },
    ] as const) {
      const without = go(s, cmd)
      startMorning(without.game)
      expect(without.game.sprint).toBeNull()
    }
    const morning = go(run(s), { type: "settle" }, { type: "nextDay" })
    expect(morning.game.sprint).toMatchObject({ pending: true, start: 2 })
    expect(morning.speed).toBe(0)
    expect(morning.game.tick).toBe(0)
    expect(roundTrip(morning)).toEqual(morning)
    denied(morning, { type: "hire", id: g.market[0] }, "sprintGoalPending")
    denied(morning, { type: "goal", project: 123 }, "unknownProject")
    const day = go(morning, { type: "goal", project: 1 })
    expect(day.speed).toBe(4)
    expect(sprintDay(day.game)).toBe(1)
    denied(day, { type: "goal", project: null }, "noPendingGoal")
  })
  it("utrata stołu lub SM przerywa bez kary, utrata biurka pozostawia spotkanie i karty", () => {
    const s = advance(start(), 800),
      sm = master(s.game)!
    s.game.cards = [6]
    const noDesk = go(s, { type: "desk", id: sm.id, desk: null })
    expect(noDesk.game.meeting).toBeTruthy()
    expect(noDesk.game.sprint?.goal).toBe(1)
    expect(bonuses(noDesk.game).work).toBe(10)
    for (const c of [
      { type: "fire", id: sm.id },
      { type: "sell", id: tableFor(s.game)!.id },
    ] as const) {
      const n = go(s, { type: "speed", speed: 0 }, c)
      expect(n.game.meeting).toBeNull()
      expect(n.game.sprint).toBeNull()
      expect(n.game.staff.some((a) => a.activity === "meeting")).toBe(false)
      expect(n.game.rep).toBe(50)
      expect(bonuses(n.game).work).toBe(0)
      expect(n.game.cards).toEqual([6])
    }
  })
  it("podlega rozliczeniu raz, za oddanie do końca dnia 5, za brak celu nic", () => {
    for (const what of ["won", "lost", "none"] as const) {
      let s = start("senior", what === "none" ? null : 1)
      const g = s.game
      g.day = 5
      g.tick = DAY
      g.phase = "closed"
      if (what === "won") {
        for (const t of Object.values(g.projects[0].tech)) t.done = t.need
        s = go(s, { type: "deliver", id: 1 })
        expect(s.game.sprint?.delivered).toBe(true)
      }
      const result = go(s, { type: "settle" })
      expect(result.game.sprint).toBeNull()
      expect(result.game.report!.goal).toBe(what === "none" ? null : what)
      expect(result.game.rep - s.game.rep).toBe(what === "won" ? 3 : what === "lost" ? -2 : 0)
      for (const a of result.game.staff)
        expect(a.mood / M).toBe(what === "won" ? 75 : what === "lost" ? 67 : 70)
      denied(result, { type: "settle" }, "phaseNotAllowed")
      const next = go(result, { type: "nextDay" })
      expect(next.game.sprint).toMatchObject({ start: 6, pending: true })
    }
  })
  it("próg rozdziału 2 po kosztach oraz premii sprintu, bez przedwczesnej wygranej", () => {
    const s = start()
    const g = s.game
    g.day = 5
    g.tick = DAY
    g.phase = "closed"
    g.payroll = []
    g.sprint!.delivered = true
    for (const [delivered, cash, rep, result] of [
      [9, 121000, 72, null],
      [10, 120999, 72, null],
      [10, 121000, 71, null],
      [10, 121000, 72, "won"],
    ] as const) {
      const next = go({ ...s, game: { ...g, delivered, cash, rep } }, { type: "settle" })
      expect(next.game.result).toBe(result)
    }
  })
})
describe("Ceremonie", () => {
  it("planowanie i daily zaczynają się o 10:00, trwają według poziomu od pierwszego uczestnika", () => {
    expect(morningTick).toBe(750)
    for (const [level, daily] of [
      ["junior", 56],
      ["mid", 38],
      ["senior", 19],
    ] as const) {
      for (const day of [1, 2]) {
        const s = start(level)
        s.game.day = day
        const before = advance(s, 749)
        expect(before.game.meeting).toBeNull()
        let at = advance(before)
        const m = at.game.meeting!
        expect(m).toMatchObject({
          start: 750,
          type: day === 1 ? "planning" : "daily",
          duration: ticks(daily * (day === 1 ? 2 : 1)),
          first: null,
        })
        expect(m.invited).toHaveLength(4)
        const energy = at.game.staff.map((e) => e.energy)
        while (at.game.meeting && at.game.meeting.first === null) at = advance(at, 1)
        expect(at.game.meeting?.first).toBeGreaterThan(750)
        expect(at.game.staff.some(atTable)).toBe(true)
        const middle = roundTrip(at)
        const last = advance(middle, m.duration - 1)
        expect(last.game.meeting).not.toBeNull()
        expect(last.game.staff.map((e) => e.energy)).toEqual(energy)
        expect(last.game.staff.every(atTable)).toBe(true)
        const after = advance(last)
        expect(after.game.meeting).toBeNull()
        expect(after.game.staff.every((e) => e.daily)).toBe(true)
        expect(advance(at, m.duration)).toEqual(after)
      }
    }
  })
  it("osoba na przerwie dołącza później, rozkaz wyklucza z daily", () => {
    const s = start("junior")
    const first = s.game.staff[1],
      second = s.game.staff[2]
    s.game.tick = 749
    const coffee = s.game.furniture.find((f) => f.kind === "coffee")!
    let a = go(s, { type: "order", id: first.id, target: { item: coffee.id } })
    a = advance(a)
    expect(a.game.staff[1].activity).toBe("coffee")
    a = go(a, { type: "order", id: second.id, target: { item: second.desk! } })
    expect(a.game.meeting?.excluded).toEqual([second.id])
    a = advance(a, 500)
    expect(atTable(a.game.staff[1])).toBe(true)
    expect(atTable(a.game.staff[2])).toBe(false)
    a = advance(a, 850)
    expect(a.game.staff[1].daily).toBe(true)
    expect(a.game.staff[2].daily).toBe(false)
  })
  it("maksymalnie 8 siedzących i 8 stojących, bez zablokowania wejścia", () => {
    const s = start()
    const g = s.game
    const table = { ...tableFor(g)!, x: 6, y: 10, rotation: 0 as const }
    g.furniture = [table]
    const spots = meetingPlaces(g, table)
    expect(spots).toHaveLength(16)
    expect(new Set(spots.slice(0, 8))).toEqual(new Set(seats(table)))
    expect(new Set(spots).size).toBe(16)
    expect(spots.every((p) => grid(g).walk.has(p))).toBe(true)
    const sm = master(g)!
    g.staff = [
      sm,
      ...people
        .filter((p) => p.role !== "sm")
        .slice(1, 19)
        .map((p, i) => {
          const a = employee(p.id)
          a.cell = at(i + 1, 7)
          a.project = 1
          return a
        }),
    ]
    g.staff.at(-1)!.project = null
    g.tick = 749
    ceremonies(g)
    expect(g.meeting!.invited.length).toBe(16)
    expect(g.staff.slice(16).every((e) => e.activity !== "meeting")).toBe(true)
  })
  it("przy braku uczestników koniec najpóźniej 60 s po planie, nikt nie zyskuje premii", () => {
    const s = advance(start(), 750)
    const m = s.game.meeting!
    m.excluded = m.invited.slice()
    for (const a of s.game.staff) a.activity = "idle"
    const capped = meetingEnd(m)
    expect(capped).toBe(750 + 380 + 600)
    s.game.tick = capped - 1
    ceremonies(s.game)
    expect(s.game.meeting).toBeNull()
    expect(s.game.staff.some((a) => a.daily)).toBe(false)
  })
  it("retro mieści się przed końcem pracy, także przy wydłużeniu i przy dojściu o 17:00", () => {
    for (const [level, seconds] of [
      ["junior", 112],
      ["mid", 76],
      ["senior", 38],
    ] as const) {
      const s = start(level)
      expect(retroTick(s.game)).toBe(Math.min(5100, 6000 - 600 - seconds * 10))
      s.game.cards = [1]
      expect(ceremonyDuration(s.game, "retro")).toBe(seconds * 12)
      const meeting = advance(skipToLast(s))
      expect(meeting.game.meeting?.type).toBe("retro")
      const m = meeting.game.meeting!
      expect(m.start + m.duration + 600).toBeLessThanOrEqual(6000)
      m.excluded = m.invited.slice()
      for (const a of meeting.game.staff) a.activity = "idle"
      const end = advance(meeting, 2000)
      expect(end.speed).toBe(0)
      expect(end.game.retro).toHaveLength(3)
      expect(end.game.tick).toBe(m.start + m.duration + 600)
    }
  })
})

describe("Długotrwałe usprawnienia", () => {
  it("trzy różne nieaktywne propozycje, wymiana przy limicie albo pominięcie, trwałe po zapisie", () => {
    const s = skipToLast(start())
    s.game.cards = [0, 5, 9]
    const offer = run(s, 2500)
    expect(offer.game.retro).toHaveLength(3)
    const retro = offer.game.retro!
    expect(new Set([...offer.game.cards, ...retro]).size).toBe(6)
    expect(roundTrip(offer)).toEqual(offer)
    denied(offer, { type: "speed", speed: 2 }, "retroPending")
    denied(offer, { type: "retro", card: 9 }, "unknownCard")
    denied(offer, { type: "retro", card: retro[0] }, "cardLimit")
    denied(offer, { type: "retro", card: retro[0], replace: 3 }, "cardLimit")
    expect(go(offer, { type: "retro", card: null }).game.cards).toEqual([0, 5, 9])
    const selected = go(offer, { type: "retro", card: retro[0], replace: 0 })
    expect(selected.game.cards).toEqual([retro[0], 5, 9])
    expect(selected.speed).toBe(s.preferred)
    denied(selected, { type: "retro", card: null }, "noPendingRetro")
    const first = go({ ...offer, game: { ...offer.game, cards: [] } }, { type: "retro", card: retro[1] })
    expect(first.game.cards).toEqual([retro[1]])
  })
  it("wszystkie karty mają liczbowe efekty z tabeli, a ryzyko nie spada poniżej zera", () => {
    const g = start().game
    const values = [
      [-30, -10, 0, 0, 0, 0],
      [0, 0, 0, -10, 0, 20],
      [-50, -20, 0, 0, 0, 0],
      [0, -5, 0, 0, 2, 0],
      [0, -5, 25, 0, 0, 0],
      [0, 0, 0, 0, -1, -30],
      [0, 10, 0, 0, -1, 0],
      [-25, -10, 0, 0, 0, 0],
      [10, 0, 0, 0, 0, -50],
      [0, -5, 0, -15, 0, 0],
      [0, -10, 0, 0, 2, 0],
    ]
    expect(cards).toHaveLength(values.length)
    for (const [id, expected] of values.entries())
      expect(Object.values(bonuses({ ...g, cards: [id] }))).toEqual(expected)
    g.cards = [0, 2, 7]
    expect(risk(g.staff[1], bonuses(g).risk)).toBe(0)
    g.cards = [5, 8, 1]
    expect(ceremonyDuration(g, "daily")).toBe(76)
  })
  it("dodaje wydajność celu, daily i kart do pracy i testów oraz zmienia zużycie energii", () => {
    const g = start().game
    const p = g.projects[0]
    const [, fe, , qa] = g.staff
    p.tech.be.done = 10 * PP
    p.pieces = [{ tech: "be", found: false, bug: false, fixed: 0, tested: 0 }]
    fe.daily = qa.daily = true
    g.cards = [4, 6, 9]
    const expectedFE = production(fe, 15 + 10 - 5 + 10 - 5)
    const expectedQA = production(qa, 15 + 10 - 5 + 10 - 5 + 25)
    work(g)
    expect(p.tech.fe.done).toBe(expectedFE)
    expect(p.pieces[0].tested).toBe(expectedQA)
    expect(fe.energy).toBe(100 * E - 1275)
    expect(qa.energy).toBe(fe.energy)
  })
  it("zmiany nastroju na początku każdego dnia, także przy aktywnym sprincie", () => {
    const g: Game = start().game
    g.cards = [3, 6, 10]
    g.day = 2
    startMorning(g)
    expect(g.staff[0].mood).toBe(73 * M)
    g.day = 3
    startMorning(g)
    expect(g.staff[0].mood).toBe(76 * M)
  })
})
