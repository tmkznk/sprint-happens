import { describe, it, expect } from "vitest"
import { advance, newGame } from "../src/engine"
import {
  at,
  distance,
  findPlacement,
  footprint,
  grid,
  layoutValid,
  placementAt,
  placementError,
  seats,
  standing,
} from "../src/engine/grid"
import { aim, home, motion, resetMorning, startExit } from "../src/engine/motion"
import { order } from "../src/engine/needs"
import { startOutbreak } from "../src/engine/toilet"
import { awaitingBathroom } from "../src/engine/bathrooms"
import { employee, freeDesks, owner } from "../src/engine/staff"
import type { Game, Furniture, Placement, Session } from "../src/engine/types"
import { E, M, TILE, ticks } from "../src/engine/util"
import { B } from "../src/data/balance"
import { decode, encode } from "../src/platform/schema"
import { denied, go, run, find } from "./helpers"
const chair: Placement = { kind: "desk", x: 5, y: 6, rotation: 0 }
const plant: Placement = { kind: "plant", x: 5, y: 10, rotation: 0 }
const shop = (s: Session, p: Placement = chair) => go(s, { type: "place", placement: p })
describe("Biuro i zakupy", () => {
  it("współrzędne, taras, wejście i pola po obrocie", () => {
    const g = newGame(11).game
    expect(grid(g).floor.size).toBe(17 * 8 + 5 * 4 + 7 * 4 + 3 * 4)
    expect(grid(g).doors).toEqual([at(0, 10), at(3, 5), at(10, 5), at(16, 5)])
    expect(grid(g).smoke).toHaveLength(17)
    expect(grid(g).walk.has(at(7, 17))).toBe(false)
    expect(grid(g).walk.has(at(-2, 10))).toBe(true)
    const f = g.furniture[0]
    expect(footprint(f)).toHaveLength(6)
    expect(seats(f)).toEqual([at(3, 7)])
    expect(seats({ ...f, rotation: 90 })).toEqual([at(0, 7)])
    expect(seats({ ...f, rotation: 180 })).toEqual([at(2, 5)])
    expect(seats({ ...f, rotation: 0 })).toEqual([at(2, 8)])
    const table: Furniture = { ...f, kind: "table" }
    expect(new Set([...seats(table), ...standing(table)]).size).toBe(16)
    expect(layoutValid(1, g.furniture, g.staff)).toBe(true)
  })
  it("obrót, podłoga, kolizja miejsc i blokowanie pojedynczego przejścia", () => {
    const s = newGame(12),
      g = s.game
    expect(placementError(g, { ...chair, rotation: 45 as 0 })).toBe("invalidRotation")
    expect(placementError(g, { ...chair, kind: "table" })).toBe("notAvailable")
    expect(placementError(g, { ...chair, x: -1 })).toBe("outOfFloor")
    expect(placementError(g, { ...plant, x: 5, y: 16 })).toBe("outOfFloor")
    expect(placementError(g, { ...chair, x: 1 })).toBe("collision")
    expect(placementError(g, { ...plant, x: 3, y: 7 })).toBe("collision")
    expect(placementError(g, { ...plant, kind: "coffee", x: 3, y: 8, rotation: 180 })).toBe("collision")
    expect(placementError(g, { ...plant, x: 3, y: 6 })).toBe("blocksAccess")
    expect(placementError(g, { ...plant, x: 10, y: 7, rotation: 180, kind: "coffee" })).toBe("blocksAccess")
    expect(placementError(g, { ...chair, x: 6, y: 12 })).toBe("blocksAccess")
    expect(placementError(g, chair)).toBeUndefined()
    const withStaff = go(s, { type: "hire", id: s.game.market[0] })
    withStaff.game.staff[0].cell = at(5, 6)
    expect(placementError(withStaff.game, chair)).toBe("occupiedByPerson")
    denied({ ...s, speed: 1 }, { type: "place", placement: chair }, "notPaused")
    denied({ ...s, speed: 1 }, { type: "sell", id: 2 }, "notPaused")
  })
  it("zakup z podłogi obejmuje wskazane pole, przy przeszkodzie zwraca przyczynę", () => {
    const s = newGame(11),
      g = s.game
    for (const kind of ["desk", "coffee", "plant", "couch"] as const) {
      const target = at(8, 10)
      const p = placementAt(g, { kind }, target)
      expect(placementError(g, p)).toBeUndefined()
      expect(footprint({ ...p, id: 100 })).toContain(target)
    }
    const blocked = placementAt(g, { kind: "desk" }, at(2, 2))
    expect(placementError(g, blocked)).toBe("collision")
    expect(g.cash).toBe(15000)
  })
  it("nie pozwala wstawić fotela na żaden koniec rozpoczętego kroku", () => {
    const g = newGame(12).game
    g.chapter = 2
    g.furniture = []
    const e = employee(1)
    g.staff = [e]
    for (const f of [
      { id: 1, kind: "desk", x: 5, y: 8, rotation: 0 },
      { id: 2, kind: "table", x: 11, y: 1, rotation: 90 },
    ] as const) {
      const seat = seats(f)[0]
      const neighbor = seat + 1
      e.next = null
      e.cell = neighbor
      expect(placementError(g, f)).toBeUndefined()
      e.next = seat
      expect(placementError(g, f)).toBe("occupiedByPerson")
      e.cell = seat
      e.next = neighbor
      expect(placementError(g, f)).toBe("occupiedByPerson")
    }
  })
  it("budżet, sprzedaż 50%, darmowy ruch, poprawne klucze księgi", () => {
    const s = newGame(14)
    s.game.cash = 1999
    denied(s, { type: "place", placement: chair }, "insufficientFunds")
    s.game.cash = 2000
    const a = shop(s)
    expect(a.game.cash).toBe(0)
    const b = shop(a, { ...chair, move: 5, x: 7 })
    expect(b.game.cash).toBe(0)
    b.game.cash = -1500
    const c = go(b, { type: "sell", id: 5 })
    expect(c.game.cash).toBe(-500)
    denied(c, { type: "sell", id: 5 }, "unknownFurniture")
    const keys = c.game.ledger.map((l) => l.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
  it("właściciel, odbieranie i automatyczny przydział nowego biurka", () => {
    let s = newGame(7)
    const [a, b, c] = s.game.market
    s = go(
      s,
      { type: "hire", id: a },
      { type: "hire", id: b },
      { type: "hire", id: c },
      { type: "accept", id: 4 },
      { type: "assign", id: a, project: 1 },
    )
    expect(s.game.staff.map((e) => e.desk)).toEqual([1, 2, null])
    denied(s, { type: "desk", id: b, desk: 1 }, "deskTaken")
    denied(s, { type: "desk", id: a, desk: 4 }, "notADesk")
    s = shop(s)
    expect(owner(s.game, 5)?.id).toBe(c)
    s = go(s, { type: "sell", id: 1 })
    expect(s.game.staff[0]).toMatchObject({ desk: null, project: 1 })
    s = go(s, { type: "desk", id: b, desk: null }, { type: "order", id: a, target: { item: 2 } })
    expect(owner(s.game, 2)?.id).toBe(a)
    expect(freeDesks(s.game)).toHaveLength(0)
  })
  it("rozkaz ostatni wygrywa, odmowy bez skutków", () => {
    let s = newGame(70)
    const id = find(s, "fe", "mid")
    s = go(
      s,
      { type: "hire", id },
      { type: "order", id, target: { item: 4 } },
      { type: "order", id, target: { cell: at(5, 9) } },
    )
    expect(s.game.staff[0]).toMatchObject({ activity: "floor", crunch: true, target: at(5, 9) })
    denied(s, { type: "order", id, target: { cell: at(2, 2) } }, "unreachableTarget")
    s = run(s, 100)
    expect(s.game.staff[0].cell).toBe(at(5, 9))
    s = go(s, { type: "order", id, target: { item: 2 } })
    expect(freeDesks(s.game)[0].id).toBe(1)
    expect(s.game.staff[0].activity).toBe("desk")
  })
})

function disjoint(g: Game) {
  const used = new Set<number>()
  for (const a of g.staff) {
    for (const c of [a.cell, a.next]) {
      if (c === null) continue
      if (used.has(c) || !grid(g).walk.has(c)) throw Error("Przenikanie w " + g.tick + " na polu " + c)
      used.add(c)
    }
    if (a.next !== null && distance(a.cell!, a.next) !== 1) throw Error("Skok poza sąsiedztwo")
  }
}
function dense() {
  let s = newGame(145)
  s.game.cash = 1_000_000
  s = go(s, { type: "sell", id: 1 }, { type: "sell", id: 3 })
  s = shop(s, { kind: "coffee", move: 4, x: 13, y: 1, rotation: 0 })
  for (const x of [7, 10]) s = shop(s, { kind: "desk", x, y: 1, rotation: 0 })
  for (const x of [1, 4, 7, 10])
    for (const y of [7, 12]) s = shop(s, { kind: "desk", x, y, rotation: y === 7 ? 0 : 180 })
  for (let i = 0; i < 30; i++) {
    const p = findPlacement(s.game, { kind: "desk" })
    if (placementError(s.game, p)) break
    s = shop(s, p)
  }
  const g = s.game
  for (const f of freeDesks(g)) {
    const e = employee(g.staff.length + 1)
    e.desk = f.id
    g.staff.push(e)
  }
  resetMorning(g)
  return s
}

function afterMeeting() {
  const g = newGame(6).game
  g.chapter = 2
  g.furniture = (
    [
      ["desk", 10, 11, 0],
      ["desk", 10, 8, 0],
      ["couch", 17, 2, 0],
      ["coffee", 16, 3, 0],
      ["desk", 7, 11, 0],
      ["desk", 13, 11, 0],
      ["desk", 7, 8, 0],
      ["desk", 16, 11, 0],
      ["desk", 13, 7, 0],
      ["table", 11, 1, 90],
      ["desk", 18, 7, 90],
    ] as const
  ).map(([kind, x, y, rotation], i) => ({ id: i + 1, kind, x, y, rotation }))
  return g
}

describe("Ruch", () => {
  it("odtwarza z zapisu wejście pierwszej osoby oraz otwieranie drzwi wewnątrz biura", () => {
    const s = newGame(57)
    const g = s.game
    const e = employee(0)
    g.staff = [e]
    g.payroll = [e.id]
    const read = () => decode(encode({ session: s, story: null, delivery: null }))?.session.game
    resetMorning(g)
    g.travel = 1
    motion(g)
    expect(e.opening).toBe(ticks(B.openDoor) + TILE)
    expect(read()?.staff[0]).toEqual(e)
    for (let i = 0; i < TILE + ticks(B.openDoor); i++) motion(g)
    expect(e.opening).toBeUndefined()
    g.phase = "work"
    g.travel = 0
    e.cell = at(3, 6)
    e.next = null
    e.moving = 0
    aim(e, "floor", at(3, 4))
    motion(g)
    motion(g)
    expect(e.opening).toBe(ticks(B.openDoor) - 1)
    const copy = read()!
    expect(copy.staff[0]).toEqual(e)
    for (let i = 0; i < 12; i++) {
      motion(g)
      motion(copy)
      expect(copy.staff).toEqual(g.staff)
    }
    expect(e.cell).toBe(e.target)
    e.opening = 1
    expect(read()).toBeUndefined()
  })

  it("kolejna osoba może wejść na zwolniony próg bez ponownego otwierania", () => {
    const g = newGame(54).game
    const [first, second] = (g.staff = [employee(0), employee(1)])
    first.cell = at(3, 5)
    first.next = at(3, 4)
    first.moving = TILE - 1
    aim(first, "floor", at(3, 3))
    second.cell = at(3, 6)
    aim(second, "floor", at(3, 5))
    motion(g)
    expect(first.cell).toBe(at(3, 4))
    expect(second.next).toBe(at(3, 5))
    expect(second.opening).toBeUndefined()
  })

  it("omija pusty fotel, ale pozwala usiąść przy biurku i z niego odejść", () => {
    const g = newGame(8).game
    const desk = g.furniture[0]
    const [seat] = seats(desk)
    const e = employee(1)
    e.cell = at(3, 6)
    g.staff.push(e)
    expect(order(g, e, { cell: seat })).toBe("unreachableTarget")
    const goal = at(3, 8)
    expect(order(g, e, { cell: goal })).toBeUndefined()
    for (let i = 0; i < 24; i++) {
      motion(g)
      expect([e.cell, e.next]).not.toContain(seat)
    }
    expect(e.cell).toBe(goal)
    expect(order(g, e, { item: desk.id })).toBeUndefined()
    for (let i = 0; i < 4; i++) motion(g)
    expect(e.cell).toBe(seat)
    expect(e.facing).toBe(90)
    expect(placementError(g, { ...desk, move: desk.id })).toBeUndefined()
    expect(order(g, e, { cell: goal })).toBeUndefined()
    for (let i = 0; i < 4; i++) motion(g)
    expect(e.cell).toBe(goal)
  })
  it("0,4 s na pole, obie komórki zajęte, brak drogi ma status", () => {
    const g = newGame(8).game
    const a = employee(1)
    g.staff.push(a)
    a.cell = at(4, 10)
    aim(a, "floor", at(5, 10))
    for (let i = 1; i <= 3; i++) {
      motion(g)
      expect(a).toMatchObject({ cell: at(4, 10), next: at(5, 10), moving: i })
    }
    motion(g)
    expect(a).toMatchObject({ cell: at(5, 10), next: null, moving: 0 })
    aim(a, "floor", at(0, 0))
    motion(g)
    expect(a.pathError).toBe("noPath")
  })
  it("minięcie w drzwiach, ustąpienie i objazd siedzącego", () => {
    const g = newGame(8).game
    const a = employee(2),
      b = employee(1),
      c = employee(3)
    g.staff = [a, b, c]
    a.cell = at(10, 4)
    b.cell = at(10, 5)
    c.cell = at(3, 7)
    c.desk = 1
    home(g, c)
    aim(a, "floor", at(4, 8))
    aim(b, "floor", at(11, 4))
    a.wait = 10
    for (let i = 0; i < 200; i++) {
      motion(g)
      disjoint(g)
    }
    expect([a.cell, b.cell, c.cell]).toEqual([at(4, 8), at(11, 4), at(3, 7)])
  })
  it("omija wnękę, w której dwa zajęte krzesła odcięłyby powrót", () => {
    const g = afterMeeting(),
      e = employee(34)
    e.cell = at(8, 10)
    e.desk = 7
    g.staff = [e]
    aim(e, "coffee", at(16, 4), 4)
    for (let i = 0; i < 180; i++) {
      motion(g)
      if (e.cell === at(9, 10) || e.cell === at(10, 10))
        throw Error("Przejście między dwoma miejscami bez wyjścia")
    }
    expect(e.cell).toBe(at(16, 4))
    expect(e.pathError).toBeNull()
  })
  it("wypuszcza osobę z wnęki przed fotelem nawet przy przeciwnym pierwszeństwie", () => {
    const g = afterMeeting()
    const waiting = employee(7)
    const leaving = employee(16)
    waiting.cell = at(6, 10)
    waiting.desk = 7
    leaving.cell = at(7, 10)
    leaving.desk = 2
    g.staff = [waiting, leaving]
    for (const e of g.staff) home(g, e)
    waiting.wait = 19
    for (let i = 0; i < 180; i++) {
      motion(g)
      disjoint(g)
      for (const e of g.staff) {
        if (e.next !== null && grid(g).chairs.has(e.next)) expect(e.next).toBe(e.target)
      }
    }
    for (const e of g.staff) expect(e.cell).toBe(e.target)
  })
  it("dwie pary idące naprzeciw w ciasnym przejściu po spotkaniu", () => {
    const g = afterMeeting()
    for (const [id, desk] of [
      [8, 1],
      [35, 5],
      [9, 7],
      [66, 11],
    ]) {
      const e = employee(id)
      e.desk = desk
      e.cell = seats(g.furniture[desk - 1])[0]
      home(g, e)
      g.staff.push(e)
    }
    const seated = g.staff.map((e) => e.cell)
    for (const [id, x, tx, ty, wait] of [
      [16, 10, 11, 10, 139],
      [40, 11, 14, 13, 128],
      [18, 13, 6, 17, 126],
      [27, 12, 7, 17, 133],
    ]) {
      const e = employee(id)
      e.cell = at(x, 14)
      aim(e, ty === 17 ? "smoke" : "desk", at(tx, ty))
      e.wait = wait
      g.staff.push(e)
    }
    expect(layoutValid(2, g.furniture, g.staff)).toBe(true)
    for (let i = 0; i < 350; i++) {
      motion(g)
      disjoint(g)
      if (g.staff.slice(0, 4).some((e, j) => e.cell !== seated[j] || e.next !== null))
        throw Error("Przesunięto pracownika przy biurku")
    }
    expect(g.staff.map((e) => e.cell)).toEqual(g.staff.map((e) => e.target))
    expect(g.staff.every((e) => e.pathError === null)).toBe(true)
  })
  it("pełne biuro, każda rezerwacja w każdej klatce całego dnia i na obu przejściach", () => {
    let s = dense()
    expect(s.game.staff.length).toBeGreaterThanOrEqual(10)
    s = go(s, { type: "speed", speed: 4 })
    for (let i = 0; i < 600 && s.game.phase === "arrival"; i++) {
      s = advance(s)
      disjoint(s.game)
    }
    expect(s.game.phase).toBe("work")
    expect(s.game.staff.every((a) => a.cell === a.target)).toBe(true)
    for (const e of s.game.staff) e.energy = 30 * E
    for (const e of s.game.staff) {
      s = go(s, { type: "order", id: e.id, target: { item: 4 } })
    }
    for (let i = 0; i < 6000; i++) {
      s = advance(s)
      disjoint(s.game)
    }
    expect(s.game.staff.filter((a) => a.energy <= 30 * E).map((a) => a.id)).toEqual([])
    expect(s.game.phase).toBe("exit")
    for (let i = 0; i < 600 && s.speed; i++) {
      s = advance(s)
      disjoint(s.game)
    }
    expect(s.speed).toBe(0)
    expect(s.game.staff.every((a) => a.cell === null)).toBe(true)
  })
  it("przy jelitówce w pełnym biurze kolejka nie odcina wąskiego przejścia", () => {
    let s = dense()
    s = go(s, { type: "speed", speed: 4 })
    while (s.game.phase === "arrival") s = advance(s)
    startOutbreak(s.game)
    const visits = new Map<number, number>()
    let atDesk = false
    for (let i = 0; i < 6000; i++) {
      s = advance(s)
      disjoint(s.game)
      for (const e of s.game.staff) {
        if (e.pathError) throw Error(e.pathError)
        if (e.activity === "wash" && e.elapsed === 1) visits.set(e.id, (visits.get(e.id) ?? 0) + 1)
        if (awaitingBathroom(e) && e.cell === e.target && grid(s.game).chairs.has(e.cell!)) atDesk = true
      }
    }
    expect(atDesk).toBe(true)
    expect(visits.size).toBe(s.game.staff.length)
    expect(Math.min(...visits.values())).toBeGreaterThanOrEqual(2)
    expect(s.game.phase).toBe("exit")
    expect(s.game.staff.every((e) => !e.queue)).toBe(true)
  })

  it("limit 60 sekund, sam ruch, spóźnieni trafiają do celu", () => {
    let s = dense()
    s.game.travel = 599
    s.game.staff[0].energy = 10 * E
    s.game.staff[0].mood = 20 * M
    s = run(s, 1)
    disjoint(s.game)
    expect(s.game.staff[0]).toMatchObject({ energy: 10 * E, mood: 20 * M, badTicks: 0, lowTicks: 0 })
    expect(s.game.phase).toBe("work")
    startExit(s.game)
    s.game.travel = 599
    s = advance(s)
    expect(s.game.phase).toBe("closed")
    expect(s.game.staff.every((a) => a.cell === null)).toBe(true)
  })
})
