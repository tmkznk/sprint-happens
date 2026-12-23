import "fake-indexeddb/auto"
import { describe, it, expect } from "vitest"
import { newGame, relocate } from "../src/engine"
import { layoutValid, grid } from "../src/engine/grid"
import { master } from "../src/engine/staff"
import { decode, encode } from "../src/platform/schema"
import { connect } from "../src/platform/vault"
import { denied, go } from "./helpers"
import { Player } from "./player"

describe("Kampania", () => {
  it("prolog, założenie firmy, przeprowadzka i 10 ukończonych zleceń w większym biurze", () => {
    const b = new Player(newGame(123, 0))
    b.finishPrologue()
    expect(b.g.result).toBe("tutorial")
    expect(b.g.archive).toHaveLength(2)
    b.s = relocate(b.s)!
    b.unpack()
    const first = b.chapter(!!process.env.BOT_LOG)
    expect(first.game.result).toBe("won")
    const old = structuredClone(first)
    const moved = relocate(first)!
    const g = moved.game
    expect(first).toEqual(old)
    expect(moved.speed).toBe(0)
    expect(g).toMatchObject({
      chapter: 2,
      tick: 0,
      phase: "work",
      furniture: [],
      delivered: 0,
      result: null,
      day: first.game.day + 1,
      rep: first.game.rep,
      cash: first.game.cash,
      archive: first.game.archive,
      departed: first.game.departed,
      projects: first.game.projects,
      storage: first.game.furniture,
    })
    expect(g.staff.length).toBeGreaterThan(0)
    expect(g.payroll).toEqual(g.staff.map((e) => e.id))
    expect(layoutValid(2, g.furniture, g.staff)).toBe(true)
    for (const [i, e] of g.staff.entries()) {
      const a = first.game.staff[i]
      expect(e).toMatchObject({ id: a.id, desk: null, project: a.project, mood: a.mood, energy: 10000000 })
      expect(e.cell).not.toBeNull()
      expect(grid(g).floor.has(e.cell!)).toBe(true)
    }
    expect(new Set(g.staff.map((a) => a.cell)).size).toBe(g.staff.length)
    expect(g.board.length).toBe(3)
    expect(g.market.length).toBe(24)
    expect(decode(encode({ session: moved, story: 2, delivery: null }))?.session).toEqual(moved)
    b.s = moved
    b.setupLarge()
    expect(b.g.storage).toEqual([])
    expect(master(b.g)).toBeTruthy()
    if (process.env.BOT_LOG) console.log("Ustawienie", b.g.furniture)
    const last = b.chapter(!!process.env.BOT_LOG, 70)
    expect(last.game.result).toBe("won")
    expect(last.game.delivered).toBeGreaterThanOrEqual(10)
    expect(last.game.rep).toBeGreaterThanOrEqual(75)
    expect(last.game.cash).toBeGreaterThanOrEqual(120000)
    expect(last.game.archive.length).toBe(first.game.archive.length + last.game.delivered)
    denied(last, { type: "nextDay" }, "missionEnded")
    expect(decode(encode({ session: last, story: 3, delivery: null }))?.session).toEqual(last)
  })
  it("zostawia nierozpakowany ekspres w magazynie aż do drugiej przeprowadzki", () => {
    const b = new Player(newGame(123, 0))
    b.finishPrologue()
    b.s = relocate(b.s)!
    const coffee = b.g.storage.find((f) => f.kind === "coffee")!
    for (const f of b.g.storage.filter((f) => f.kind === "desk")) {
      expect(b.buy({ kind: f.kind, storage: f.id })).toBe(true)
    }
    expect(b.g.cash).toBe(15000)
    expect(b.g.staff.map((e) => e.desk)).toEqual([1, 3])
    expect(b.buy({ kind: "couch" })).toBe(true)
    expect(b.g.storage).toEqual([coffee])
    const saved = decode(encode({ session: b.s, story: null, delivery: null }))!
    b.s = saved.session
    const first = b.chapter()
    expect(first.game.result).toBe("won")
    const second = relocate(first)!
    expect(second.game.storage).toEqual([...first.game.furniture, coffee])
    expect(decode(encode({ session: second, story: 2, delivery: null }))?.session).toEqual(second)
  })
  it("bankructwo po przeprowadzce i odtworzenie nienaruszonej kopii początku rozdziału", async () => {
    const first = new Player(newGame(123)).chapter()
    const moved = relocate(first)!
    const storage = await connect("checkpoint", "chapter-two")
    await storage.acquire()
    const snapshot = { session: moved, story: null, delivery: null }
    await storage.write({ ...snapshot, story: 2 }, snapshot)
    const b = new Player(moved)
    const unpacked = moved.game.storage.find((f) => f.kind === "desk")!
    b.buy({ kind: "desk", storage: unpacked.id })
    expect(b.g.cash).toBe(moved.game.cash)
    expect(b.g.staff[0].desk).toBe(unpacked.id)
    denied(b.s, { type: "sell", id: unpacked.id, storage: true }, "notInStorage")
    const sold = b.g.storage.find((f) => f.kind === "couch")!
    b.act({ type: "sell", id: sold.id, storage: true })
    expect(b.g.cash - moved.game.cash).toBe(750)
    denied(b.s, { type: "sell", id: sold.id, storage: true }, "notInStorage")
    await storage.write({ ...snapshot, session: b.s })
    while (!b.g.result && b.g.day < first.game.day + 140) {
      b.decide()
      while (b.g.phase !== "closed") {
        b.decide()
        b.play(6600)
      }
      b.act({ type: "settle" })
      if (!b.g.result) b.act({ type: "nextDay" })
    }
    expect(b.g.result).toBe("lost")
    await storage.write({ ...snapshot, session: b.s })
    const after = await storage.acquire()
    expect(after?.current?.session.game.result).toBe("lost")
    expect(after?.chapterStart).toEqual(snapshot)
    const retry = after!.chapterStart!.session
    expect(go(retry, { type: "speed", speed: 4 }).speed).toBe(4)
    expect(retry.game.furniture).toHaveLength(0)
    expect(retry.game.storage).toContainEqual(unpacked)
    storage.close()
  })
})
