import { expect, it } from "vitest"
import { frame, newGame, relocate } from "../src/engine"
import { sprintDay } from "../src/engine/scrum"
import type { Session } from "../src/engine/types"
import { decode, encode } from "../src/platform/schema"
import { Player } from "./player"

function restore(session: Session) {
  const snapshot = decode(encode({ session, story: null, delivery: null }))
  if (!snapshot) throw new Error("Błąd odczytu stanu symulacji")
  return { ...snapshot.session, speed: 0 as const }
}

it("ostatni dzień sprintu daje ten sam raport przy 1×, 2× i 4× po wczytaniu w trakcie spotkań, o 13:00 i podczas wyboru karty", () => {
  const run = new Player(newGame(123))
  run.s = relocate(run.chapter())!
  run.setupLarge()
  for (let i = 0; i < 5; i++) run.day()
  expect(sprintDay(run.g)).toBe(5)
  expect(run.g.staff.length).toBeGreaterThan(3)
  expect(run.g.phase).toBe("arrival")
  const original = JSON.stringify(run.s)
  function replay(speed: 1 | 2 | 4, load: boolean) {
    const b = new Player(run.s)
    const points = new Set<string>()
    let rest = 0,
      attempt = 0
    const checkpoint = (name: string) => {
      if (points.has(name)) return
      points.add(name)
      if (load) {
        b.s = restore(b.s)
        rest = 0
      }
    }
    b.act({ type: "speed", speed })
    while (b.g.phase !== "closed") {
      if (++attempt > 24000) throw Error("Symulacja stoi")
      if (b.g.meeting?.first) checkpoint(b.g.meeting.type)
      if (b.g.tick === 3000) checkpoint("13:00")
      if (b.g.retro) {
        checkpoint("karta")
        b.act({ type: "retro", card: b.g.retro![0] })
      }
      if (b.g.event) {
        checkpoint("zdarzenie")
        b.decide()
      }
      if (!b.s.speed) b.act({ type: "speed", speed })
      // Zmienna długość klatek. W dniu z odczytem zamykamy klatkę o pełnej godzinie.
      const ms = [46, 238, 119, 89, 215][attempt % 5]
      const max = b.g.tick < 3000 ? ((3000 - b.g.tick) * 100 - rest) / speed : 250
      const next = frame(b.s, Math.min(ms, max), rest)
      rest = next.rest
      b.s = next.session
    }
    expect([...points]).toEqual(expect.arrayContaining(["daily", "13:00", "retro", "karta"]))
    b.act({ type: "settle" })
    expect(b.g.sprint).toBeNull()
    expect(b.g.cards).toHaveLength(1)
    expect(b.g.report).not.toBeNull()
    return b.g
  }
  const clean = replay(1, false)
  for (const speed of [1, 2, 4] as const) expect(replay(speed, true)).toEqual(clean)
  expect(JSON.stringify(run.s)).toBe(original)
}, 30_000)
