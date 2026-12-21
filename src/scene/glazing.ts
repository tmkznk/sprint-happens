import * as T from "three"
import { surfaceMaterial } from "./surfaces"

// Stała warstwa na każdą stronę budynku. Przynależność obiektu i jego
// cień są niezależne od pozycji kamery. Kolejność na ekranie jest zmienna.
export const wallLayers = [1, 2, 3, 4] as const

/** Przednia elewacja jest całkowicie przezroczysta już na osi kamery.
 * Przejście odbywa się po stronie tła. Mała tolerancja obsługuje sin(π). */
export function wallOpacity(facing: number, pitch: number) {
  const away = T.MathUtils.smoothstep(facing, 1e-6, 0.32)
  const top = T.MathUtils.smoothstep(pitch, 1.316, Math.PI / 2)
  return away * (1 - top)
}

export type WallStack = { layer: number; facing: number; opacity: number }[]

export function elevations(north: T.Group, west: T.Group, south: T.Group, east: T.Group) {
  const sides: WallStack = [north, west, south, east].map((group, i) => {
    const layer = wallLayers[i]
    group.traverse((o) => o.layers.set(layer))
    return { layer, facing: 0, opacity: 1 }
  })
  const order = [...sides]
  return (angle: number, pitch: number) => {
    const x = Math.sin(angle),
      z = Math.cos(angle)
    sides[0].facing = z
    sides[1].facing = x
    sides[2].facing = -z
    sides[3].facing = -x
    for (const side of sides) side.opacity = wallOpacity(side.facing, pitch)
    return order.sort((a, b) => b.facing - a.facing)
  }
}

/** Przeszklone ścianki i drzwi wewnętrzne zachowują wysokość oraz położenie zawiasów. */
export function divider(group: T.Group) {
  const frame = surfaceMaterial()
  frame.transparent = true
  const windows = new Map<T.Material, number>()
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (o.material.vertexColors) o.material = frame
    else windows.set(o.material, o.material.opacity)
  })
  return (amount: number) => {
    frame.opacity = amount
    frame.depthWrite = amount === 1
    for (const [m, alpha] of windows) m.opacity = amount * alpha
  }
}
