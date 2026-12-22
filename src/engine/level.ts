import type { Furniture, Rotation } from "./types"

export const floors = ["oak", "honey", "carpet", "kitchen", "slate", "aqua"] as const
export const fixtureKinds = ["toilet", "sink"] as const
export type FixtureKind = (typeof fixtureKinds)[number]
export interface Fixture extends Point {
  kind: FixtureKind
  rotation: Rotation
}
export const walls = ["glass", "warm", "brick", "teal", "timber"] as const
export const features = [
  "door",
  "exit",
  "window",
  "poster",
  "clock",
  "board",
  "lamp",
  "ivy",
  "flowers",
] as const
export const plants = ["pine", "bush", "planter"] as const
export type Plant = (typeof plants)[number]
export interface Yard {
  ashtray?: Point
  plants: (Point & { kind: Plant })[]
}
export type Floor = (typeof floors)[number]
export type Wall = (typeof walls)[number]
export type Feature = (typeof features)[number]
export type Block = { wall: Wall; feature?: Feature; flip?: boolean; gap?: true }
// Odcinki na terenie stają się ścianami po zamknięciu obwodu.
// Zachowujemy pod nimi podłoże, żeby gumka przywracała poprzedni stan.
export type Land = { ground: "grass" | "deck"; line?: Wall }
export type Tile = Floor | Block | Land
export interface Level {
  version: 1
  name: string
  width: number
  depth: number
  tiles: Tile[][]
  furniture: Furniture[]
  fixtures?: Fixture[]
  yard?: Yard
}
export interface Point {
  x: number
  y: number
}
export const isWall = (t: Tile | undefined): t is Block => typeof t === "object" && "wall" in t
export const isLand = (t: Tile | undefined): t is Land => typeof t === "object" && "ground" in t
export const isBuilding = (t: Tile | undefined) => typeof t === "string" || isWall(t)
export const solid = (t: Tile | undefined): t is Block => isWall(t) && !t.gap
export function drawnWall(t: Tile | undefined): Block | undefined {
  if (isLand(t) && t.line) return { wall: t.line }
  if (solid(t)) return t
}
export const isDoor = (feature?: Feature) => feature === "door" || feature === "exit"

// Obrys biegnie po osiach pól ściennych. Pełny kwadrat ma cztery
// narożniki wewnątrz budynku. Tak samo rozpoznajemy wcięcia i dziedzińce.
export function quad(l: Level, x: number, y: number) {
  return (
    isBuilding(l.tiles[y]?.[x]) &&
    isBuilding(l.tiles[y][x + 1]) &&
    isBuilding(l.tiles[y + 1]?.[x]) &&
    isBuilding(l.tiles[y + 1][x + 1])
  )
}
export const edge = (l: Level, x: number, y: number) =>
  isBuilding(l.tiles[y]?.[x]) &&
  !(quad(l, x, y) && quad(l, x - 1, y) && quad(l, x, y - 1) && quad(l, x - 1, y - 1))

export function wallSide(l: Level, x: number, y: number, vertical: boolean) {
  const before = vertical ? quad(l, x - 1, y) : quad(l, x, y - 1),
    after = quad(l, x, y)
  if (before && after) return "inner"
  if (before) return vertical ? "east" : "south"
  if (after) return vertical ? "west" : "north"
}

// Ciągła ściana może mieć drugą warstwę za plecami. Okna i drzwi
// wymagają dodatkowo wolnego miejsca po właściwych stronach muru.
export function wallAxis(l: Level, x: number, y: number) {
  const horizontal = solid(l.tiles[y]?.[x - 1]) && solid(l.tiles[y]?.[x + 1])
  const vertical = solid(l.tiles[y - 1]?.[x]) && solid(l.tiles[y + 1]?.[x])
  if (horizontal === vertical) return
  const face = wallSide(l, x, y, vertical)
  if (!face || face !== wallSide(l, x - Number(horizontal), y - Number(vertical), vertical)) return
  return { face, vertical } as const
}

// Lokalna oś X biegnie wzdłuż ściany, Z wskazuje wnętrze budynku.
// Przy działówkach dodatnia strona to południe lub wschód.
export function mounting(l: Level, x: number, y: number) {
  const axis = wallAxis(l, x, y)
  if (!axis) return
  const { face, vertical } = axis
  const nx = !vertical ? 0 : face === "east" ? -1 : 1
  const ny = vertical ? 0 : face === "south" ? -1 : 1
  const front = l.tiles[y + ny]?.[x + nx],
    back = l.tiles[y - ny]?.[x - nx]
  if (typeof front !== "string" || (face === "inner" ? typeof back !== "string" : isBuilding(back))) return
  const tx = ny,
    ty = -nx
  const offset = (along: number, normal: number) => ({
    x: x + along * tx + normal * nx,
    y: y + along * ty + normal * ny,
  })
  return {
    x,
    y,
    nx,
    ny,
    tx,
    ty,
    offset,
    angle: Math.atan2(nx, ny),
    face,
    exterior: face !== "inner",
  } as const
}

export function doorways(l: Level) {
  const doors = []
  for (const [y, row] of l.tiles.entries()) {
    for (const [x, tile] of row.entries()) {
      if (!isWall(tile) || !isDoor(tile.feature)) continue
      const axis = mounting(l, x, y)
      if (!axis) continue
      const side = tile.flip ? -1 : 1
      const swing = axis.exterior ? -1 : side
      doors.push({
        ...axis,
        entry: axis.exterior && tile.feature === "door",
        side,
        swing,
        front: axis.offset(0, swing),
        leaf: axis.offset(side, swing),
      })
    }
  }
  return doors.sort((a, b) => Number(b.entry) - Number(a.entry))
}

export const yardOf = (l: Level): Yard => l.yard ?? { plants: [] }
export function buildingBounds(l: Level) {
  let left = l.width,
    top = l.depth,
    right = -1,
    bottom = -1
  for (const [y, row] of l.tiles.entries())
    for (const [x, t] of row.entries()) {
      if (isLand(t)) continue
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  return {
    left,
    top,
    right,
    bottom,
    width: Math.max(0, right - left + 1),
    depth: Math.max(0, bottom - top + 1),
  }
}

// Połówki pól ściennych należą do odpowiedniej posadzki. Dla każdej
// ćwiartki szukamy najbliższego pola użytkowego w tym samym kwadracie 2×2.
// Rzut i scena 3D korzystają z identycznego podziału, również w zakrętach i złączach T.
export interface Strip {
  x: number
  y: number
  width: number
}
export function floorStrips(l: Level) {
  const strips = new Map<Floor | "deck" | "grass", Strip[]>()
  for (let y = -0.5; y < l.depth - 0.5; y += 0.5) {
    let last: Floor | "deck" | "grass" | undefined
    for (let x = -0.5; x < l.width - 0.5; x += 0.5) {
      const i = Math.round(x),
        j = Math.round(y)
      const u = x === i ? i + 1 : i - 1,
        v = y === j ? j + 1 : j - 1
      const tiles = [l.tiles[j][i], l.tiles[j][u], l.tiles[v]?.[i], l.tiles[v]?.[u]]
      const material = quad(l, Math.floor(x), Math.floor(y))
        ? (tiles.find((tile): tile is Floor => typeof tile === "string") ?? "slate")
        : isLand(tiles[0])
          ? tiles[0].ground
          : tiles.some((t) => isLand(t) && t.ground === "deck")
            ? "deck"
            : tiles.find(isLand)?.ground
      if (!material) {
        last = undefined
        continue
      }
      const parts = strips.get(material) ?? []
      if (last === material) parts[parts.length - 1].width += 0.5
      else parts.push({ x, y, width: 0.5 })
      last = material
      strips.set(material, parts)
    }
  }
  return strips
}
