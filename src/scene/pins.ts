/** Prostokąty w pikselach CSS, ze współrzędnymi środka. */
export type Bounds = { x: number; y: number; w: number; h: number }
export const overlaps = (a: Bounds, b: Bounds) =>
  Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 + 5 && Math.abs(a.y - b.y) < (a.h + b.h) * 0.5 + 6

/** Przypnij skrót do najbliższego wolnego miejsca, również po pełnym obrocie
 * albo przybliżeniu kamery. Uwzględnij poziomy i pionowy pasek sterowania. */
export function freeSlot(pin: Bounds, occupied: Bounds[], width: number, height: number) {
  const minX = pin.w / 2 + 5,
    minY = pin.h / 2 + 5
  const maxX = width - minX,
    maxY = height - minY - 5
  const x = Math.min(maxX, Math.max(minX, pin.x))
  const y = Math.min(maxY, Math.max(minY, pin.y))
  const fits = (rect: Bounds) => !occupied.some((o) => overlaps(o, rect))
  let result = { ...pin, x, y }
  if (fits(result)) return result
  const xx = [x, minX, maxX],
    yy = [y, minY, maxY]
  for (const o of occupied) {
    const dx = (o.w + pin.w) * 0.5 + 7,
      dy = (o.h + pin.h) * 0.5 + 9
    xx.push(o.x - dx, o.x + dx)
    yy.push(o.y - dy, o.y + dy)
  }
  let best = Infinity
  for (const a of xx) {
    if (a < minX || a > maxX) continue
    for (const b of yy) {
      if (b < minY || b > maxY) continue
      const d = (a - x) ** 2 + (b - y) ** 2
      if (d < best && fits({ ...pin, x: a, y: b })) {
        best = d
        result = { ...pin, x: a, y: b }
      }
    }
  }
  return result
}
export function controls(canvas: HTMLCanvasElement) {
  const fixed: Bounds[] = []
  const tools = canvas.parentElement?.querySelectorAll<HTMLElement>(
    ".camera-tools button,.preview-mode,.crew-tools button,.suggest-position",
  )
  if (tools?.length) {
    const bounds = (canvas.parentElement ?? canvas).getBoundingClientRect()
    for (const el of tools) {
      const r = el.getBoundingClientRect()
      if (r.width && r.height)
        fixed.push({
          x: r.x + r.width * 0.5 - bounds.x,
          y: r.y + r.height * 0.5 - bounds.y,
          w: r.width,
          h: r.height,
        })
    }
  }
  return fixed
}
