import { MathUtils } from "three"
import type { Cell, Furniture, Game } from "../engine/types"
import { dimensions, facingAt, grid, xOf, yOf } from "../engine/grid"
import type { Walk } from "./stride"

/** Wspólna oś blatu, monitora, klawiatury, fotela i siedzącej osoby.
 * Obrót należy do całego stanowiska. +Z jest od strony pracownika. */
export const station = {
  width: 2.84,
  depth: 1.393,
  top: 0.878,
  centerZ: -0.158,
  chairZ: 0.935,
  keyboardZ: 0.312,
  monitorZ: -0.329,
  lampX: -1.194,
  lampZ: -0.518,
  lampTurn: -0.418,
  bookX: -0.963,
  bookZ: 0.193,
  bookYaw: -0.111,
  potX: 1.126,
  potZ: -0.416,
  cupX: 1.132,
  cupZ: 0.238,
  padX: 0.693,
  padZ: 0.224,
  boardWidth: 0.911,
  boardDepth: 0.339,
} as const

export const conferenceTop = { width: 3.96, depth: 1.87, top: 0.932 } as const

// Obie osoby siedzą za stolikiem, po przeciwnych stronach poduszki.
export const lounge = { seatX: 0.68, seatZ: 0.108, tableZ: 0.581, cushionTop: 0.54 } as const

export function sofaPose(f: Furniture, cell: Cell) {
  const { w, h } = dimensions(f)
  const yaw = (-Math.PI * f.rotation) / 180
  const cx = f.x + (w - 1) / 2,
    cz = f.y + (h - 1) / 2
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const side = Math.sign((xOf(cell) - cx) * cos - (yOf(cell) - cz) * sin)
  return {
    x: cx + side * cos * lounge.seatX + sin * lounge.seatZ,
    z: cz - side * sin * lounge.seatX + cos * lounge.seatZ,
    rot: yaw + Math.PI,
  }
}

export function deskPose(f: Furniture) {
  const { w, h } = dimensions(f)
  const yaw = (-Math.PI * f.rotation) / 180
  return {
    x: f.x + (w - 1) / 2 + Math.sin(yaw) * station.chairZ,
    z: f.y + (h - 1) / 2 + Math.cos(yaw) * station.chairZ,
    rot: yaw + Math.PI,
  }
}

/** Ostatni krok obejmuje obrót pustego fotela do przejścia, zajęcie
 * miejsca i wspólny obrót do blatu. Przy wyjściu odtwarzamy go od końca. */
export function chairStep(g: Game, walk: Walk) {
  const map = grid(g)
  const arriving = map.chairs.has(walk.to)
  const cell = arriving ? walk.to : walk.from
  if (!map.chairs.has(cell)) return
  const item = map.seats.get(cell)!
  const f = g.furniture.find((f) => f.id === item)!
  const approach = arriving ? walk.from : walk.to
  const p = arriving ? walk.progress : 1 - walk.progress
  const yaw = (-facingAt(f, cell) * Math.PI) / 180
  const entry = walk.heading + (arriving ? Math.PI : 0)
  const delta = Math.atan2(Math.sin(entry - yaw), Math.cos(entry - yaw))
  const open = MathUtils.smoothstep(p, 0, 0.26)
  const close = MathUtils.smoothstep(p, 0.56, 0.92)
  const angle = delta * (open - close)
  const heading = yaw + delta * (1 - close) + (arriving ? Math.PI * (1 - open) : 0)
  // Fotel przy biurku wysuwamy na środek pola dostępu. Przy stole
  // konferencyjnym środek pola jest już osią obrotu.
  const parked = f.kind === "desk" ? 1.5 - station.chairZ : 0
  const pull = parked * (MathUtils.smoothstep(p, 0, 0.16) - MathUtils.smoothstep(p, 0.84, 1))
  const inset = parked - pull
  const slide = MathUtils.smoothstep(p, 0.14, 0.56)
  const fold = MathUtils.smoothstep(p, 0.21, 0.51)
  const settle = MathUtils.smoothstep(p, 0.85, 1)
  return {
    cell,
    angle,
    pull,
    heading,
    x: MathUtils.lerp(xOf(approach), xOf(cell) + Math.sin(yaw) * inset, slide),
    z: MathUtils.lerp(yOf(approach), yOf(cell) + Math.cos(yaw) * inset, slide),
    seated: 0.18 * fold + 0.82 * settle,
    raised: fold - settle,
  }
}

export type ChairStep = NonNullable<ReturnType<typeof chairStep>>
