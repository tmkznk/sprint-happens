import * as T from "three"
import { shape, TAU, type Shade } from "./kit"
import { hairFinish } from "./surfaces"

export type V3 = [number, number, number]
type Profile = [number, number, number?, number?, number?]
export function surface(vertices: number[], sides: number, rows: number, capped = false) {
  const idx: number[] = []
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      idx.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  if (capped) {
    // Płaskie, wypukłe końce profilu mają przeciwne zwroty normalnych.
    const last = (rows - 1) * sides
    for (let i = 1; i < sides - 1; i++) idx.push(0, i + 1, i, last, last + i, last + i + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Kolejne przekroje pozwalają formować niesymetryczne bryły bez ostrych krawędzi.
 * [wysokość, szerokość połówkowa, głębokość połówkowa, przesunięcie Z, przesunięcie X] */
export function loft(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  profile: Profile[],
  color: Shade,
  sides = 20,
  capped = false,
) {
  const points: number[] = []
  for (const [h, rx, rz = rx, offset = 0, shift = 0] of profile) {
    for (let j = 0; j < sides; j++) {
      const a = (TAU * j) / sides
      points.push(
        shift + Math.sin(a) * Math.max(0.00005, rx),
        h,
        offset + Math.cos(a) * Math.max(0.00005, rz),
      )
    }
  }
  return shape(parent, surface(points, sides, profile.length, capped), x, y, z, color)
}

/** Rurka o zmiennym promieniu. Układ przekroju przesuwa się wzdłuż krzywej. */
export function cord(
  parent: T.Object3D,
  path: V3[],
  radius: number | number[],
  color: Shade,
  steps = 10,
  sides = 7,
) {
  const curve = new T.CatmullRomCurve3(
    path.map((q) => new T.Vector3(...q)),
    false,
    "catmullrom",
    0.47,
  )
  const ps = curve.getPoints(steps)
  const u = new T.Vector3(),
    v = new T.Vector3(),
    t = new T.Vector3()
  const points: number[] = []
  const strands = typeof color === "object" && color.finish === hairFinish
  const flow: number[] = []
  for (let i = 0; i <= steps; i++) {
    t.subVectors(ps[Math.min(steps, i + 1)], ps[Math.max(0, i - 1)]).normalize()
    if (!i) u.set(0, Math.abs(t.y) < 0.96 ? 1 : 0, Math.abs(t.y) < 0.96 ? 0 : 1)
    v.crossVectors(t, u).normalize()
    u.crossVectors(v, t).normalize()
    let r
    if (typeof radius === "number") r = radius
    else {
      const k = (i / steps) * (radius.length - 1)
      const index = Math.min(radius.length - 2, Math.floor(k))
      r = Math.max(0.00005, T.MathUtils.lerp(radius[index], radius[index + 1], k - index))
    }
    for (let j = 0; j < sides; j++) {
      const a = (TAU * j) / sides,
        c = Math.cos(a) * r,
        s = Math.sin(a) * r
      if (strands) flow.push((0.49 * i) / steps + 0.4 * ps[0].x, 0.274 * Math.sin(a + 0.528) + ps[0].z)
      points.push(ps[i].x + u.x * c + v.x * s, ps[i].y + u.y * c + v.y * s, ps[i].z + u.z * c + v.z * s)
    }
  }
  const geometry = surface(points, sides, steps + 1)
  if (strands) geometry.setAttribute("detailUV", new T.Float32BufferAttribute(flow, 2))
  return shape(parent, geometry, 0, 0, 0, color)
}

/** Miękki szew po obwodzie prostokątnego elementu. */
export function piping(
  p: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  corner: number,
  r: number,
  c: Shade,
  horizontal = false,
) {
  const path: V3[] = []
  for (let k = 0; k < 4; k++) {
    const cx = (k === 0 || k === 3 ? 1 : -1) * (w / 2 - corner)
    const cy = (k <= 1 ? 1 : -1) * (h / 2 - corner)
    for (let j = 0; j <= 3; j++) {
      const a = ((k + j / 3) * Math.PI) / 2
      path.push([cx + corner * Math.cos(a), cy + corner * Math.sin(a), 0])
    }
  }
  const curve = new T.CatmullRomCurve3(
    path.map((a) => new T.Vector3(...a)),
    true,
  )
  const obj = shape(p, new T.TubeGeometry(curve, 48, r, 5, true), x, y, z, c)
  if (horizontal) obj.rotation.x = Math.PI / 2
  return obj
}
export function upright<T extends T.Object3D>(o: T) {
  o.userData.vertical = true
  return o
}
