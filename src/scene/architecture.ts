import * as T from "three"
import { doorThickness, doorWidth, leverDepth, leverLength, type Door } from "./doors"
import { bake, bar, box, cylinder, group, oval, pattern, shape, white, cream, type Shade } from "./kit"
import { glassMaterial } from "./glazing"
import { wcSign } from "./bathroom"
import { upright } from "./sculpt"
import { metal, oak, stone } from "./surfaces"

export type Gap = { x: number; w: number; bottom: number; top: number }
export const officeHeight = 3.678
export const doorHeight = 2.661
export const wallCapDepth = 0.342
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

// Mur, przeszklenie, słupki i ich łączniki mają wspólną górną krawędź.
export function wallCap(
  p: T.Group,
  x: number,
  z: number,
  width: number,
  depth: number,
  color: Shade,
  radius = 0,
  height = officeHeight,
) {
  box(p, x, height + 0.036, z, width, 0.127, depth, color, radius)
}

export function wall(
  p: T.Group,
  from: number,
  to: number,
  h: number,
  gaps: Gap[],
  style: "brick" | "warm" | "teal" | "timber",
  garage = false,
  bothSides = false,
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
  const finish = bothSides && (exposed || style === "timber") ? group(blocks) : blocks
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
        if (b - a > 0.045) brick(finish, (a + b) / 2, y, b - a - 0.008, dy - 0.009, pattern(i + 11, j + 24))
      }
    }
  }
  if (style === "timber") {
    const n = Math.floor((to - from) / 0.129)
    for (let i = 0; i < n; i++) {
      const x = from + ((to - from) * (i + 0.5)) / n
      const gap = gaps.find((g) => Math.abs(x - g.x) < g.w / 2 + 0.054)
      const ranges = gap
        ? [
            [0, gap.bottom],
            [gap.top, h],
          ]
        : [[0, h]]
      for (const [low, high] of ranges)
        if (high > low)
          upright(
            box(
              finish,
              x,
              (high + low) * 0.5,
              0.135,
              0.108,
              high - low,
              0.105,
              oak([0xd99450, 0xc48749, 0xd49b54, 0xc97f3f][i % 4]),
              0.009,
            ),
          )
    }
  }
  if (finish !== blocks) {
    const reverse = finish.clone()
    reverse.scale.z = -1
    blocks.add(reverse)
  }
  wallCap(blocks, (to + from) / 2, 0, to - from, wallCapDepth, garage ? iron : stone(0xffe6c6), 0.022, h)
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

export const cornerRadius = 0.158

/** Jeden słup zamyka obie elewacje. Listwy dochodzą do jego boków. */
export function cornerPost(p: T.Group, x: number, z: number, h: number, garage: boolean) {
  const post = group(p, x, 0, z)
  post.name = "corner-post"
  const size = 2 * cornerRadius
  const trim = garage ? iron : stone(0xffe6c6)
  box(post, 0, h / 2, 0, size, h, size, garage ? 0x265054 : 0x2d5154, 0.016)
  box(post, 0, 0.11, 0, size + 0.024, 0.22, size + 0.024, iron, 0.012)
  box(post, 0, h - 0.06, 0, size + 0.01, 0.068, size + 0.01, garage ? 0x182b32 : oak(0xc69b71), 0.009)
  box(post, 0, h + 0.041, 0, size + 0.028, 0.137, size + 0.028, trim, 0.017)
  return bake(post)
}

export function windowFrame(p: T.Group, gap: Gap, cols: number, garage = false, blind = false) {
  const { w, x, bottom, top } = gap,
    h = top - bottom
  const f = group(p, x, top - h / 2, 0)
  // Szyba przepuszcza widok prawdziwych roślin, trawnika i nieba
  // z tła sceny. Za ramą nie ma płaszczyzny z namalowanym horyzontem.
  const pane = glass(f, 0, 0, 0.036, w, h, 0.29)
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
export function glass(p: T.Group, x: number, y: number, z: number, w: number, h: number, opacity = 0.18) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), glassMaterial(opacity))
  mesh.position.set(x, y, z)
  p.add(mesh)
  return mesh
}
export const jambWidth = 0.088
// Wspólne krawędzie szkła w skrzydle i stałych przęsłach ścianki.
const topRail = 0.099
const bottomRail = 0.147

export function door(
  p: T.Group,
  { panel: pivot, entry, face, lever, side }: Door,
  height: number,
  bathroom = false,
) {
  p.add(pivot)
  // Całe skrzydło razem z klamką obraca się wokół nieruchomej osi.
  const leaf = group(pivot, -pivot.position.x, 0, (face * doorThickness) / 2)
  const frame = entry ? 0x176161 : 0x244550
  const h = height - (entry ? 0.04 : pivot.position.y)
  const stile = entry ? 0.135 : topRail
  const base = entry ? stile : bottomRail - pivot.position.y
  const inner = doorWidth - 2 * stile
  const depth = doorThickness
  // Ościeżnica wejścia obejmuje grubość muru i tylko nieznacznie wystaje przed cegły.
  const back = entry ? -0.093 : -depth / 2
  const front = entry ? pivot.position.z + depth + 0.024 : depth / 2
  const jambZ = (front + back) / 2
  const jambDepth = front - back
  const trim = entry ? 0x174c4b : frame
  for (const sign of [-1, 1]) {
    upright(box(leaf, (sign * (doorWidth - stile)) / 2, h / 2, 0, stile, h, depth, frame, 0.009))
    // Niewielki luz po stronie klamki na obrót zewnętrznego narożnika.
    const gap = !entry && sign !== Math.sign(pivot.position.x) ? 0.006 : 0
    const jambX = (sign * (doorWidth + jambWidth + gap)) / 2
    box(p, jambX, height / 2, jambZ, jambWidth - gap, height, jambDepth, trim, 0.009)
  }
  box(leaf, 0, base / 2, 0, inner, base, depth, frame, 0.008)
  box(leaf, 0, h - stile / 2, 0, inner, stile, depth, frame, 0.008)
  const axis = pivot.position.x
  const pin = metal(0xb9a57c)
  for (const y of [0.21, h - 0.21]) {
    cylinder(p, axis, y + pivot.position.y, pivot.position.z, 0.028, 0.172, pin)
    box(leaf, axis - Math.sign(axis) * 0.06, y, (-face * depth) / 2, 0.12, 0.09, 0.016, pin, 0.005)
  }
  if (entry) {
    box(p, 0, height + 0.05, jambZ, doorWidth + 2 * jambWidth, 0.1, jambDepth, trim, 0.013)
    box(leaf, 0, 0.591, 0, inner, 0.96, 0.084, 0x204e51, 0.005)
    box(leaf, 0, 1.103, 0, inner, 0.111, depth, frame, 0.006)
    for (const sign of [-1, 1]) {
      box(leaf, (sign * inner) / 4, 0.585, 0, inner / 2 - 0.055, 0.84, 0.111, frame, 0.006)
      box(leaf, (sign * inner) / 4, 0.585, 0, inner / 2 - 0.122, 0.76, 0.127, 0x22585a, 0.006)
    }
    const bottom = 1.15
    const top = h - stile
    box(leaf, 0, (bottom + top) / 2, 0, 0.049, top - bottom, depth, frame, 0.006)
    box(leaf, 0, h - 0.45, 0, inner, 0.05, depth, frame, 0.006)
    box(leaf, 0, 0.055, 0, doorWidth - 0.08, 0.043, depth + 0.01, brass, 0.004)
    glass(leaf, 0, (top + bottom) / 2, 0, inner, top - bottom, 0.29).name = "door-glass"
  } else if (bathroom) {
    pivot.name = "wc-door"
    box(leaf, 0, (base + h - stile) / 2, 0, inner, h - stile - base, 0.079, 0x358e89, 0.008)
    wcSign(leaf, h * 0.582)
  } else glass(leaf, 0, (base + h - stile) / 2, 0, inner, h - stile - base, 0.23).name = "door-glass"

  const latch = lever.position.x - leaf.position.x
  const handleY = lever.position.y
  box(leaf, latch, handleY - 0.039, 0, stile * 0.87, 0.221, depth + 0.014, 0x20343b, 0.008)
  // Szyldy zostają na skrzydle. Obie rękojeści obracają się na wspólnym trzpieniu.
  bar(lever, [0, 0, -leverDepth], [0, 0, leverDepth], 0.028, brass)
  for (const sign of [-1, 1]) {
    const z = sign * leverDepth
    bar(leaf, [latch, handleY, 0], [latch, handleY, sign * 0.079], 0.041, pin)
    box(lever, (side * leverLength) / 2, 0, z, leverLength + 0.05, 0.056, 0.058, brass, 0.02)
  }
  bake(lever)
  bake(pivot)
}
// Nad ruchomymi drzwiami i stałymi taflami biegnie ten sam pas naświetli.
// Górna listwa licuje z koroną ściany murowanej.
function partitionTop(p: T.Group, x: number, width: number, opaque: boolean) {
  const rise = officeHeight - doorHeight
  const y = doorHeight + rise / 2
  if (opaque) box(p, x, y, 0, width, rise, 0.076, 0x99cec3)
  else glass(p, x, y, 0, width, rise).name = "partition-transom"
  wallCap(p, x, 0, width, 0.174, iron, 0.012)
}

export function partitionDoor(p: T.Group, leaf: Door, bathroom = false) {
  door(p, leaf, doorHeight, bathroom)
  const rise = officeHeight - doorHeight
  for (const sign of [-1, 1]) {
    const x = (sign * (doorWidth + jambWidth)) / 2
    box(p, x, doorHeight + rise / 2, 0, jambWidth, rise, doorThickness, iron, 0.008)
  }
  partitionTop(p, 0, doorWidth + 2 * jambWidth, bathroom)
}

export function partition(p: T.Group, left: number, right: number, opaque = false) {
  const count = Math.ceil((right - left) / 1.297)
  for (let i = 1; i < count; i++) {
    const x = left + ((right - left) * i) / count
    box(p, x, officeHeight * 0.5, 0, 0.049, officeHeight, 0.094, iron, 0.008)
    box(p, x, 0.085, 0, 0.109, 0.147, 0.117, metal(0x3e555a), 0.008)
  }
  const x = (left + right) / 2
  const width = right - left
  const h = doorHeight
  partitionTop(p, x, width, opaque)
  box(p, x, bottomRail / 2, 0, width, bottomRail, doorThickness, iron, 0.011)
  box(p, x, h - topRail / 2, 0, width, topRail, doorThickness, iron, 0.011)
  if (opaque) box(p, x, (bottomRail + h - topRail) / 2, 0, width, h - topRail - bottomRail, 0.076, 0x99cec3)
  else
    glass(p, x, (bottomRail + h - topRail) / 2, 0, width, h - topRail - bottomRail).name = "partition-glass"
}
