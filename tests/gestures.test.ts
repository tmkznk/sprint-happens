import { describe, expect, it, vi } from "vitest"
import { Vector3 } from "three"
import { OfficeCamera } from "../src/scene/camera"
import { gestures } from "../src/scene/gestures"

function surface(orbitEnabled = true, mode = false) {
  const target = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 11, top: 69 }),
    setPointerCapture: vi.fn(),
  })
  const camera = new OfficeCamera(1, orbitEnabled)
  camera.size(400, 448)
  camera.reset()
  const handlers = {
    tap: vi.fn(),
    change: vi.fn(),
    move: vi.fn(),
    startMove: vi.fn(() => false),
    orbitMode: () => mode,
    reset: () => camera.reset(),
  }
  const dispose = gestures(target as unknown as HTMLCanvasElement, camera, handlers)
  const send = (name: string, x: number, y: number, id = 1, extra: Partial<PointerEvent> = {}) =>
    target.dispatchEvent(
      Object.assign(new Event(name), {
        button: 0,
        clientX: x + 11,
        clientY: y + 69,
        pointerId: id,
        ...extra,
      }),
    )
  return { camera, handlers, dispose, send, target }
}

describe("Kamera izometryczna i dotyk", () => {
  it("odwzorowuje pozycję pod palcem w obie strony po przybliżeniu i obrocie ekranu", () => {
    for (const chapter of [0, 1, 2] as const) {
      const camera = new OfficeCamera(chapter)
      for (const size of [
        [320, 380],
        [415, 320],
        [1240, 657],
      ]) {
        camera.size(size[0], size[1])
        camera.magnify(1.38, { x: 92, y: 196 })
        camera.shift(26, -15)
        const point = new Vector3(3.75, 0, 4)
        const result = camera.cast(camera.project(point))
        expect(result.x).toBeCloseTo(point.x, 8)
        expect(result.z).toBeCloseTo(point.z, 8)
      }
    }
  })
  it("poniżej 10 px odczytuje dotknięcie, od 10 px przesuwa kamerę", () => {
    const { camera, handlers, send, dispose } = surface()
    const before = camera.project(new Vector3())
    send("pointerdown", 53, 51)
    send("pointermove", 62, 51)
    send("pointerup", 62, 51)
    expect(handlers.tap).toHaveBeenCalledWith({ x: 62, y: 51 })
    expect(camera.project(new Vector3())).toEqual(before)
    send("pointerdown", 53, 51)
    send("pointermove", 61, 57)
    send("pointerup", 61, 57)
    expect(handlers.tap).toHaveBeenCalledTimes(1)
    expect(camera.project(new Vector3()).x).toBeCloseTo(before.x + 8)
    expect(camera.project(new Vector3()).y).toBeCloseTo(before.y + 6)
    dispose()
    send("pointerdown", 80, 80)
    send("pointerup", 80, 80)
    expect(handlers.tap).toHaveBeenCalledTimes(1)
  })
  it("nie pozwala przeglądarce powtórzyć dotknięcia na przycisku nowej karty", () => {
    const { target, dispose, send, handlers } = surface()
    const release = () => target.dispatchEvent(new Event("touchend", { cancelable: true }))
    send("pointerdown", 50, 25)
    send("pointerup", 50, 25)
    expect(handlers.tap).toHaveBeenCalledOnce()
    expect(release()).toBe(false)
    dispose()
    expect(release()).toBe(true)
  })
  it("dwa palce powiększają obraz wokół środka gestu, bez kliknięcia ani przesunięcia mebla", () => {
    const { camera, handlers, send, dispose } = surface()
    handlers.startMove.mockReturnValue(true)
    const world = camera.cast({ x: 200, y: 200 })
    send("pointerdown", 150, 200)
    send("pointerdown", 250, 200, 2)
    send("pointermove", 100, 200)
    send("pointermove", 300, 200, 2)
    send("pointerup", 300, 200, 2)
    send("pointerup", 100, 200)
    expect(camera.zoom).toBeCloseTo(2)
    expect(camera.project(world).x).toBeCloseTo(200)
    expect(camera.project(world).y).toBeCloseTo(200)
    expect(handlers.tap).not.toHaveBeenCalled()
    expect(handlers.move).not.toHaveBeenCalled()
    dispose()
  })
  it("przeciąganie wyposażenia nie zmienia kadru, anulowany gest nie wydaje rozkazu", () => {
    const { camera, handlers, send, dispose } = surface()
    handlers.startMove.mockReturnValue(true)
    const before = camera.project(new Vector3())
    send("pointerdown", 40, 52)
    send("pointermove", 100, 105)
    send("pointercancel", 100, 105)
    send("pointerup", 100, 105)
    expect(camera.project(new Vector3())).toEqual(before)
    expect(handlers.move).toHaveBeenCalledWith({ x: 100, y: 105 })
    expect(handlers.tap).not.toHaveBeenCalled()
    dispose()
  })
})

describe("Swobodna kamera 3D", () => {
  it("obejście biura w dowolnym kierunku nie przesuwa środka kadru i zachowuje rzut", () => {
    const camera = new OfficeCamera(2)
    camera.size(401, 521)
    camera.focus(10.2, 1.3, 4.7, 66)
    for (let j = 0; j < 90; j++) {
      camera.orbit(0.361, j % 14 < 6 ? 0.056 : -0.035)
      const subject = camera.project(new Vector3(10.2, 1.3, 4.7))
      expect(subject.x).toBeCloseTo(200.5, 6)
      expect(subject.y).toBeCloseTo(260.5, 6)
      const p = new Vector3(13.13, 0, 2.52)
      expect(camera.cast(camera.project(p)).distanceTo(p)).toBeLessThan(1e-7)
    }
  })
  it("tryb obrotu i prawy przycisk nie rozpoczynają przenoszenia mebla", () => {
    for (const [button, shiftKey, mode] of [
      [2, false, false],
      [0, true, false],
      [0, false, true],
    ] as const) {
      const { camera, handlers, send } = surface(true, mode)
      handlers.startMove.mockReturnValue(true)
      const start = camera.capture()
      send("pointerdown", 30, 61, 1, { button, shiftKey })
      send("pointermove", 120, 180)
      send("pointerup", 120, 180)
      expect(camera.azimuth).toBeLessThan(start.azimuth)
      expect(camera.pitch).toBeGreaterThan(start.pitch)
      expect(handlers.tap).not.toHaveBeenCalled()
      expect(handlers.startMove).not.toHaveBeenCalled()
      expect(handlers.move).not.toHaveBeenCalled()
    }
  })
  it("pojedyncze dotknięcie w trybie obrotu nadal trafia w postać", () => {
    const { handlers, send } = surface(true, true)
    send("pointerdown", 22, 40)
    send("pointerup", 24, 43)
    expect(handlers.tap).toHaveBeenCalledWith({ x: 24, y: 43 })
  })
  it("dwa palce obracają wokół środka gestu, bez skoku po zdjęciu palca", () => {
    const { camera, handlers, send } = surface()
    const start = camera.azimuth
    const middle = new Vector3(6, 1, 7)
    const { x, y } = camera.project(middle)
    send("pointerdown", x - 55, y)
    send("pointerdown", x + 55, y, 2)
    send("pointermove", x + 55, y + 1, 2)
    expect(camera.azimuth).toBeCloseTo(start, 9)
    send("pointermove", x + 33, y + 44, 2)
    send("pointermove", x - 33, y - 44)
    expect(camera.zoom).toBeCloseTo(1, 8)
    expect(camera.azimuth - start).toBeCloseTo(Math.atan2(44, 33), 7)
    const then = camera.project(middle)
    expect(then.x).toBeCloseTo(x, 7)
    expect(then.y).toBeCloseTo(y, 7)
    send("pointerup", x + 33, y + 44, 2)
    send("pointermove", x - 136, y)
    send("pointerup", x - 136, y)
    expect(camera.project(middle)).toEqual(then)
    expect(handlers.tap).not.toHaveBeenCalled()
  })
  it("ogranicza pochylenie i nie odwraca obrazu. Home przywraca rzut", () => {
    const { camera, target } = surface()
    const before = camera.capture()
    camera.orbit(Math.PI * 15, Math.PI * 2)
    expect(camera.pitch).toBeCloseTo(Math.PI / 2)
    camera.orbit(0, -100)
    expect(camera.pitch).toBeCloseTo((17 * Math.PI) / 180)
    camera.magnify(4)
    camera.orient(Infinity, NaN)
    target.dispatchEvent(Object.assign(new Event("keydown"), { key: "Home" }))
    expect(camera.capture()).toEqual(before)
  })
  it("rzut z góry zachowuje osie mebli, obrót i trafienie w pole", () => {
    const { camera, target } = surface()
    camera.orbit(0.71, 0.34)
    const prev = camera.capture()
    const scale = camera.scale
    target.dispatchEvent(Object.assign(new Event("keydown"), { key: "t" }))
    expect(camera.overhead).toBe(true)
    expect(camera.scale).toBeCloseTo(scale, 8)
    const point = new Vector3(3, 0, 2)
    const at = camera.project(point)
    const right = camera.project(new Vector3(4, 0, 2))
    const down = camera.project(new Vector3(3, 0, 3))
    expect(right.y).toBeCloseTo(at.y, 8)
    expect(right.x - at.x).toBeCloseTo(camera.scale, 8)
    expect(down.y - at.y).toBeCloseTo(camera.scale, 8)
    expect(down.x).toBeCloseTo(at.x, 8)
    camera.orbit(2.14, 0)
    expect(camera.cast(camera.project(point)).distanceTo(point)).toBeLessThan(1e-7)
    camera.toggleTop()
    expect(camera.azimuth).toBeCloseTo(prev.azimuth, 8)
    expect(camera.pitch).toBeCloseTo(prev.pitch, 8)
  })
  it("nie pozwala obrócić awaryjnego widoku 2D", () => {
    const { camera, target, send } = surface(false, true)
    const from = camera.capture()
    send("pointerdown", 8, 0, 1, { button: 2 })
    send("pointermove", 83, 150)
    send("pointerup", 83, 150)
    camera.orbit(2, 2)
    target.dispatchEvent(Object.assign(new Event("keydown"), { key: "ArrowRight" }))
    expect(camera.capture()).toEqual(from)
  })
  it("odtwarza poprzedni kadr po zbliżeniu, także po zmianie proporcji", () => {
    const { camera } = surface()
    camera.magnify(2)
    camera.orbit(0.22, 0.15)
    camera.shift(-41, 23)
    const before = camera.capture()
    camera.portrait(before, new Vector3(3, 1.2, 5), -2.95, 1)
    camera.size(912, 409)
    camera.compose(before)
    const after = camera.capture()
    expect(after.azimuth).toBeCloseTo(before.azimuth, 8)
    expect(after.zoom).toBeCloseTo(before.zoom, 8)
    expect(after.point.distanceTo(before.point)).toBeLessThan(1e-6)
  })
})
