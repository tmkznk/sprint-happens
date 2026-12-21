import * as T from "three"
import { offices } from "../data/balance"
import type { Chapter } from "../engine/types"
import { group, bake, box, cream } from "./kit"
import { flooring, landscaping } from "./ground"
import { oak } from "./surfaces"
import { elevations, divider, type WallStack } from "./glazing"
import { blossoms, leafy, vine, planter } from "./garden"
import { door, windowFrame, pillar, wall, partition, type Door, type Gap } from "./architecture"
import { cork, wallClock, library, planning, poster, sconce, type Clock } from "./decor"
import { utility, tools, flag, tire, hardwareShelf, breaker, garageDoor } from "./workshop"

export interface Location {
  root: T.Group
  doors: Door[]
  clocks: Clock[]
  notice: T.Vector3
  entry: T.Vector3
  updateView?: (azimuth: number, pitch: number) => WallStack
}

function vestibule(west: T.Group, chapter: Chapter, d: number, h: number, doors: Door[]) {
  const [dx, dz] = offices[chapter].doors[0]
  const entry = { x: -dz, w: 1.088, bottom: 0, top: 2.661 }
  const corner: Gap = {
    x: chapter === 1 ? -2.734 : -2.989,
    w: chapter === 1 ? 3.509 : 4.096,
    bottom: 0.924,
    top: h - 0.364,
  }
  const garage = chapter === 0
  wall(
    west,
    1.352 - d,
    -0.381,
    h,
    garage ? [entry] : [entry, corner],
    chapter === 2 ? "teal" : "brick",
    garage,
  )
  if (!garage) windowFrame(west, corner, 5)
  door(group(west, -dz, 0, 0.199), dx, dz, doors, entry.top, true)
  for (const x of [1.435 - d, -0.496]) pillar(west, x, h, garage)
  for (const sign of [-1, 1]) box(west, -dz + sign * 0.568, h * 0.5, 0.169, 0.108, h, 0.165, 0x20434a, 0.011)
  const m = group(west, -dz, 2.833, 0.203)
  box(m, 0, 0, 0, 1.052, 0.297, 0.157, 0x214444, 0.009)
  box(m, 0, 0, 0.082, 0.752, 0.174, 0.011, 0x8db7a1, 0.006)
  box(m, 0, 0, 0.092, 0.606, 0.03, 0.021, cream, 0.008)
}

function garage(north: T.Group, west: T.Group, h: number, clocks: Clock[]) {
  const window: Gap = { x: 4.277, w: 2.422, bottom: 1.219, top: 2.929 }
  wall(north, 0.319, 6.664, h, [window], "brick", true)
  pillar(north, 6.562, h, true)
  windowFrame(north, window, 3, true, true)
  hardwareShelf(north, 1.766, 2.481)
  const notice = cork(north, 2.149, 1.744, 1.412)
  wallClock(north, 6.062, 2.523, clocks, 0.379)
  breaker(north, 5.632, 1.496)
  blossoms(north, 3.407, 1.207, 0.342, 0.539, cream, true)
  blossoms(north, 4.987, 1.207, 0.358, 0.532, 0xad6b37)
  utility(west, -3.269, -0.726, 3.029)
  tools(west, -1.508, 1.913)
  tire(west, -2.791)
  flag(west, -3.286, 2.449)
  poster(west, -2.841, 1.979, 0.774)
  poster(west, -5.074, 1.766, 0.737, true, true)
  return notice
}

function company(
  north: T.Group,
  west: T.Group,
  chapter: 1 | 2,
  w: number,
  d: number,
  h: number,
  clocks: Clock[],
) {
  const big = chapter === 2
  const end = w - 1.349
  const boss: Gap = { x: 3.006, w: 4.015, bottom: 0.936, top: h - 0.39 }
  const lounge: Gap = {
    x: big ? 17.535 : 10.312,
    w: big ? 3.499 : 2.451,
    bottom: big ? 1.18 : 1.68,
    top: h - 0.42,
  }
  wall(north, 0.319, 5.781, h, [boss], big ? "warm" : "brick")
  windowFrame(north, boss, 5, false, true)
  leafy(north, 4.434, boss.bottom - 0.014, 0.311, 0.564)
  wall(north, 5.781, big ? 7.413 : 5.991, h, [], big ? "brick" : "warm")
  if (big) {
    wall(north, 7.413, 14.826, h, [], "timber")
    wall(north, 14.826, end, h, [lounge], "warm")
    planning(north, 11.331)
    wallClock(north, 7.856, 2.366, clocks, 0.394)
    for (const k of [8.895, 13.858]) {
      box(north, k, 3.06, 0.342, 0.788, 0.081, 0.412, oak(0xc78442), 0.016)
      vine(north, k, 3.088, 0.391, 0.782)
    }
    utility(west, -5.973, -0.843, 3.437)
    poster(west, -5.584, 1.93, 0.859, true, true)
    sconce(west, -7.062, 2.956)
    library(west, -13.117, 1.849, 2.205, true)
    poster(west, -8.544, 1.993, 1.315, false)
  } else {
    wall(north, 5.991, end, h, [lounge], "warm")
    poster(north, 7.896, 2.108, 1.784, false)
    sconce(north, 6.58, 2.846)
    wallClock(north, 12.423, 2.577, clocks, 0.445)
    library(west, -12.272, 2.016, 2.127)
    poster(west, -5.291, 1.991, 0.893, true, true)
    sconce(west, -6.147, 2.839)
  }
  pillar(north, end - 0.086, h, false)
  windowFrame(north, lounge, 4)
  blossoms(north, lounge.x - 0.638, lounge.bottom - 0.014, 0.278, 0.542, cream, true)
  blossoms(north, lounge.x + 0.951, lounge.bottom - 0.014, 0.299, 0.459, cream)
  for (const k of big ? [6, 15] : [6]) {
    for (let j = 0; j < 4; j++)
      box(
        north,
        k - 0.288 + j * 0.18,
        h * 0.5,
        0.178,
        0.139,
        h,
        0.199,
        oak(j % 2 ? 0xb87948 : 0xcb8950),
        0.012,
      )
    box(north, k, 2.941, 0.283, 0.835, 0.082, 0.46, oak(0xc5803c), 0.016)
    vine(north, k, 2.984, 0.346, 0.689)
  }
  const dz = offices[chapter].doors[0][1]
  sconce(west, 1.965 - d, 2.913)
  return cork(west, 2.255 - dz, 2.068, 2.226)
}

function partitions(room: T.Group, chapter: 1 | 2, doors: Door[]) {
  const o = offices[chapter]
  const cut = o.doors[1][1]
  const across = group(room),
    side = group(room)
  box(room, (o.size[0] - 1) / 2, -0.015, cut, o.size[0] - 2, 0.037, 1.01, oak(0xb27c53))
  for (let i = 1; i < o.rooms.length; i++) {
    const [x, , width] = o.rooms[i]
    const left = x - 1 === 0 ? 0.406 : x - 1
    const right = i === o.rooms.length - 1 ? x + width - 0.46 : x + width
    const [doorX] = o.doors[i]
    const h = chapter === 1 ? 1.304 : 1.279
    const screen = group(across, 0, 0, cut)
    partition(screen, left, doorX - 0.539, h)
    partition(screen, doorX + 0.539, right, h)
    door(group(screen, doorX, 0, 0.104), doorX, cut, doors, h - 0.053)
    if (i !== 1) {
      const x0 = x - 1
      const section = group(side, x0, 0, 0, -Math.PI / 2)
      box(room, x0, -0.013, cut / 2, 1.023, 0.035, cut - 0.885, oak(0xb27c53))
      partition(section, 0.456, cut, chapter === 1 ? 1.861 : 2.119)
    }
  }
  bake(across)
  bake(side)
  return { across: divider(across), side: divider(side) }
}

/** Pozostałe dwie elewacje, widoczne od strony bramy i ogrodu. */
function reverse(south: T.Group, east: T.Group, ch: Chapter, w: number, d: number, h: number) {
  const isGarage = ch === 0
  if (isGarage) {
    const bay: Gap = { x: -3.498, w: 5.184, bottom: 0, top: 2.824 }
    wall(south, -6.672, -0.32, h, [bay], "brick", true)
    garageDoor(south, bay.x)
    const gap: Gap = { x: 2.059, w: 2.354, bottom: 1.332, top: 2.927 }
    wall(east, 0.381, d - 1.367, h, [gap], "brick", true)
    windowFrame(east, gap, 3, true)
    utility(east, 3.478, 5.467, 3.049)
    poster(east, 4.219, 2.036, 1.343, false, true)
    sconce(east, 5.14, 2.604)
  } else {
    const width = w - 1.717
    const count = ch === 1 ? 3 : 4
    for (let i = 0; i < count; i++) {
      const a = -(w - 1.358) + (i * width) / count
      const size = width / count
      const gap: Gap = { x: a + size * 0.5, w: size - 0.527, bottom: 0.938, top: h - 0.29 }
      wall(south, a, a + size, h, [gap], "warm")
      windowFrame(south, gap, 4)
      if (i !== 0) vine(south, a + 0.34, 1.02, 0.259, 0.528)
    }
    for (let j = 0; j < 3; j++) {
      const a = 0.381 + (j * (d - 1.748)) / 3
      const size = (d - 1.748) / 3
      const gap: Gap = { x: a + size * 0.5, w: size - 0.721, bottom: 0.976, top: h - 0.322 }
      wall(east, a, a + size, h, [gap], j % 2 ? "warm" : "brick")
      windowFrame(east, gap, 4)
      if (j === 0) blossoms(east, 1.217, 0.962, 0.326, 0.64)
    }
  }
  for (const x of [0.491, d - 1.457]) pillar(east, x, h, isGarage)
  bake(south, false)
  bake(east, false)
}
export function buildLocation(chapter: Chapter): Location {
  const root = new T.Group()
  const doors: Door[] = [],
    clocks: Clock[] = []
  const o = offices[chapter]
  const [w, d] = o.size
  const dz = o.doors[0][1]
  const h = chapter === 0 ? 3.301 : 3.678
  const terrain = landscaping(root, chapter, w, d)
  const floor = group(root)
  const styles =
    chapter === 0
      ? (["garage"] as const)
      : chapter === 1
        ? (["honey", "oak", "kitchen"] as const)
        : (["carpet", "oak", "slate", "kitchen"] as const)
  o.rooms.forEach((rect, i) => flooring(floor, rect, styles[i]))
  for (const [x, z] of o.doors) box(floor, x, 0.008, z, 1.008, 0.021, 1.016, oak(0xce8d50), 0.004)
  if (!chapter) planter(floor, -0.199, 5.079, 0.998, -Math.PI / 2)
  const dividers = chapter ? partitions(floor, chapter, doors) : undefined
  bake(floor)
  const north = group(root, 0, 0, 0.372)
  const west = group(root, 0.368, 0, 0, Math.PI / 2)
  const east = group(root, w - 1.38, 0, 0, -Math.PI / 2)
  const south = group(root, 0, 0, d - 1.382, Math.PI)
  vestibule(west, chapter, d, h, doors)
  const notice = chapter ? company(north, west, chapter, w, d, h, clocks) : garage(north, west, h, clocks)
  bake(north)
  bake(west)
  reverse(south, east, chapter, w, d, h)
  const walls = elevations(north, west, south, east)
  const updateView = (a: number, pitch: number) => {
    const x = Math.sin(a)
    const hide = 1 - T.MathUtils.smoothstep(pitch, 0.428, 0.622)
    terrain.east(1 - T.MathUtils.smoothstep(x, 0.711, 0.947) * hide)
    terrain.west(1 - T.MathUtils.smoothstep(-x, 0.711, 0.947) * hide)
    if (dividers) {
      const opacity = 0.195 + 0.805 * T.MathUtils.smoothstep(pitch, 0.296, 0.591)
      dividers.side(opacity)
      dividers.across(opacity)
    }
    return walls(a, pitch)
  }
  return { root, doors, clocks, notice, entry: new T.Vector3(0.507, 1.769, dz), updateView }
}
