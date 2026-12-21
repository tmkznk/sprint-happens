import { it, expect } from "vitest"
import { newGame } from "../src/engine"
import { Player } from "./player"

it("bot bez oddań bankrutuje", () => {
  const b = new Player(newGame(10))
  b.act({ type: "accept", id: 4 })
  b.add("fe")
  b.assign()
  while (!b.g.result && b.g.day <= 40) {
    b.decide()
    while (b.g.phase !== "closed") {
      b.decide()
      b.play(6600)
    }
    b.act({ type: "settle" })
    if (!b.g.result) b.act({ type: "nextDay" })
  }
  expect(b.g.result).toBe("lost")
  expect(b.g.archive).toHaveLength(0)
})

it("rozsądny bot wygrywa pierwsze biuro", () => {
  const b = new Player(newGame(123))
  const result = b.chapter(!!process.env.BOT_LOG)
  expect(result.game.result).toBe("won")
  expect(result.game.rep).toBeGreaterThanOrEqual(65)
  expect(result.game.delivered).toBeGreaterThanOrEqual(6)
  expect(result.game.cash).toBeGreaterThanOrEqual(50000)
})
