import * as T from "three"
import { offices } from "../data/balance"
import { floorStrips, type Level, type Strip } from "../engine/level"
import type { Chapter } from "../engine/types"
import { doorWidth } from "./doors"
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
  texture,
  white,
  gold,
  ink,
  TAU,
} from "./kit"
import { bush, pine, planter } from "./garden"
import { oak, metal, glaze, turf, stone, surfaceMaterial } from "./surfaces"

type Floor = "garage" | "oak" | "honey" | "deck" | "carpet" | "slate" | "kitchen" | "aqua"
const colors = {
  garage: ["#cbb39a", "#d6bfa6", "#dfcdb5", "#d9c2a7", "#dac5b1"],
  oak: ["#d39964", "#e4ad75", "#d69a60", "#e1a564", "#e8b47b"],
  honey: ["#d49c6a", "#dcaa77", "#edb882", "#e3b07f", "#e1a66b"],
  deck: ["#9e6d50", "#b57952", "#ae714c", "#bd8559", "#b47651"],
  carpet: ["#85a69f", "#82a39b", "#8aaca1", "#89a79e", "#90aea5"],
  slate: ["#baaf98", "#c4b8a7", "#cbc1b2", "#c5b7a4", "#bbaea1"],
  kitchen: ["#e5d3b1", "#e4d7ba", "#efdcbc", "#e9d8bd", "#e4d4bd"],
  aqua: ["#91ced0", "#87c7c7", "#a4dbd4", "#86c2c4", "#97d4cf"],
}
// Prostokąty w danych gry opisują pola użytkowe. Sąsiednie posadzki
// stykają się na osiach ścian, pół pola dalej z każdej strony.
export function roomFloor([x, z, w, d]: readonly number[]) {
  return { x: x - 1, z: z - 1, w: w + 1, d: d + 1 }
}
type FloorArea = ReturnType<typeof roomFloor>

function terraceFloor(chapter: 1 | 2): FloorArea[] {
  const { outdoor, doors } = offices[chapter]
  const [landing, deck] = outdoor
  const x = landing[0] - 0.5
  const z = doors[0][1] - doorWidth / 2
  const corner = deck[1] - 1
  return [
    { x, z, w: -x, d: corner - z },
    { x: deck[0] - 0.5, z: corner, w: deck[2], d: deck[3] + 0.5 },
  ]
}

function drawFloor({ x, z, w, d }: FloorArea, style: Floor, px: number, entrance: boolean) {
  const garage = style === "garage",
    deck = style === "deck"
  const wood = style === "oak" || style === "honey" || deck
  return (c: CanvasRenderingContext2D) => {
    const W = w * px,
      H = d * px,
      palette = colors[style]
    c.fillStyle = wood ? "#895431" : garage ? "#978570" : "#6c807e"
    c.fillRect(0, 0, W, H)
    const width = px * (wood ? (deck ? 2.5 : 2.85) : 1),
      height = px / (wood ? 3 : 1)
    const gap = deck ? 1.84 : wood ? 0.74 : garage ? 1.79 : 0.63
    // Docinamy skrajne płytki i deski do ściany. Fugi wewnątrz
    // pozostają na granicach tych samych pól co siatka ustawiania mebli.
    const pad = wood ? 0 : px / 2
    const first = wood ? 0 : -1
    for (let i = first; i * height + pad < H; i++) {
      const off = wood ? (i % 4) * width * 0.25 : 0
      for (let j = first; j * width - off + pad < W; j++) {
        const a = j * width - off + pad,
          b = i * height + pad
        c.fillStyle =
          style === "aqua" && (i + j) % 2 === 0
            ? "#daefea"
            : palette[Math.floor(pattern(i * 7 + 1, j + 6) * 5)]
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
    // Wycieraczka jest wpuszczona w podest, równo z powierzchnią desek.
    if (deck && entrance) {
      const offset = (doorWidth - 1) / 2
      c.fillStyle = "#2d594d"
      c.fillRect(W - 1.32 * px, (offset + 0.058) * px, 1.22 * px, 0.89 * px)
      c.fillStyle = "#147e7e"
      for (let i = 0; i < 11; i++)
        c.fillRect(W - (1.24 - i * 0.102) * px, (offset + 0.11) * px, 0.036 * px, 0.78 * px)
    }
    for (let n = 0; n < w * d * 64; n++) {
      c.fillStyle = n % 2 ? "rgba(255,247,219,.21)" : "rgba(76,51,43,.07)"
      c.fillRect(pattern(n, 2) * W, pattern(n, 6) * H, 1.9, 1.3)
    }
    // Cień na teksturze tylko przy pełnych ścianach. Przy wejściu
    // i szkle cień rzuca sama geometria, więc nie przecina otwartych drzwi.
    const shadeEdge = (dx: number, dz: number) => {
      const grad = c.createLinearGradient(0, 0, dx, dz)
      grad.addColorStop(0, "rgba(81,42,18,.48)")
      grad.addColorStop(0.21, "rgba(82,51,28,.16)")
      grad.addColorStop(1, "rgba(82,51,28,0)")
      c.fillStyle = grad
      c.fillRect(0, 0, W, H)
    }
    if (!deck && z === 0) shadeEdge(0, px * 1.36)
    if (!deck && x === 0 && !entrance) shadeEdge(px * 1.36, 0)
  }
}
export function flooring(p: T.Group, area: FloorArea, style: Floor, entrance = false) {
  const { w, d } = area
  const px = style === "garage" ? 152 : w > 10 ? 72 : 96
  const tex = texture(w * px, d * px, drawFloor(area, style, px, entrance))
  floorPanel(p, area, tex, style === "deck")
}

// Jedna geometria dla wnętrza i jedna dla podestu. Puste ćwiartki
// pozostają otwarte na trawnik, również po wycięciu narożnika budynku.
function stripMesh(p: T.Group, area: FloorArea, tex: T.Texture, deck: boolean, strips: Strip[]) {
  const mesh = floorPanel(p, area, tex, deck)
  const { w, d } = area
  const positions: number[] = [],
    uv: number[] = [],
    index: number[] = []
  for (const strip of strips) {
    const x = strip.x - area.x,
      z = strip.y - area.z
    const base = positions.length / 3
    for (const [u, v] of [
      [x, z],
      [x, z + 0.5],
      [x + strip.width, z + 0.5],
      [x + strip.width, z],
    ]) {
      positions.push(u - w / 2, d / 2 - v, 0)
      uv.push(u / w, 1 - v / d)
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const geo = mesh.geometry
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2))
  geo.deleteAttribute("normal")
  geo.setIndex(index)
  geo.computeVertexNormals()
}
export function levelFloor(p: T.Group, level: Level) {
  const area = { x: 0, z: 0, w: level.width - 1, d: level.depth - 1 }
  const px = 72
  const bands = floorStrips(level)
  const deck = bands.get("deck")
  bands.delete("deck")
  bands.delete("grass")
  if (bands.size) {
    const tex = texture(area.w * px, area.d * px, (c) => {
      for (const [style, strips] of bands) {
        if (style === "grass" || style === "deck") continue
        c.save()
        c.beginPath()
        for (const { x, y, width } of strips) c.rect(x * px, y * px, width * px, px / 2)
        c.clip()
        drawFloor(area, style, px, true)(c)
        c.restore()
      }
    })
    stripMesh(p, area, tex, false, [...bands.values()].flat())
  }
  if (deck) {
    const x = Math.min(...deck.map((s) => s.x)),
      z = Math.min(...deck.map((s) => s.y))
    const w = Math.max(...deck.map((s) => s.x + s.width)) - x,
      d = Math.max(...deck.map((s) => s.y + 0.5)) - z
    const bounds = { x, z, w, d }
    stripMesh(p, bounds, texture(w * px, d * px, drawFloor(bounds, "deck", px, false)), true, deck)
  }
}
function floorPanel(p: T.Group, { x, z, w, d }: FloorArea, tex: T.Texture, deck: boolean) {
  const floor = panel(p, tex, x + w / 2, 0.003, z + d / 2, w, d, true, true)
  floor.name = deck ? "terrace-floor" : "room-floor"
  floor.material.transparent = false
  floor.material.depthWrite = true
  floor.material.side = T.FrontSide
  return floor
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
export function meadow(p: T.Group, w: number, d: number, chapter: Chapter) {
  const cx = (w - 1) / 2,
    cz = (d - 1) / 2
  const land = group(p)
  box(land, cx, -0.223, cz, w + 0.986, 0.045, d + 0.988, turf(0x7d9a39), 0.021)
  // Po ukryciu przednich ścian krawędź podkładu kończy się razem z posadzką.
  box(land, cx, -0.101, cz, w - 1, 0.198, d - 1, stone(0xac7153), 0.012)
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
    if (j % 3 === 0) oval(land, k, -0.155, zz + delta, 0.132, 0.086, 0.093, stone(0x978878))
  }
  return land
}

function terrace(p: T.Group, ch: 1 | 2) {
  const { ashtray } = offices[ch]
  const [landing, deck] = terraceFloor(ch)
  const iron = metal(0x28414b)
  // Osobny cokół pod skrzynką przy wejściu, poza polami tarasu.
  const planterX = landing.x + 0.5
  box(p, planterX, -0.219, landing.z - 0.375, 1, 0.048, 0.75, 0x2a4b50, 0.021)
  planter(p, planterX, landing.z - 0.375, 0.88)
  for (const area of [landing, deck]) {
    const { x, z, w, d } = area
    box(p, x + w / 2, -0.215, z + d / 2, w, 0.056, d, 0x2a4b50, 0.024)
    box(p, x + w / 2, -0.102, z + d / 2, w, 0.178, d, oak(0x9f653d), 0.036)
    flooring(p, area, "deck", area === landing)
  }
  // Słupki stoją na osobnej belce za krawędzią pól. Oba narożniki
  // należą do przedniego odcinka, więc nie dublujemy tam słupków.
  const rim = 0.08
  const fence = (x: number, z: number, w: number, side: boolean) => {
    const rail = group(p, x, 0, z, side ? -Math.PI / 2 : 0)
    const n = Math.ceil(w)
    const beam = (y: number, height: number, depth: number, color: number, bevel: number) => {
      const center = side ? (w - depth) / 2 : w / 2
      box(rail, center, y, 0, side ? w : w + depth, height, depth, oak(color), bevel)
    }
    beam(-0.09, 0.196, 2 * rim, 0x9f653d, 0.011)
    for (let j = 0; j < (side ? n : n + 1); j++) {
      const k = (w * j) / n
      box(rail, k, 0.338, 0, 0.07, 0.698, 0.072, iron, 0.012)
      box(rail, k, 0.048, 0, 0.128, 0.081, 0.13, iron, 0.013)
    }
    for (const y of [0.218, 0.467]) bar(rail, [0, y, 0], [w, y, 0], 0.014, metal(0x979987))
    beam(0.699, 0.089, 0.133, 0xb87543, 0.029)
  }
  const left = deck.x - rim
  const right = deck.x + deck.w + rim
  const front = deck.z + deck.d + rim
  fence(left, landing.z + rim, landing.d + deck.d, true)
  // Zostaw miejsce na grubość południowej elewacji przy końcu poręczy.
  const clearance = 0.125
  fence(right, deck.z + rim + clearance, deck.d - clearance, true)
  fence(left, front, right - left, false)
  ashtrayAt(p, ashtray[0], ashtray[1])
}
export function ashtrayAt(p: T.Group, x: number, z: number) {
  const iron = metal(0x28414b)
  const bin = group(p, x, 0, z)
  bin.name = "ashtray"
  cylinder(bin, 0, 0.455, 0, 0.242, 0.871, iron, 0.27, 20)
  cylinder(bin, 0, 0.91, 0, 0.273, 0.112, metal(0xbcbbb0), 0.288, 22)
  cylinder(bin, 0, 0.973, 0, 0.22, 0.031, ink, 0.221, 18)
  ring(bin, 0, 0.991, 0, 0.204, 0.014, metal(0x7f9596)).rotation.x = Math.PI / 2
  bar(bin, [0.061, 0.994, -0.111], [-0.074, 0.994, 0.038], 0.028, white)
  bar(bin, [-0.074, 0.994, 0.038], [-0.126, 0.994, 0.087], 0.029, 0xcf7742)
  return bin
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
  const edge = w - 1
  const east = group(root),
    west = group(root)
  if (chapter === 0) {
    for (let k = 0; k < 4; k++)
      box(g, -0.511 + k * 0.261, -0.115, 4, 0.245, 0.201, doorWidth, stone(0xd0b7a6), 0.017)
    for (let i = 0; i < 7; i++) {
      box(
        g,
        0.778 + i * 0.922,
        -0.087,
        6.458,
        0.906,
        0.183,
        0.875,
        stone([0xb4a59a, 0xb9ae9f, 0xc0ad9d][i % 3]),
        0.024,
      )
    }
    box(g, 3.535, 0.026, 5.942, 6.098, 0.037, 0.086, metal(0x474446))
    for (const x of [0.41, 6.557]) {
      box(g, x, 0.388, 6.247, 0.214, 1.141, 0.256, metal(0x263e48), 0.016)
      box(g, x, 0.977, 6.247, 0.238, 0.052, 0.281, metal(0x38545f), 0.011)
      for (let j = 0; j < 3; j++)
        box(g, x, 0.209 + j * 0.221, 6.381, 0.21, 0.103, 0.015, glaze(gold)).rotation.z = 0.145
    }
    for (let j = 0; j < 3; j++) {
      pine(east, edge + 0.78, 0.872 + j * 1.352, [2.278, 1.62, 1.074][j], 0.43 * j)
    }
    for (const [x, z, size] of [
      [-0.631, 5.97, 0.64],
      [-0.716, 2.61, 0.669],
      [7.635, 5.606, 0.679],
      [7.455, 6.605, 0.779],
      [-0.611, 1.35, 0.67],
      [1.6, -0.65, 0.575],
    ]) {
      bush(g, x, z, size)
    }
    for (let i = 0; i < 6; i++) bush(g, 7.45, 1.487 + i * 0.73, 0.43, -0.195, i % 2 === 0)
    for (const x of [0.147, 2.513, 4.736, 5.189, 6.237])
      bush(g, x, -0.66, 0.492 + pattern(x, 32) * 0.279, -0.206, x !== 5.189)
    for (const [x, z, r] of [
      [7.533, 5.785, 0.226],
      [6.269, 6.718, 0.17],
      [-0.483, 5.983, 0.187],
      [-0.593, 5.769, 0.101],
      [0.411, -0.534, 0.26],
    ])
      oval(g, x, -0.199 + r * 0.21, z, r, r * 0.37, r * 0.914, stone(0xac9277))
  } else {
    terrace(g, chapter)
    for (let j = 0; j < 3; j++) pine(west, -0.78, 1.04 + j * 1.85, 2.64 - 0.42 * j, 1.44 * j)
    for (let j = 0; j < 3; j++) pine(east, edge + 0.78, 1.189 + 1.77 * j, 2.346 - 0.28 * j, 0.71 * j)
    // Pierwszy odcinek rabaty zajmują sosny. Skrzynki stoją za pniami.
    for (const z of [6.6, (6.6 + d - 2.7) / 2, d - 2.7]) planter(g, edge + 0.591, z, 2.05, -Math.PI / 2)
    for (let i = 0; i < Math.floor((w - 8) / 1.32); i++) bush(g, 8.35 + i * 1.281, d - 0.28, 0.83)
    for (let j = 0; j < 5; j++) bush(g, -0.733, 2 + j * 1.332, 0.912)
    for (const z of [0.411, 3.923, d - 1.028]) bush(g, edge + 0.66, z, 0.64)
  }
  bake(g)
  bake(east)
  bake(west)
  return { east: treeVisibility(east), west: treeVisibility(west) }
}
