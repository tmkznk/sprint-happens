import * as T from "three"
import { dimensions, seats } from "../engine/grid"
import type { Cell, Furniture } from "../engine/types"
import {
  bake,
  bar,
  box,
  cream,
  cylinder,
  gold,
  group,
  ink,
  navy,
  oval,
  pattern,
  ring,
  shadow,
  teal,
  white,
  texture,
  panel,
  planUV,
  TAU,
} from "./kit"
import { cord, loft, piping, upright } from "./sculpt"
import { conferenceTop, lounge, type ChairStep } from "./seat"
import { boundsOf, halfCell } from "./clearance"
import { conferenceWood, oak, metal, glaze, luminous, textile, rubber } from "./surfaces"
import { chair, workstation } from "./desk"
import { brassDial, cup, notebook, paper } from "./objects"
import { leafy } from "./garden"
export { books, cup } from "./objects"
export { leafy } from "./garden"

function machine(parent: T.Group) {
  const g = new T.Group()
  for (const x of [-0.357, 0.357])
    for (const z of [-0.34, 0.34]) cylinder(g, x, 0.06, z, 0.061, 0.121, metal(0x484441))
  box(g, 0, 0.481, 0, 0.906, 0.801, 0.889, 0x0e4952, 0.024)
  box(g, 0, 0.431, 0.45, 0.809, 0.579, 0.058, 0x1e7375, 0.018)
  box(g, 0, 0.788, 0.45, 0.809, 0.105, 0.055, 0x278185, 0.018)
  for (const s of [-1, 1]) box(g, s * 0.373, 0.428, 0.482, 0.017, 0.508, 0.014, 0x378785)
  for (const s of [-1, 1])
    bar(g, [s * 0.196, 0.777, 0.461], [s * 0.196, 0.777, 0.548], 0.023, metal(0xc5c1a8))
  bar(g, [-0.216, 0.777, 0.547], [0.216, 0.777, 0.547], 0.025, metal(0xdac6a0))
  // Ręcznik przerzucony przez uchwyt, z dwustronnym obszyciem.
  const cloth = group(g, -0.047, 0.765, 0.543)
  box(cloth, 0, -0.213, 0.034, 0.286, 0.503, 0.041, textile(0xe4a844), 0.019).rotation.x = 0.062
  box(cloth, 0, 0.012, 0.001, 0.288, 0.058, 0.094, textile(0xffbe4a), 0.024)
  for (let i = 0; i < 5; i++) {
    const k = i * 0.057 - 0.111
    box(
      cloth,
      k,
      -0.219,
      0.048,
      0.045,
      0.488,
      0.018,
      textile(i % 2 ? 0xffefc1 : 0xefad40),
      0.009,
    ).rotation.x = 0.072
  }
  for (const i of [0, 1, 7, 8])
    box(cloth, 0, -0.443 + i * 0.051, 0.063 - 0.0033 * i, 0.287, 0.019, 0.016, cream)
  box(g, 0, 0.914, 0, 1.037, 0.107, 1.015, oak(0xc58343), 0.034)
  box(g, 0, 0.973, 0, 1.045, 0.043, 1.024, oak(0xecac66), 0.018)
  espresso(group(g, 0, 0, -0.04))
  // W obrysie muszą się zmieścić także kolba, blat i ręcznik.
  // Cień nie jest częścią bryły i nie wpływa na jej skalę.
  const bounds = boundsOf(g)
  const size = bounds.getSize(new T.Vector3())
  const scale = (2 * halfCell) / Math.max(size.x, size.z)
  g.scale.setScalar(scale)
  bounds.getCenter(g.position).multiplyScalar(-scale)
  g.position.y = 0.003 - bounds.min.y * scale
  parent.add(g)
  shadow(parent, 0, 0, 1.4, 1.4, 0.59)
}

function espresso(g: T.Group) {
  const black = rubber(0x20303f),
    body = glaze(0x30404b),
    chrome = metal(0x9ba5a4)
  box(g, 0, 1.387, -0.176, 0.862, 0.777, 0.564, black, 0.069)
  for (const s of [-1, 1]) {
    box(g, s * 0.392, 1.306, 0.092, 0.068, 0.503, 0.342, body, 0.026)
    box(g, s * 0.297, 1.317, 0.118, 0.049, 0.505, 0.039, chrome, 0.012)
  }
  box(g, 0, 1.29, 0.108, 0.738, 0.447, 0.063, metal(0x849391), 0.015)
  box(g, 0, 1.037, 0.281, 0.835, 0.084, 0.359, black, 0.024)
  box(g, 0, 1.079, 0.301, 0.798, 0.027, 0.311, chrome, 0.011)
  for (let i = -5; i <= 5; i++) box(g, 0.063 * i, 1.094, 0.313, 0.033, 0.005, 0.217, ink)
  box(g, 0, 1.643, -0.008, 0.913, 0.353, 0.869, body, 0.086)
  box(g, 0, 1.647, 0.399, 0.841, 0.291, 0.081, glaze(0x172b3a), 0.034)
  box(g, 0, 1.762, 0.424, 0.661, 0.023, 0.042, chrome, 0.011)
  brassDial(g, 0, 1.641, 0.432, 0.096)
  for (const s of [-1, 1]) {
    cylinder(g, s * 0.266, 1.635, 0.457, 0.071, 0.082, chrome, 0.071, 20).rotation.x = Math.PI / 2
    cylinder(g, s * 0.266, 1.636, 0.493, 0.063, 0.078, black, 0.063, 18).rotation.x = Math.PI / 2
    bar(g, [s * 0.266, 1.636, 0.535], [s * 0.283, 1.685, 0.535], 0.009, luminous(0xefa446))
    oval(g, s * 0.143, 1.675, 0.441, 0.012, 0.012, 0.009, luminous(s === 1 ? 0xff7139 : 0x90ee91))
  }
  cylinder(g, -0.06, 1.409, 0.304, 0.13, 0.115, chrome, 0.103, 22)
  cylinder(g, -0.06, 1.361, 0.304, 0.109, 0.03, black, 0.103, 20)
  cylinder(g, -0.061, 1.323, 0.317, 0.029, 0.048, chrome)
  bar(g, [0, 1.397, 0.33], [0.269, 1.397, 0.504], 0.031, metal(0x778383))
  bar(g, [0.119, 1.397, 0.41], [0.319, 1.397, 0.538], 0.04, rubber(0x2a2330))
  cord(
    g,
    [
      [-0.284, 1.48, 0.327],
      [-0.335, 1.381, 0.425],
      [-0.361, 1.25, 0.408],
      [-0.333, 1.171, 0.382],
    ],
    0.018,
    chrome,
  )
  cup(g, -0.064, 1.097, 0.332, 0xfffcf4, 0.904)
  for (const z of [-0.301, 0.178]) box(g, 0, 1.845, z, 0.663, 0.059, 0.026, chrome, 0.012)
  for (let i = 0; i < 6; i++) box(g, (i - 2.5) * 0.117, 1.818, -0.069, 0.037, 0.021, 0.414, chrome, 0.008)
  cup(g, -0.181, 1.838, -0.054, gold, 0.925).rotation.y = 2.981
  cup(g, 0.145, 1.838, -0.105, white, 1.015)
}

/** Niski stolik i strefa siedzisk mieszczą się na tych samych sześciu polach co kanapa. */
export function sofa(parent: T.Group) {
  const rug = texture(368, 368, (c) => {
    c.translate(184, 184)
    c.fillStyle = "#c79357"
    c.beginPath()
    c.arc(0, 0, 180, 0, TAU)
    c.fill()
    for (let i = 1; i <= 61; i++) {
      c.beginPath()
      c.arc(0, 0, i * 2.9, 0, TAU)
      c.lineWidth = 2.3
      c.strokeStyle = ["#eab779", "#f7dfb0", "#ffd595", "#eed1a1"][i % 4]
      c.stroke()
    }
    for (let j = 0; j < 163; j++) {
      c.rotate(TAU / 163)
      c.fillStyle = "#fff0b69e"
      c.fillRect(162, -0.91, 17, 1.87)
      c.fillRect(134, -1.23, 11, 2.5)
    }
  })
  panel(parent, rug, 0, 0.012, 0.04, 2.83, 1.91, true, true)
  const table = group(parent, 0, 0.013, lounge.tableZ)
  for (let j = 0; j < 3; j++) {
    const k = group(table, 0, 0, 0, (j * TAU) / 3)
    bar(k, [0, 0.006, 0.287], [0, 0.478, 0.189], 0.029, oak(0x75412b))
  }
  shadow(table, 0, 0, 1.392, 1.37, 0.415, 0.009)
  cylinder(table, 0, 0.478, 0, 0.387, 0.053, oak(0x99512e), 0.358, 36)
  cylinder(table, 0, 0.514, 0, 0.392, 0.045, oak(0xe4a156), 0.392, 36)
  ring(table, 0, 0.525, 0, 0.384, 0.009, oak(0xfbba70)).rotation.x = Math.PI / 2
  cup(table, -0.171, 0.539, -0.073, white, 0.799).rotation.y = -1.24
  cylinder(table, 0.116, 0.547, 0.062, 0.166, 0.019, glaze(0xffecc5), 0.136, 22)
  ring(table, 0.116, 0.555, 0.062, 0.163, 0.012, glaze(white)).rotation.x = Math.PI / 2
  for (let i = 0; i < 3; i++) {
    const x = 0.116 + Math.sin((i * TAU) / 3) * 0.074,
      z = 0.062 + Math.cos((i * TAU) / 3) * 0.073
    oval(table, x, 0.593, z, 0.067, 0.041, 0.066, 0xc6732c)
    ring(table, x, 0.612, z, 0.056, 0.011, 0xefaf50).rotation.x = Math.PI / 2
    oval(table, x, 0.635, z, 0.023, 0.005, 0.018, 0xbc4a23)
  }
  const g = group(parent, 0, 0.01, -0.375)
  g.scale.set(0.965, 0.913, 0.662)
  shadow(g, 0, 0.149, 4.14, 2.52, 0.535)
  for (const x of [-1.128, 1.128])
    for (const z of [-0.538, 0.557]) cylinder(g, x, 0.13, z, 0.081, 0.254, oak(0x925232), 0.046, 12)
  const velvet = textile(0xe77c3f),
    edge = textile(0xb8552a),
    pale = textile(0xffaa62)
  box(g, 0, 0.281, 0, 2.873, 0.23, 1.598, edge, 0.113)
  box(g, 0, 0.921, -0.637, 2.836, 1.255, 0.396, velvet, 0.182).rotation.x = -0.088
  const seatTop = lounge.cushionTop
  const seats = group(g)
  const backs = new T.Group()
  for (const x of [-0.572, 0.572]) {
    box(seats, x, seatTop - 0.117, 0.154, 1.14, 0.234, 1.261, textile(0xf69350), 0.115)
    piping(seats, x, seatTop - 0.112, 0.156, 1.136, 1.27, 0.152, 0.014, pale, true)
    const pad = group(backs, x, seatTop + 0.457, -0.387)
    pad.rotation.x = -0.188
    box(pad, 0, 0, 0, 1.14, 0.908, 0.399, textile(0xf69048), 0.191)
    piping(pad, 0, 0.006, 0.173, 1.022, 0.81, 0.149, 0.013, velvet)
    for (const a of [-0.242, 0.234]) oval(pad, a, 0.073, 0.198, 0.036, 0.035, 0.02, edge)
  }
  const arms = group(g)
  for (const x of [-1.314, 1.314]) {
    box(arms, x, 0.719, 0.023, 0.341, 0.796, 1.732, velvet, 0.139)
    const e = group(g, x, 0, 0, Math.PI / 2)
    piping(e, 0, 0.721, -Math.sign(x) * 0.159, 1.584, 0.667, 0.107, 0.013, pale)
  }
  // Między dwoma miejscami do siedzenia. Mierzymy po obrocie,
  // w lokalnych osiach kanapy, zanim dołączymy części do grupy.
  const pillow = new T.Group()
  pillow.rotation.set(-0.265, 0, -0.117)
  box(pillow, 0, 0, 0, 0.48, 0.533, 0.304, textile(0xffc457), 0.149)
  piping(pillow, 0, 0, 0.087, 0.45, 0.506, 0.117, 0.012, textile(0xffdf8b))
  oval(pillow, 0, 0, 0.151, 0.034, 0.034, 0.015, velvet)
  const { min } = boundsOf(pillow)
  pillow.position.set(0, seatTop - min.y, boundsOf(backs).max.z + 0.01 - min.z)
  g.add(backs, pillow)
  for (let i = 0; i < 18; i++) {
    const z = -0.126 + i * 0.04
    const c = textile([0, 2, 3, 14, 15, 17].includes(i) ? 0xffecc9 : 0x178477)
    cord(
      g,
      [
        [-1.118, 0.828, z],
        [-1.192, 1.113, z],
        [-1.389, 1.134, z],
        [-1.491, 1.039, z],
        [-1.502, 0.58 + pattern(i, 1) * 0.059, z],
      ],
      [0.018, 0.027, 0.024, 0.026, 0.026],
      c,
      15,
      6,
    )
    if (i % 2)
      cord(
        g,
        [
          [-1.502, 0.612, z],
          [-1.523, 0.571, z],
          [-1.514, 0.476, z + 0.013],
        ],
        0.009,
        cream,
        6,
        5,
      )
  }
  return { pillow, seats, arms, backs, table }
}
function conference(g: T.Group) {
  const chairs: T.Group[] = []
  shadow(g, 0, 0, 6.42, 3.719, 0.52)
  for (const x of [-1.371, 1.371]) {
    const post = upright(box(g, x, 0.419, 0, 0.283, 0.81, 1.297, oak(0xb16c33), 0.069))
    box(post, 0, -0.359, 0, 0.496, 0.113, 1.31, metal(navy), 0.04)
    for (let j = 0; j < 8; j++)
      upright(box(post, Math.sign(x) * 0.146, 0, 0.499 - 0.147 * j, 0.013, 0.644, 0.036, oak(0x85482a)))
  }
  const { width, depth } = conferenceTop
  box(g, 0, 0.823, 0, width - 0.013, 0.157, depth - 0.01, oak(0xbe7d42), 0.074)
  const top = box(g, 0, conferenceTop.top - 0.034, 0, width, 0.068, depth, conferenceWood(0xeab273), 0.033)
  planUV(top.geometry, width, depth)
  box(g, 0, 0.937, 0, 1.266, 0.019, 0.142, 0x955328, 0.009)
  box(g, 0, 0.944, 0, 1.203, 0.01, 0.095, metal(0x52636c))
  for (let i = 0; i < 4; i++) box(g, i * 0.26 - 0.388, 0.953, 0, 0.21, 0.01, 0.07, 0x242f3e)
  for (const d of [-1, 1]) {
    for (const x of [-1.5, -0.5, 0.5, 1.5]) {
      chairs.push(chair(g, x, 1.5 * d, d === 1 ? 0 : Math.PI, true))
      if (d * x < 0) paper(g, x, 0.932, 0.498 * d, -0.124 * d)
      else cup(g, x + 0.143, 0.933, 0.521 * d, x < 0 ? teal : 0xeb6c37, 0.884).rotation.y = 0.31 * d
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.286
    box(
      g,
      a,
      0.946,
      i % 2 ? 0.264 : -0.255,
      0.21,
      0.016,
      0.178,
      [gold, 0x62be9d, 0xf17b60][i % 3],
    ).rotation.y = i * 0.424
  }
  notebook(g, -1.445, 0.934, 0.024, -0.115)
  const jug = group(g, 1.473, 0.933, -0.007)
  loft(
    jug,
    0,
    0,
    0,
    [
      [0.001, 0.086],
      [0.019, 0.129],
      [0.181, 0.134],
      [0.258, 0.088],
      [0.392, 0.069],
      [0.403, 0.085],
      [0.419, 0.08],
      [0.414, 0.052],
    ],
    glaze(0x91cecf),
    20,
  )
  ring(jug, 0.132, 0.209, 0, 0.087, 0.017, metal(0xc7e4dd)).scale.y = 1.28
  cylinder(jug, 0, 0.404, 0, 0.058, 0.004, 0x204653)
  return chairs
}

const swivels = new WeakMap<T.Group, { cell: Cell; seat: T.Group; z: number; yaw: number }[]>()

export function updateChairs(model: T.Group, turns: ReadonlyMap<Cell, ChairStep>) {
  const chairs = swivels.get(model)
  if (!chairs) return
  for (const { cell, seat, z, yaw } of chairs) {
    const turn = turns.get(cell)
    seat.rotation.y = yaw + (turn?.angle ?? 0)
    seat.position.z = z + (turn?.pull ?? 0)
  }
}
export function alignModel(g: T.Group, f: Furniture, lift = 0) {
  const { w, h } = dimensions(f)
  g.position.set(f.x + w / 2 - 0.5, lift, f.y + h / 2 - 0.5)
  g.rotation.y = (-f.rotation * Math.PI) / 180
}
export function model(f: Furniture, ghost = false) {
  const g = new T.Group()
  alignModel(g, f)
  g.userData.id = f.id
  let chairs: T.Group[] | undefined
  switch (f.kind) {
    case "desk":
      chairs = [workstation(g, f).seat]
      break
    case "coffee":
      machine(g)
      break
    case "couch":
      sofa(g)
      break
    case "plant":
      shadow(g, 0, 0, 1.53, 1.39)
      leafy(g, 0, 0, 0, 1.04, [0xb96639, 0xd18c52, 0x197f80, 0xe3e0c3][f.id % 4], halfCell)
      break
    case "table":
      chairs = conference(g)
      break
  }
  // Fotele zachowują własne osie obrotu po scaleniu geometrii mebla.
  if (chairs && !ghost) {
    const cells = seats(f)
    swivels.set(
      g,
      chairs.map((seat, i) => ({
        cell: cells[i],
        seat: bake(seat),
        z: seat.position.z,
        yaw: seat.rotation.y,
      })),
    )
  }
  bake(g, !ghost)
  return g
}
