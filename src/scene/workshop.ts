import * as T from "three"
import {
  bar,
  box,
  cylinder,
  group,
  ink,
  oval,
  ring,
  shape,
  teal,
  white,
  gold,
  TAU,
  texture,
  panel,
  cream,
} from "./kit"
import { metal, oak, glaze, rubber, textile } from "./surfaces"
import { cord, loft } from "./sculpt"
import { vine } from "./garden"
import { glass } from "./architecture"
const chrome = metal(0xb7b9b4),
  carbon = metal(0x233541),
  grip = rubber(0x24323b),
  yellow = glaze(0xffae0b)

function spanner(p: T.Group, x: number, y: number, scale: number) {
  const g = group(p, x, y, 0)
  g.scale.setScalar(scale)
  box(g, 0, 0, 0.066, 0.059, 0.376, 0.029, chrome, 0.011)
  box(g, 0, 0, 0.079, 0.026, 0.283, 0.006, metal(0x787777), 0.003)
  ring(g, 0, -0.196, 0.069, 0.054, 0.019, chrome)
  const head = group(g, 0, 0.219, 0.069)
  head.rotation.z = -0.33
  box(head, 0, -0.034, 0, 0.111, 0.061, 0.041, chrome, 0.015)
  for (const s of [-1, 1]) {
    bar(head, [s * 0.037, -0.046, 0], [s * 0.077, 0.017, 0], 0.024, chrome)
    bar(head, [s * 0.077, 0.009, 0], [s * 0.066, 0.078, 0], 0.023, chrome)
  }
  bar(g, [0.006, 0.232, 0.001], [0.006, 0.232, 0.091], 0.016, carbon)
  oval(g, 0.007, 0.237, 0.094, 0.021, 0.018, 0.021, chrome)
}
function driver(p: T.Group, x: number, y: number, bright: boolean) {
  const g = group(p, x, y, 0.076)
  const col = bright ? yellow : grip
  bar(g, [0, -0.122, 0], [0, 0.284, 0], 0.015, chrome)
  box(g, 0, 0.292, 0, 0.047, 0.045, 0.013, chrome, 0.004)
  loft(
    g,
    0,
    0,
    0,
    [
      [-0.267, 0],
      [-0.265, 0.042],
      [-0.244, 0.053],
      [-0.116, 0.054],
      [-0.057, 0.042],
      [-0.042, 0.054],
      [-0.031, 0.057],
      [-0.013, 0.051],
      [-0.012, 0],
    ],
    col,
    12,
  )
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5
    bar(
      g,
      [0.047 * Math.sin(a), -0.229, 0.047 * Math.cos(a)],
      [0.047 * Math.sin(a), -0.112, 0.047 * Math.cos(a)],
      0.011,
      bright ? grip : yellow,
    )
  }
  cylinder(g, 0, -0.04, 0, 0.058, 0.021, bright ? grip : yellow)
}
function drill(p: T.Group, x: number, y: number, z: number) {
  const g = group(p, x, y, z)
  box(g, -0.061, 0.052, 0, 0.332, 0.113, 0.211, grip, 0.027)
  box(g, -0.062, 0.121, 0, 0.283, 0.063, 0.193, yellow, 0.018)
  box(g, -0.084, 0.229, 0, 0.099, 0.23, 0.157, grip, 0.032).rotation.z = -0.183
  box(g, -0.141, 0.249, 0, 0.071, 0.227, 0.162, yellow, 0.021).rotation.z = -0.207
  box(g, 0.004, 0.279, 0, 0.081, 0.082, 0.122, 0x263645, 0.012)
  box(g, -0.047, 0.424, 0, 0.414, 0.226, 0.221, yellow, 0.056)
  bar(g, [-0.294, 0.433, 0], [-0.229, 0.433, 0], 0.088, grip)
  for (let i = 0; i < 4; i++)
    box(g, -0.192 + i * 0.039, 0.45, 0.109, 0.015, 0.076, 0.011, ink, 0.004).rotation.z = 0.22
  oval(g, 0.034, 0.431, 0.11, 0.053, 0.041, 0.012, ink)
  bar(g, [0.135, 0.423, 0], [0.193, 0.423, 0], 0.097, grip)
  bar(g, [0.19, 0.423, 0], [0.257, 0.423, 0], 0.077, carbon)
  bar(g, [0.244, 0.423, 0], [0.326, 0.423, 0], 0.049, chrome)
  bar(g, [0.306, 0.423, 0], [0.415, 0.423, 0], 0.016, carbon)
}
export function tools(p: T.Group, x: number, y: number) {
  const g = group(p, x, y, 0.206)
  box(g, 0, 0, -0.022, 1.678, 1.524, 0.134, oak(0x995031), 0.028)
  box(g, 0, 0, 0.043, 1.619, 1.462, 0.061, oak(0xd58c4c), 0.017)
  const holes = texture(524, 472, (c) => {
    for (let j = 0; j < 15; j++)
      for (let i = 0; i < 17; i++) {
        c.fillStyle = "#f1b86d"
        c.beginPath()
        c.arc(22 + i * 30, 23 + j * 31, 4.9, 0, TAU)
        c.fill()
        c.fillStyle = "#703e24"
        c.beginPath()
        c.arc(22 + i * 30, 21 + j * 31, 4.9, 0, TAU)
        c.fill()
      }
  })
  panel(g, holes, 0, 0, 0.076, 1.609, 1.453)
  for (const dx of [-0.77, 0.77])
    for (const dy of [-0.683, 0.683]) oval(g, dx, dy, 0.084, 0.024, 0.024, 0.009, chrome)
  const rack = group(g, 0, 0, 0.077)
  for (let i = 0; i < 3; i++) spanner(rack, -0.634 + i * 0.203, 0.348, 0.77 + i * 0.101)
  // Szczypce z gumowanymi uchwytami.
  for (const s of [-1, 1]) {
    cord(
      rack,
      [
        [0.064 + s * 0.053, 0.624, 0.091],
        [0.064 + s * 0.063, 0.506, 0.091],
        [0.064 - s * 0.048, 0.427, 0.091],
        [0.064 - s * 0.08, 0.32, 0.091],
      ],
      0.023,
      carbon,
      8,
    )
    cord(
      rack,
      [
        [0.064 + s * 0.083, 0.384, 0.091],
        [0.064 + s * 0.111, 0.269, 0.091],
        [0.064 + s * 0.082, 0.182, 0.091],
      ],
      0.037,
      yellow,
      7,
    )
    bar(rack, [0.064 + s * 0.093, 0.444, 0], [0.064 + s * 0.093, 0.444, 0.133], 0.015, chrome)
  }
  oval(rack, 0.064, 0.466, 0.102, 0.056, 0.046, 0.023, chrome)
  const hammer = group(rack, 0.534, 0.28, 0.085)
  hammer.rotation.z = -0.082
  box(hammer, 0, -0.16, 0.007, 0.092, 0.872, 0.108, yellow, 0.022)
  box(hammer, 0, -0.387, 0.006, 0.117, 0.444, 0.127, grip, 0.038)
  box(hammer, 0, 0.203, 0, 0.391, 0.168, 0.184, carbon, 0.021)
  bar(hammer, [-0.212, 0.211, 0], [-0.134, 0.211, 0], 0.093, chrome)
  for (const s of [-1, 1])
    bar(hammer, [s * 0.121, 0.096, -0.074], [s * 0.121, 0.096, 0.117], 0.021, metal(0x826035))
  box(rack, -0.383, -0.572, 0.108, 0.781, 0.081, 0.319, oak(0xa56538), 0.012)
  drill(rack, -0.436, -0.531, 0.142)
  box(rack, 0.189, -0.247, 0.079, 0.482, 0.069, 0.189, metal(0x334457), 0.012)
  for (let i = 0; i < 3; i++) driver(rack, 0.039 + i * 0.149, -0.302, i === 1)
}

export function tire(p: T.Group, x: number) {
  const g = group(p, x, 0.452, 0.391)
  g.rotation.x = -0.221
  const compound = rubber(0x292734)
  const profile = [
    [0.16, 0.291],
    [0.14, 0.258],
    [0.099, 0.244],
    [-0.096, 0.244],
    [-0.151, 0.26],
    [-0.158, 0.347],
    [-0.147, 0.403],
    [-0.118, 0.44],
    [-0.102, 0.448],
    [0.103, 0.448],
    [0.127, 0.442],
    [0.16, 0.408],
    [0.172, 0.348],
    [0.16, 0.291],
  ]
  const band = loft(
    g,
    0,
    0,
    0,
    profile.map(([h, r]) => [h, r]),
    compound,
    48,
  )
  band.rotation.x = Math.PI / 2
  for (const [radius, depth] of [
    [0.267, 0.151],
    [0.301, 0.166],
    [0.415, 0.151],
  ])
    ring(g, 0, 0, depth, radius, 0.009, rubber(0x464044))
  for (let i = 0; i < 44; i++) {
    const r = group(g)
    r.rotation.z = (TAU * i) / 44
    for (const s of [-1, 1]) {
      box(r, 0, 0.449, s * 0.069, 0.053, 0.016, 0.099, rubber(0x383436)).rotation.y = s * 0.382
    }
  }
}
export function flag(p: T.Group, x: number, y: number) {
  const f = group(p, x, y, 0.311)
  box(f, 0, 0, -0.149, 0.172, 0.177, 0.09, oak(0x673b2c), 0.016)
  bar(f, [0, 0, 0], [0, 0, -0.131], 0.027, metal(0xa9742d))
  oval(f, 0, 0, 0.011, 0.036, 0.048, 0.036, metal(0xc8852c))
  for (let side = 0; side < 2; side++) {
    const geo = new T.PlaneGeometry(1, 1, 16, 10)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const v = (0.5 - pos.getY(i) + side) * 0.5
      const u = pos.getX(i)
      pos.setXYZ(
        i,
        u * (0.08 + v * 0.419) - 0.067 * v,
        -1.132 * v + u * 0.161 * v,
        0.089 * v + Math.sin((u + v * 0.18) * 16.1) * 0.056 * v,
      )
    }
    geo.computeVertexNormals()
    shape(f, geo, 0, 0, 0, textile(side ? 0xcc2932 : 0xfff7e9))
  }
}

export function jar(p: T.Group, x: number, y: number, z: number, scale = 1) {
  const g = group(p, x, y, z)
  g.scale.setScalar(scale)
  cylinder(g, 0, 0.025, 0, 0.129, 0.054, metal(0x9ca59a), 0.131, 18)
  cylinder(g, 0, 0.189, 0, 0.124, 0.301, 0x48322c, 0.124, 18)
  for (let i = 0; i < 18; i++) {
    const a = (TAU * i) / 6 + Math.floor(i / 6) * 0.5
    const nail = group(g, 0.116 * Math.sin(a), 0.089 + Math.floor(i / 6) * 0.085, 0.116 * Math.cos(a), a)
    nail.rotation.z = a * 31 + 0.76
    bar(nail, [0, -0.056, 0], [0, 0.059, 0], 0.013, i % 4 ? chrome : 0xe6a348)
    cylinder(nail, 0, 0.049, 0, 0.026, 0.017, chrome, 0.029)
  }
  const glass = new T.Mesh(
    new T.CylinderGeometry(0.149, 0.15, 0.328, 20),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.18, color: 0xbbdde9, depthWrite: false }),
  )
  glass.position.y = 0.197
  g.add(glass)
  bar(g, [-0.071, 0.074, 0.132], [-0.071, 0.303, 0.132], 0.009, cream)
  for (const v of [0.043, 0.337, 0.394])
    ring(g, 0, v, 0, 0.142, 0.008, metal(0xbfc4b7)).rotation.x = Math.PI / 2
  cylinder(g, 0, 0.376, 0, 0.147, 0.081, metal(0x817366), 0.149, 20)
  cylinder(g, 0, 0.419, 0, 0.109, 0.007, metal(0xb39c84), 0.12, 18)
}
export function hardwareShelf(p: T.Group, x: number, y: number) {
  const f = group(p, x, y, 0.321)
  box(f, 0, 0, 0, 2.127, 0.088, 0.39, oak(0xcc8044), 0.016)
  for (const s of [-1, 1]) {
    const k = s * 0.698
    bar(f, [k, -0.18, -0.152], [k, -0.052, -0.152], 0.027, carbon)
    bar(f, [k, -0.167, -0.152], [k, -0.05, 0.121], 0.019, carbon)
  }
  for (let i = 0; i < 3; i++) jar(f, -0.186 + i * 0.401, 0.044, 0, 1.163 - 0.097 * i)
  vine(f, -0.745, 0.044, 0.059, 0.653)
}

export function utility(p: T.Group, x1: number, x2: number, y: number) {
  const rail = group(p, 0, y, 0.289)
  const w = x2 - x1
  bar(rail, [x1, 0, 0], [x2, 0, 0], 0.084, metal(0x73706c))
  bar(rail, [x1, -0.147, 0], [x2, -0.147, 0], 0.03, metal(0xa35731))
  for (let i = 0; i < Math.floor(w * 7); i++)
    bar(rail, [x1 + i * 0.141, 0, 0], [x1 + i * 0.141 + 0.009, 0, 0], 0.088, metal(0x334457))
  for (const offset of [0, w * 0.5, w]) {
    const k = x1 + offset
    box(rail, k, 0, -0.099, 0.139, 0.344, 0.142, teal, 0.021)
    bar(rail, [k - 0.044, 0, 0], [k + 0.044, 0, 0], 0.109, chrome)
    bar(rail, [k, -0.171, -0.101], [k, -0.165, 0.047], 0.022, carbon)
  }
}

export function breaker(p: T.Group, x: number, y: number) {
  const f = group(p, x, y, 0.193)
  bar(f, [0, -y + 0.11, 0], [0, 0.177, 0], 0.023, metal(0x594743))
  box(f, 0, 0, 0.033, 0.228, 0.273, 0.148, 0x304451, 0.019)
  box(f, 0, 0, 0.111, 0.189, 0.201, 0.023, 0xdbd1b3, 0.014)
  for (const s of [-1, 1])
    box(f, s * 0.043, 0, 0.134, 0.068, 0.142, 0.036, s === 1 ? white : gold, 0.009).rotation.x = 0.181
}

/** Prowadnice, sprężyna i panele bramy widać dopiero od strony warsztatu. */
export function garageDoor(p: T.Group, x: number) {
  const g = group(p, x, 0, 0.026)
  const jacket = 0x488180
  const seam = 0x20434b
  bar(g, [-2.652, 2.966, 0.249], [2.652, 2.966, 0.249], 0.084, metal(0x5b5e63))
  for (const s of [-1, 1]) {
    const x = s * 2.569
    box(g, x, 1.426, 0.136, 0.128, 2.93, 0.231, ink, 0.012)
    bar(g, [x, 0.04, 0.281], [x, 2.98, 0.281], 0.032, chrome)
    box(g, x, 2.923, 0.234, 0.23, 0.287, 0.142, seam, 0.012)
    bar(g, [s * 2.428, 2.966, 0.249], [s * 2.516, 2.966, 0.249], 0.121, chrome)
    for (let i = 0; i < 34; i++) {
      const u = s * (0.129 + i * 0.031)
      bar(g, [u, 2.966, 0.249], [u + 0.023 * s, 2.966, 0.249], 0.114, metal(0x43403d))
    }
    for (const y of [0.175, 0.64, 1.24, 1.821, 2.491]) {
      box(g, x, y, 0.248, 0.18, 0.135, 0.049, metal(0x736b65), 0.012)
      bar(g, [x, y, 0.267], [x, y, 0.31], 0.033, chrome)
    }
  }
  const windowY = 0.246 + 4 * 0.471
  // Także blacha za okienkami musi mieć otwory. Zachowujemy prowadnice
  // i wąskie listwy między czterema przeszkleniami.
  for (const [low, high] of [
    [0.529, windowY - 0.2],
    [windowY + 0.2, 2.86],
  ]) {
    box(g, 0, (high + low) * 0.5, 0.01, 5.057, high - low, 0.141, 0x293f47, 0.017)
  }
  for (let row = 0; row < 6; row++) {
    const y = 0.246 + row * 0.471
    if (row === 4) {
      for (const sign of [-1, 1]) {
        box(g, 0, y + sign * 0.181, 0.07, 5.061, 0.089, 0.119, jacket, 0.012)
        box(g, sign * 2.452, y, 0.07, 0.159, 0.299, 0.119, jacket, 0.01)
      }
      for (const x of [-1.235, 0, 1.235]) box(g, x, y, 0.07, 0.18, 0.3, 0.119, jacket, 0.009)
    } else box(g, 0, y, 0.07, 5.061, 0.451, 0.119, jacket, 0.022)
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 1.235
      if (row === 4) {
        for (const sign of [-1, 1]) {
          box(g, x + sign * 0.523, y, 0.12, 0.099, 0.321, 0.123, seam, 0.012)
          box(g, x, y + sign * 0.137, 0.12, 0.985, 0.054, 0.123, seam, 0.009)
        }
        glass(g, x, y, 0.096, 0.982, 0.235, 0.085).name = "window-glass"
        continue
      }
      box(g, x, y, 0.126, 1.138, 0.334, 0.028, 0x5a9390, 0.01)
      box(g, x, y, 0.139, 1.098, 0.298, 0.029, 0x346865, 0.013)
      box(g, x, y, 0.15, 1.031, 0.252, 0.029, 0x417e7b, 0.012)
    }
    for (const k of [-1.235, 0, 1.235]) {
      box(g, k, y + 0.199, 0.154, 0.059, 0.119, 0.039, metal(0x526265), 0.011)
      bar(g, [k - 0.044, y + 0.23, 0.172], [k + 0.044, y + 0.23, 0.172], 0.026, chrome)
    }
  }
  box(g, 0, 0.069, 0.147, 5.134, 0.096, 0.065, grip, 0.012)
  for (const s of [-1, 1]) bar(g, [s * 0.219, 0.756, 0.132], [s * 0.219, 0.756, 0.254], 0.026, chrome)
  bar(g, [-0.236, 0.756, 0.254], [0.236, 0.756, 0.254], 0.034, grip)
  cord(
    g,
    [
      [2.219, 2.976, 0.247],
      [2.179, 2.753, 0.317],
      [2.196, 2.12, 0.296],
      [2.144, 1.339, 0.342],
    ],
    0.009,
    cream,
    12,
  )
  ring(g, 2.147, 1.271, 0.34, 0.078, 0.018, glaze(0xea5832))
  box(g, -2.897, 1.254, 0.147, 0.228, 0.329, 0.114, grip, 0.019)
  for (const s of [-1, 1])
    bar(
      g,
      [-2.897, 1.254 + s * 0.081, 0.196],
      [-2.897, 1.254 + s * 0.081, 0.234],
      0.052,
      glaze(s > 0 ? 0x58ab75 : 0xec5731),
    )
  bar(g, [-2.897, 1.417, 0.141], [-2.897, 3.151, 0.141], 0.021, chrome)
}
