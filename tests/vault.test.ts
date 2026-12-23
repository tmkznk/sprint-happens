import "fake-indexeddb/auto"
import { describe, it, expect } from "vitest"
import { newGame, advance, relocate } from "../src/engine"
import { at, bathroomOpen, grid, layoutValid, seats } from "../src/engine/grid"
import { aim, home, motion } from "../src/engine/motion"
import { order } from "../src/engine/needs"
import { defaultProfile, personFor, player } from "../src/engine/profile"
import { decode, encode, type Snapshot } from "../src/platform/schema"
import { connect, NotOwner, STORE } from "../src/platform/vault"
import { go, run, staffForStarter } from "./helpers"
import { Player } from "./player"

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
  it("odczytuje stary zapis bez profilu i waliduje wybory w nowej kampanii", () => {
    const snapshot: Snapshot = { session: newGame(23, 0), story: 0, delivery: null }
    const legacy = decode(encode(snapshot))!.session.game
    expect(player(legacy)).toEqual(defaultProfile)
    const profile = { ...defaultProfile, name: "Malwina", company: "Żółć & Spółka", face: "glasses" } as const
    snapshot.session.game.profile = profile
    const current = decode(encode(snapshot))!.session.game
    expect(current.profile).toEqual(profile)
    expect(personFor(current, 0)).toMatchObject({ name: "Malwina", glasses: true })
    expect(personFor(legacy, 0).name).toBe("Janusz")
    expect(personFor(current, 1)).toBe(personFor(legacy, 1))
    for (const invalid of [{ name: " " }, { company: "" }, { legs: "other" }, { hair: "invalid" }]) {
      Object.assign(snapshot.session.game, { profile: { ...profile, ...invalid } })
      expect(decode(encode(snapshot))).toBeNull()
    }
  })
  it("zachowuje starą zabudowę wzdłuż wschodniej ściany, WC działa po zrobieniu przejścia", () => {
    const s = newGame(23)
    const g = s.game
    const border = Array.from({ length: 8 }, (_, i) => ({
      id: g.nextFurniture++,
      kind: "plant" as const,
      x: 13,
      y: 6 + i,
      rotation: 0 as const,
    }))
    g.furniture = [...g.furniture, ...border]
    expect(layoutValid(1, g.furniture, [])).toBe(false)
    const read = decode(encode({ session: s, story: null, delivery: null }))!.session
    expect(read.game.furniture).toEqual(g.furniture)
    const blocked = grid(read.game)
    expect(bathroomOpen(blocked, blocked.bathrooms[0])).toBe(false)
    const unblocked = go(read, { type: "sell", id: border[3].id })
    const open = grid(unblocked.game)
    expect(bathroomOpen(open, open.bathrooms[0])).toBe(true)
    expect(layoutValid(1, unblocked.game.furniture, [])).toBe(true)
  })
  it("wznawia zmianę biurka w garażu przez podłogę, także ze starego kroku między fotelami", () => {
    const s = newGame(77, 0)
    const g = s.game
    const destination = { id: g.nextFurniture++, kind: "desk", x: 4, y: 2, rotation: 90 } as const
    g.furniture = [...g.furniture, destination]
    const e = g.staff[0]
    expect(order(g, e, { item: destination.id })).toBeUndefined()
    // Taką rezerwację można było zapisać przed rozdzieleniem foteli.
    e.next = seats(destination)[0]
    e.moving = 2
    const restored = decode(encode({ session: s, story: null, delivery: null }))!.session.game
    const worker = restored.staff[0]
    expect(worker.next).toBeNull()
    expect(worker.target).toBe(e.next)
    expect(worker.desk).toBe(destination.id)
    const { chairs } = grid(restored)
    for (let i = 0; i < 16; i++) {
      motion(restored)
      if (worker.next !== null && chairs.has(worker.cell!)) expect(chairs.has(worker.next)).toBe(false)
    }
    expect(worker.cell).toBe(e.next)
  })

  it("odczytuje dawny zapis z wnęki za fotelem i nie pozwala ponownie w niej utknąć", () => {
    const start = newGame(23)
    const s = go(start, { type: "hire", id: start.game.market[0] })
    const g = s.game
    g.furniture = [{ id: 1, kind: "desk", x: 1, y: 2, rotation: 180 }]
    const e = g.staff[0]
    // Dawny zapis pochodzi już ze stanowiska, po wejściu do biura.
    delete e.opening
    e.cell = seats(g.furniture[0])[0]
    home(g, e)
    const corner = at(1, 1)
    expect(order(g, e, { cell: corner })).toBe("unreachableTarget")
    e.cell = corner
    aim(e, "floor", corner)
    expect(layoutValid(1, g.furniture, g.staff)).toBe(false)
    const restored = decode(encode({ session: s, story: null, delivery: null }))!.session.game
    expect(restored.furniture).toEqual(g.furniture)
    expect(restored.staff[0].cell).toBe(at(3, 1))
    expect(grid(restored).lanes.has(restored.staff[0].cell!)).toBe(true)
    expect(layoutValid(1, restored.furniture, restored.staff)).toBe(true)
    // Całkowicie odcięte pole również wcześniej było niedozwolone.
    g.furniture = [...g.furniture, { id: 2, kind: "plant", x: 3, y: 1, rotation: 0 }]
    expect(decode(encode({ session: s, story: null, delivery: null }))).toBeNull()
  })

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
  it("przechowuje początek małego biura oddzielnie od autozapisu i zastępuje go przy przeprowadzce", async () => {
    const b = new Player(newGame(123, 0))
    b.finishPrologue()
    const v = await connect("player", "chapter-start")
    await v.acquire()
    b.s = relocate(b.s)!
    const first = { session: b.s, story: null, delivery: null }
    await v.write({ ...first, story: 1 }, first)
    b.unpack()
    await v.write({ ...first, session: b.s })
    expect((await v.acquire())?.chapterStart).toEqual(first)
    const second = { ...first, session: relocate(b.chapter())! }
    await v.write({ ...second, story: 2 }, second)
    expect((await v.acquire())?.chapterStart).toEqual(second)
    await v.write({ session: newGame(456, 0), story: 0, delivery: null }, null)
    expect((await v.acquire())?.chapterStart).toBeNull()
    v.close()
  })
  it("odrzuca w miejscu punktu wznowienia prolog, trwający dzień i częściowo urządzone biuro", async () => {
    const b = new Player(newGame(123, 0))
    const garage = b.s
    b.finishPrologue()
    b.s = relocate(b.s)!
    const v = await connect("player", "invalid-chapter-start")
    await v.acquire()
    const first = { session: b.s, story: null, delivery: null }
    const working = run(b.s, 1)
    const desk = b.g.storage[0]
    b.buy({ kind: desk.kind, storage: desk.id })
    for (const session of [garage, working, b.s]) {
      await v.write(first, { ...first, session })
      const saved = await v.acquire()
      expect(saved?.current).toEqual(first)
      expect(saved?.chapterStart).toBeNull()
    }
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
