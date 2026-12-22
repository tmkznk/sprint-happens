import * as T from "three"
import {
  doorways,
  drawnWall,
  edge,
  isWall,
  isLand,
  isDoor,
  mounting,
  plants,
  wallSide,
  yardOf,
  type Block,
  type Level,
} from "../engine/level"
import { cellAt, grid, xOf, yOf } from "../engine/grid"
import { fittings } from "./bathroom"
import type { Cell } from "../engine/types"
import {
  cornerPost,
  cornerRadius,
  door,
  doorHeight,
  jambWidth,
  officeHeight as height,
  partition,
  partitionDoor,
  wall,
  wallCap,
  wallCapDepth,
  windowFrame,
} from "./architecture"
import { halfCell, limitSpread } from "./clearance"
import { cork, poster, sconce, wallClock, type Clock } from "./decor"
import { doorThickness, doorWidth, type Door } from "./doors"
import { blossoms, bush, vine, pine, planter } from "./garden"
import { divider, elevations } from "./glazing"
import { ashtrayAt, levelFloor } from "./ground"
import { bake, box, group, pattern } from "./kit"
import type { Location } from "./rooms"
import { oak, metal, stone, turf } from "./surfaces"

const post = 0.1
const jamb = doorWidth / 2 + jambWidth
type Opening = ReturnType<typeof doorways>[number]

function hingedDoor(d: Opening): Door {
  const panel = new T.Group()
  const face = -d.swing
  panel.position.set((d.side * doorWidth) / 2, 0.025, d.exterior ? 0.016 : (-face * doorThickness) / 2)
  const front = cellAt(d.front),
    leaf = cellAt(d.leaf)
  return {
    cell: cellAt(d),
    entry: d.exterior,
    panel,
    face,
    angle: (d.side * d.swing * Math.PI) / 2,
    inSwing: (c: Cell | null) => c === front || c === leaf,
    inside: (c: Cell) => (xOf(c) - d.x) * d.nx + (yOf(c) - d.y) * d.ny > 0,
    amount: 0,
    lastTime: -1,
    holdUntil: -1,
  }
}

// Jeden model rośliny na gatunek. Każdy odcinek żywopłotu i każde
// drzewo korzysta z tej samej geometrii oraz własnej macierzy położenia.
function greenery(land: T.Group, l: Level) {
  const { plants: items } = yardOf(l)
  for (const kind of plants) {
    const locations = items.filter((p) => p.kind === kind)
    if (!locations.length) continue
    const model = new T.Group()
    if (kind === "pine") pine(model, 0, 0, 2.52, 0)
    else if (kind === "bush") bush(model, 0, 0, 0.81)
    else planter(model, 0, 0, 0.93)
    bake(model)
    limitSpread(model, halfCell, halfCell)
    model.updateMatrixWorld()
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const mesh = new T.InstancedMesh(o.geometry, o.material, locations.length)
      mesh.castShadow = o.castShadow
      mesh.receiveShadow = o.receiveShadow
      mesh.name = "landscape-" + kind
      const matrix = new T.Matrix4()
      locations.forEach(({ x, y }, i) => {
        const tile = l.tiles[y][x]
        const scale = kind === "planter" ? 1 : 0.84 + 0.16 * pattern(x, y)
        const height = isLand(tile) && tile.ground === "deck" ? 0.199 : 0.174
        matrix.makeScale(scale, 1, scale).setPosition(x, height, y)
        if (kind === "pine") matrix.multiply(new T.Matrix4().makeRotationY(((i % 4) * Math.PI) / 2))
        mesh.setMatrixAt(i, matrix.multiply(o.matrixWorld))
      })
      land.add(mesh)
    })
  }
}

function terrain(root: T.Group, l: Level) {
  const land = group(root)
  land.name = "level-land"
  const { width: w, depth: d } = l
  box(land, (w - 1) / 2, -0.18, (d - 1) / 2, w, 0.28, d, stone(0xac7153), 0.038)
  box(land, (w - 1) / 2, -0.051, (d - 1) / 2, w, 0.065, d, turf(0x82a442), 0.024)
  levelFloor(land, l)
  const { ashtray } = yardOf(l)
  if (ashtray) bake(ashtrayAt(land, ashtray.x, ashtray.y))
  // Poręcz wyznacza wyłącznie krawędź działki. Przejście z desek na trawę pozostaje wolne.
  for (const [y, row] of l.tiles.entries())
    for (const [x, t] of row.entries()) {
      if (!isLand(t) || t.ground !== "deck") continue
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        if (l.tiles[y + dy]?.[x + dx]) continue
        const rail = group(land, x + dx * 0.49, 0, y + dy * 0.49, dx ? Math.PI / 2 : 0)
        for (const i of [-0.47, 0.47]) box(rail, i, 0.35, 0, 0.053, 0.71, 0.065, metal(0x28414b))
        box(rail, 0, 0.71, 0, 1, 0.085, 0.118, oak(0xba7844), 0.012)
        for (const h of [0.22, 0.45]) box(rail, 0, h, 0, 1, 0.034, 0.034, metal(0x8e9181))
      }
    }
  bake(land)
  greenery(land, l)
}

type Span = { start: number; end: number; material: Block["wall"]; window: boolean }
// Odcinki łączymy przed budową geometrii. Ciąg sąsiednich okien ma
// wspólny parapet, a futryna zajmuje również końce sąsiednich pól.
function rowOfWalls(parent: T.Group, row: (Block | undefined)[], cuts: number[]) {
  const parts: Span[] = []
  function append(t: Block, start: number, end: number) {
    if (end - start < 0.001) return
    const prev = parts.at(-1),
      window = t.feature === "window"
    if (prev && prev.end === start && prev.material === t.wall && prev.window === window) prev.end = end
    else parts.push({ start, end, material: t.wall, window })
  }
  for (let i = 0; i < row.length - 1; i++) {
    const a = row[i],
      b = row[i + 1]
    if (!a || !b) continue
    const start = i + cuts[i],
      end = i + 1 - cuts[i + 1]
    const split = T.MathUtils.clamp(i + 0.5, start, end)
    append(a, start, split)
    append(b, split, end)
  }
  for (const { start, end, material, window } of parts) {
    if (material === "glass" && !window) {
      partition(parent, start, end)
      continue
    }
    const opening = {
      x: (start + end) / 2,
      w: end - start - 0.28,
      bottom: 0.94,
      top: height - 0.28,
    }
    wall(
      parent,
      start,
      end,
      height,
      window ? [opening] : [],
      material === "glass" ? "warm" : material,
      false,
      true,
    )
    if (window) windowFrame(parent, opening, Math.max(1, Math.round(opening.w)))
  }
}

export function buildLevel(l: Level): Location {
  const root = new T.Group(),
    north = group(root),
    west = group(root),
    south = group(root),
    east = group(root)
  const dividers = group(root),
    clocks: Clock[] = [],
    doors: Door[] = []
  dividers.name = "level-partitions"
  const right = l.width - 1,
    bottom = l.depth - 1
  const draft = group(root)
  draft.name = "draft-walls"
  const sides = { north, west, south, east, inner: dividers, draft }
  const corners = [group(root), group(root), group(root), group(root)]
  terrain(root, l)
  const openings = doorways(l)
  const entrance = openings.find((d) => d.entry)
  const entry = entrance ? new T.Vector3(entrance.x, 1.77, entrance.y) : new T.Vector3(0, 1.77, bottom / 2)
  let notice: T.Vector3 | undefined
  const cuts = l.tiles.map((row, y) =>
    row.map((tile, x) => {
      if (isLand(tile) && tile.line) {
        const horizontal = drawnWall(l.tiles[y][x - 1]) && drawnWall(l.tiles[y][x + 1])
        const vertical = drawnWall(l.tiles[y - 1]?.[x]) && drawnWall(l.tiles[y + 1]?.[x])
        if (!horizontal && !vertical) {
          cornerPost(draft, x, y, height, false)
          return cornerRadius
        }
      }
      if (!isWall(tile) || tile.gap) return 0
      if (isDoor(tile.feature)) return jamb
      if (edge(l, x, y)) {
        const faces = [
          wallSide(l, x - 1, y, false),
          wallSide(l, x, y, false),
          wallSide(l, x, y - 1, true),
          wallSide(l, x, y, true),
        ]
        const nw = faces.includes("north"),
          sw = faces.includes("south"),
          w = faces.includes("west"),
          e = faces.includes("east")
        if ((nw || sw) && (w || e)) {
          cornerPost(corners[nw ? (w ? 0 : 3) : w ? 1 : 2], x, y, height, false)
          return cornerRadius
        }
        return 0
      }
      if (mounting(l, x, y)) return 0
      box(dividers, x, height / 2, y, 2 * post, height, 2 * post, 0x27434c, 0.009)
      wallCap(dividers, x, y, 2 * post + 0.018, 2 * post + 0.018, 0x44615d, 0.008)
      return post
    }),
  )
  // Ta sama linia może prowadzić przez elewację, działówkę i ogród.
  // Każdy ciąg o wspólnej orientacji trafia do własnej warstwy kamery.
  for (const vertical of [false, true]) {
    const outer = vertical ? right : bottom,
      size = vertical ? bottom : right
    for (let i = 0; i <= outer; i++) {
      const coord = (j: number) => (vertical ? { x: i, y: j } : { x: j, y: i })
      const facing = (j: number) => {
        const { x, y } = coord(j)
        const face = wallSide(l, x, y, vertical)
        if (face) return face
        const b = coord(j + 1)
        if (drawnWall(l.tiles[y][x]) && drawnWall(l.tiles[b.y][b.x])) return "draft" as const
      }
      for (let j = 0; j < size;) {
        const face = facing(j)
        if (!face) {
          j++
          continue
        }
        const first = j
        do {
          j++
        } while (j < size && facing(j) === face)
        const last = j
        const reverse = vertical ? face !== "east" : face === "south"
        const { x, y } = coord(reverse ? last : first)
        const angle = vertical ? ((reverse ? 1 : -1) * Math.PI) / 2 : reverse ? Math.PI : 0
        const row: (Block | undefined)[] = [],
          trim: number[] = []
        for (let k = 0; k <= last - first; k++) {
          const { x: u, y: v } = coord(reverse ? last - k : first + k),
            t = l.tiles[v][u]
          const end = face === "inner" && edge(l, u, v)
          row.push(drawnWall(t))
          trim.push(end ? 0.11 : cuts[v][u])
        }
        if (row.some(Boolean)) rowOfWalls(group(sides[face], x, 0, y, angle), row, trim)
      }
    }
  }

  const { bathrooms } = grid({ chapter: 2, level: l, furniture: l.furniture })
  const bathroom = fittings(root, l.fixtures ?? [], l)
  for (const d of openings) {
    const tile = l.tiles[d.y][d.x] as Block
    const frame = group(sides[d.face], d.x, 0, d.y, d.angle)
    const h = doorHeight
    const leaf = hingedDoor(d)
    doors.push(leaf)
    const bathroom = bathrooms.some((b) => b.door === leaf.cell)
    if (!d.exterior && tile.wall === "glass") {
      partitionDoor(frame, leaf, bathroom)
      continue
    }
    door(frame, leaf, h, bathroom)
    if (d.exterior) {
      box(frame, 0, (height + h) / 2, 0, 2 * jamb, height - h, 0.215, 0x29716d)
      wallCap(frame, 0, 0, 2 * jamb, wallCapDepth, 0xffe6c6, 0.018)
      box(frame, 0, h + 0.38, 0.12, 0.93, 0.26, 0.1, 0x174c4b, 0.01)
      box(frame, 0, h + 0.38, 0.18, 0.6, 0.04, 0.025, 0xffde96)
    } else {
      wall(
        frame,
        -jamb,
        jamb,
        height,
        [{ x: 0, w: 2 * jamb, bottom: 0, top: h }],
        tile.wall === "glass" ? "warm" : tile.wall,
        false,
        true,
      )
    }
  }
  for (const [y, row] of l.tiles.entries())
    for (const [x, t] of row.entries()) {
      if (!isWall(t) || !t.feature || t.feature === "window" || isDoor(t.feature)) continue
      const axis = mounting(l, x, y)!
      const support = group(sides[axis.face], x, 0, y, axis.angle + (t.flip && !axis.exterior ? Math.PI : 0))
      support.scale.z = halfCell / (t.feature === "lamp" ? 0.9 : 0.7)
      const h = 2.11
      switch (t.feature) {
        case "board": {
          const pos = cork(support, 0, h, 0.9)
          notice ??= pos
          break
        }
        case "clock":
          wallClock(support, 0, h, clocks, 0.39)
          break
        case "poster":
          poster(support, 0, h, 0.81, true, true)
          break
        case "lamp":
          sconce(support, 0, h + 0.37)
          break
        case "ivy":
        case "flowers":
          box(support, 0, h - 0.06, 0.32, 0.89, 0.12, 0.44, oak(0xcb8640), 0.012)
          if (t.feature === "flowers") blossoms(support, 0, h, 0.38, 0.5)
          else vine(support, 0, h, 0.38, 0.59)
          break
      }
    }
  for (const part of [north, west, south, east, dividers, draft]) bake(part)
  const walls = elevations(north, west, south, east, corners)
  const fade = divider(dividers)
  return {
    root,
    doors,
    clocks,
    ...bathroom,
    entry,
    notice: notice ?? entry.clone().setY(3.12),
    updateView: (angle, pitch, cutaway) => {
      fade(0.18 + 0.82 * T.MathUtils.smoothstep(pitch, 0.3, 0.64), cutaway)
      return walls(angle, pitch)
    },
  }
}
