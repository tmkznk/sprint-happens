import type { Cell, Rotation } from "./types"
import type { Point } from "./level"

export const stride = 64
// Kodowanie obejmuje także ujemne współrzędne zewnętrznego dojścia.
export const at = (x: number, y: number): Cell => (y + 2) * stride + x + 8
export const xOf = (cell: Cell) => (cell % stride) - 8
export const yOf = (cell: Cell) => Math.floor(cell / stride) - 2
export const adjacent = (cell: Cell) => [cell + 1, cell + stride, cell - 1, cell - stride]
export const distance = (a: Cell, b: Cell) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b))
export function direction(from: Cell, to: Cell): Rotation {
  return to === from + stride ? 0 : to === from - 1 ? 90 : to === from - stride ? 180 : 270
}
export function rect([x, y, w, h]: readonly number[]) {
  const cells: Cell[] = []
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells.push(at(x + i, y + j))
  return cells
}
export const cellAt = ({ x, y }: Point) => at(x, y)
