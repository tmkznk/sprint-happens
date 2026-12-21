import * as T from "three"
import { group, box, cylinder, oval, pattern, shape, bar, TAU, white, gold, cream, shadow } from "./kit"
import { loft, cord } from "./sculpt"
import { leafTone, veinedLeaf, glaze, oak, stone, type Color } from "./surfaces"
import { limitSpread } from "./clearance"

const greens = [0x72a13c, 0x88af32, 0x377644, 0x5f9a35, 0x416e37, 0x92b42d, 0x98b737]
const olive = [0x557c3b, 0x80a445, 0x639f39, 0x3f7b36, 0x376b46, 0x76a640]
const firColors = [0x356348, 0x416f3a, 0x527f38, 0x618d3f, 0x789641]
/** Wypukły liść o wygiętej osi i załamaniu przy środkowym nerwie. */
function blade(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  angle: number,
  length: number,
  width: number,
  rise: number,
  arc: number,
  col: Color,
  detailed = false,
) {
  const vertices: number[] = [],
    colors: number[] = [],
    coords: number[] = [],
    index: number[] = []
  // Dłuższy łuk i dwie bruzdy w liściach oglądanych z bliska.
  const broad = detailed && length >= 0.264
  const steps = broad ? 9 : detailed ? 6 : 4
  const lines = broad ? 5 : 3
  const curve = 0.16 * Math.sin(angle * 5.2) * length
  const twist = Math.cos(angle * 3.47) * 0.443
  for (let side = 0; side < 2; side++) {
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        m = Math.sin(t * Math.PI)
      const w =
        width *
        (detailed
          ? 0.006 + Math.pow(Math.sin(Math.PI * Math.pow(t, 0.736)), 0.703) * (1.13 - 0.14 * t)
          : 0.013 + Math.pow(m, 0.72))
      const h = rise * t + arc * m
      const ox = t * t * curve
      for (let k = 0; k < lines; k++) {
        const s = (2 * k) / (lines - 1) - 1
        const lip = Math.abs(s)
        const profile = detailed
          ? 0.183 - lip * 0.41 + lip * lip * 0.35 + s * (twist * t + 0.115 * Math.sin(t * 7 + angle))
          : s === 0
            ? 0.254
            : s * t * 0.27
        vertices.push(
          ox + s * w,
          h + w * (profile - side * 0.025),
          t * length + (detailed ? 0.18 * w * lip : 0),
        )
        const value = (0.53 + 0.51 * t + (s === 0 ? 0.146 : 0)) * (side ? 0.83 : 1)
        colors.push(value, value, value)
        if (detailed) coords.push(s, t)
        if (j < steps && k < lines - 1) {
          const a = vertices.length / 3 - 1
          if (!side) index.push(a, a + lines, a + 1, a + 1, a + lines, a + lines + 1)
          else index.push(a, a + 1, a + lines, a + 1, a + lines + 1, a + lines)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3))
  if (detailed) geo.setAttribute("detailUV", new T.Float32BufferAttribute(coords, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const leaf = shape(p, geo, x, y, z, detailed ? veinedLeaf(col) : leafTone(col))
  leaf.rotation.y = angle
  return leaf
}
function pot(p: T.Group, color: Color) {
  const ceramic = glaze(color)
  loft(
    p,
    0,
    0,
    0,
    [
      [0.004, 0],
      [0.004, 0.194],
      [0.015, 0.212],
      [0.033, 0.223],
      [0.371, 0.296],
      [0.397, 0.294],
      [0.406, 0.311],
      [0.463, 0.316],
      [0.474, 0.305],
      [0.474, 0.282],
      [0.452, 0.275],
      [0.419, 0.274],
    ],
    ceramic,
    21,
  )
  cylinder(p, 0, 0.444, 0, 0.278, 0.029, stone(0x513421), 0.273, 18)
  for (let i = 0; i < 8; i++) {
    const a = 2.4 * i,
      r = 0.15 + 0.114 * pattern(i, 8)
    oval(
      p,
      Math.cos(a) * r,
      0.461,
      Math.sin(a) * r,
      0.023,
      0.013,
      0.021,
      [0x382820, 0x755233, 0x886546][i % 3],
      true,
    )
  }
}
export function leafy(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  size: number,
  color: Color = cream,
  spread?: number,
) {
  const g = group(p, x, y, z)
  g.scale.setScalar(size)
  pot(g, color)
  const leaves = new T.Group()
  const count = size > 0.66 ? 22 : 14
  const lush = size > 0.66
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + x * 6.9,
      zeta = i / count
    const high = 0.611 + zeta * (lush ? 0.933 : 0.746) + pattern(i, 4) * 0.154
    const r = 0.229 - zeta * 0.149
    const tx = r * Math.sin(a),
      tz = r * Math.cos(a)
    const tip = high - 0.048
    if (lush)
      cord(
        leaves,
        [
          [0.024 * Math.sin(a), 0.449, 0.04 * Math.cos(a)],
          [tx * 0.36, 0.48 + (tip - 0.48) * 0.7, tz * 0.36],
          [tx, tip, tz],
        ],
        [0.014, 0.011, 0.007],
        0x50803d,
        6,
        5,
      )
    else bar(leaves, [0, 0.44, 0], [tx, tip, tz], 0.011, 0x6a9939)
    const l = (0.338 + pattern(5, i) * 0.226) * (1 - 0.32 * zeta)
    const color0 = greens[(i * 3 + Math.floor(x * 27) + 231) % greens.length]
    blade(
      leaves,
      tx,
      tip,
      tz,
      a,
      l,
      l * (0.28 + pattern(2, i) * 0.185),
      -0.268 + 0.47 * zeta,
      0.107 + 0.117 * zeta,
      color0,
      true,
    )
  }
  if (spread !== undefined) limitSpread(leaves, spread / size, spread / size)
  g.add(leaves)
  return g
}
/** Z przodu pędy spływają tuż za krawędzią półki. Z tyłu liście
 * kończą się przed licem ściany, także na listwach i przy szybie. */
export function vine(p: T.Group, x: number, y: number, z: number, size: number, clearance = 0.18) {
  const g = group(p, x, y, z)
  const depth = Math.min(size, clearance / 0.316)
  g.scale.set(size, size, depth)
  pot(g, 0xb85f35)
  const crown = new T.Group()
  for (let j = 0; j < 13; j++) {
    const a = j * 2.39996
    blade(
      crown,
      0,
      0.465,
      0,
      a,
      0.404 + pattern(j, x) * 0.185,
      0.151,
      0.093 + pattern(j, 2) * 0.186,
      0.22,
      greens[j % 7],
      true,
    )
  }
  limitSpread(crown, Infinity, clearance / depth)
  g.add(crown)
  const trailing = group(g)
  trailing.scale.z = 0.45 / depth
  for (let j = 0; j < 5; j++) {
    const h = 0.68 + 0.28 * (j % 3) + 0.48 * pattern(j, 2)
    const dx = (j - 2) * 0.185
    cord(
      trailing,
      [
        [0, 0.47, 0],
        [dx * 0.7, 0.628, 0.163],
        [dx, 0.37, 0.354],
        [dx + 0.092, 0, 0.393],
        [dx - 0.06, -h * 0.5, 0.37],
        [dx + 0.064, -h, 0.34],
      ],
      0.013,
      0x3d6c32,
      13,
      5,
    )
    for (let i = 0; i < 10; i++) {
      const t = i / 9
      blade(
        trailing,
        (i === 0 ? 0 : dx) + 0.06 * Math.sin(t * 7),
        0.583 - (0.53 + h) * t,
        i === 0 ? 0.12 : 0.386,
        (i % 2 ? 1 : -1) * 0.84,
        0.249 - 0.123 * t,
        0.131 - 0.063 * t,
        -0.224 + 0.216 * (i === 0 ? 2 : 0),
        0.052,
        olive[(j + i) % 6],
        true,
      )
    }
  }
  return g
}
function flower(p: T.Group, x: number, y: number, z: number, r: number, a = 0, warm = false) {
  const flower = group(p, x, y, z, a)
  flower.scale.setScalar(r)
  flower.rotation.x = 0.14 + 0.62 * pattern(x, y)
  for (let j = 0; j < 8; j++) {
    const t = (j * TAU) / 8
    blade(flower, 0, 0, 0, t, 0.92, 0.19, 0.12, 0.02, warm ? 0xffbe38 : white)
  }
  oval(flower, 0, 0.104, 0, 0.32, 0.217, 0.32, warm ? 0xe77217 : gold, true)
}
export function blossoms(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  size = 0.44,
  shade: Color = 0xe18149,
  warm = false,
) {
  const g = group(p, x, y, z)
  g.scale.setScalar(size)
  pot(g, shade)
  const leaves = new T.Group()
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4
    blade(leaves, 0, 0.472, 0, a, 0.417, 0.126, pattern(i, 4) * 0.55 - 0.16, 0.23, olive[i % 6], true)
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      h = 0.862 + pattern(i, 7) * 0.305,
      tx = 0.313 * Math.sin(a),
      tz = 0.288 * Math.cos(a)
    bar(leaves, [0, 0.443, 0], [tx, h, tz], 0.015, 0x648f37)
    flower(leaves, tx, h, tz, 0.193, a, warm)
  }
  limitSpread(leaves, Infinity, (z - 0.2) / size)
  g.add(leaves)
  return g
}
export function pine(p: T.Group, x: number, z: number, h: number, twist: number) {
  const g = group(p, x, -0.195, z, twist)
  const width = Math.min(1.69, h)
  g.scale.set(width, h, width)
  cylinder(g, 0, 0.432, 0, 0.024, 0.873, oak(0x754533), 0.066)
  for (let j = 0; j < 7; j++) {
    const y = 0.265 + j * 0.117
    const reach = 0.34 * (1 - j * 0.123)
    const ring = group(g, 0, y, 0, j * 0.63)
    for (let i = 0; i < 10; i++) {
      const a = (TAU * (i + 0.33)) / 10
      const r = reach * (0.94 + 0.184 * pattern(i, j))
      const branch = group(ring, 0, 0, 0, a)
      const c = firColors[Math.min(4, Math.floor(j / 2) + (i % 3 === 0 ? 1 : 0))]
      // Piętra wygiętych gałązek otaczają pień.
      const f = loft(
        branch,
        0,
        0,
        0,
        [
          [-r * 0.425, 0.001, 0.012, r * 0.99],
          [-r * 0.38, r * 0.117, r * 0.153, r * 0.86],
          [-r * 0.206, r * 0.26, r * 0.292, r * 0.61],
          [-0.016, r * 0.274, r * 0.344, r * 0.38],
          [r * 0.24, r * 0.175, r * 0.206, r * 0.21],
          [r * 0.537, 0.008, 0.01, 0.03],
        ],
        leafTone(c),
        8,
      )
      f.rotation.z = Math.sin(i * 15 + j) * 0.197
      if (j < 5) {
        for (const s of [-1, 1]) {
          blade(
            branch,
            s * r * 0.126,
            -r * 0.074,
            r * 0.39,
            s * 0.28,
            r * 0.572,
            r * 0.136,
            -r * 0.354,
            0.034,
            firColors[(j + i * 3) % 4],
          )
        }
      }
    }
  }
  loft(
    g,
    0,
    0,
    0,
    [
      [0.875, 0.003],
      [0.89, 0.063],
      [0.93, 0.041],
      [1.048, 0.002],
    ],
    leafTone(0x7d9b40),
    12,
  )
  shadow(g, 0, 0, 0.96, 0.91, 0.44, 0.009)
  return g
}

export function bush(p: T.Group, x: number, z: number, size: number, y = -0.195, daisy = true) {
  const g = group(p, x, y, z)
  g.scale.setScalar(size)
  const count = 38
  for (let j = 0; j < 5; j++) {
    const t = (TAU * j) / 5
    oval(
      g,
      Math.sin(t) * 0.289,
      0.274,
      Math.cos(t) * 0.198,
      0.296,
      0.245 + pattern(j, x) * 0.075,
      0.284,
      leafTone(olive[j]),
      true,
    )
  }
  for (let i = 0; i < count; i++) {
    const a = i * 2.399
    const r = 0.479 * Math.sqrt(i / count),
      h = 0.497 + pattern(i, 5) * 0.136 - 0.344 * r
    const tx = Math.sin(a) * r,
      tz = Math.cos(a) * r
    blade(g, tx, h, tz, a, 0.185 + pattern(i, x) * 0.124, 0.105, 0.17 - r * 0.73, 0.112, greens[i % 7])
  }
  if (daisy)
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        tx = Math.sin(a) * 0.444,
        tz = Math.cos(a) * 0.443
      flower(g, tx, 0.51 + pattern(i, x) * 0.208, tz, 0.108 + pattern(i, z) * 0.042, a, i === 2)
    }
  return g
}
export function planter(p: T.Group, x: number, z: number, len: number, turn = 0) {
  const g = group(p, x, -0.194, z, turn)
  box(g, 0, 0.219, 0, len, 0.451, 0.56, oak(0x9a5430), 0.036)
  for (let j = 0; j < 3; j++) {
    for (const s of [-1, 1])
      box(g, 0, 0.085 + j * 0.148, s * 0.284, len, 0.139, 0.043, oak(0xbd7245 + j * 0x050502), 0.013)
  }
  box(g, 0, 0.444, 0, len - 0.098, 0.043, 0.481, 0x4b3324)
  for (let i = 0; i < Math.floor(len / 0.54); i++) {
    const t = (i + 0.5) / Math.floor(len / 0.54) - 0.5
    bush(g, len * t, 0, 0.619, 0.425, i % 2 === 0)
  }
}
