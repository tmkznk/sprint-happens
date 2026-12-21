import "fake-indexeddb/auto"
import { describe, it, expect } from "vitest"
import { newGame, advance } from "../src/engine"
import { decode, encode, type Snapshot } from "../src/platform/schema"
import { connect, NotOwner, STORE } from "../src/platform/vault"
import { go, run, staffForStarter } from "./helpers"

function initial(): Snapshot {
  return { session: staffForStarter(), story: null, delivery: null }
}
function damage(name: string, key: string, value: unknown) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(name)
    request.onsuccess = () => {
      const tx = request.result.transaction(STORE, "readwrite")
      tx.objectStore(STORE).put(value, key)
      tx.oncomplete = () => {
        request.result.close()
        resolve()
      }
      tx.onabort = () => reject(tx.error)
    }
  })
}
describe("Zapis i walidacja", () => {
  it("odrzuca złą wersję, uszkodzony tekst, niepoprawne pola oraz niespójne zależności", () => {
    const s = initial()
    const raw = encode(s)
    expect(decode(raw)).toEqual(s)
    expect(decode({ ...raw, version: 99 })).toBeNull()
    expect(decode({ ...raw, payload: raw.payload.replace("15000", "10000") })).toBeNull()
    for (const change of [
      { day: -1 },
      { tick: 6001 },
      { cash: 0 },
      { rep: 1.75 },
      { market: [999] },
      { seed: -1 },
      { furniture: [] },
      { payroll: [] },
    ])
      expect(
        decode(encode({ ...s, session: { ...s.session, game: { ...s.session.game, ...change } } })),
      ).toBeNull()
    const { staff } = s.session.game
    staff[1].cell = staff[0].cell
    expect(decode(encode(s))).toBeNull()
  })
  it("odzyskuje dokładną pozycję między polami, stan generatora i wynik dnia", async () => {
    const s = initial(),
      v = await connect("first", "motion")
    expect((await v.acquire())?.status).toBe("empty")
    s.session = run(s.session, 1)
    expect(s.session.game.staff.some((e) => e.next !== null)).toBe(true)
    await v.write(s)
    const r = (await v.acquire())!.current!
    expect(r).toEqual(s)
    const mid = advance(s.session, 2999)
    await v.write({ ...s, session: mid })
    const after = await v.acquire()
    expect(after!.current!.session.game).toEqual(mid.game)
    const resumed = go({ ...after!.current!.session, speed: 0 }, { type: "speed", speed: 1 })
    expect(advance(resumed, 5000).game).toEqual(advance(s.session, 8000).game)
    expect(after?.previous).toEqual(r)
    v.close()
  })
  it("nie rotuje kopii przy identycznym zapisie, nie nadpisuje jej uszkodzonym", async () => {
    const s = initial(),
      name = "recovery",
      v = await connect("first", name)
    await v.acquire()
    await v.write(s)
    const next = { ...s, session: run(s.session, 1511) }
    await v.write(next)
    await v.write(next)
    expect((await v.acquire())?.previous).toEqual(s)
    await damage(name, "current", { payload: "?" })
    expect(await v.acquire()).toMatchObject({ status: "damaged", current: null, previous: s })
    await v.write(s)
    expect(await v.acquire()).toMatchObject({ status: "ok", current: s, previous: s })
    v.close()
  })
  it("serializuje przejęcie, odrzuca spóźniony zapis starej karty i pozwala wrócić po jej zamknięciu", async () => {
    const a = await connect("a", "tabs"),
      b = await connect("b", "tabs")
    const s = initial()
    const results = await Promise.all([a.acquire(), b.acquire()])
    expect(results.filter(Boolean)).toHaveLength(1)
    const [active, other] = results[0] ? [a, b] : [b, a]
    await active.write(s)
    expect(await other.acquire()).toBeNull()
    expect((await other.acquire(true))?.current).toEqual(s)
    await expect(active.write({ ...s, session: newGame(76) })).rejects.toBeInstanceOf(NotOwner)
    await other.write(s, null, true)
    expect((await active.acquire())?.current).toEqual(s)
    a.close()
    b.close()
  })
  it("zapisuje oczekującą decyzję, wyjście oraz rozliczony dzień", async () => {
    const v = await connect("a", "dialog")
    const s = initial()
    await v.acquire()
    s.session.game.day = 4
    s.session.game.eventTick = 1599
    s.session = run(s.session)
    expect(s.session.game.event).toBeTruthy()
    await v.write(s)
    expect((await v.acquire())?.current).toEqual(s)
    const exit = advance(go(s.session, { type: "event", option: 1 }), 6000 - 1599)
    expect(exit.game.phase).toBe("exit")
    await v.write({ ...s, session: exit })
    const end = go(advance(exit, 600), { type: "settle" })
    await v.write({ ...s, session: end })
    expect((await v.acquire())?.current!.session).toEqual(end)
    v.close()
  })
})
