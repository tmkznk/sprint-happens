import * as T from "three"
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
  texture,
  TAU,
  ink,
  cream,
  teal,
} from "./kit"
import { inkPaper, luminous, metal, oak, stone } from "./surfaces"
import { cord, loft, upright } from "./sculpt"
import { books } from "./objects"
import { vine } from "./garden"
export type Clock = { hour: T.Group; minute: T.Group }

const brass = metal(0xe4a140)
const iron = 0x20323b

export function wallClock(p: T.Group, x: number, y: number, clocks: Clock[], r = 0.387) {
  const face = group(p, x, y, 0.215)
  face.scale.setScalar(r / 0.395)
  bar(face, [0, 0, -0.071], [0, 0, 0.063], 0.396, metal(0x2a3943))
  cylinder(face, 0, 0, 0.069, 0.368, 0.034, cream, 0.369, 48).rotation.x = Math.PI / 2
  ring(face, 0, 0, 0.064, 0.378, 0.037, iron)
  ring(face, 0, 0, 0.087, 0.352, 0.008, brass)
  for (let i = 0; i < 60; i++) {
    const a = (TAU * i) / 60
    const len = i % 5 ? 0.011 : i % 15 ? 0.037 : 0.066
    const k = 0.323 - len / 2
    box(face, k * Math.sin(a), k * Math.cos(a), 0.089, i % 5 ? 0.006 : 0.017, len, 0.005, ink).rotation.z = -a
  }
  const hour = group(face),
    minute = group(face)
  box(hour, 0, 0.08, 0.102, 0.037, 0.239, 0.014, ink, 0.006)
  box(minute, 0, 0.107, 0.116, 0.021, 0.35, 0.013, 0xc92920, 0.005)
  oval(minute, 0, -0.054, 0.118, 0.028, 0.028, 0.009, 0xc93927)
  bake(hour, false)
  bake(minute, false)
  clocks.push({ hour, minute })
  oval(face, 0, 0, 0.133, 0.036, 0.036, 0.027, brass)
}
function mountains(c: CanvasRenderingContext2D) {
  const sunset = c.createLinearGradient(0, 0, 0, 362)
  sunset.addColorStop(0, "#287786")
  sunset.addColorStop(0.51, "#ffd78d")
  sunset.addColorStop(1, "#e17e48")
  c.fillStyle = sunset
  c.fillRect(0, 0, 394, 362)
  c.fillStyle = "#fff3c8"
  c.beginPath()
  c.arc(253, 118, 54, 0, TAU)
  c.fill()
  // Kolejne grzbiety, ośnieżone turnie i linia lasu.
  for (let i = 0; i < 3; i++) {
    const u = i * 70
    c.fillStyle = ["#728994", "#406d7a", "#203e58"][i]
    c.beginPath()
    c.moveTo(-2, 362)
    for (let j = 0; j <= 24; j++) {
      const x = j * 17
      const y = 138 + u + Math.sin(j * 0.55 + i * 2.7) * 54 + pattern(j, i * 31) * 34
      c.lineTo(x, y)
    }
    c.lineTo(396, 362)
    c.fill()
  }
  c.fillStyle = "#fff0d6"
  for (const [x, y, k] of [
    [152, 117, 1],
    [89, 164, 0.66],
    [322, 168, 0.85],
  ]) {
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    c.beginPath()
    c.moveTo(-62, 56)
    c.lineTo(0, -6)
    c.lineTo(48, 42)
    c.lineTo(9, 24)
    c.lineTo(-8, 34)
    c.lineTo(-7, 17)
    c.closePath()
    c.fill()
    c.restore()
  }
  for (let i = 0; i < 38; i++) {
    const x = i * 11,
      k = 49 + pattern(i, 52) * 94
    c.fillStyle = i % 3 ? "#162f3d" : "#144850"
    c.beginPath()
    c.moveTo(x, 365 - k)
    c.lineTo(x - 25, 364)
    c.lineTo(x + 31, 364)
    c.fill()
  }
}
/** Miniaturowy plakat drukowany na płótnie. */
export function poster(p: T.Group, x: number, y: number, w: number, vertical = true, alpine = false) {
  const h = w * (vertical ? 1.374 : 0.685)
  const g = group(p, x, y, 0.202)
  box(g, 0, 0, 0, w, h, 0.107, oak(0x864221), 0.018)
  box(g, 0, 0, 0.052, w - 0.064, h - 0.064, 0.029, oak(0xbe7938), 0.006)
  box(g, 0, 0, 0.069, w - 0.097, h - 0.099, 0.017, inkPaper(0xffecc9))
  const print = texture(394, 362, (c) => {
    if (alpine) return mountains(c)
    const grad = c.createLinearGradient(0, 0, 0, 324)
    grad.addColorStop(0, "#669ebd")
    grad.addColorStop(0.59, "#ffd495")
    grad.addColorStop(1, "#e87943")
    c.fillStyle = grad
    c.fillRect(0, 0, 394, 362)
    c.fillStyle = "#fff4c2"
    c.beginPath()
    c.arc(vertical ? 103 : 270, 123, 49, 0, TAU)
    c.fill()
    for (let j = 0; j < 5; j++) {
      const x = pattern(j, 13) * 352,
        y = pattern(j, 72) * 92 + 72
      c.beginPath()
      c.moveTo(x - 51, y + 6)
      c.quadraticCurveTo(x - 18, y + 3, x, y - 23)
      c.quadraticCurveTo(x + 19, y - 38, x + 43, y + 1)
      c.closePath()
      c.fill()
    }
    for (let i = 0; i < 17; i++) {
      const a = i * 26 - 14,
        b = 216 + pattern(i, 19) * 67
      c.fillStyle = "#738191"
      c.fillRect(a, b, 37, 105)
    }
    for (const [a, b, size] of [
      [47, 212, 0.81],
      [112, 242, 0.68],
      [186, 114, 1.34],
      [239, 183, 0.98],
      [306, 227, 0.87],
      [339, 202, 0.74],
    ]) {
      c.fillStyle = "#334e63"
      c.fillRect(a, b, 38 * size, 315 - b)
      c.fillRect(a + size * 5, b - 19, 28 * size, 24)
      c.fillStyle = "#223c51"
      c.fillRect(a, b, 12 * size, 317 - b)
      c.beginPath()
      c.moveTo(a + 4, b - 20)
      c.lineTo(a + 19 * size, b - 63 * size)
      c.lineTo(a + 35 * size, b - 20)
      c.fill()
      c.fillStyle = "#f6ad64"
      for (let k = 0; k < 6; k++) c.fillRect(a + 17 * size, b + k * 21 + 8, 7 * size, 11)
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 37 - 12,
        b = 284 + pattern(9, i) * 31
      c.fillStyle = ["#e09253", "#efd39c", "#e67c4e"][i % 3]
      c.fillRect(a, b, 39, 55)
      c.fillStyle = "#973e2d"
      c.beginPath()
      c.moveTo(a - 3, b + 1)
      c.lineTo(a + 14, b - 22)
      c.lineTo(a + 42, b + 1)
      c.fill()
      c.fillStyle = "#3a5261"
      c.fillRect(a + 5, b + 9, 7, 13)
      c.fillRect(a + 22, b + 9, 7, 13)
    }
    c.fillStyle = "#203953"
    c.fillRect(0, 331, 394, 31)
  })
  const picture = panel(g, print, 0, 0, 0.079, w - 0.157, h - 0.158, false, true)
  picture.material.transparent = false
  picture.material.depthWrite = true
}

function postIt(g: T.Group, x: number, y: number, w: number, tone: number, seed: number, text = false) {
  const note = group(g, x, y, 0.079)
  note.rotation.z = (pattern(seed + 2, 69) - 0.5) * (text ? 0.411 : 0.136)
  note.rotation.x = -0.051 - pattern(seed, 6) * 0.118
  box(note, 0, 0, 0.023, w, w, 0.009, inkPaper(tone))
  if (text) {
    const push = seed % 2 === 0 ? 0xc4392d : ink
    bar(note, [0, w * 0.347, 0.017], [0, w * 0.347, 0.057], 0.016, push)
    oval(note, 0, w * 0.347, 0.054, 0.021, 0.018, 0.014, push)
    for (let j = 0; j < 3; j++) {
      const length = w * (pattern(j, seed) * 0.39 + 0.32)
      box(note, -w * 0.373 + length * 0.5, w * (0.056 - j * 0.14), 0.029, length, w * 0.035, 0.001, 0x765244)
    }
  }
}
export function cork(p: T.Group, x: number, y: number, w: number) {
  const h = w * 0.739
  const g = group(p, x, y, 0.195)
  box(g, 0, 0, 0, w, h, 0.13, oak(0x985732), 0.016)
  box(g, 0, 0, 0.048, w - 0.118, h - 0.114, 0.061, stone(0xc18049))
  const colors = [0xf7ba24, 0xfb8651, 0x89c7b2, 0xffdb91, 0xf07850, 0x4ab198, 0xfff0cc, 0xffbd37]
  for (let i = 0; i < 8; i++) {
    postIt(g, ((i % 4) - 1.5) * w * 0.216, i < 4 ? h * 0.21 : -h * 0.181, w * 0.179, colors[i], i, true)
  }
  return g.localToWorld(new T.Vector3(0, h * 0.439, 0.184))
}
function lightHalo(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  strength = 0.34,
  horizontal = false,
) {
  const aura = texture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32)
    g.addColorStop(0, "#ffe982")
    g.addColorStop(0.32, "#ff983353")
    g.addColorStop(1, "#ff9b2600")
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const glow = panel(p, aura, x, y, z, r, r, horizontal)
  glow.material.blending = T.AdditiveBlending
  glow.material.opacity = strength
  return glow
}
export function library(p: T.Group, x: number, y: number, w: number, tall = false) {
  const g = group(p, x, y, 0.325)
  g.scale.z = 0.82
  const h = tall ? 1.734 : 1.074
  box(g, 0, 0, -0.159, w, h, 0.091, oak(0x764426))
  for (const s of [-1, 1])
    upright(box(g, s * (w / 2 - 0.039), 0, 0.017, 0.089, h, 0.478, oak(0x9d542c), 0.011))
  const rows = tall ? 3 : 2
  for (let i = 0; i <= rows; i++) {
    const level = h * (i / rows - 0.5)
    box(g, 0, level, 0.026, w + 0.04, 0.068, 0.495, oak(0xc18149), 0.014)
    if (i === rows) continue
    const y = level + 0.033
    const units = Math.floor(w / 0.165) - 1
    const up = i % 2 === 0 ? 0 : 4
    for (let j = up; j < units - (up ? 0 : 4); j++) {
      const col = [0x286972, 0xd18c26, 0xd3512a, 0xffe6aa, 0x224353, 0x518375][(i + j) % 6]
      const depth = 0.274 + pattern(j + 2, i) * 0.106
      const ht = 0.312 + 0.104 * pattern(j, i + 7)
      const u = -w * 0.5 + 0.169 + j * 0.162
      box(g, u, y + 0.5 * ht, 0.026, 0.153, ht, depth, inkPaper(col), 0.009)
      box(g, u, y + 0.084, 0.027 + depth * 0.5, 0.144, 0.012, 0.008, brass)
      box(g, u, y + ht - 0.104, 0.027 + depth * 0.5, 0.091, 0.057, 0.006, cream)
    }
    if (up) books(g, -w * 0.5 + 0.403, y, 0.014, 1.182)
    else {
      const u = w * 0.5 - 0.469
      box(g, u, y + 0.156, 0.031, 0.627, 0.309, 0.434, inkPaper(0xd0a470), 0.012)
      box(g, u, y + 0.309, 0.031, 0.638, 0.055, 0.447, inkPaper(0xf0b375), 0.008)
      box(g, u, y + 0.179, 0.256, 0.218, 0.088, 0.021, iron, 0.006)
      box(g, u, y + 0.179, 0.269, 0.183, 0.062, 0.007, cream)
    }
  }
  vine(g, -w * 0.5 + 0.26, h * 0.5 + 0.034, 0.14, 0.724)
  if (!tall) {
    const k = w * 0.5 - 0.349
    cylinder(g, k, h * 0.5 + 0.079, 0.041, 0.197, 0.09, brass, 0.241, 24)
    oval(g, k, h * 0.5 + 0.339, 0.041, 0.243, 0.243, 0.243, luminous(0xffbd55))
    lightHalo(g, k, h * 0.5 + 0.36, -0.137, 1.69, 0.75)
  }
}

export function sconce(p: T.Group, x: number, y: number) {
  const g = group(p, x, y, 0.202)
  bar(g, [0, 0, -0.076], [0, 0, 0.023], 0.162, iron)
  bar(g, [0, 0, 0.013], [0, 0, 0.206], 0.072, brass)
  cord(
    g,
    [
      [0, 0, 0.147],
      [0, 0.044, 0.364],
      [0, -0.04, 0.45],
      [0, -0.161, 0.45],
    ],
    0.033,
    iron,
  )
  loft(
    g,
    0,
    -0.186,
    0.451,
    [
      [-0.183, 0.23],
      [-0.166, 0.239],
      [-0.129, 0.176],
      [-0.043, 0.114],
      [0.032, 0.106],
      [0.063, 0.077],
      [0.066, 0],
    ],
    metal(0x3e3a32),
    24,
  )
  cylinder(g, 0, -0.359, 0.451, 0.224, 0.029, brass, 0.233, 24)
  oval(g, 0, -0.382, 0.451, 0.108, 0.103, 0.108, luminous(0xffd671))
  lightHalo(g, 0, -0.583, -0.04, 1.526, 0.68)
}
export function planning(p: T.Group, x: number) {
  const g = group(p, x, 1.976, 0.247)
  box(g, 0, 0, 0, 3.396, 1.859, 0.126, metal(0x70685d), 0.024)
  box(g, 0, 0, 0.059, 3.318, 1.769, 0.056, inkPaper(0xfff8e9), 0.012)
  for (const s of [-1, 1])
    for (const v of [-1, 1]) oval(g, s * 1.665, v * 0.893, 0.069, 0.041, 0.042, 0.026, iron)
  for (let i = 0; i < 3; i++) {
    const color = [0xe94e4a, 0xffb90f, 0x1fa8a1][i]
    for (let j = 0; j < 6 - i; j++)
      postIt(
        g,
        (i - 1) * 0.988 + ((j % 2) - 0.5) * 0.406,
        0.412 - Math.floor(j / 2) * 0.433,
        0.348,
        color,
        i * 13 + j,
      )
  }
  box(g, 0, -0.951, 0.113, 2.52, 0.053, 0.172, metal(0x898273), 0.008)
  for (let i = 0; i < 2; i++)
    bar(g, [0.429 + i * 0.377, -0.897, 0.169], [0.741 + i * 0.377, -0.897, 0.169], 0.026, i ? ink : teal)
  const shade = group(p, x, 3.603, 1.49 / p.scale.z)
  shade.scale.set(0.86, 1, 0.81 / p.scale.z)
  bar(shade, [0, 0.163, -1.79], [0, 0.163, 0.044], 0.046, iron)
  bar(shade, [0, 0.197, 0], [0, 0.064, 0], 0.09, brass)
  loft(
    shade,
    0,
    0,
    0,
    [
      [-0.131, 0.869],
      [-0.08, 0.913],
      [0.058, 0.901],
      [0.088, 0.866],
      [0.09, 0.179],
      [0.143, 0.161],
      [0.156, 0],
    ],
    metal(0x363738),
    42,
  )
  cylinder(shade, 0, -0.132, 0, 0.867, 0.051, brass, 0.821, 42)
  cylinder(shade, 0, -0.165, 0, 0.811, 0.02, luminous(0xffdf8e), 0.813, 42)
  ring(shade, 0, -0.172, 0, 0.84, 0.025, luminous(0xffb43d)).rotation.x = Math.PI / 2
  lightHalo(shade, 0, -0.18, 0, 3.46, 0.63, true)
  return shade
}
