import { expect, test } from "vitest"
import { commandEvent } from "../src/platform/analytics"

test("Pierwsze zlecenie i finał prologu są osobnymi zdarzeniami, zatrudnienie Pawła jest pomijane", () => {
  const garage = { chapter: 0, delivered: 0, result: null } as const
  expect(commandEvent("accept", garage)).toBe("prologue-first-accepted")
  const second = { ...garage, delivered: 1 }
  expect(commandEvent("deliver", second)).toBe("prologue-first-delivered")
  expect(commandEvent("hire", second)).toBeUndefined()
  expect(commandEvent("accept", second)).toBeUndefined()
  expect(commandEvent("settle", { ...second, result: "lost" })).toBe("prologue-bankrupt")
  expect(commandEvent("deliver", { ...garage, delivered: 2, result: "tutorial" })).toBe("prologue-finished")
})

for (const chapter of [1, 2] as const) {
  test(`Rozdział ${chapter} liczy zatrudnienie i rozstrzygnięcie misji`, () => {
    const game = { chapter, delivered: 1, result: null }
    expect(commandEvent("hire", game)).toBe(`chapter-${chapter}-hire`)
    expect(commandEvent("deliver", game)).toBeUndefined()
    expect(commandEvent("settle", game)).toBeUndefined()
    expect(commandEvent("settle", { ...game, result: "won" })).toBe(`chapter-${chapter}-won`)
    expect(commandEvent("settle", { ...game, result: "lost" })).toBe(`chapter-${chapter}-bankrupt`)
  })
}
