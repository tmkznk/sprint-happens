import { describe, expect, it } from "vitest"
import { B, eventRules } from "../src/data/balance"
import { advance, newGame } from "../src/engine"
import { edit, emptyLevel, initialBrush, inspect } from "../src/editor/model"
import { levelSession } from "../src/editor/session"
import type { Level } from "../src/engine/level"
import type { Rotation } from "../src/engine/types"
import { awaitingBathroom, inBathroom } from "../src/engine/bathrooms"
import { eligible } from "../src/engine/events"
import { at, distance, grid, placementError, seats } from "../src/engine/grid"
import { finishArrival, home, resetMorning } from "../src/engine/motion"
import { order } from "../src/engine/needs"
import { employee } from "../src/engine/staff"
import { bathroomTime, occupant, startOutbreak } from "../src/engine/toilet"
import { DAY, E, ready, ticks } from "../src/engine/util"
import { decode, encode } from "../src/platform/schema"
import { status } from "../src/ui/format"
import { go, staffForStarter } from "./helpers"

const outbreak = eventRules.findIndex((r) => r.outbreak)
function alone() {
  const s = newGame(10)
  const e = employee(0)
  e.desk = 1
  e.cell = seats(s.game.furniture[0])[0]
  s.game.staff = [e]
  s.game.payroll = [0]
  home(s.game, e)
  s.speed = 1
  return s
}

function furnish(
  level: Level,
  x: number,
  y: number,
  side: "left" | "top" | "bottom" = "bottom",
  withSink = true,
) {
  let l = edit(level, { ...initialBrush, tool: "room" }, { x, y }, { x: x + 4, y: y + 4 }).level
  function put(tool: "door" | "toilet" | "sink", dx: number, dy: number, rotation: Rotation) {
    const result = edit(l, { ...initialBrush, tool, rotation }, { x: x + dx, y: y + dy })
    expect(result.error).toBeUndefined()
    l = result.level
  }
  if (side === "left") {
    put("door", 0, 2, 0)
    put("toilet", 3, 1, 90)
    if (withSink) put("sink", 3, 3, 90)
  } else {
    const top = side === "top"
    put("door", 2, top ? 0 : 4, top ? 0 : 180)
    put("toilet", 1, top ? 3 : 1, top ? 180 : 0)
    if (withSink) put("sink", 3, top ? 3 : 1, top ? 180 : 0)
  }
  expect(inspect(l).issues).toEqual([])
  return l
}

describe("Łazienka", () => {
  it("z toalety bez umywalki idzie od razu do wyjścia i wpuszcza następną osobę", () => {
    const l = furnish(emptyLevel(), 8, 0, "bottom", false)
    const trial = levelSession(l, true, true)
    expect(grid(trial.game).bathrooms[0].sink).toBeUndefined()
    let s = go(trial, { type: "event", option: 0 })
    const went = new Set<number>()
    for (let i = 0; i < ticks(130); i++) {
      const old = s.game.staff
      s = advance(s)
      for (const [j, e] of s.game.staff.entries()) {
        if (e.activity === "wash" || e.pathError) throw Error("Próba użycia nieistniejącej umywalki")
        if (old[j].activity === "poop" && e.activity === "idle") {
          expect(old[j].elapsed + 1).toBe(ticks(B.bathroom.poop))
          went.add(e.id)
        }
      }
    }
    expect(went.size).toBe(trial.game.staff.length)
  })
  it("odrzuca niekompletną kolejkę i sprzeczne rezerwacje toalety w zapisie", () => {
    const s = staffForStarter()
    finishArrival(s.game)
    const [a, b] = s.game.staff
    const load = () => decode(encode({ session: s, story: null, delivery: null }))
    expect(load()).toBeTruthy()
    a.activity = "wcQueue"
    expect(load()).toBeNull()
    a.activity = "poop"
    a.item = null
    expect(load()).toBeNull()
    a.target = grid(s.game).bathrooms[0].wc
    expect(load()).toBeTruthy()
    b.activity = "pee"
    b.item = null
    b.target = a.target
    expect(load()).toBeNull()
  })
  it("dwie łazienki obsługują dwie osoby jednocześnie, po jednej na pomieszczenie", () => {
    const left = furnish(emptyLevel(), 0, 0)
    const l = furnish(left, 11, 0)
    expect(inspect(l).issues).toEqual([])
    let s = go(levelSession(l, true, true), { type: "event", option: 1 })
    const { bathrooms } = grid(s.game)
    expect(bathrooms.length).toBe(2)
    let parallel = false
    const finished = new Set<number>()
    for (let i = 0; i < ticks(93); i++) {
      s = advance(s)
      const users = s.game.staff.filter(inBathroom)
      if (users.length === 2 && users.every(ready)) parallel = true
      if (users.length !== new Set(users.map((e) => bathrooms.find((b) => b.cells.has(e.target!)))).size)
        throw Error("Podwójna rezerwacja")
      for (const e of users) if (e.activity === "wash" && ready(e)) finished.add(e.id)
    }
    expect(parallel).toBe(true)
    expect(finished.size).toBe(4)
  })
  it.each([
    [7, 5, 2, 0],
    [7, 7, 2, 1],
    [9, 7, 4, 0],
    [9, 7, 4, 2],
    [16, 5, 11, 0],
  ])("w biurze %i × %i z wąskim przejściem wszyscy zwalniają toaletę (róg %i, %i)", (w, d, x, y) => {
    const l = furnish(emptyLevel(w, d), x, y, y + 6 < d ? "bottom" : y > 1 ? "top" : "left")
    const trial = levelSession(l, true, true)
    expect(trial.game.staff.length).toBeGreaterThanOrEqual(2)
    let s = go(trial, { type: "event", option: 1 })
    const seen = new Set<number>()
    for (let i = 0; i < ticks(205); i++) {
      s = advance(s)
      for (const e of s.game.staff) {
        if (e.pathError) throw Error(e.pathError)
        if (e.activity === "wash" && ready(e)) seen.add(e.id)
      }
    }
    expect(seen.size).toBe(s.game.staff.length)
    expect(l.furniture).toEqual([])
  })
  it("bez łazienki dotychczasowe poziomy działają bez wizyt i zdarzenia", () => {
    const s = levelSession(emptyLevel(), true, true)
    s.game.day = B.events.first
    s.game.staff = [employee(0), employee(1)]
    finishArrival(s.game)
    s.speed = 1
    expect(s.game.event).toBeNull()
    expect(eligible(s.game, outbreak)).toBeNull()
    const after = advance(s, ticks(500))
    expect(
      after.game.staff.every((e) => e.nextBathroom === undefined && !inBathroom(e) && !awaitingBathroom(e)),
    ).toBe(true)
    expect(grid(newGame(11, 0).game).bathrooms).toHaveLength(0)
  })
  it.each([1, 2] as const)("chroni wyposażenie, drzwi i dojścia w rozdziale %i", (chapter) => {
    const g = newGame(1).game
    g.chapter = chapter
    g.furniture = []
    const map = grid(g)
    expect(map.bathroomIssues).toEqual([])
    expect(map.bathrooms).toHaveLength(1)
    const b = map.bathrooms[0]
    for (const cell of map.fixtures.keys()) expect(map.walk.has(cell)).toBe(false)
    for (const c of [b.wc, b.basin!, b.outside, b.door]) expect(map.lanes.has(c)).toBe(true)
    for (const p of [b.sink!, b.toilet])
      expect(placementError(g, { ...p, kind: "plant" })).toBe("blocksAccess")
    expect(order(g, { ...employee(2), cell: map.entry }, { cell: b.wc })).toBe("unreachableTarget")
  })
  it.each([
    [1, "poop"],
    [2, "pee"],
  ] as const)("dzień %i, odmierza %s dopiero po dojściu, myje ręce i wraca do pracy", (day, kind) => {
    let s = alone()
    s.game.day = day
    s.game.staff[0].energy = 76 * E
    const { wc, basin, door } = grid(s.game).bathrooms[0]
    const visits: string[] = []
    const arrivals: number[] = []
    let entered = 0
    const due = bathroomTime(0, day)
    for (let i = 0; i < ticks(540); i++) {
      const was = s.game.staff[0]
      s = advance(s)
      const e = s.game.staff[0]
      if (e.pathError) throw Error(e.pathError)
      if (e.cell === door && was.cell !== door) entered++
      if (inBathroom(e) && ready(e) && e.elapsed === 1) {
        expect(e.cell).toBe(e.activity === "wash" ? basin : wc)
        visits.push(e.activity)
        arrivals.push(i)
        expect(status(s.game, e)).toContain(
          e.activity === "pee" ? "siku" : e.activity === "poop" ? "kupa" : "Myje ręce",
        )
      }
      if (inBathroom(was) && e.activity !== was.activity) {
        const duration =
          was.activity === "wash"
            ? B.bathroom.wash
            : was.activity === "pee"
              ? B.bathroom.pee
              : B.bathroom.poop
        expect(i - arrivals.at(-1)! + 1).toBe(ticks(duration))
      }
    }
    expect(B.bathroom.pee).toBeLessThan(B.bathroom.poop)
    expect(arrivals[0]).toBeGreaterThan(due)
    expect(visits).toEqual([kind, "wash"])
    expect(entered).toBe(2)
    expect(s.game.staff[0]).toMatchObject({
      activity: "desk",
      cell: at(3, 7),
      queue: null,
      nextBathroom: DAY,
      energy: (76 + B.bathroom.energy) * E,
    })
  })
  it.each([0, 1])(
    "jelitówka dotyczy całego zespołu po decyzji %i, kolejka stoi przed drzwiami i działa po odczycie",
    (option) => {
      let s = staffForStarter()
      const g = s.game
      finishArrival(g)
      g.day = 3
      g.tick = ticks(160)
      g.event = { id: outbreak, project: null }
      expect(eligible(g, outbreak)).toEqual([])
      const b = grid(g).bathrooms[0]
      s = go(s, { type: "event", option })
      expect(s.game.outbreak).toBe(true)
      expect(g.outbreak).toBeUndefined()
      const starts: number[] = []
      const completed: number[] = []
      let line = false,
        restored = false
      for (let i = 0; i < ticks(216); i++) {
        const before = s.game
        s = advance(s)
        const people = s.game.staff
        const reserved = people.flatMap((e) => [e.cell, e.next].filter((c) => c !== null))
        if (reserved.length !== new Set(reserved).size) throw Error("Kolizja na trasie do WC")
        if (people.filter(inBathroom).length > 1) throw Error("Podwójna rezerwacja")
        if (people.some((e) => e.pathError)) throw Error("Brak przejścia")
        for (const [j, e] of people.entries()) {
          if (e.activity === "poop" && before.staff[j].activity !== "poop") starts.push(e.id)
          if (before.staff[j].activity === "wash" && e.activity === "desk") completed.push(e.id)
        }
        const waiting = people.filter(awaitingBathroom)
        if (waiting.length === 2 && waiting.every(ready)) {
          line = true
          for (const e of waiting) {
            expect(distance(e.cell!, b.door)).toBeLessThanOrEqual(4)
            expect(b.cells.has(e.cell!)).toBe(false)
            expect(e.cell).not.toBe(b.outside)
            expect(status(s.game, e)).toContain("Kolejka do WC")
          }
          if (!restored) {
            const loaded = decode(encode({ session: s, story: null, delivery: null }))!
            expect(loaded.session).toEqual(s)
            expect(advance(loaded.session, 800)).toEqual(advance(s, 800))
            s = loaded.session
            restored = true
          }
        }
      }
      expect(line && restored).toBe(true)
      expect(starts.slice(0, 3)).toEqual(g.staff.map((e) => e.id))
      for (const e of g.staff) expect(completed.filter((id) => id === e.id).length).toBeGreaterThanOrEqual(2)
      resetMorning(s.game)
      expect(s.game.outbreak).toBeFalsy()
      expect(s.game.staff.every((e) => !e.queue && e.nextBathroom === undefined)).toBe(true)
    },
  )
  it("bez biurka zwalnia pomieszczenie, a odejście osoby nie zostawia rezerwacji", () => {
    let s = alone()
    const g = s.game
    g.staff[0].desk = null
    g.staff[0].energy = 76 * E
    const b = grid(g).bathrooms[0]
    startOutbreak(g)
    s = advance(s, 100)
    expect(occupant(s.game, b)?.id).toBe(0)
    s = advance(s, 300)
    expect(occupant(s.game, b)).toBeUndefined()
    expect(s.game.staff[0].activity).toBe("idle")
    expect(s.game.staff[0].energy).toBe(76 * E)
    expect(grid(s.game).privateArea.has(s.game.staff[0].cell!)).toBe(false)
  })
  it("w zwykły dzień pracownik kończy pracę przy biurku, dopóki WC jest zajęte", () => {
    let s = staffForStarter()
    finishArrival(s.game)
    s.speed = 1
    const [first, second] = s.game.staff
    first.nextBathroom = 0
    second.nextBathroom = ticks(1)
    s = advance(s, ticks(4))
    expect(inBathroom(s.game.staff[0])).toBe(true)
    expect(s.game.staff[1]).toMatchObject({
      activity: "desk",
      queue: null,
      desk: second.desk,
      cell: second.cell,
    })
    expect(s.game.staff[1].energy).toBeLessThan(second.energy)
    s = advance(s, ticks(55))
    expect(s.game.staff[1].nextBathroom).toBe(DAY)
  })
  it("starszy zapis dostaje plan wizyt, a prolog i biura bez łazienki nie uruchamiają zdarzenia", () => {
    const s = alone()
    const old = decode(encode({ session: s, story: null, delivery: null }))!
    expect(advance(old.session, 1).game.staff[0].nextBathroom).toBe(bathroomTime(0, 1))
    expect(grid(newGame(10, 0).game).bathrooms).toHaveLength(0)
    s.game.day = 3
    expect(eligible(s.game, outbreak)).toBeNull()
  })
})
