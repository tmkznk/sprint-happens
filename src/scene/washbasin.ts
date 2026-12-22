import type * as T from "three"
import { sinkWall } from "../engine/bathrooms"
import type { Fixture, Level, Wall } from "../engine/level"
import { wallScale } from "./clearance"
import { wallLayers } from "./glazing"
import { bake, bar, box, cylinder, group, oval, shadow, shape } from "./kit"
import { Mirror } from "./mirror"
import { surface } from "./sculpt"
import { glaze, metal, textile } from "./surfaces"

const porcelain = glaze(0xffffff)
const chrome = metal(0xb1cdd1)
const dark = metal(0x254751)

// Odległość lica od osi ściany. W kampanii lico wyznacza glazura,
// w edytorze wykończenie wskazanego odcinka ściany.
const wallDepth: Record<Wall, number> = {
  warm: 0.109,
  teal: 0.109,
  brick: 0.143,
  timber: 0.1875,
  glass: 0.009,
}
const bowlZ = 0.408
const spoutZ = bowlZ - 0.036

export function sinkMount(f: Fixture, level?: Level) {
  const support = level && sinkWall(level, f)
  const depth = support ? wallDepth[support.material] : 0.258 * wallScale
  return { face: support?.face ?? "north", z: depth - 1 }
}

// Zasięg ramion pochylonej postaci liczony od stóp do strumienia.
export function sinkPose(f: Fixture, level?: Level) {
  const rot = Math.PI - (f.rotation * Math.PI) / 180
  const forward = sinkMount(f, level).z + spoutZ + 0.625
  return { x: f.x - forward * Math.sin(rot), z: f.y - forward * Math.cos(rot), rot }
}

// Jeden ciągły profil od spodu przez prawie prostokątny rant po owalną
// nieckę. Przesunięcie środka niecki zostawia z tyłu miejsce na baterię.
function ceramic(p: T.Group) {
  const rings = [
    // Wysokość, szerokość i głębokość od środka, środek na osi Z, wykładnik krzywej.
    [0.701, 0.057, 0.044, bowlZ, 1],
    [0.71, 0.148, 0.106, bowlZ, 0.95],
    [0.726, 0.293, 0.229, 0.343, 0.58],
    [0.787, 0.401, 0.305, 0.343, 0.49],
    [0.83, 0.437, 0.337, 0.343, 0.385],
    [0.956, 0.451, 0.352, 0.343, 0.385],
    [0.976, 0.443, 0.344, 0.343, 0.385],
    [0.985, 0.424, 0.327, 0.343, 0.385],
    [0.985, 0.392, 0.233, bowlZ, 0.662],
    [0.981, 0.377, 0.219, bowlZ, 0.672],
    [0.972, 0.374, 0.21, bowlZ, 0.69],
    [0.936, 0.355, 0.191, bowlZ, 0.708],
    [0.87, 0.288, 0.162, bowlZ, 0.85],
    [0.846, 0.198, 0.111, bowlZ, 0.905],
    [0.838, 0.068, 0.066, bowlZ, 1],
    [0.838, 0.002, 0.001, bowlZ, 1],
  ]
  const vertices: number[] = []
  const count = 48
  const curve = (x: number, power: number) => Math.sign(x) * Math.abs(x) ** power
  for (const [y, rx, rz, z, power] of rings) {
    for (let i = 0; i < count; i++) {
      const t = (i / count) * 2 * Math.PI
      vertices.push(rx * curve(Math.sin(t), power), y, z + rz * curve(Math.cos(t), power))
    }
  }
  shape(p, surface(vertices, count, rings.length), 0, 0, 0, porcelain)
  box(p, 0, 0.889, 0.029, 0.704, 0.159, 0.072, porcelain, 0.021)
  cylinder(p, 0, 0.839, bowlZ, 0.036, 0.006, chrome)
  cylinder(p, 0, 0.842, bowlZ, 0.017, 0.004, dark)
}

function plumbing(p: T.Group) {
  // Bateria stoi na tylnym rancie. Wylot i strumień mają tę samą oś.
  const base = 0.082
  cylinder(p, 0, 0.997, base, 0.055, 0.022, dark)
  cylinder(p, 0, 1.099, base, 0.036, 0.197, chrome)
  cylinder(p, 0, 1.21, base, 0.036, 0.044, metal(0x7d9a9d))
  box(p, 0, 1.239, base + 0.033, 0.053, 0.024, 0.122, chrome, 0.009)
  bar(p, [0, 1.197, base], [0, 1.197, spoutZ], 0.032, chrome)
  oval(p, 0, 1.197, spoutZ, 0.033, 0.031, 0.034, chrome)
  cylinder(p, 0, 1.161, spoutZ, 0.033, 0.077, chrome)
  cylinder(p, 0, 1.122, spoutZ, 0.031, 0.015, dark)

  cylinder(p, 0, 0.585, bowlZ, 0.042, 0.312, chrome)
  cylinder(p, 0, 0.698, bowlZ, 0.058, 0.08, dark)
  cylinder(p, 0, 0.405, bowlZ, 0.062, 0.183, chrome)
  cylinder(p, 0, 0.325, bowlZ, 0.065, 0.025, dark)
  bar(p, [0, 0.438, bowlZ], [0, 0.438, 0.019], 0.043, chrome)
  cylinder(p, 0, 0.438, 0.022, 0.084, 0.055, chrome).rotation.x = Math.PI / 2
}

function accessories(p: T.Group) {
  const soap = group(p, 0.294, 0.985, 0.081)
  cylinder(soap, 0, 0.078, 0, 0.052, 0.155, glaze(0xff9949), 0.056, 16)
  cylinder(soap, 0, 0.161, 0, 0.032, 0.026, porcelain)
  cylinder(soap, 0, 0.181, 0, 0.015, 0.021, dark)
  box(soap, -0.017, 0.198, 0, 0.079, 0.021, 0.03, dark, 0.006)
  box(soap, 0, 0.087, 0.053, 0.056, 0.049, 0.004, porcelain, 0.002)

  for (const z of [0.159, 0.429]) bar(p, [-0.329, 0.849, z], [-0.445, 0.701, z], 0.015, chrome)
  bar(p, [-0.445, 0.701, 0.159], [-0.445, 0.701, 0.429], 0.017, chrome)
  box(p, -0.445, 0.5, 0.294, 0.063, 0.436, 0.229, textile(0xfbbc56), 0.028)
  for (const y of [0.35, 0.395]) box(p, -0.477, y, 0.294, 0.005, 0.018, 0.218, textile(0xfff1c7))
}

function lookingGlass(p: T.Group, face: ReturnType<typeof sinkMount>["face"]) {
  const panel = group(p, 0, 1.89, 0.04)
  panel.name = "wc-mirror"
  box(panel, 0, 0, 0, 0.843, 1.076, 0.085, dark, 0.039)
  box(panel, 0, 0, 0.035, 0.792, 1.024, 0.048, metal(0xffb450), 0.023)
  box(panel, 0, 0, 0.054, 0.746, 0.991, 0.024, metal(0x638d95), 0.011)
  box(panel, 0, 0.562, 0.032, 0.638, 0.064, 0.144, dark, 0.026)
  box(panel, 0, 0.548, 0.099, 0.561, 0.039, 0.021, glaze(0xfff4bf), 0.01)
  bake(panel)
  const mirror = new Mirror()
  mirror.position.z = 0.068
  panel.add(mirror)
  // Tafla i rama znikają i wracają razem z elewacją.
  if (face !== "inner") {
    const [north, west, south, east] = wallLayers
    const layer = { north, west, south, east }[face]
    panel.traverse((part) => part.layers.set(layer))
  }
  return mirror
}

export function washbasin(p: T.Group, f: Fixture, level?: Level) {
  const { face, z } = sinkMount(f, level)
  const base = group(p, 0, 0, z)
  shadow(base, 0, bowlZ, 0.95, 0.81, 0.19)
  ceramic(base)
  plumbing(base)
  accessories(base)
  bake(base)
  const mirror = lookingGlass(base, face)
  const water = group(base)
  water.name = "wc-water"
  cylinder(water, 0, 0.979, spoutZ, 0.014, 0.272, glaze(0x6bdaf6))
  for (const sign of [-1, 1])
    oval(water, sign * 0.044, 0.885, spoutZ + 0.018, 0.016, 0.027, 0.015, glaze(0xc9f7ff))
  bake(water, false)
  water.visible = false
  return { mirror, water }
}
