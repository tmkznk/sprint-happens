import * as T from "three"
import {
  planUV,
  shape,
  group,
  box,
  bar,
  cylinder,
  oval,
  pattern,
  shadow,
  ring,
  gold,
  ink,
  white,
  navy,
  TAU,
} from "./kit"
import { cord, loft, piping } from "./sculpt"
import { keys as caps } from "./keycaps"
import { oak, desktop, keyFinish, glaze, textile, metal, luminous, rubber } from "./surfaces"
import { codeDisplay } from "./display"
import { cup, notebook, pool } from "./objects"
import { station } from "./seat"
import { leafy } from "./garden"
import type { Furniture } from "../engine/types"

const frame = 0x284151,
  plastic = 0x223342,
  steel = 0x849397
export function chair(p: T.Group, x: number, z: number, turn: number, conference = false, id = 0) {
  const g = group(p, x, 0, z, turn)
  g.name = "chair"
  const cloth = conference ? 0x248881 : id % 4 === 1 ? 0x267d80 : id % 4 === 3 ? 0x39516c : 0x2a9090
  const edge = conference ? 0x165552 : id % 4 === 3 ? 0x273b51 : 0x185d62
  if (conference) g.scale.set(0.912, 1, 0.922)
  const caseColor = rubber(0x26343e)
  loft(
    g,
    0,
    0,
    0,
    [
      [0.068, 0.068],
      [0.123, 0.091],
      [0.19, 0.079],
      [0.252, 0.072],
      [0.258, 0.055],
      [0.374, 0.053],
      [0.391, 0.109],
      [0.431, 0.156],
    ],
    metal(steel),
    14,
  )
  cylinder(g, 0, 0.224, 0, 0.081, 0.132, caseColor, 0.082)
  // Przednie kółko mieści się między butami także przy wstawaniu.
  for (let j = 0; j < 5; j++) {
    const leg = group(g, 0, 0, 0, (j * TAU) / 5 + Math.PI)
    cord(
      leg,
      [
        [0, 0.171, 0.029],
        [0, 0.16, 0.154],
        [0, 0.119, 0.331],
        [0, 0.108, 0.379],
      ],
      [0.053, 0.045, 0.036, 0.034],
      caseColor,
      6,
      6,
    )
    cylinder(leg, 0, 0.085, 0.371, 0.038, 0.058, metal(0x899ca1), 0.038, 9)
    const roller = group(leg, 0, 0.065, 0.378, Math.sin(j * 3.1) * 0.86)
    if (j === 0) roller.scale.x = 0.56
    cylinder(roller, 0, 0, 0.018, 0.062, 0.105, rubber(0x22272a), 0.062, 12).rotation.z = Math.PI / 2
    for (const s of [-1, 1])
      cylinder(roller, s * 0.054, 0, 0.018, 0.031, 0.009, steel, 0.031, 10).rotation.z = Math.PI / 2
  }
  // Siedzisko opada w kierunku kolan. Jego przedni brzeg kończy się
  // przed zgięciem nóg, zarówno przy biurku, jak i przy stole.
  box(g, 0, 0.333, 0.065, 0.499, 0.076, 0.401, caseColor, 0.031)
  const cushion = group(g, 0, 0.486, 0)
  cushion.rotation.x = -0.23
  box(cushion, 0, -0.104, 0.071, 0.733, 0.139, 0.469, textile(edge), 0.067)
  box(cushion, 0, -0.053, 0.071, 0.722, 0.106, 0.468, textile(cloth), 0.051)
  piping(cushion, 0, -0.066, 0.071, 0.715, 0.466, 0.092, 0.008, textile(edge), true)
  for (const s of [-1, 1]) {
    const side = group(g, s * (conference ? 0.446 : 0.411), 0, 0.088)
    cord(
      side,
      [
        [-s * 0.109, 0.403, 0],
        [0, 0.453, 0],
        [0, 0.531, 0],
        [0, 0.711, 0],
      ],
      0.023,
      metal(frame),
      7,
    )
    box(side, 0, 0.712, -0.088, 0.083, 0.055, 0.313, caseColor, 0.027)
  }
  // Narożniki oparcia muszą pozostać w polu fotela przez cały obrót.
  const back = group(g, 0, 0.779, 0.358)
  back.scale.set(conference ? 0.85 : 0.73, 0.59, 0.36)
  back.rotation.x = 0.048
  box(back, 0, 0.09, 0.019, 0.743, 0.697, 0.178, textile(edge), 0.088)
  box(back, 0, 0.102, -0.049, 0.683, 0.62, 0.148, textile(cloth), 0.072)
  piping(back, 0, 0.1, 0.082, 0.716, 0.68, 0.119, 0.009, textile(cloth))
  for (let i = 0; i < 3; i++) box(back, 0, -0.021 + 0.026 * i, 0.111, 0.487, 0.008, 0.005, textile(cloth))
  cord(
    g,
    [
      [0, 0.38, 0.064],
      [0, 0.389, 0.326],
      [0, 0.454, 0.364],
      [0, 0.664, 0.402],
      [0, 0.819, 0.41],
    ],
    0.041,
    caseColor,
    12,
  )
  for (const s of [-1, 1])
    cord(
      g,
      [
        [0, 0.664, 0.402],
        [0.078 * s, 0.789, 0.411],
        [0.166 * s, 0.842, 0.406],
        [0.193 * s, 0.923, 0.411],
      ],
      [0.047, 0.042, 0.024, 0.021],
      caseColor,
      8,
    )
  shadow(g, 0, 0, 1.33, 1.32, 0.498)
  return g
}

export function taskLight(p: T.Group, x: number, y: number, z: number, turn: number) {
  const g = group(p, x, y, z, turn)
  const enamel = glaze(0xffb413)
  loft(
    g,
    0,
    0,
    0,
    [
      [0.001, 0.009],
      [0.005, 0.161],
      [0.013, 0.177],
      [0.03, 0.175],
      [0.049, 0.148],
      [0.072, 0.053],
      [0.07, 0.009],
    ],
    enamel,
    22,
  )
  cylinder(g, 0, 0.097, 0, 0.046, 0.09, metal(0xb67527))
  const axle = metal(0x41444a)
  for (const side of [-1, 1]) {
    const shift = side * 0.035
    bar(g, [shift, 0.119, 0.034], [-0.161 + shift, 0.561, 0.034], 0.015, enamel)
    bar(g, [-0.16, 0.562 + shift, 0.034], [0.325, 0.842 + shift, 0.034], 0.015, enamel)
  }
  for (const [a, b] of [
    [0, 0.127],
    [-0.161, 0.566],
    [0.32, 0.84],
  ]) {
    cylinder(g, a, b, 0.023, 0.052, 0.086, enamel, 0.052, 16).rotation.x = Math.PI / 2
    cylinder(g, a, b, 0.026, 0.026, 0.1, axle, 0.026, 10).rotation.x = Math.PI / 2
  }
  cord(
    g,
    [
      [-0.229, 0.042, -0.036],
      [-0.16, 0.384, -0.041],
      [-0.188, 0.579, -0.026],
      [0.126, 0.797, -0.029],
      [0.336, 0.859, -0.026],
    ],
    0.008,
    rubber(0x47372d),
    14,
  )
  const bell = group(g, 0.356, 0.687, 0.042)
  bell.rotation.z = 0.51
  bell.rotation.x = -0.237
  loft(
    bell,
    0,
    0,
    0,
    [
      [-0.124, 0.197],
      [-0.113, 0.201],
      [-0.074, 0.193],
      [0.006, 0.17],
      [0.066, 0.136],
      [0.096, 0.096],
      [0.116, 0.061],
      [0.143, 0.047],
      [0.21, 0.05],
      [0.212, 0.003],
    ],
    enamel,
    24,
  )
  cylinder(bell, 0, -0.117, 0, 0.188, 0.013, luminous(0xffe7a5), 0.188, 22)
  ring(bell, 0, -0.118, 0, 0.196, 0.01, enamel).rotation.x = Math.PI / 2
  oval(bell, 0, -0.125, 0, 0.077, 0.061, 0.077, luminous(0xfff3d9))
  pool(g, 0.548, 0.008, 0.131, 0.832, 0.738, 0.146)
}

function monitor(p: T.Group, id: number) {
  const g = group(p, 0, station.top, station.monitorZ)
  const shell = rubber(0x1d2b37),
    back = rubber(0x33404a)
  box(g, 0, 0.028, -0.019, 0.498, 0.054, 0.352, back, 0.027)
  box(g, 0, 0.055, -0.019, 0.396, 0.012, 0.233, metal(0x57616a), 0.006)
  box(g, 0, 0.279, -0.121, 0.122, 0.45, 0.102, metal(0x3c474f), 0.036)
  const m = group(g, 0, 0.632, 0.013)
  m.rotation.x = -0.088
  box(m, 0, 0, 0, 1.392, 0.872, 0.108, shell, 0.052)
  box(m, 0, 0.015, 0.045, 1.324, 0.793, 0.02, 0x0c1726, 0.008)
  codeDisplay(p, m, id, 1.29, 0.743)
  box(m, 0, -0.403, 0.054, 0.132, 0.011, 0.007, metal(0xa6b8bf))
  oval(m, 0.62, -0.404, 0.058, 0.011, 0.007, 0.004, luminous(0xa9f0d7), true)
  box(m, 0, 0, -0.057, 1.196, 0.693, 0.069, back, 0.033)
  for (let k = 0; k < 22; k++) box(m, (k - 10.5) * 0.043, 0.252, -0.095, 0.019, 0.061, 0.008, 0x16212a)
  box(m, 0, -0.158, -0.099, 0.266, 0.241, 0.077, metal(frame), 0.021)
  for (let j = 0; j < 2; j++) box(m, 0.232 + j * 0.127, -0.233, -0.094, 0.108, 0.045, 0.014, ink)
  // Niewielki błysk na obudowie oraz naklejka z piorunem.
  const sticker = group(m, -0.019, 0.077, -0.093)
  sticker.rotation.z = -0.194
  cylinder(sticker, 0, 0, -0.002, 0.097, 0.012, 0x1e313d, 0.097, 26).rotation.x = Math.PI / 2
  bar(sticker, [-0.042, 0.059, -0.014], [0.017, -0.001, -0.014], 0.014, gold)
  bar(sticker, [0.017, -0.001, -0.014], [-0.014, -0.001, -0.014], 0.014, gold)
  bar(sticker, [-0.014, -0.001, -0.014], [0.042, -0.061, -0.014], 0.014, gold)
  cord(
    g,
    [
      [0.206, 0.381, -0.073],
      [0.161, 0.245, -0.145],
      [0.149, 0.049, -0.224],
      [0.092, 0.018, -0.311],
      [0.04, 0, -0.351],
    ],
    0.012,
    rubber(0x292c3b),
  )
  cylinder(g, 0.04, 0.004, -0.351, 0.061, 0.017, plastic)
  return g
}

function keyboard(p: T.Group) {
  const k = group(p, 0, station.top, station.keyboardZ)
  const { boardWidth: w, boardDepth: d } = station
  box(k, 0, 0.021, 0.002, w, 0.042, d, 0x485965, 0.017)
  box(k, 0, 0.036, 0.002, 0.89, 0.035, 0.317, 0x707b7b, 0.015)
  for (const key of caps) {
    // Węższa powierzchnia klawisza i szerszy spód. Każdy przycisk ma
    // własne ściany, ale po scaleniu cała klawiatura dzieli materiał z meblem.
    const cap = new T.BoxGeometry(key.width, 0.031, 0.051)
    const p = cap.attributes.position
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < 0) continue
      p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * 0.0027)
      p.setZ(i, p.getZ(i) * 0.866)
    }
    cap.computeVertexNormals()
    planUV(cap, w, d, key.x, key.z)
    shape(k, cap, key.x, 0.067, key.z, keyFinish(key.color))
  }
  const mx = station.padX
  box(p, mx, 0.887, station.padZ, 0.38, 0.017, 0.452, textile(0x345258), 0.007)
  oval(p, mx, 0.926, 0.228, 0.088, 0.062, 0.137, glaze(0xfaf1d5))
  oval(p, mx, 0.984, 0.189, 0.012, 0.01, 0.031, metal(ink))
  return k
}

export function workstation(g: T.Group, f: Furniture) {
  const { id } = f
  const { width, depth, centerZ, chairZ } = station
  shadow(g, 0, -0.079, 4.319, 2.788, 0.51)
  for (const x of [-1.235, 1.235]) {
    for (const z of [-0.753, 0.418]) {
      box(g, x, 0.413, z, 0.089, 0.786, 0.093, metal(frame), 0.014)
      cylinder(g, x, 0.034, z, 0.061, 0.062, rubber(ink))
    }
    box(g, x, 0.086, -0.164, 0.106, 0.076, 1.272, metal(frame), 0.017)
    box(g, x, 0.748, -0.164, 0.11, 0.056, 1.272, metal(steel), 0.012)
  }
  box(g, 0, 0.679, -0.708, 2.414, 0.122, 0.082, metal(0x334654), 0.01)
  box(g, 0, 0.627, -0.647, 1.757, 0.041, 0.201, rubber(ink), 0.011)
  for (let j = 0; j < 3; j++)
    cord(
      g,
      [
        [-0.293 + j * 0.21, 0.781, -0.369],
        [-0.203 + j * 0.206, 0.624, -0.554],
        [0.15 + j * 0.103, 0.503, -0.701],
        [0.552, 0.641, -0.683],
      ],
      0.012,
      rubber(0x253239),
      9,
      5,
    )
  const honey = [0xe6a45e, 0xeeb26e, 0xeab16f, 0xe6ae6e][id % 4]
  box(g, 0, 0.792, centerZ, width - 0.003, 0.106, depth - 0.003, oak(0xb57440), 0.014)
  const top = box(g, 0, 0.85, centerZ, width, 0.056, depth, desktop(honey), 0.013)
  planUV(top.geometry, width, depth)
  shadow(g, 0.903, -0.197, 1.229, 1.969, 0.493)
  const drawer = group(g, 0.903, 0.026, -0.197)
  box(drawer, 0, 0.413, 0, 0.561, 0.68, 1.079, metal(0x24465a), 0.031)
  for (let i = 0; i < 3; i++) {
    box(drawer, 0, 0.195 + i * 0.212, 0.549, 0.512, 0.194, 0.039, 0x2b616f, 0.014)
    box(drawer, 0, 0.239 + i * 0.212, 0.581, 0.191, 0.026, 0.07, metal(0xb8a886), 0.012)
  }
  for (const s of [-1, 1]) box(drawer, s * 0.211, 0.045, 0.401, 0.067, 0.098, 0.067, rubber(ink))
  const screen = monitor(g, id)
  const keys = keyboard(g)
  taskLight(g, station.lampX, station.top, station.lampZ, station.lampTurn)
  if (id % 4 !== 2) leafy(g, station.potX, station.top, station.potZ, 0.506, id % 2 ? white : 0xb25c36)
  else {
    const stationery = group(g, station.potX, station.top, station.potZ)
    cylinder(stationery, 0, 0.13, 0, 0.12, 0.244, glaze(0xc77245), 0.109)
    for (let j = 0; j < 6; j++) {
      const a = j * 2.39
      bar(
        stationery,
        [0, 0.104, 0],
        [Math.cos(a) * 0.111, 0.388 + pattern(j, id) * 0.126, Math.sin(a) * 0.116],
        0.013,
        [ink, gold, white, navy][j % 4],
      )
    }
  }
  cup(g, station.cupX, station.top, station.cupZ, id % 4 === 2 ? 0x0d807e : 0xe66828, 1.086).rotation.y =
    0.316
  notebook(g, station.bookX, station.top, station.bookZ, station.bookYaw, id % 2 ? 0xffbe29 : 0x278e82)
  const seat = chair(g, 0, chairZ, 0, false, id)
  return { top, screen, keys, seat }
}
