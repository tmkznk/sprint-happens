import type { Furniture } from "../engine/types"
import { dimensions } from "../engine/grid"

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

export const conferenceTop = { width: 3.998, depth: 1.87 } as const

export function deskPose(f: Furniture) {
  const { w, h } = dimensions(f)
  const yaw = (-Math.PI * f.rotation) / 180
  return {
    x: f.x + (w - 1) / 2 + Math.sin(yaw) * station.chairZ,
    z: f.y + (h - 1) / 2 + Math.cos(yaw) * station.chairZ,
    rot: yaw + Math.PI,
  }
}
