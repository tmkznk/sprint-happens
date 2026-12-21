import type { OfficeCamera, ScreenPoint } from "./camera"

const delta = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y)
interface Touch {
  start: ScreenPoint
  last: ScreenPoint
  dragged: boolean
  orbit: boolean
  multi: boolean
}
export function gestures(
  canvas: HTMLCanvasElement,
  camera: OfficeCamera,
  handlers: {
    tap: (point: ScreenPoint) => void
    startMove: (point: ScreenPoint) => boolean
    move: (point: ScreenPoint) => void
    change: () => void
    orbitMode?: () => boolean
    reset?: () => void
  },
) {
  const down = new Map<number, Touch>()
  const control = new AbortController(),
    signal = control.signal
  let movingItem = false,
    twist = 0,
    turning = false
  const point = (e: PointerEvent | WheelEvent) => {
    const rect = canvas.getBoundingClientRect()
    return { x: e.clientX - rect.left - camera.viewport.x, y: e.clientY - rect.top - camera.viewport.y }
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 && (!camera.orbitEnabled || e.button !== 2)) return
      if (down.size >= 2) return
      const here = point(e)
      canvas.setPointerCapture(e.pointerId)
      const orbit = camera.orbitEnabled && (e.button === 2 || e.shiftKey || !!handlers.orbitMode?.())
      down.set(e.pointerId, {
        start: here,
        last: here,
        dragged: e.button === 2 || !!e.shiftKey,
        orbit,
        multi: false,
      })
      movingItem = down.size === 1 && !orbit && handlers.startMove(here)
      if (down.size === 2) {
        for (const data of down.values()) data.dragged = data.multi = true
        twist = 0
        turning = false
      }
    },
    { signal },
  )
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const touch = down.get(e.pointerId)
      if (!touch) return
      const p = point(e)
      const other = [...down.entries()].find(([id]) => id !== e.pointerId)?.[1]
      if (!touch.dragged && delta(touch.start, p) < 10 && !other) return
      touch.dragged = true
      const x = p.x - touch.last.x,
        y = p.y - touch.last.y
      if (other) {
        const previous = delta(other.last, touch.last),
          current = delta(other.last, p)
        if (previous > 4 && current > 4) {
          const center = { x: (touch.last.x + other.last.x) / 2, y: (touch.last.y + other.last.y) / 2 }
          camera.magnify(current / previous, center)
          if (camera.orbitEnabled && Math.min(previous, current) > 28) {
            const angle =
              Math.atan2(p.y - other.last.y, p.x - other.last.x) -
              Math.atan2(touch.last.y - other.last.y, touch.last.x - other.last.x)
            twist += Math.atan2(Math.sin(angle), Math.cos(angle))
            if (turning || Math.abs(twist) > 0.066) {
              camera.orbit(twist, 0, center)
              turning = true
              twist = 0
            }
          }
          camera.shift(x / 2, y / 2)
        }
      } else if (!touch.multi) {
        if (movingItem) handlers.move(p)
        else if (touch.orbit)
          camera.orbit(
            (-x * Math.PI) / Math.max(230, camera.width * 0.58),
            (y * Math.PI) / Math.max(440, camera.height * 1.42),
          )
        else camera.shift(x, y)
      }
      touch.last = p
      handlers.change()
    },
    { signal },
  )
  canvas.addEventListener(
    "pointerup",
    (e) => {
      const touch = down.get(e.pointerId),
        here = point(e)
      if (touch && !touch.dragged && delta(touch.start, here) < 10) handlers.tap(here)
      down.delete(e.pointerId)
      if (!down.size) movingItem = false
    },
    { signal },
  )
  // Nie dopuszczaj do drugiego kliknięcia w świeżo otwartą kartę.
  canvas.addEventListener(
    "touchend",
    (e) => {
      if (e.cancelable) e.preventDefault()
    },
    { signal, passive: false },
  )
  for (const name of ["pointercancel", "lostpointercapture"] as const) {
    canvas.addEventListener(
      name,
      (e) => {
        down.delete(e.pointerId)
        movingItem = false
      },
      { signal },
    )
  }
  if (camera.orbitEnabled) {
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal })
    canvas.addEventListener(
      "keydown",
      (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return
        const step = Math.PI / (e.shiftKey ? 36 : 12)
        switch (e.key) {
          case "ArrowLeft":
            camera.orbit(step, 0)
            break
          case "ArrowRight":
            camera.orbit(-step, 0)
            break
          case "ArrowUp":
            camera.orbit(0, step * 0.5)
            break
          case "ArrowDown":
            camera.orbit(0, -step * 0.5)
            break
          case "+":
          case "=":
            camera.magnify(1.25)
            break
          case "-":
            camera.magnify(1 / 1.25)
            break
          case "t":
          case "T":
            if (!e.repeat) camera.toggleTop()
            break
          case "Home":
            handlers.reset?.()
            break
          default:
            return
        }
        e.preventDefault()
        handlers.change()
      },
      { signal },
    )
  }
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault()
      if (camera.orbitEnabled && e.shiftKey) camera.orbit((e.deltaY || e.deltaX) * 0.004, 0)
      else
        camera.magnify(
          Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.045 : e.deltaMode === 2 ? 0.416 : 0.00155)),
          point(e),
        )
      handlers.change()
    },
    { signal, passive: false },
  )
  return () => control.abort()
}
