import { expect } from "vitest"
import { people } from "../src/data/copy"
import { command, advance, newGame } from "../src/engine"
import { findPlacement } from "../src/engine/grid"
import type { Command, Level, Role, Session } from "../src/engine/types"

export function go(s: Session, ...cmds: Command[]) {
  for (const c of cmds) {
    const r = command(s, c)
    if (!r.ok)
      throw Error(
        JSON.stringify(c) +
          " → " +
          r.code +
          " (day " +
          s.game.day +
          ", " +
          s.game.phase +
          " " +
          s.game.tick +
          ")",
      )
    s = r.value
  }
  return s
}
export function denied(s: Session, c: Command, code: string) {
  expect(command(s, c)).toEqual({ ok: false, code })
}
export function find(s: Session, role: Role, level: Level = "senior") {
  const id = s.game.market.find((id) => people[id].level === level && people[id].role === role)
  if (id === undefined) throw Error("Brak kandydata " + role + " " + level)
  return id
}
export function staffForStarter(seed = 192) {
  let s = go(newGame(seed), { type: "accept", id: 4 })
  const placement = findPlacement(s.game, { kind: "desk" })
  s = go(s, { type: "place", placement })
  for (const role of ["fe", "be", "ops"] as const) {
    const id = find(s, role)
    s = go(s, { type: "hire", id }, { type: "assign", id, project: 1 })
  }
  return s
}
export function run(s: Session, n = 7000) {
  return advance(s.speed ? s : go(s, { type: "speed", speed: 4 }), n)
}
