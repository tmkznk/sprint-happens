import * as T from "three"
import {
  group,
  box,
  bar,
  cylinder,
  ring,
  ink,
  white,
  gold,
  teal,
  texture,
  panel,
  oval,
  navy,
  bark,
  TAU,
} from "./kit"
import { loft, cord } from "./sculpt"
import { glaze, metal, inkPaper, textile, type Color } from "./surfaces"

export function cup(p: T.Group, x: number, y: number, z: number, color: Color = 0xed762a, size = 1) {
  const mug = group(p, x, y, z)
  mug.scale.setScalar(size)
  const ceramic = glaze(color)
  loft(
    mug,
    0,
    0,
    0,
    [
      [0.001, 0.002],
      [0.002, 0.066],
      [0.012, 0.081],
      [0.033, 0.093],
      [0.159, 0.103],
      [0.189, 0.103],
      [0.193, 0.1],
      [0.193, 0.093],
      [0.181, 0.089],
      [0.05, 0.079],
    ],
    ceramic,
    21,
  )
  cylinder(mug, 0, 0.174, 0, 0.089, 0.009, 0x542717, 0.089, 20)
  ring(mug, 0, 0.179, 0, 0.076, 0.003, 0xb87b4e).rotation.x = Math.PI / 2
  cord(
    mug,
    [
      [0.088, 0.151, 0],
      [0.147, 0.156, 0],
      [0.171, 0.119, 0],
      [0.159, 0.073, 0],
      [0.088, 0.037, 0],
    ],
    0.019,
    ceramic,
    13,
    7,
  )
  return mug
}
export function books(p: T.Group, x: number, y: number, z: number, size = 1) {
  const g = group(p, x, y, z)
  g.scale.setScalar(size)
  for (let i = 0; i < 3; i++) {
    const book = group(g, 0, i * 0.083 + 0.041, 0, [0.1, -0.17, 0.23][i])
    const color = inkPaper([0xe96545, 0x227e81, 0xfbaf25][i])
    box(book, 0, 0, -0.006, 0.463, 0.072, 0.301, color, 0.011)
    box(book, 0.006, 0, 0.01, 0.444, 0.051, 0.294, white)
    box(book, -0.112, 0, 0.154, 0.034, 0.057, 0.032, i === 1 ? gold : teal)
  }
  return g
}
export function notebook(p: T.Group, x: number, y: number, z: number, angle = 0, col: Color = gold) {
  const g = group(p, x, y, z, angle)
  box(g, 0, 0.026, 0, 0.43, 0.048, 0.333, inkPaper(col), 0.012)
  box(g, 0.005, 0.03, 0.004, 0.419, 0.03, 0.328, white)
  box(g, 0.001, 0.052, 0, 0.431, 0.016, 0.335, inkPaper(col), 0.007)
  box(g, -0.163, 0.057, 0, 0.022, 0.011, 0.335, textile(bark))
  bar(g, [-0.108, 0.074, 0.111], [0.13, 0.074, -0.1], 0.015, ink)
  bar(g, [0.13, 0.074, -0.1], [0.151, 0.074, -0.117], 0.013, metal(0xe9aa56))
}
export function paper(p: T.Group, x: number, y: number, z: number, a = 0) {
  const g = group(p, x, y, z, a)
  box(g, 0, 0.011, 0, 0.47, 0.02, 0.297, white)
  for (let k = 0; k < 6; k++)
    box(g, -0.061, 0.022, k * 0.037 - 0.105, k === 0 ? 0.194 : 0.28, 0.003, 0.008, k === 0 ? teal : 0x9ca6a3)
  bar(g, [0.09, 0.038, 0.113], [0.202, 0.038, -0.131], 0.013, navy)
}
export function brassDial(p: T.Group, x: number, y: number, z: number, r = 0.09) {
  const g = group(p, x, y, z)
  cylinder(g, 0, 0, 0, r, 0.032, metal(0xb9c3c4), r, 20).rotation.x = Math.PI / 2
  cylinder(g, 0, 0, 0.018, r * 0.83, 0.009, 0xffefd7, r * 0.83, 20).rotation.x = Math.PI / 2
  ring(g, 0, 0, 0.023, r * 0.84, 0.006, metal(0xb78256))
  for (let i = -3; i <= 3; i++) {
    const a = (TAU * i) / 10
    box(
      g,
      Math.sin(a) * r * 0.663,
      Math.cos(a) * r * 0.663,
      0.024,
      0.004,
      r * 0.15,
      0.004,
      0x4d3e2d,
    ).rotation.z = -a
  }
  bar(g, [0, -0.011, 0.03], [r * 0.36, r * 0.416, 0.03], 0.005, 0xb44322)
  oval(g, 0, 0, 0.035, 0.01, 0.01, 0.01, ink, true)
}

// Niewielka rozproszona plama pod kloszem. Porusza się wraz z lampą i blatem.
export function pool(p: T.Group, x: number, y: number, z: number, w: number, d: number, strength = 0.29) {
  const glow = texture(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 1, 48, 48, 48)
    g.addColorStop(0, "rgba(255,215,95,1)")
    g.addColorStop(0.48, "rgba(255,180,51,.56)")
    g.addColorStop(1, "rgba(255,173,54,0)")
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
  const light = panel(p, glow, x, y, z, w, d, true)
  light.material.blending = T.AdditiveBlending
  light.material.opacity = strength
  return light
}
