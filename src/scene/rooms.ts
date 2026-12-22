import * as T from "three"
import { offices } from "../data/balance"
import type { Chapter } from "../engine/types"
import { group, bake, box, cream } from "./kit"
import { flooring, landscaping, roomFloor } from "./ground"
import { oak } from "./surfaces"
import { elevations, divider, type WallStack } from "./glazing"
import { blossoms, leafy, vine, planter } from "./garden"
import {
  door,
  windowFrame,
  cornerPost,
  cornerRadius,
  doorHeight,
  jambWidth,
  officeHeight,
  wall,
  wallCap,
  wallCapDepth,
  partition,
  partitionDoor,
  type Gap,
} from "./architecture"
import { cork, wallClock, library, planning, poster, sconce, type Clock } from "./decor"
import { utility, tools, flag, tire, hardwareShelf, breaker, garageDoor } from "./workshop"
import { createDoors, doorWidth, type Door } from "./doors"
import { wallScale } from "./clearance"
import { fittings, tiles } from "./bathroom"

// Tak jak ścianki działowe, elewacje stoją na osiach pól ściennych.
// W lokalnej osi +Z mieszczą się też parapety, półki, tablice i ich wyposażenie.
const sillZ = 0.38
const bossWindow = { x: 3.006, w: 4.015 }
const northWindows = [
  [{ x: 4.277, w: 2.422 }],
  [bossWindow, { x: 10.312, w: 2.451 }],
  [bossWindow, { x: 17.535, w: 3.499 }],
] as const

export interface Location extends ReturnType<typeof fittings> {
  root: T.Group
  doors: Door[]
  clocks: Clock[]
  notice: T.Vector3
  entry: T.Vector3
  updateView: (azimuth: number, pitch: number, cutaway?: T.Plane[] | null) => WallStack
}

function vestibule(west: T.Group, chapter: Chapter, d: number, h: number, doors: Door[]) {
  const [, dz] = offices[chapter].doors[0]
  const entry = { x: -dz, w: doorWidth + jambWidth, bottom: 0, top: doorHeight }
  const corner: Gap = {
    x: chapter === 1 ? -2.734 : -2.989,
    w: chapter === 1 ? 3.509 : 4.096,
    bottom: 0.924,
    top: h - 0.364,
  }
  const garage = chapter === 0
  wall(
    west,
    1 - d + cornerRadius,
    -cornerRadius,
    h,
    garage ? [entry] : [entry, corner],
    chapter === 2 ? "teal" : "brick",
    garage,
  )
  if (!garage) windowFrame(west, corner, 5)
  // Głębokość dekoracji elewacji jest skalowana. Skrzydło musi obracać się sztywno.
  const entrance = group(west, -dz)
  entrance.scale.z = 1 / wallScale
  door(entrance, doors[0], entry.top)
  const m = group(west, -dz, 2.908, 0.196)
  box(m, 0, 0, 0, 1.052, 0.297, 0.157, 0x214444, 0.009)
  box(m, 0, 0, 0.082, 0.752, 0.174, 0.011, 0x8db7a1, 0.006)
  box(m, 0, 0, 0.092, 0.606, 0.03, 0.021, cream, 0.008)
}

function garage(north: T.Group, west: T.Group, h: number, clocks: Clock[]) {
  const window: Gap = { ...northWindows[0][0], bottom: 1.219, top: 2.929 }
  wall(north, cornerRadius, 7 - cornerRadius, h, [window], "brick", true)
  windowFrame(north, window, 3, true, true)
  hardwareShelf(north, 1.766, 2.481)
  const notice = cork(north, 2.149, 1.744, 1.412)
  wallClock(north, 6.062, 2.523, clocks, 0.379)
  breaker(north, 5.683, 1.496)
  blossoms(north, 3.407, 1.204, sillZ, 0.539, cream, true)
  blossoms(north, 4.987, 1.204, sillZ, 0.532, 0xad6b37)
  utility(west, -3.056, -0.726, 3.029)
  tools(west, -1.405, 1.913)
  tire(west, -2.665)
  flag(west, -2.72, 2.61)
  poster(west, -5.323, 1.766, 0.718, true, true)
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
  const end = w - 1 - cornerRadius
  const boss: Gap = { ...bossWindow, bottom: 0.936, top: h - 0.39 }
  const lounge: Gap = {
    ...northWindows[chapter][1],
    bottom: big ? 1.18 : 1.68,
    top: h - 0.42,
  }
  wall(north, cornerRadius, 5.781, h, [boss], big ? "warm" : "brick")
  windowFrame(north, boss, 5, false, true)
  leafy(north, 4.434, boss.bottom - 0.015, sillZ, 0.564, cream, sillZ - 0.2)
  wall(north, 5.781, big ? 7.413 : 5.991, h, [], big ? "brick" : "warm")
  if (big) {
    wall(north, 7.413, 14.826, h, [], "timber")
    wall(north, 14.826, end, h, [lounge], "warm")
    planning(north, 11.331)
    wallClock(north, 7.856, 2.366, clocks, 0.394)
    for (const k of [8.895, 13.858]) {
      box(north, k, 3.06, 0.33, 0.788, 0.081, 0.378, oak(0xc78442), 0.016)
      vine(north, k, 3.1, sillZ, 0.782)
    }
    utility(west, -5.973, -0.843, 3.437)
    poster(west, -5.5, 1.93, 0.69, true, true)
    sconce(west, -7.062, 3.03)
    library(west, -13.117, 1.849, 2.205, true)
    poster(west, -8.544, 1.993, 1.315, false)
  } else {
    wall(north, 5.991, end, h, [lounge], "warm")
    poster(north, 7.896, 2.108, 1.784, false)
    sconce(north, 6.752, 3.03)
    wallClock(north, 12.423, 2.577, clocks, 0.445)
    library(west, -12.272, 2.016, 2.127)
    poster(west, -6.03, 1.991, 0.845, true, true)
    sconce(west, -6.77, 3.03)
  }
  windowFrame(north, lounge, 4)
  tiles(north, w - 5 + 0.09, 3.75, h)
  blossoms(north, lounge.x - 0.638, lounge.bottom - 0.015, sillZ, 0.542, cream, true)
  blossoms(north, lounge.x + 0.951, lounge.bottom - 0.015, sillZ, 0.459, cream)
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
    vine(north, k, 2.982, 0.39, 0.689, 0.11)
  }
  const dz = offices[chapter].doors[0][1]
  sconce(west, 3.77 - d, 3.282)
  return cork(west, 2.255 - dz, 2.068, 2.226)
}

function partitions(room: T.Group, chapter: 1 | 2, doors: Door[]) {
  const o = offices[chapter]
  const cut = o.doors[1][1]
  const across = group(room, 0, 0, cut)
  const side = group(room)
  across.name = "office-partitions-across"
  side.name = "office-partitions-side"
  const end = o.size[0] - 1
  const edge = doorWidth / 2 + jambWidth
  const join = 0.076
  const capRadius = join + 0.012
  // Osobne zakończenia przy elewacjach, wspólny słupek w każdym złączu T.
  const post = (x: number, z: number) => {
    box(side, x, officeHeight / 2, z, join * 2, officeHeight, join * 2, 0x28414a, 0.009)
    wallCap(side, x, z, 2 * capRadius, 2 * capRadius, 0x395861, 0.008)
  }
  const leftEnd = 0.155 + join
  // Wschodni słupek omija parapet.
  const rightEnd = end - 0.35 - join
  post(leftEnd, cut)
  post(rightEnd, cut)
  const mount = (p: T.Group, facade: number, pillar: number) => {
    const sign = Math.sign(pillar - facade)
    const from = facade + sign * 0.08
    const to = pillar - sign * join
    box(p, (from + to) / 2, officeHeight / 2, 0, Math.abs(to - from), officeHeight, 0.08, 0x28414a)
    const a = facade + (sign * wallCapDepth * wallScale) / 2
    const b = pillar - sign * capRadius
    wallCap(p, (a + b) / 2, 0, Math.abs(b - a), 0.152, 0x28414a)
  }
  mount(across, 0, leftEnd)
  mount(across, end, rightEnd)
  for (let i = 1; i < o.doors.length; i++) {
    const [x, , width] = o.rooms[i]
    const left = i === 1 ? leftEnd : x - 1
    const bathroom = i === o.rooms.length - 1
    const right = bathroom ? rightEnd : x + width
    const [doorX] = o.doors[i]
    partition(across, left + join, doorX - edge, bathroom)
    partition(across, doorX + edge, right - join, bathroom)
    partitionDoor(group(across, doorX), doors[i], bathroom)
    if (i !== 1) {
      const start = 0.204 + join
      post(left, start)
      post(left, cut)
      const section = group(side, left, 0, 0, -Math.PI / 2)
      mount(section, 0, start)
      partition(section, start + join, cut - join, bathroom)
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
    wall(south, 1 - w + cornerRadius, -cornerRadius, h, [bay], "brick", true)
    garageDoor(south, bay.x)
    const gap: Gap = { x: 2.059, w: 2.354, bottom: 1.332, top: 2.927 }
    wall(east, cornerRadius, d - 1 - cornerRadius, h, [gap], "brick", true)
    windowFrame(east, gap, 3, true)
    poster(east, 0.474, 2.033, 0.48)
    utility(east, 3.478, 5.467, 3.049)
    poster(east, 4.219, 2.036, 1.343, false, true)
    sconce(east, 5.14, 3.002)
  } else {
    const width = w - 1
    const count = ch === 1 ? 3 : 4
    for (let i = 0; i < count; i++) {
      const size = (width - 2 * cornerRadius) / count
      const a = -width + cornerRadius + i * size
      const gap: Gap = { x: a + size * 0.5, w: size - 0.754, bottom: 0.938, top: h - 0.29 }
      wall(south, a, a + size, h, [gap], "warm")
      windowFrame(south, gap, 4)
      if (i !== 0) vine(south, a + 0.62, gap.bottom - 0.015, sillZ, 0.528)
    }
    const cut = offices[ch].doors[1][1]
    wall(east, cornerRadius, cut, h, [], "warm")
    tiles(east, cornerRadius, cut - cornerRadius - 0.14, h)
    for (let j = 0; j < 2; j++) {
      const size = (d - 1 - cornerRadius - cut) / 2
      const a = cut + j * size
      const gap: Gap = { x: a + size * 0.5, w: size - 0.721, bottom: 0.976, top: h - 0.322 }
      wall(east, a, a + size, h, [gap], j % 2 ? "warm" : "brick")
      windowFrame(east, gap, 4)
      if (j === 0) blossoms(east, a + 1.217, gap.bottom - 0.015, sillZ, 0.56)
    }
  }
  bake(south, false)
  bake(east, false)
}
export function buildLocation(chapter: Chapter): Location {
  const root = new T.Group()
  const doors = createDoors(chapter),
    clocks: Clock[] = []
  const o = offices[chapter]
  const [w, d] = o.size
  const dz = o.doors[0][1]
  const h = chapter === 0 ? 3.301 : officeHeight
  const terrain = landscaping(root, chapter, w, d)
  const floor = group(root)
  const styles =
    chapter === 0
      ? (["garage"] as const)
      : chapter === 1
        ? (["honey", "oak", "kitchen", "aqua"] as const)
        : (["carpet", "oak", "slate", "kitchen", "aqua"] as const)
  o.rooms.forEach((rect, i) => flooring(floor, roomFloor(rect), styles[i], i === 0))
  if (!chapter) planter(floor, -0.665, 5.365, 0.875, -Math.PI / 2)
  const dividers = chapter ? partitions(floor, chapter, doors) : undefined
  bake(floor)
  const bathroom = fittings(root, "fixtures" in o ? o.fixtures : [])
  const north = group(root)
  const west = group(root, 0, 0, 0, Math.PI / 2)
  const east = group(root, w - 1, 0, 0, -Math.PI / 2)
  const south = group(root, 0, 0, d - 1, Math.PI)
  for (const elevation of [north, west, south, east]) elevation.scale.z = wallScale
  vestibule(west, chapter, d, h, doors)
  const notice = chapter ? company(north, west, chapter, w, d, h, clocks) : garage(north, west, h, clocks)
  bake(north)
  bake(west)
  reverse(south, east, chapter, w, d, h)
  const corners = [
    cornerPost(root, 0, 0, h, !chapter),
    cornerPost(root, 0, d - 1, h, !chapter),
    cornerPost(root, w - 1, d - 1, h, !chapter),
    cornerPost(root, w - 1, 0, h, !chapter),
  ]
  const walls = elevations(north, west, south, east, corners)
  const updateView = (a: number, pitch: number, cutaway?: T.Plane[] | null) => {
    const x = Math.sin(a)
    const hide = 1 - T.MathUtils.smoothstep(pitch, 0.428, 0.622)
    terrain.east(1 - T.MathUtils.smoothstep(x, 0.711, 0.947) * hide)
    terrain.west(1 - T.MathUtils.smoothstep(-x, 0.711, 0.947) * hide)
    if (dividers) {
      const opacity = 0.195 + 0.805 * T.MathUtils.smoothstep(pitch, 0.296, 0.591)
      dividers.side(opacity, cutaway)
      dividers.across(opacity, cutaway)
    }
    return walls(a, pitch)
  }
  return {
    root,
    doors,
    clocks,
    ...bathroom,
    notice,
    entry: new T.Vector3(0.199 * wallScale, 1.769, dz),
    updateView,
  }
}
