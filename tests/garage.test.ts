import { describe, it, expect } from "vitest"
import { advance, newGame, relocate } from "../src/engine"
import { people } from "../src/data/copy"
import { today } from "../src/engine/economy"
import { at, findPlacement, grid, placementError, seats } from "../src/engine/grid"
import { defaultProfile, personFor } from "../src/engine/profile"
import { complete } from "../src/engine/projects"
import { janusz, pawel } from "../src/engine/staff"
import { PP } from "../src/engine/util"
import { decode, encode } from "../src/platform/schema"
import { denied, go, run } from "./helpers"
import { Player } from "./player"

describe("Garaż — Na swoim", () => {
  it("odblokowuje polecenia w silniku, tylko Paweł i zlecenia Mirka", () => {
    const s = newGame(1, 0),
      g = s.game
    expect(g).toMatchObject({
      cash: 3000,
      chapter: 0,
      day: 1,
      phase: "work",
      tick: 0,
      tutorial: 1,
      board: [19],
      market: [pawel],
    })
    expect(g.furniture.map((f) => f.kind)).toEqual(["desk", "coffee"])
    expect(g.staff[0]).toMatchObject({
      id: janusz,
      desk: 1,
      cell: seats(g.furniture[0])[0],
      activity: "desk",
    })
    expect(people[janusz]).toMatchObject({ level: "mid", role: "fe" })
    expect(people[pawel]).toMatchObject({ level: "mid", role: "be" })
    expect(today(g)).toMatchObject({ salary: 500, rent: 0 })
    expect(relocate(s)).toBeNull()
    denied(s, { type: "hire", id: pawel }, "prologueLocked")
    denied(s, { type: "speed", speed: 4 }, "prologueLocked")
    denied(s, { type: "assign", id: janusz, project: null }, "prologueLocked")
    denied(s, { type: "sell", id: 1 }, "prologueLocked")
    denied(s, { type: "fire", id: janusz }, "prologueLocked")
    denied(s, { type: "place", placement: findPlacement(g, { kind: "desk" }) }, "prologueLocked")
    denied(s, { type: "place", placement: findPlacement(g, { kind: "desk", move: 1 }) }, "prologueLocked")
    denied(s, { type: "accept", id: 20 }, "unknownOffer")
    expect(go(s, { type: "speed", speed: 0 }).speed).toBe(0)
    const next = go(s, { type: "accept", id: 19 })
    expect(next.game.tutorial).toBe(2)
    denied(next, { type: "speed", speed: 1 }, "prologueLocked")
    expect(next.game.cash).toBe(4800)
    expect(next.game.projects[0]).toMatchObject({ pay: 6000, due: 4, tech: { fe: { need: 60 * PP } } })
  })
  it("proponuje drugie biurko po przekątnej, a przy zajętym narożniku szuka wolnego miejsca", () => {
    const { game } = newGame(21, 0)
    const corner = findPlacement(game, { kind: "desk" })
    expect(corner).toEqual({ kind: "desk", x: 4, y: 4, rotation: 180 })
    expect(placementError(game, corner)).toBeUndefined()
    expect(findPlacement(game, { kind: "desk", move: 1 })).toMatchObject({ x: 1, y: 1, rotation: 0 })

    game.staff[0].cell = at(6, 5)
    expect(placementError(game, corner)).toBe("occupiedByPerson")
    expect(placementError(game, findPlacement(game, { kind: "desk" }))).toBeUndefined()
  })
  it("nie pozwala zamknąć jedynego zlecenia przed wspólnym przydziałem obu osób", () => {
    let s = go(newGame(11, 0), { type: "accept", id: 19 }, { type: "assign", id: janusz, project: 1 })
    s = go(run(s, 5500), { type: "deliver", id: 1 }, { type: "speed", speed: 0 })
    s = go(
      s,
      { type: "place", placement: findPlacement(s.game, { kind: "desk" }) },
      { type: "hire", id: pawel },
      { type: "accept", id: 20 },
      { type: "assign", id: janusz, project: 2 },
    )
    s = go(run(s), { type: "settle" }, { type: "nextDay" })
    s = run(s, 5700)
    expect(s.game.projects[0].tech.fe.done).toBe(60 * PP)
    s = go(s, { type: "assign", id: janusz, project: null }, { type: "assign", id: pawel, project: 2 })
    s = go(run(s), { type: "settle" }, { type: "nextDay" })
    s = run(s, 5700)
    expect(complete(s.game.projects[0])).toBe(true)
    expect(s.game.tutorial).toBe(7)
    denied(s, { type: "deliver", id: 2 }, "prologueLocked")
    s = go(s, { type: "assign", id: janusz, project: 2 }, { type: "deliver", id: 2 })
    expect(s.game.result).toBe("tutorial")
  })
  it("da się ukończyć 8 kroków bez modyfikowania stanu, z nocą, zapisem i udziałem Pawła", () => {
    let s = newGame(597, 0)
    s = go(s, { type: "accept", id: 19 }, { type: "assign", id: janusz, project: 1 })
    expect(s.game.tutorial).toBe(3)
    s = run(s, 5720)
    expect(complete(s.game.projects[0])).toBe(true)
    s = go(s, { type: "deliver", id: 1 }, { type: "speed", speed: 0 })
    expect(s.game.tutorial).toBe(4)
    denied(s, { type: "hire", id: pawel }, "prologueLocked")
    denied(s, { type: "place", placement: findPlacement(s.game, { kind: "plant" }) }, "prologueLocked")
    s = go(s, { type: "place", placement: findPlacement(s.game, { kind: "desk" }) })
    expect(s.game.tutorial).toBe(5)
    expect(s.game.cash).toBe(7000)
    s = go(s, { type: "hire", id: pawel })
    expect(s.game.market).toEqual([])
    expect(s.game.board).toEqual([20])
    expect(s.game.tutorial).toBe(6)
    expect(s.game.staff[1].desk).toBe(3)
    s = go(s, { type: "accept", id: 20 }, { type: "assign", id: janusz, project: 2 })
    expect(s.game.tutorial).toBe(7)
    denied(s, { type: "fire", id: pawel }, "prologueLocked")
    denied(s, { type: "sell", id: 3 }, "prologueLocked")
    denied(s, { type: "deliver", id: 2 }, "projectIncomplete")
    expect(s.game.projects[0]).toMatchObject({
      pay: 10000,
      due: 4,
      tech: { fe: { need: 60 * PP }, be: { need: 60 * PP } },
    })
    s = go(s, { type: "assign", id: pawel, project: 2 })
    expect(s.game.tutorial).toBe(8)
    s = go(run(s), { type: "settle" })
    expect(s.game.report).toMatchObject({ salary: 1000, rent: 0, balance: 9000 })
    s = go(s, { type: "nextDay" })
    expect(s.speed).toBe(0)
    expect(s.game.eventTick).toBeNull()
    expect(s.game.board).toEqual([])
    const restored = decode(encode({ session: s, story: null, delivery: null }))
    expect(restored?.session).toEqual(s)
    s = run(restored!.session, 5800)
    expect(s.game.projects[0].tech.be.done).toBe(60 * PP)
    s = go(s, { type: "deliver", id: 2 })
    expect(s.game).toMatchObject({ result: "tutorial", tutorial: 9, delivered: 2, day: 2 })
    expect(s.speed).toBe(0)
    expect(advance(s, 6000)).toBe(s)
    denied(s, { type: "hire", id: 1 }, "missionEnded")
    expect(decode(encode({ session: s, story: null, delivery: 2 }))?.session).toEqual(s)
    const first = relocate(s)!
    expect(first.game.staff.map((e) => personFor(first.game, e.id).name)).toEqual([
      "Janusz",
      "Paweł Schematowski",
    ])
  })
  it.each([janusz, pawel])("wymaga obu osób nawet po ukończeniu pracy, gdy odchodzi osoba %i", (id) => {
    const b = new Player(newGame(123, 0))
    b.losePrologueTeammate(id)
    expect(b.g.departed).toMatchObject([{ id, reason: "quit" }])
    expect(complete(b.g.projects[0])).toBe(true)
    expect(b.g.tutorial).toBe(8)
    denied(b.s, { type: "deliver", id: 2 }, "prologueTeamLost")
    expect(relocate(b.s)).toBeNull()
  })
  it("przenosi profil, zespół i meble do pierwszego biura bez powielania osób ani wyposażenia", () => {
    const b = new Player(newGame(123, 0))
    b.g.profile = {
      ...defaultProfile,
      name: "Łucja",
      company: "Żubr & Kod",
      gender: "female",
      face: "glasses",
    }
    b.finishPrologue()
    const end = structuredClone(b.s)
    const first = relocate(b.s)!
    const g = first.game
    expect(b.s).toEqual(end)
    expect(first.speed).toBe(0)
    expect(g).toMatchObject({
      chapter: 1,
      day: 1,
      tick: 0,
      phase: "work",
      result: null,
      tutorial: 0,
      profile: end.game.profile,
      payroll: [janusz, pawel],
      cash: 15000,
      rep: 50,
      delivered: 0,
      archive: [],
      projects: [],
      furniture: [],
      storage: end.game.furniture,
      nextFurniture: end.game.nextFurniture,
    })
    expect(today(g)).toMatchObject({ salary: 1000, rent: 1000 })
    expect(g.board).toHaveLength(3)
    expect(g.staff.map((e) => e.id)).toEqual([janusz, pawel])
    expect(new Set(g.staff.map((e) => e.cell)).size).toBe(2)
    for (const [i, e] of g.staff.entries()) {
      expect(e).toMatchObject({ desk: null, project: null, energy: 10000000, mood: end.game.staff[i].mood })
      expect(grid(g).floor.has(e.cell!)).toBe(true)
      expect(g.market).not.toContain(e.id)
    }
    expect(decode(encode({ session: first, story: 1, delivery: null }))?.session).toEqual(first)
    expect(relocate(first)).toBeNull()
  })
  it("wczytuje dawny zapis z małego biura bez zatrudnionych osób", () => {
    const snapshot = encode({ session: newGame(597, 1), story: 1, delivery: null })
    const { game } = decode(snapshot)!.session
    expect(game).toMatchObject({
      day: 1,
      staff: [],
      storage: [],
      cash: 15000,
      delivered: 0,
      archive: [],
      chapter: 1,
    })
    expect(game.furniture.map((f) => f.kind)).toEqual(["desk", "desk", "couch", "coffee"])
    expect(game.market).not.toContain(janusz)
  })
})
