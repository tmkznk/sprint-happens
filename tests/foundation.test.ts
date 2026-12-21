import { describe, it, expect } from "vitest"
import { command, advance, frame, newGame } from "../src/engine"
import { book, today } from "../src/engine/economy"
import { complete, designRating, designScore, lateness, payout, qualityScore } from "../src/engine/projects"
import { DAY, PP, formattedTime } from "../src/engine/util"
import { B, terms } from "../src/data/balance"
import { people } from "../src/data/copy"
import { denied, find, go, run, staffForStarter } from "./helpers"

describe("Kalendarz i odtwarzanie", () => {
  it("start, 6000 kroków, 75 s na godzinę, maksymalna klatka", () => {
    const s = newGame(7)
    expect(s.game).toMatchObject({ day: 1, cash: 15000, rep: 50, staff: [], tick: 0, phase: "work" })
    expect(s.game.furniture.map((f) => f.kind)).toEqual(["desk", "desk", "couch", "coffee"])
    expect(formattedTime(s.game)).toBe("9:00")
    expect(s.speed).toBe(0)
    expect(advance(s, 500)).toBe(s)
    expect(frame(go(s, { type: "speed", speed: 4 }), 10000).session.game.tick).toBe(10)
    expect(formattedTime(run(s, 750).game)).toBe("10:00")
    expect(run(s, 5999).game.phase).toBe("work")
    expect(run(s, 6000).game.phase).toBe("closed")
    expect(formattedTime(run(s, 6000).game)).toBe("17:00")
    denied(s, { type: "speed", speed: 3 as 1 }, "invalidSpeed")
  })
  it("1×, 2×, 4× i zatrzymane odtworzenie w połowie dają identyczny świat", () => {
    const initial = staffForStarter()
    const serialized = JSON.stringify(initial)
    function replay(speed: 1 | 2 | 4, reload = false) {
      let s = go(initial, { type: "speed", speed })
      let rest = 0
      while (s.speed) {
        const next = frame(s, 100, rest)
        rest = next.rest
        s = next.session
        if (reload && s.game.tick === 3000) {
          const saved = JSON.parse(JSON.stringify(s))
          saved.speed = 0
          s = go(saved, { type: "speed", speed })
        }
      }
      return s
    }
    const a = replay(1)
    expect(a.game.tick).toBe(DAY)
    expect(a.game.projects[0].tech.fe.done).toBeGreaterThan(70 * PP)
    expect(a.game.projects[0].pieces.length).toBeGreaterThan(10)
    expect(replay(4).game).toEqual(a.game)
    expect(replay(2).game).toEqual(a.game)
    expect(replay(4, true).game).toEqual(a.game)
    expect(run(initial).game).toEqual(a.game)
    expect(JSON.stringify(initial)).toBe(serialized)
  })
  it("wyjście, pauza, raport i przyjście nie zużywają czasu pracy", () => {
    const s = run(staffForStarter(), DAY)
    expect(s.game.phase).toBe("exit")
    const close = advance(s, 600)
    expect(close.speed).toBe(0)
    expect(close.game.staff.every((e) => e.cell === null)).toBe(true)
    expect(close.game.projects).toEqual(s.game.projects)
    denied(close, { type: "hire", id: 1 }, "phaseNotAllowed")
    const next = go(close, { type: "settle" }, { type: "nextDay" })
    expect(next.game.phase).toBe("arrival")
    expect(next.game.day).toBe(2)
    expect(next.speed).toBe(4)
    expect(next.game.staff.map((e) => e.energy)).toEqual([1e7, 1e7, 1e7])
    const moving = advance(next, 4)
    expect(moving.game.tick).toBe(0)
    expect(moving.game.projects).toEqual(s.game.projects)
    denied(moving, { type: "accept", id: 0 }, "phaseNotAllowed")
    expect(advance(next, 600).game.phase).toBe("work")
  })
})

describe("Rynek i pieniądze", () => {
  it("21 miejsc, po jednej osobie z pary, podmiana i wyczerpanie puli", () => {
    let s = newGame(3)
    const pairs = s.game.market.map((id) => people[id].role + people[id].level)
    expect(new Set(pairs).size).toBe(21)
    for (let i = 0; i < 3; i++) {
      const id = find(s, "fe", "mid")
      s = go(s, { type: "hire", id }, { type: "fire", id })
      denied(s, { type: "hire", id }, "unknownCandidate")
    }
    expect(s.game.market.length).toBe(20)
    expect(s.game.departed.length).toBe(3)
    expect(today(s.game)).toMatchObject({ salary: 1500, rent: 1000, forecast: 12500 })
    const end = go(run(s), { type: "settle" })
    expect(end.game.cash).toBe(12500)
    denied(end, { type: "settle" }, "phaseNotAllowed")
    expect(book(end.game, "salary-1", "salary", -1500)).toBe("duplicateOperation")
  })
  it("D + 3, saldo równe zero kasuje licznik, dług pozwala przyjąć ofertę", () => {
    let s = newGame(1337)
    s.game.cash = 999
    s = go(run(s), { type: "settle" })
    expect(s.game.deadline).toBe(4)
    s = go(s, { type: "nextDay" })
    denied(s, { type: "hire", id: s.game.market[0] }, "inDebt")
    denied(
      { ...s, speed: 0 },
      { type: "place", placement: { kind: "desk", x: 4, y: 6, rotation: 0 } },
      "inDebt",
    )
    expect(go(s, { type: "accept", id: 4 }).game.cash).toBe(10499)
    s.game.cash = 1000
    s = go(run(s), { type: "settle" })
    expect(s.game.deadline).toBeNull()
    for (let day = 3; day <= 6; day++) {
      s = run(go(s, { type: "nextDay" }))
      if (s.game.event) s = run(go(s, { type: "event", option: 1 }))
      s = go(s, { type: "settle" })
      expect(s.game.deadline).toBe(6)
      expect(s.game.result).toBe(day === 6 ? "lost" : null)
    }
    denied(s, { type: "nextDay" }, "missionEnded")
    expect(advance(s)).toBe(s)
  })
  it("zwycięstwo wyłącznie po kosztach, przy jednoczesnym spełnieniu 3 progów", () => {
    const s = run(newGame(10))
    for (const [delivered, cash, rep, result] of [
      [5, 51000, 65, null],
      [6, 50999, 65, null],
      [6, 51000, 64, null],
      [6, 51000, 65, "won"],
    ] as const) {
      const end = go({ ...s, game: { ...s.game, delivered, cash, rep } }, { type: "settle" })
      expect(end.game.result).toBe(result)
      if (result) denied(end, { type: "speed", speed: 0 }, "missionEnded")
    }
  })
})

describe("Projekty", () => {
  it("oferty, brak duplikatów, pieniądze, termin i zamknięcie", () => {
    const s = newGame(10)
    expect(s.game.board).toContain(4)
    expect(new Set(s.game.board).size).toBe(3)
    expect(s.game.board.every((i) => terms[i].level === 1)).toBe(true)
    const active = go(s, { type: "accept", id: 4 })
    expect(active.game.cash).toBe(25500)
    const p = active.game.projects[0]
    expect(p.due).toBe(11)
    expect(lateness(p, 11)).toBe(0)
    expect(payout(p, 12)).toBe(10300)
    expect(payout(p, 999)).toBe(0)
    expect(active.game.board.length).toBe(2)
    denied(active, { type: "accept", id: 4 }, "unknownOffer")
    denied(active, { type: "deliver", id: 1 }, "projectIncomplete")
    expect(complete(p)).toBe(false)
    for (const s of Object.values(p.tech)) s.done = s.need
    const end = go(run(active), { type: "deliver", id: 1 })
    expect(end.game.archive[0]).toMatchObject({ quality: 4, timing: 4, design: 0, payout: 10500 })
    expect(end.game.cash).toBe(36000)
    denied(end, { type: "deliver", id: 1 }, "projectClosed")
    expect(end.game.ledger.reduce((a, b) => a + b.amount, 0)).toBe(end.game.cash)
  })
  it("wzór jakości i opcjonalnego designu", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((b) => qualityScore(b, 100))).toEqual([4, 0, -4, -8, -12, -16, -16])
    expect(qualityScore(1, 200)).toBe(2)
    expect([0, 1, 100, 101, 450, 700].map(designRating)).toEqual([0, 1, 1, 2, 5, 5])
    const p = staffForStarter().game.projects[0]
    p.design = 75 * PP
    expect(designScore(p)).toBe(1)
    expect(B.work.chunk).toBe(10)
  })
  it("polecenia są czystymi przejściami", () => {
    const s = newGame(5)
    expect(command(s, { type: "accept", id: 4 })).toEqual(command(s, { type: "accept", id: 4 }))
    expect(s).toEqual(newGame(5))
  })
})
