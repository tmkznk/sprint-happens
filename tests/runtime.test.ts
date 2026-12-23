import { afterEach, expect, it, vi } from "vitest"
import { newGame } from "../src/engine/index"
import { Runtime } from "../src/platform/runtime"

afterEach(() => vi.unstubAllGlobals())

it("zapisuje moment przejścia w tło, czeka na wznowienie i pomija czas spędzony poza aplikacją", () => {
  const doc = Object.assign(new EventTarget(), { hidden: false })
  const win = new EventTarget()
  let animate: FrameRequestCallback = () => {}
  const request = vi.fn((f: FrameRequestCallback) => {
    animate = f
    return 3
  })
  const cancel = vi.fn()
  vi.stubGlobal("document", doc)
  vi.stubGlobal("window", win)
  vi.stubGlobal("requestAnimationFrame", request)
  vi.stubGlobal("cancelAnimationFrame", cancel)
  const runtime = new Runtime(newGame(10))
  const save = vi.fn()
  runtime.onSave = save
  const stop = runtime.start()
  runtime.dispatch({ type: "speed", speed: 4 })
  animate(1)
  animate(101)
  expect(runtime.current().game.tick).toBe(4)
  doc.hidden = true
  doc.dispatchEvent(new Event("visibilitychange"))
  expect(runtime.current().speed).toBe(0)
  expect(save).toHaveBeenLastCalledWith()
  const atExit = runtime.current()
  animate(100_000)
  doc.hidden = false
  doc.dispatchEvent(new Event("visibilitychange"))
  animate(500_000)
  expect(runtime.current()).toBe(atExit)
  runtime.dispatch({ type: "speed", speed: 1 })
  animate(900_000)
  expect(runtime.current().game.tick).toBe(4)
  animate(900_100)
  expect(runtime.current().game.tick).toBe(5)
  win.dispatchEvent(new Event("pagehide"))
  expect(runtime.current().speed).toBe(0)
  stop()
  expect(cancel).toHaveBeenCalledWith(3)
})

it("czeka na sesję bez uruchamiania prologu podczas odczytu zapisu", () => {
  const doc = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal("document", doc)
  vi.stubGlobal("window", new EventTarget())
  let frame: FrameRequestCallback = () => {}
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frame = fn
    return 1
  })
  vi.stubGlobal("cancelAnimationFrame", vi.fn())
  const runtime = new Runtime()
  const changed = vi.fn()
  runtime.subscribe(changed)
  const stop = runtime.start()
  frame(100)
  runtime.pause()
  expect(changed).not.toHaveBeenCalled()
  const saved = newGame(123, 1)
  runtime.replace(saved)
  expect(runtime.current()).toEqual(saved)
  expect(runtime.read().playing).toBe(false)
  expect(changed).toHaveBeenCalledOnce()
  stop()
})
