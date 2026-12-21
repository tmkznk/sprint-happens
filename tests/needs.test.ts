import { describe, it, expect } from "vitest"
import { advance, newGame } from "../src/engine"
import { people } from "../src/data/copy"
import { at, seats } from "../src/engine/grid"
import { aim, home } from "../src/engine/motion"
import { needs, smokeTimes } from "../src/engine/needs"
import { badConditions, employee, moodStep } from "../src/engine/staff"
import { E, M, warning } from "../src/engine/util"
import { go, run } from "./helpers"

function worker(energy: number, id = 1) {
  const s = newGame(13)
  const e = employee(id)
  e.desk = 1
  e.cell = seats(s.game.furniture[0])[0]
  e.energy = energy * E
  s.game.staff = [e]
  s.game.payroll = [e.id]
  home(s.game, e)
  return s
}
function takeMachine(s: ReturnType<typeof worker>, queued: boolean) {
  const a = employee(2)
  a.cell = at(12, 2)
  aim(a, "coffee", a.cell, 4)
  s.game.staff.push(a)
  if (queued) {
    const b = employee(3)
    b.cell = at(9, 8)
    aim(b, "idle", b.cell)
    b.queue = { index: 1, item: 4, kind: "coffee", manual: true }
    s.game.nextQueue = 2
    s.game.staff.push(b)
  }
}
describe("Przerwy", () => {
  it.each([
    [61, "desk"],
    [60, "coffee"],
    [35, "coffee"],
    [15, "couch"],
    [0, "couch"],
  ] as const)("energia %i → %s", (n, activity) => {
    const g = worker(n).game
    needs(g)
    expect(g.staff[0].activity).toBe(activity)
  })
  it("progi 60, 35, 15 przy zajętej kawie, kolejka i pierwszeństwo", () => {
    const s = worker(60),
      g = s.game,
      e = g.staff[0]
    takeMachine(s, false)
    needs(g)
    expect(e.activity).toBe("desk")
    expect(e.queue).toBeNull()
    e.energy = 35 * E
    needs(g)
    expect(e.queue?.kind).toBe("coffee")
    const t = worker(35)
    takeMachine(t, true)
    needs(t.game)
    expect(t.game.staff[0].activity).toBe("couch")
    expect(t.game.staff[2].queue?.manual).toBe(true)
    t.game.staff.splice(1, 1)
    needs(t.game)
    expect(t.game.staff[1]).toMatchObject({ activity: "coffee", item: 4, queue: null })
    const u = worker(15)
    u.game.furniture = u.game.furniture.filter((f) => f.kind !== "couch")
    needs(u.game)
    expect(u.game.staff[0].activity).toBe("coffee")
    const v = worker(15)
    v.game.furniture = v.game.furniture.filter((f) => f.kind !== "couch")
    takeMachine(v, false)
    needs(v.game)
    expect(v.game.staff[0].queue?.kind).toBe("any")
  })
  it("osoba bez biurka zwalnia ekspres dla kolejnej z kolejki", () => {
    const s = worker(65)
    takeMachine(s, false)
    const b = run(go(s, { type: "order", id: 1, target: { item: 4 } }), 650)
    const [seated, withoutDesk] = b.game.staff
    expect(seated).toMatchObject({ queue: null, energy: 80 * E, activity: "desk" })
    expect(withoutDesk).toMatchObject({ desk: null, activity: "idle" })
    expect(withoutDesk.cell).not.toBe(at(12, 2))
    expect(withoutDesk.target).toBe(withoutDesk.cell)
  })
  it("równe 20 s kawy daje 15 punktów, w trakcie bez pracy", () => {
    const s = worker(50),
      a = s.game.staff[0]
    a.cell = at(12, 2)
    aim(a, "coffee", a.cell, 4)
    const b = run(s, 199)
    expect(b.game.staff[0]).toMatchObject({ activity: "coffee", energy: 50 * E + 199 * 7500 })
    expect(advance(b).game.staff[0]).toMatchObject({ activity: "desk", energy: 65 * E })
  })
  it("kanapa daje 1/s do 90, rozkaz trwa co najmniej 20 s, limit 90 s", () => {
    const s = worker(15),
      a = s.game.staff[0]
    a.cell = at(8, 3)
    aim(a, "couch", a.cell, 3)
    expect(run(s, 749).game.staff[0].activity).toBe("couch")
    expect(run(s, 750).game.staff[0]).toMatchObject({ energy: 90 * E, activity: "desk" })
    a.energy = 98 * E
    const ordered = go(s, { type: "order", id: 1, target: { item: 3 } })
    expect(run(ordered, 199).game.staff[0]).toMatchObject({
      activity: "couch",
      energy: 100 * E,
      crunch: false,
    })
    expect(run(ordered, 200).game.staff[0].activity).toBe("desk")
    a.energy = 0
    expect(run(s, 900).game.staff[0]).toMatchObject({ energy: 90 * E, activity: "desk" })
  })
  it("crunch do 15, ręczne przerwanie odpoczynku nie odbiera odzyskanej energii", () => {
    const s = worker(25)
    const q = run(go(s, { type: "order", id: 1, target: { item: 1 } }), 10)
    expect(q.game.staff[0]).toMatchObject({ activity: "desk", energy: 25 * E, crunch: true })
    q.game.staff[0].energy = 15 * E
    const b = advance(q, 400)
    expect(b.game.staff[0]).toMatchObject({ activity: "couch", crunch: false })
    const before = b.game.staff[0].energy
    expect(before).toBeGreaterThan(15 * E)
    const c = go(b, { type: "speed", speed: 0 }, { type: "sell", id: 3 })
    expect(c.game.staff[0]).toMatchObject({ activity: "desk", energy: before })
  })
  it("kawa ma pierwszeństwo przed zaległym papierosem, rozkaz czyści zaległości", () => {
    const id = people.find((p) => p.smokes === 8)!.id
    const s = worker(55, id),
      e = s.game.staff[0]
    const tt = smokeTimes(id)
    expect(tt).toHaveLength(8)
    expect(tt[1] - tt[0]).toBe(750)
    expect(tt).toEqual(smokeTimes(id))
    s.game.tick = tt[2]
    needs(s.game)
    expect(e).toMatchObject({ smokeDue: true, activity: "coffee", nextSmoke: 3 })
    const c = go(s, { type: "order", id, target: { item: 1 } })
    expect(c.game.staff[0].smokeDue).toBe(false)
    e.energy = 90 * E
    home(s.game, e)
    needs(s.game)
    expect(e.activity).toBe("smoke")
    expect(e.smokeDue).toBe(false)
    e.cell = e.target
    expect(run(s, 119).game.staff[0].activity).toBe("smoke")
    expect(run(s, 120).game.staff[0]).toMatchObject({ energy: 90 * E, activity: "desk" })
  })
})

describe("Zadowolenie", () => {
  it("60 s tolerancji, potem −2/min, za dobre warunki powrót z obu stron", () => {
    const s = worker(100),
      e = s.game.staff[0]
    expect(e.mood).toBe(70 * M)
    expect(badConditions(e)).toBe(false)
    e.desk = null
    const b = run(s, 600)
    expect(b.game.staff[0]).toMatchObject({ mood: 70 * M, badTicks: 600 })
    const c = advance(b, 600)
    expect(c.game.staff[0].mood).toBe(68 * M)
    c.game.staff[0].desk = 1
    expect(advance(c, 600).game.staff[0]).toMatchObject({ mood: 69 * M, badTicks: 0 })
    c.game.staff[0].mood = 72 * M
    expect(advance(c, 600).game.staff[0].mood).toBe(71 * M)
    expect(advance(c, 1500).game.staff[0].mood).toBe(70 * M)
  })
  it("poniżej 25 przez 600 s bez przerwy, odejście nie anuluje dniówki", () => {
    const g = worker(100).game,
      e = g.staff[0]
    e.mood = 25 * M
    e.desk = null
    expect(warning(e)).toBe(false)
    e.mood--
    expect(warning(e)).toBe(true)
    for (let n = 0; n < 5999; n++) moodStep(g)
    expect(e.lowTicks).toBe(5999)
    expect(g.staff.length).toBe(1)
    moodStep(g)
    expect(g.staff.length).toBe(0)
    expect(g.payroll).toContain(1)
    expect(g.departed[0]).toMatchObject({ reason: "quit", id: 1 })
  })
  it("odzyskanie 25 zeruje licznik, bez projektu nie ma straty", () => {
    const g = worker(100).game,
      e = g.staff[0]
    e.mood = 25 * M - 1
    e.lowTicks = 5999
    moodStep(g)
    expect(e).toMatchObject({ mood: 25 * M, lowTicks: 0 })
    e.energy = 15 * E
    expect(badConditions(e)).toBe(true)
    aim(e, "couch", e.cell, 3)
    expect(badConditions(e)).toBe(false)
    e.queue = { kind: "any", index: 3, item: null, manual: false }
    expect(badConditions(e)).toBe(true)
  })
})
