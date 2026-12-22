import { expect, it } from "vitest"
import { distance, grid } from "../src/engine/grid"
import { janusz } from "../src/engine/staff"
import type { Game } from "../src/engine/types"
import { ticks } from "../src/engine/util"
import { poseAt } from "../src/scene/character"
import { bathroomLoop } from "../tools/podglad/bathroom"
import moments from "../tools/podglad/moments.json"

it("w dużym biurze Janusz wraca z umywalki do WC, a planowanie trwa bez zmian", () => {
  const scene = moments[2].game as Game
  const original = structuredClone(scene)
  const { step, game } = bathroomLoop(scene)
  const [room] = grid(game).bathrooms
  const actor = game.staff.find((e) => e.id === janusz)!
  const stages: string[] = []
  for (let i = 0; i < ticks(40); i++) {
    const pose = poseAt(game, actor, 0)
    if (pose.toilet) expect(actor.cell).toBe(room.wc)
    if (pose.washing) expect(actor.cell).toBe(room.basin)
    const phase = pose.toilet ? "WC" : pose.washing ? "mycie" : pose.walking ? "kroki" : null
    if (phase && phase !== stages.at(-1)) stages.push(phase)
    const before = actor.cell!
    step()
    expect(actor.pathError).toBeNull()
    expect(room.cells.has(actor.cell!)).toBe(true)
    expect(distance(before, actor.cell!)).toBeLessThanOrEqual(1)
  }
  expect(stages.slice(0, 13)).toEqual([...Array(3).fill(["WC", "kroki", "mycie", "kroki"]).flat(), "WC"])
  expect(game.staff.filter((e) => e.id !== janusz)).toEqual(original.staff)
  expect(scene).toEqual(original)
})
