import * as T from "three"

// Środek pola ma współrzędne całkowite. Zostawiamy luz między
// niezależnymi bryłami nawet wtedy, gdy stoją na sąsiednich polach.
export const halfCell = 0.48
// W gotowych biurach również parapety i półki muszą się zmieścić w połowie pola.
export const wallScale = halfCell / 0.66

/** Pomiar w układzie rodzica, przed dołączeniem części do sceny.
 * Uwzględnia obroty i zaokrąglenia. Wywoływany tylko podczas budowy modelu. */
export function boundsOf(part: T.Object3D) {
  return new T.Box3().setFromObject(part, true)
}

/** Dopasuj zasięg pędów do wolnego miejsca, zachowując położenie
 * łodyg względem doniczki i naturalną wysokość rośliny. */
export function limitSpread(leaves: T.Group, x: number, z: number) {
  const { min, max } = boundsOf(leaves)
  leaves.scale.x *= Math.min(1, x / Math.max(-min.x, max.x))
  leaves.scale.z *= Math.min(1, z / Math.max(-min.z, max.z))
}
