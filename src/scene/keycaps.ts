import { station } from "./seat"

type Key = { legend: string; width: number; x: number; z: number; color: number }
const labels = (s: string) => Array.from(s)
type Line = (string | [string, number])[]
// Szerokość rzędu to 15 klawiszy jednostkowych.
const rows: Line[] = [
  ["Esc", ...labels("1234567890-="), ["←", 2]],
  [["Tab", 1.5], ...labels("QWERTYUIOP[]"), ["\\", 1.5]],
  [["Caps", 1.75], ...labels("ASDFGHJKL;'"), ["Enter", 2.25]],
  [["Shift", 2.25], ...labels("ZXCVBNM,./"), "↑", ["Fn", 1.75]],
  [["Ctrl", 1.25], ["Fn", 1.25], ["Alt", 1.25], ["", 6], ["Alt", 1.25], "Ctrl", "←", "↓", "→"],
]
export const keys: Key[] = rows.flatMap((row, j) => {
  let left = -0.4275
  return row.map((spec, i) => {
    const [legend, units] = typeof spec === "string" ? [spec, 1] : spec
    const width = units * 0.057
    const x = left + width / 2
    left += width
    const accent = j === 0 && i === 0
    const special = (units > 1 && legend !== "") || j === 0 || (j === 4 && legend !== "") || legend === "↑"
    return {
      legend,
      x,
      z: -0.112 + j * 0.056,
      width: width - 0.0045,
      color: accent ? 0xed7542 : special ? 0xc3ced0 : 0xfff3de,
    }
  })
})

/** Maska nadruku jest wspólna dla klawiszy wszystkich komputerów.
 * Współrzędne blatu pozostają stałe przy przenoszeniu biurka. */
export function legends(w: number, h: number) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const ctx = c.getContext("2d")!
  ctx.fillStyle = "#fff"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  for (const key of keys) {
    if (!key.legend) continue
    ctx.font = "750 " + (key.legend.length > 1 ? 12 : 17) + "px system-ui"
    ctx.fillText(
      key.legend,
      (key.x / station.boardWidth + 0.5) * w,
      (key.z / station.boardDepth + 0.5) * h + 1,
      ((key.width - 0.012) * w) / station.boardWidth,
    )
  }
  return ctx.getImageData(0, 0, w, h).data
}
