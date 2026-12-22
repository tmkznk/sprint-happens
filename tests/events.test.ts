import { it, expect, describe } from "vitest"
import { B, eventRules } from "../src/data/balance"
import { events } from "../src/data/copy"
import { advance, newGame } from "../src/engine"
import { finishArrival } from "../src/engine/motion"
import { planEvent, eligible, triggerEvent, extraVolume } from "../src/engine/events"
import { CHUNK, PP, TEST, DAY, M, ticks, draw } from "../src/engine/util"
import { officeAside } from "../src/ui/format"
import { denied, go, run, staffForStarter } from "./helpers"

function pending(id: number) {
  const s = staffForStarter()
  const g = s.game
  g.day = 5
  g.tick = 2355
  g.chapter = eventRules[id].chapter ?? 1
  g.event = { id, project: eventRules[id].scope ? 1 : null }
  s.preferred = 2
  return s
}

describe("Zdarzenia", () => {
  it("od 3 dnia, dokładny próg szansy, raz dziennie w przedziale 25–75%", () => {
    const g = newGame(544).game
    for (const d of [1, 2]) {
      g.day = d
      const seed = g.seed
      planEvent(g)
      expect(g.eventTick).toBeNull()
      expect(g.seed).toBe(seed)
    }
    g.day = 3
    let planned = 0
    const cases = new Set<number>()
    for (let i = 0; i < 500; i++) {
      const chance = draw({ ...g }, 100)
      cases.add(chance)
      planEvent(g)
      expect(g.eventTick !== null).toBe(chance < 35)
      if (g.eventTick !== null) {
        expect(g.eventTick).toBeGreaterThanOrEqual(1500)
        expect(g.eventTick).toBeLessThanOrEqual(4500)
        planned++
      }
    }
    expect(cases.has(34) && cases.has(35)).toBe(true)
    expect(planned).toBeGreaterThan(110)
    g.chapter = 0
    planEvent(g)
    expect(g.eventTick).toBeNull()
    expect(B.events.chance).toBe(35)
  })
  it("sprawdza warunek w chwili zdarzenia, wybiera poprawny projekt i chroni pięciodniową przerwę", () => {
    const s = newGame(72),
      g = s.game
    g.day = 7
    g.cash = -5
    g.broken = true
    triggerEvent(g)
    expect(g.event).toBeNull()
    g.eventTick = 1500
    g.eventDays = { 0: 3, 5: 4 }
    const start = go(run(s, 1499), { type: "accept", id: 4 })
    expect(start.game.event).toBeNull()
    start.game.cash = -5
    const waiting = advance(start, 2000)
    expect(waiting.game.tick).toBe(1500)
    expect(waiting.game.eventTick).toBeNull()
    expect(waiting.game.event).toEqual({ id: 1, project: 1 })
    expect(waiting.game.eventDays[1]).toBe(7)
    expect(eligible(waiting.game, 0)).toBeNull()
    expect(eligible({ ...waiting.game, day: 8 }, 0)).toEqual([1])
    expect(eligible({ ...waiting.game, day: 11 }, 1)).toBeNull()
    expect(eligible({ ...waiting.game, day: 12 }, 1)).toEqual([1])
    expect(waiting.speed).toBe(0)
    expect(advance(waiting, 20)).toBe(waiting)
    denied(waiting, { type: "speed", speed: 2 }, "eventPending")
    denied(waiting, { type: "event", option: -1 }, "unknownEventOption")
    const result = go(waiting, { type: "event", option: 1 })
    expect(result.speed).toBe(4)
    denied(result, { type: "event", option: 1 }, "noPendingEvent")
    expect(advance(result, DAY).game.phase).toBe("closed")
  })
  it("warunki wszystkich 16 zdarzeń, progi salda, składu, zakresów i rozdziałów", () => {
    const g = pending(0).game
    const allowed = () => events.flatMap((_, i) => (eligible(g, i) ? [i] : []))
    expect(allowed()).toEqual([0, 1, 2, 3, 5, 6, 7, 15])
    g.cash = 2999
    g.broken = true
    expect(allowed()).toEqual([0, 1, 5, 6, 7, 15])
    g.chapter = 2
    g.cash = 800
    expect(allowed()).toEqual([0, 1, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15])
    g.staff.pop()
    g.cash = 799
    g.projects[0].tech.be.need = 99 * PP
    g.projects[0].tech.fe.need = 29 * PP
    g.projects[0].tech.mobile.need = 10 * PP
    expect(allowed()).toEqual([0, 6, 9, 14, 15])
    g.cash = 0
    g.projects[0].tech.be.need = 100 * PP
    g.projects[0].tech.fe.need = 30 * PP
    expect(allowed()).toEqual([0, 5, 6, 9, 13, 14, 15])
    g.cash = -1
    expect(allowed()).toEqual([0, 5, 9, 13, 15])
    for (const scope of Object.values(g.projects[0].tech)) scope.done = scope.need
    g.event = null
    const d = go({ game: g, speed: 0, preferred: 1 }, { type: "deliver", id: 1 }).game
    expect(eligible(d, 4)).toEqual([1])
    expect(eligible({ ...d, day: 6 }, 4)).toEqual([1])
    expect(eligible({ ...d, day: 7 }, 4)).toBeNull()
  })
  it("zaokrągla zmiany do pełnych fragmentów, wynagrodzenie nie zmienia zaliczki", () => {
    const s = pending(0)
    const p = s.game.projects[0]
    const first = go(s, { type: "event", option: 1 })
    expect(first.game.projects[0]).toMatchObject({
      pay: 25200,
      due: p.due + 1,
      tech: { fe: { need: 310 * PP } },
    })
    expect(first.game.cash).toBe(s.game.cash)
    expect(p.tech.fe.need).toBe(250 * PP)
    p.tech.fe.need = 10 * PP
    expect(extraVolume(p, { frontendPercent: 25 })).toBe(CHUNK)
    expect(go(pending(13), { type: "event", option: 0 }).game.projects[0].tech.fe.need).toBe(330 * PP)
    expect(go(pending(1), { type: "event", option: 0 }).game.projects[0]).toMatchObject({
      pay: 27300,
      due: p.due + 2,
      tech: { mobile: { need: 80 * PP } },
    })
    expect(go(pending(9), { type: "event", option: 1 }).game.projects[0].due).toBe(p.due + 2)
  })
  it("każda z 33 odpowiedzi zgadza się z tabelą salda, reputacji i nastroju", () => {
    const changes = [
      [
        [0, 3, 0],
        [0, 0, 0],
        [0, -2, 0],
      ],
      [
        [0, 0, 0],
        [0, 0, 0],
      ],
      [
        [-400, 0, 0],
        [0, 0, 0],
      ],
      [
        [-1500, 3, 0],
        [0, 0, 0],
      ],
      [
        [0, 0, 0],
        [500, -2, 0],
      ],
      [
        [0, 0, 0],
        [0, 0, 0],
      ],
      [
        [-800, 2, 0],
        [0, 0, 0],
      ],
      [
        [0, 0, 0],
        [0, 0, -5],
      ],
      [
        [0, 0, 2],
        [0, 0, -2],
      ],
      [
        [0, 0, -4],
        [0, -2, 0],
      ],
      [
        [1000, 0, -5],
        [0, 0, 2],
      ],
      [
        [-800, 0, 4],
        [0, 0, -2],
      ],
      [
        [0, 0, -3],
        [0, -1, 3],
      ],
      [
        [0, 0, 3],
        [0, 0, -2],
      ],
      [
        [1500, 0, -3],
        [0, -1, 0],
      ],
      [
        [-300, 0, 3],
        [0, 0, -2],
      ],
    ]
    expect(events.length).toBe(16)
    for (const [id, event] of events.entries()) {
      expect(event.options.length).toBe(changes[id].length)
      for (const [option, [cash, rep, mood]] of changes[id].entries()) {
        const s = pending(id),
          g = s.game
        const after = go(s, { type: "event", option })
        expect(after.speed).toBe(2)
        expect(after.game.cash - g.cash).toBe(cash)
        expect(after.game.rep - g.rep).toBe(rep)
        expect(after.game.staff.every((e) => e.mood === (70 + mood) * M)).toBe(true)
        expect(after.game.ledger.length - g.ledger.length).toBe(cash ? 1 : 0)
        if (cash) expect(after.game.ledger.at(-1)).toMatchObject({ type: "event", subject: id, amount: cash })
      }
    }
  })
  it("przerwanie kawy i kolejki, bez odebrania energii", () => {
    const s = pending(2),
      [a, b] = s.game.staff
    a.activity = "coffee"
    a.item = 4
    a.energy = 8512556
    b.queue = { index: 1, kind: "coffee", manual: true, item: 4 }
    const next = go(s, { type: "event", option: 1 })
    expect(next.game.broken).toBe(true)
    expect(next.game.staff[0]).toMatchObject({ activity: "desk", energy: 8512556 })
    expect(next.game.staff[1].queue).toBeNull()
    denied(next, { type: "order", id: a.id, target: { item: 4 } }, "coffeeBroken")
    const morning = go(advance(next, 7000), { type: "settle" }, { type: "nextDay" })
    expect(morning.game.broken).toBe(false)
  })
  it("audyt dotyczy do dwóch ukrytych błędów Backend i nie dodaje pokrycia", () => {
    const s = pending(5),
      p = s.game.projects[0]
    p.pieces = Array.from({ length: 6 }, (_, i) => ({
      tech: i ? "be" : "fe",
      bug: i !== 1,
      found: i === 2,
      tested: i === 2 ? TEST : 0,
      fixed: 0,
    }))
    const after = go(s, { type: "event", option: 0 }).game.projects[0]
    expect(after.pieces.map((f) => f.found)).toEqual([false, false, true, true, true, false])
    expect(after.pieces.map((f) => f.tested)).toEqual(p.pieces.map((f) => f.tested))
  })
  it("pauza w produkcji trwa dokładnie 30 albo 56 s przy działającym zegarze", () => {
    for (const [id, seconds] of [
      [7, 30],
      [8, 56],
    ]) {
      const s = pending(id)
      finishArrival(s.game)
      for (const e of s.game.staff) e.nextSmoke = 10
      const result = advance(go(s, { type: "event", option: 0 }), ticks(seconds))
      expect(result.game.tick).toBe(s.game.tick + ticks(seconds))
      expect(result.game.projects[0].tech.fe.done).toBe(0)
      expect(advance(result).game.projects[0].tech.fe.done).toBeGreaterThan(0)
    }
  })
  it("scenki w celu misji pojawiają się na 20 sekund co 120 sekund i nie zmieniają stanu", () => {
    const g = staffForStarter().game
    const get = (tick: number) => officeAside({ ...g, tick })
    expect(get(1199)).toBeUndefined()
    expect(get(1199)).toBe(get(1400))
    expect(get(1200)).not.toBe(get(1199))
    expect(get(1399)).toBe(get(1200))
    expect(get(2400)).not.toBe(get(1200))
    expect(g.tick).toBe(0)
  })
})
