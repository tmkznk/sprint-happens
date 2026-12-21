import * as T from "three"
import { offices } from "../data/balance"
import type { Chapter } from "../engine/types"
import {
  bake,
  bar,
  box,
  cylinder,
  group,
  oval,
  panel,
  pattern,
  ring,
  shape,
  teal,
  texture,
  white,
  gold,
  ink,
  TAU,
} from "./kit"
import { bush, pine, planter } from "./garden"
import { oak, metal, glaze, turf, stone, rubber, surfaceMaterial } from "./surfaces"

type Floor = "garage" | "oak" | "honey" | "deck" | "carpet" | "slate" | "kitchen"
const colors = {
  garage: ["#cbb39a", "#d6bfa6", "#dfcdb5", "#d9c2a7", "#dac5b1"],
  oak: ["#d39964", "#e4ad75", "#d69a60", "#e1a564", "#e8b47b"],
  honey: ["#d49c6a", "#dcaa77", "#edb882", "#e3b07f", "#e1a66b"],
  deck: ["#9e6d50", "#b57952", "#ae714c", "#bd8559", "#b47651"],
  carpet: ["#85a69f", "#82a39b", "#8aaca1", "#89a79e", "#90aea5"],
  slate: ["#baaf98", "#c4b8a7", "#cbc1b2", "#c5b7a4", "#bbaea1"],
  kitchen: ["#e5d3b1", "#e4d7ba", "#efdcbc", "#e9d8bd", "#e4d4bd"],
}
export function flooring(p: T.Group, room: readonly number[], style: Floor) {
  const [x, z, w, d] = room
  const garage = style === "garage",
    deck = style === "deck"
  const wood = style === "oak" || style === "honey" || deck
  const px = garage ? 152 : w > 10 ? 72 : 96
  const tex = texture(w * px, d * px, (c) => {
    const W = w * px,
      H = d * px,
      palette = colors[style]
    c.fillStyle = wood ? "#895431" : garage ? "#978570" : "#6c807e"
    c.fillRect(0, 0, W, H)
    const width = px * (wood ? (deck ? 2.45 : 2.85) : 1),
      height = px / (wood ? 3 : 1)
    const gap = deck ? 1.84 : wood ? 0.74 : garage ? 1.79 : 0.63
    for (let i = 0; i < Math.round(H / height); i++) {
      const off = wood ? (i % 4) * width * 0.25 : 0
      for (let j = 0; j < Math.ceil((W + off) / width); j++) {
        const a = j * width - off,
          b = i * height
        c.fillStyle = palette[Math.floor(pattern(i * 7 + 1, j + 6) * 5)]
        c.fillRect(a + gap * 0.5, b + gap * 0.5, width - gap, height - gap)
        c.fillStyle = "rgba(255,244,218,.36)"
        c.fillRect(a + gap, b + gap, width - gap * 2, 1.1)
        if (!wood) c.fillRect(a + gap, b + gap, 1.1, height - gap * 2)
        if (wood) {
          const seed = i * 70 + j * 307
          for (let k = 0; k < 21; k++) {
            const v = pattern(seed, k + 1),
              n = pattern(seed + 2, k + 5)
            const sx = a + 5 + width * 0.73 * v,
              sy = b + 2 + n * (height - 4)
            c.beginPath()
            c.moveTo(sx, sy)
            c.bezierCurveTo(sx + 15, sy + n * 1.1, sx + 29, sy - v, sx + width * 0.21, sy + n * 0.89)
            c.lineWidth = 0.25 + pattern(k, i) * 0.86
            c.strokeStyle = k % 2 ? "rgba(99,47,19,.155)" : "rgba(251,218,162,.24)"
            c.stroke()
          }
          if (deck) {
            c.fillStyle = "#67452b"
            for (const u of [a + 6, a + width - 6])
              for (const v of [b + 6, b + height - 6]) c.fillRect(u, v, 1.9, 1.9)
          }
        }
      }
    }
    for (let n = 0; n < w * d * 64; n++) {
      c.fillStyle = n % 2 ? "rgba(255,247,219,.21)" : "rgba(76,51,43,.07)"
      c.fillRect(pattern(n, 2) * W, pattern(n, 6) * H, 1.9, 1.3)
    }
    if (!deck)
      for (const vertical of [true, false]) {
        const grad = c.createLinearGradient(0, 0, vertical ? 0 : px * 1.36, vertical ? px * 1.36 : 0)
        grad.addColorStop(0, "rgba(81,42,18,.48)")
        grad.addColorStop(0.21, "rgba(82,51,28,.16)")
        grad.addColorStop(1, "rgba(82,51,28,0)")
        c.fillStyle = grad
        c.fillRect(0, 0, W, H)
      }
  })
  const floor = panel(p, tex, x + (w - 1) / 2, 0.003, z + (d - 1) / 2, w, d, true, true)
  floor.material.transparent = false
  floor.material.depthWrite = true
  floor.material.side = T.FrontSide
}
function grassPatch(p: T.Group, x: number, z: number, w: number, d: number, seed: number) {
  const vertices: number[] = [],
    colors: number[] = []
  const count = Math.floor(237 * w * d)
  for (let i = 0; i < count; i++) {
    const a = x + (pattern(i + seed, 28) - 0.5) * w,
      b = z + (pattern(i + seed, 74) - 0.5) * d
    const h = 0.038 + pattern(i + seed, 8) * 0.092
    const v = pattern(i + seed, 2) * TAU
    const sx = Math.cos(v) * 0.014,
      sz = Math.sin(v) * 0.014,
      k = 0.65 + pattern(i, seed) * 0.58
    vertices.push(a + sx, 0, b + sz, a - sx, 0, b - sz, a + 0.028, h, b + 0.017)
    colors.push(k * 0.84, k * 0.86, k * 0.83, k * 0.91, k * 0.96, k * 0.96, k * 1.36, k * 1.26, k)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  shape(p, geo, 0, -0.211, 0, turf(0x82a737))
}
function meadow(p: T.Group, w: number, d: number, chapter: Chapter) {
  const cx = (w - 1) / 2,
    cz = (d - 1) / 2
  const land = group(p)
  box(land, cx, -0.655, cz, w + 0.94, 0.614, d + 0.94, 0x243f43, 0.231)
  box(land, cx, -0.445, cz, w + 0.971, 0.155, d + 0.972, 0x385d54, 0.074)
  box(land, cx, -0.316, cz, w + 0.986, 0.231, d + 0.988, turf(0x7d9a39), 0.104)
  box(land, cx, -0.153, cz, w - 1.54, 0.252, d - 1.533, stone(0xac7153), 0.038)
  box(land, cx, -0.066, cz, w - 1.561, 0.128, d - 1.547, oak(0xb67845), 0.039)
  for (const x of [-0.365, w - 0.623]) {
    grassPatch(land, x, cz, 0.974, d + 0.802, Math.round(x * 157))
  }
  for (const z of [-0.571, d - 0.476]) grassPatch(land, cx, z, w - 1, 0.802, Math.round(z * 545))
  // Pojedyncze kamienie i kwiaty zostawiają przejście wolne.
  for (let j = 0; j < w * 3; j++) {
    const k = j / 3
    const onFront = j % 2 === 1,
      zz = onFront ? d - 0.492 : -0.471
    if (onFront && (!chapter || k < 8)) continue
    const delta = pattern(j, 1) * 0.5
    if (j % 3 === 0) oval(land, k, -0.166, zz + delta, 0.132, 0.094, 0.093, stone(0x978878))
  }
  return land
}

function terrace(p: T.Group, ch: 1 | 2) {
  const off = ch - 1
  const iron = metal(0x28414b)
  for (const area of offices[ch].outdoor) {
    const [x, z, width, depth] = area
    box(p, x + width / 2 - 0.5, -0.363, z + depth / 2 - 0.5, width, 0.708, depth, 0x2a4b50, 0.096)
    box(
      p,
      x + width / 2 - 0.5,
      -0.102,
      z + depth / 2 - 0.5,
      width + 0.013,
      0.178,
      depth + 0.013,
      oak(0x9f653d),
      0.036,
    )
    flooring(p, area, "deck")
  }
  const fence = (x: number, z: number, w: number, turn: number) => {
    const rail = group(p, x, 0, z, turn)
    const n = Math.ceil(w)
    for (let j = 0; j <= n; j++) {
      const k = (w * j) / n
      box(rail, k, 0.338, 0, 0.07, 0.698, 0.072, iron, 0.012)
      box(rail, k, 0.048, 0, 0.128, 0.081, 0.13, iron, 0.013)
    }
    for (const y of [0.218, 0.467]) bar(rail, [0, y, 0], [w, y, 0], 0.014, metal(0x979987))
    box(rail, w / 2, 0.699, 0, w + 0.089, 0.089, 0.133, oak(0xb87543), 0.029)
  }
  fence(-2.427, 9.592 + off, 7.833, -Math.PI / 2)
  fence(7.43, 14.57 + off, 2.853, -Math.PI / 2)
  fence(-2.43, 17.425 + off, 9.86, 0)
  const bin = group(p, 7, 0, 17 + off)
  cylinder(bin, 0, 0.455, 0, 0.242, 0.871, iron, 0.27, 20)
  cylinder(bin, 0, 0.91, 0, 0.273, 0.112, metal(0xbcbbb0), 0.288, 22)
  cylinder(bin, 0, 0.973, 0, 0.22, 0.031, ink, 0.221, 18)
  ring(bin, 0, 0.991, 0, 0.204, 0.014, metal(0x7f9596)).rotation.x = Math.PI / 2
  bar(bin, [0.061, 0.994, -0.111], [-0.074, 0.994, 0.038], 0.028, white)
  bar(bin, [-0.074, 0.994, 0.038], [-0.126, 0.994, 0.087], 0.029, 0xcf7742)
  box(p, -1.123, 0.022, 10 + off, 1.219, 0.035, 1.374, rubber(0x2d594d), 0.014)
  for (let j = 0; j < 11; j++) box(p, -1.641 + j * 0.102, 0.041, 10 + off, 0.036, 0.014, 1.271, teal)
}
// Drobne igły stopniowo znikają z pierwszego planu przy niskiej kamerze.
// Alpha hash zachowuje poprawną kolejność gałązek i koron w buforze głębokości.
function treeVisibility(g: T.Group) {
  const material = surfaceMaterial()
  material.alphaHash = true
  const shadows: { material: T.Material; opacity: number }[] = []
  g.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (o.material.vertexColors) o.material = material
    else shadows.push({ material: o.material, opacity: o.material.opacity })
  })
  return (amount: number) => {
    g.visible = amount > 0.001
    material.opacity = amount
    for (const shadow of shadows) shadow.material.opacity = shadow.opacity * amount
  }
}
export function landscaping(root: T.Group, chapter: Chapter, w: number, d: number) {
  const g = meadow(root, w, d, chapter)
  const edge = w - 1.45
  const east = group(root),
    west = group(root)
  if (chapter === 0) {
    for (let k = 0; k < 4; k++)
      box(g, -0.511 + k * 0.261, -0.115, 4, 0.245, 0.201, 1.121, stone(0xd0b7a6), 0.017)
    for (let i = 0; i < 7; i++) {
      box(
        g,
        0.778 + i * 0.922,
        -0.087,
        6.126,
        0.906,
        0.183,
        1.097,
        stone([0xb4a59a, 0xb9ae9f, 0xc0ad9d][i % 3]),
        0.024,
      )
    }
    box(g, 3.535, 0.026, 5.575, 6.098, 0.037, 0.086, metal(0x474446))
    for (const x of [0.41, 6.557]) {
      box(g, x, 0.388, 5.646, 0.214, 1.141, 0.256, metal(0x263e48), 0.016)
      box(g, x, 0.977, 5.646, 0.238, 0.052, 0.281, metal(0x38545f), 0.011)
      for (let j = 0; j < 3; j++)
        box(g, x, 0.209 + j * 0.221, 5.785, 0.21, 0.103, 0.015, glaze(gold)).rotation.z = 0.145
    }
    for (let j = 0; j < 3; j++) {
      pine(east, 7.23 + 0.14 * (j % 2), 0.872 + j * 1.352, [2.278, 1.62, 1.074][j], 0.43 * j)
    }
    for (const [x, z, size] of [
      [-0.31, 5.405, 0.66],
      [-0.39, 3.039, 0.669],
      [7.013, 5.795, 0.679],
      [7.189, 6.283, 0.779],
      [6.606, 6.604, 0.611],
      [-0.442, 1.35, 0.67],
      [1.6, -0.38, 0.575],
    ]) {
      bush(g, x, z, size)
    }
    for (let i = 0; i < 6; i++) bush(g, 7.29, 1.487 + i * 0.73, 0.43, -0.195, i % 2 === 0)
    for (const x of [0.147, 2.513, 4.736, 5.189, 6.237])
      bush(g, x, -0.389, 0.492 + pattern(x, 32) * 0.279, -0.206, x !== 5.189)
    for (const [x, z, r] of [
      [7.533, 5.785, 0.226],
      [6.269, 6.718, 0.17],
      [-0.483, 5.983, 0.187],
      [-0.593, 5.769, 0.101],
      [0.411, -0.534, 0.26],
    ])
      oval(g, x, -0.198, z, r, r * 0.747, r * 0.914, stone(0xac9277))
  } else {
    terrace(g, chapter)
    for (let j = 0; j < 3; j++) pine(west, -0.539, 1.04 + j * 1.85, 2.64 - 0.42 * j, 1.44 * j)
    for (let j = 0; j < 3; j++) pine(east, w - 0.671, 1.189 + 1.77 * j, 2.346 - 0.28 * j, 0.71 * j)
    for (let i = 0; i < 4; i++)
      planter(g, edge + 0.417, [2.18, 5.79, d - 6.089, d - 2.84][i], 2.425, -Math.PI / 2)
    for (let i = 0; i < Math.floor((w - 8) / 1.32); i++) bush(g, 8.35 + i * 1.281, d - 0.945, 0.83)
    for (let j = 0; j < 5; j++) bush(g, -0.479, 2 + j * 1.332, 0.912)
    for (let j = 0; j < 4; j++) bush(g, edge + 0.855, 4.729 + j * 2.489, 0.894)
    planter(g, -1.196, 9.571 + chapter - 1, 2.217)
  }
  bake(g)
  bake(east)
  bake(west)
  return { east: treeVisibility(east), west: treeVisibility(west) }
}
