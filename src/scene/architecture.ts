import * as T from "three"
import { at, distance } from "../engine/grid"
import type { Cell, Employee } from "../engine/types"
import { bake, bar, box, group, oval, panel, pattern, shape, white, cream, texture } from "./kit"
import { upright } from "./sculpt"
import { metal, oak, stone } from "./surfaces"

export interface Door {
  cell: Cell
  panel: T.Group
  amount: number
}

/** Rezerwacja przejścia ma pierwszeństwo przed animacją, również po
 * wczytaniu gry i przy pominięciu klatek na wyższej prędkości. */
export function updateDoors(doors: Door[], staff: Employee[], playing: boolean) {
  for (const door of doors) {
    const crossing = staff.some((e) => e.cell === door.cell || e.next === door.cell)
    const near = staff.some(
      (e) =>
        (e.cell !== null && distance(e.cell, door.cell) === 1) ||
        (e.next !== null && distance(e.next, door.cell) === 1),
    )
    door.amount = crossing ? 1 : T.MathUtils.lerp(door.amount, near ? 1 : 0, playing ? 0.48 : 1)
    door.panel.position.x = -door.amount * 1.12
  }
}
export type Gap = { x: number; w: number; bottom: number; top: number }
const iron = 0x28414a
const brass = metal(0xe4a140)
const brickTones = [0xc9683c, 0xc45f3d, 0xc46847, 0xda8255, 0xc85b36, 0xb05a3e, 0xd66c3f, 0xcd7951]
/** Tylko lico i ścięte krawędzie. Tył cegły jest osadzony w zaprawie. */
function brick(p: T.Group, x: number, y: number, w: number, h: number, n: number) {
  const points: number[] = [],
    colors: number[] = [],
    ids: number[] = []
  const depth = 0.136 + n * 0.011
  for (let layer = 0; layer <= 1; layer++) {
    const a = w / 2 - layer * 0.011,
      b = h / 2 - layer * 0.01
    const c = 0.011
    for (const [u, v] of [
      [a, b - c],
      [a - c, b],
      [-a + c, b],
      [-a, b - c],
      [-a, -b + c],
      [-a + c, -b],
      [a - c, -b],
      [a, -b + c],
    ]) {
      points.push(u, v, layer ? depth : 0.097)
      const k = layer ? 1 : 0.71
      colors.push(k, k, k)
    }
  }
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    ids.push(i, j, i + 8, j, j + 8, i + 8)
    if (i > 0 && i < 7) ids.push(8, i + 8, i + 9)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3))
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(ids)
  geo.computeVertexNormals()
  shape(p, geo, x, y, 0, stone(brickTones[Math.floor(n * brickTones.length)]))
}

export function wall(
  p: T.Group,
  from: number,
  to: number,
  h: number,
  gaps: Gap[],
  style: "brick" | "warm" | "teal" | "timber",
  garage = false,
) {
  const exposed = style === "brick"
  const fill = stone(
    exposed ? 0xdfba95 : style === "teal" ? 0x29716d : style === "warm" ? 0xf1dfc2 : 0x8c4c2b,
  )
  const blocks = group(p)
  const solid = (a: number, b: number, y0: number, y1: number) => {
    if (b <= a || y1 <= y0) return
    box(blocks, (a + b) / 2, (y0 + y1) / 2, 0, b - a, y1 - y0, 0.218, fill)
    if (y0 === 0) {
      box(blocks, (a + b) / 2, 0.094, 0.142, b - a, 0.188, 0.088, garage ? 0x515254 : oak(0x98603f), 0.012)
      box(blocks, (a + b) / 2, 0.186, 0.154, b - a, 0.031, 0.087, garage ? 0x706561 : oak(0xc38451), 0.008)
    }
  }
  let end = from
  for (const { x, w, bottom, top } of gaps) {
    solid(end, x - w / 2, 0, h)
    solid(x - w / 2, x + w / 2, 0, bottom)
    solid(x - w / 2, x + w / 2, top, h)
    end = x + w / 2
  }
  solid(end, to, 0, h)
  if (exposed) {
    const rows = Math.ceil(h / 0.184)
    const dy = h / rows,
      dx = 0.437
    for (let j = 0; j < rows; j++) {
      const y = dy * (j + 0.5)
      for (let i = 0; i * dx < to - from + dx * 0.5; i++) {
        let a = Math.max(from, from + (i - (j % 2) * 0.5) * dx)
        let b = Math.min(to, from + (i + 1 - (j % 2) * 0.5) * dx)
        for (const gap of gaps) {
          if (y + dy * 0.5 < gap.bottom || y - dy * 0.5 > gap.top) continue
          if (a < gap.x - gap.w / 2) b = Math.min(b, gap.x - gap.w / 2)
          else a = Math.max(a, gap.x + gap.w / 2)
        }
        if (b - a > 0.045) brick(blocks, (a + b) / 2, y, b - a - 0.008, dy - 0.009, pattern(i + 11, j + 24))
      }
    }
  }
  if (style === "timber") {
    const n = Math.floor((to - from) / 0.129)
    for (let i = 0; i < n; i++) {
      upright(
        box(
          blocks,
          from + ((to - from) * (i + 0.5)) / n,
          h * 0.5,
          0.135,
          0.108,
          h,
          0.105,
          oak([0xd99450, 0xc48749, 0xd49b54, 0xc97f3f][i % 4]),
          0.009,
        ),
      )
    }
  }
  box(
    blocks,
    (to + from) / 2,
    h + 0.036,
    0,
    to - from + 0.029,
    0.127,
    0.342,
    garage ? iron : stone(0xffe6c6),
    0.022,
  )
  box(
    blocks,
    (to + from) / 2,
    h - 0.057,
    0.126,
    to - from,
    0.058,
    0.094,
    garage ? 0x182b32 : oak(0xc69b71),
    0.012,
  )
  // Ściany zewnętrzne pozostają poza mapą cieni. Rzeczywiste cienie rzucają ościeża, szprosy i wyposażenie.
  bake(blocks, false)
}

export function pillar(p: T.Group, x: number, h: number, garage: boolean) {
  const m = garage ? 0x265054 : 0x2d5154
  box(p, x, h / 2, 0.055, 0.189, h + 0.065, 0.299, m, 0.017)
  box(p, x, h / 2, 0.186, 0.221, h + 0.024, 0.073, iron, 0.011)
  for (const y of [0.23, h - 0.205]) {
    box(p, x, y, 0.225, 0.221, 0.242, 0.051, m, 0.011)
    for (const s of [-1, 1])
      bar(p, [x + s * 0.061, y, 0.247], [x + s * 0.061, y, 0.271], 0.021, metal(0x8a8180))
  }
}

export function windowFrame(p: T.Group, gap: Gap, cols: number, garage = false, blind = false) {
  const { w, x, bottom, top } = gap,
    h = top - bottom
  const f = group(p, x, top - h / 2, 0)
  // Szyba przepuszcza widok prawdziwych roślin, trawnika i nieba
  // z tła sceny. Za ramą nie ma płaszczyzny z namalowanym horyzontem.
  const pane = glass(f, 0, 0, 0.036, w, h, 0.065)
  pane.name = "window-glass"
  const edge = garage ? oak(0x9a5630) : iron
  const sash = garage ? 0x205249 : 0x29424d
  for (const s of [-1, 1]) {
    upright(box(f, s * (w * 0.5 + 0.021), 0, 0.068, 0.103, h + 0.165, 0.259, edge, 0.01))
    box(f, 0, s * (h * 0.5 + 0.015), 0.068, w + 0.101, 0.113, 0.258, edge, 0.012)
    upright(box(f, s * (w * 0.5 - 0.041), 0, 0.092, 0.084, h + 0.018, 0.136, sash, 0.009))
    box(f, 0, s * (h * 0.5 - 0.031), 0.09, w, 0.074, 0.134, sash, 0.009)
    upright(box(f, s * (w * 0.5 - 0.095), 0, 0.054, 0.022, h, 0.049, 0xb1b5a2))
  }
  const mid = garage ? 0.075 : 0.112
  for (let i = 1; i < cols; i++) {
    box(f, w * (i / cols - 0.5), 0, 0.077, i % 2 === 0 ? 0.077 : 0.052, h, 0.121, sash, 0.01)
    box(f, w * (i / cols - 0.5), 0, 0.146, 0.018, h, 0.016, 0x44615d)
  }
  box(f, 0, h * mid, 0.093, w, 0.066, 0.094, sash, 0.011)
  if (!garage) box(f, 0, -h * 0.308, 0.065, w, 0.042, 0.076, sash, 0.008)
  const width = w + 0.259
  box(f, 0, -h / 2 - 0.078, 0.233, width, 0.126, 0.479, oak(0xc88345), 0.02)
  box(f, 0, -h / 2 - 0.161, 0.155, width - 0.077, 0.058, 0.199, oak(0x845537), 0.009)
  if (blind) {
    const frame = group(f, 0, h / 2 - 0.069, 0.248)
    box(frame, 0, 0.139, 0.014, w + 0.258, 0.123, 0.149, oak(0xd0975d), 0.021)
    for (let i = 0; i < 6; i++)
      box(
        frame,
        0,
        0.069 - i * 0.046,
        0.027,
        w + 0.111,
        0.034,
        0.105,
        oak(i % 2 ? 0xecba7d : 0xe9b370),
        0.008,
      ).rotation.x = 0.32
    for (const s of [-1, 1])
      bar(frame, [s * w * 0.399, 0.107, 0.079], [s * w * 0.399, -0.17, 0.079], 0.009, cream)
    bar(frame, [w * 0.481, 0.108, 0.103], [w * 0.481, -h * 0.51, 0.103], 0.006, white)
    oval(frame, w * 0.481, -h * 0.511, 0.103, 0.024, 0.048, 0.024, brass)
  }
  return f
}
export function glass(p: T.Group, x: number, y: number, z: number, w: number, h: number, opacity = 0.135) {
  const mat = new T.MeshBasicMaterial({
    color: 0x90d6dc,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    opacity,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat)
  mesh.position.set(x, y, z)
  p.add(mesh)
  return mesh
}
/** Skrzydło znajduje się w płaszczyźnie lokalnej XY. Przesuwa się w bok
 * razem z klamką, wypełnieniem i pionowymi szprosami. */
export function door(p: T.Group, x: number, z: number, doors: Door[], h: number, entry = false) {
  // Skrzydło wjeżdża obok ściany wraz z dwiema klamkami. Przy wejściu
  // prowadnica jest na zewnątrz, poza zasięgiem regału i plakatów.
  const slider = group(p, 0, 0.03, entry ? -0.442 : 0.225)
  if (entry) slider.scale.x = 1.16
  const frame = entry ? 0x176161 : 0x244550
  const depth = entry ? 0.131 : 0.066
  for (const s of [-1, 1]) {
    upright(box(slider, s * 0.458, h / 2, 0, 0.1, h, depth, frame, 0.014))
    box(slider, 0, s * (h / 2 - 0.042) + h / 2, 0, 0.929, 0.104, depth, frame, 0.014)
  }
  if (entry) {
    box(slider, 0, 0.575, -0.008, 0.879, 1.056, 0.077, 0x204e51, 0.011)
    box(slider, 0, 1.092, 0.007, 0.915, 0.127, 0.153, frame, 0.011)
    for (const s of [-1, 1]) {
      box(slider, s * 0.198, 0.576, 0.043, 0.341, 0.864, 0.033, frame, 0.013)
      box(slider, s * 0.198, 0.576, 0.061, 0.282, 0.801, 0.019, 0x22585a, 0.012)
    }
    box(slider, 0, (1.094 + h) / 2, 0, 0.047, h - 1.153, 0.086, frame, 0.006)
    box(slider, 0, h - 0.426, 0, 0.902, 0.045, 0.112, frame, 0.006)
    box(slider, 0, 0.038, 0.079, 0.984, 0.058, 0.034, brass, 0.007)
    // Szkło zmatowione w drzwiach wejściowych.
    const grad = texture(72, 144, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 144)
      g.addColorStop(0, "#a6dddd")
      g.addColorStop(0.44, "#e8f7cf")
      g.addColorStop(1, "#86bd77")
      c.fillStyle = g
      c.fillRect(0, 0, 72, 144)
      for (let i = 0; i < 145; i++) {
        c.fillStyle = i % 2 ? "#637a3942" : "#fff7ca99"
        c.beginPath()
        c.arc(pattern(i, 4) * 72, pattern(i, 11) * 92 + 56, pattern(i, 3) * 5, 0, Math.PI * 2)
        c.fill()
      }
    })
    const pane = panel(slider, grad, 0, (h + 1.086) / 2, -0.019, 0.89, h - 1.19)
    pane.material.transparent = false
    pane.material.depthWrite = true
  } else glass(slider, 0, h / 2, 0, 0.859, h - 0.134)
  for (const s of [-1, 1]) {
    box(p, s * 0.551, h / 2, entry ? -0.058 : 0, 0.084, h + 0.034, entry ? 0.484 : 0.128, frame, 0.014)
    const y = entry ? 1.046 : h * 0.58
    if (entry && s === 1) {
      // Uchwyt od strony prowadnicy jest wpuszczony w skrzydło.
      box(slider, 0.426, y, 0.078, 0.102, 0.253, 0.027, brass, 0.012)
      box(slider, 0.426, y, 0.093, 0.054, 0.181, 0.012, frame, 0.006)
      continue
    }
    const side = s * (depth * 0.5 + 0.023)
    box(slider, 0.452, y, side, 0.086, 0.205, 0.034, 0x39464d, 0.009)
    bar(slider, [0.452, y, side], [0.452, y, side + s * 0.073], 0.028, brass)
    if (entry) oval(slider, 0.452, y, side + s * 0.071, 0.055, 0.062, 0.047, brass)
    else bar(slider, [0.451, y, side + s * 0.068], [0.329, y, side + s * 0.068], 0.022, brass)
  }
  // Niska przegroda nie może mieć poprzeczki na wysokości klatki piersiowej.
  if (entry) box(p, 0, h + 0.053, -0.058, 1.184, 0.106, 0.484, frame, 0.017)
  bake(slider)
  doors.push({ cell: at(x, z), panel: slider, amount: 0 })
}
export function partition(p: T.Group, left: number, right: number, h: number) {
  const count = Math.ceil((right - left) / 1.297)
  for (let i = 0; i <= count; i++) {
    const x = left + ((right - left) * i) / count
    box(p, x, h * 0.5, 0, i === 0 || i === count ? 0.088 : 0.049, h, 0.094, iron, 0.008)
    box(p, x, 0.085, 0, 0.109, 0.147, 0.117, metal(0x3e555a), 0.008)
  }
  box(p, (left + right) * 0.5, 0.075, 0, right - left, 0.144, 0.123, iron, 0.011)
  box(p, (left + right) * 0.5, h - 0.027, 0, right - left + 0.065, 0.087, 0.121, iron, 0.011)
  box(p, (left + right) * 0.5, h - 0.063, 0.061, right - left, 0.017, 0.007, metal(0x415656))
  glass(p, (left + right) * 0.5, h * 0.5, 0, right - left, h - 0.096)
}
