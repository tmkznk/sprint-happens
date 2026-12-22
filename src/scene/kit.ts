import * as T from "three"
import { surfaceMaterial, type Shade, type Color } from "./surfaces"
export type { Shade } from "./surfaces"

export const ink = 0x203949,
  teal = 0x147e7e,
  navy = 0x243b52,
  gold = 0xffb629,
  cream = 0xfff1cc
export const wood = 0xdf9651,
  lightWood = 0xffc478,
  bark = 0x985e3e,
  silver = 0x9caebe,
  white = 0xfff9ed
export const TAU = Math.PI * 2
type Root = T.Object3D
const flat = surfaceMaterial()
const reusable = new WeakSet<T.Material>([flat])
const palette = new Map<Color, T.MeshLambertMaterial>()
const cube = new T.BoxGeometry()
const orb = new T.SphereGeometry(1, 16, 11)
const smallOrb = new T.SphereGeometry(1, 9, 6)
const largeOrb = new T.SphereGeometry(1, 24, 16)
const unitCylinder = new T.CylinderGeometry(1, 1, 1, 12)
const pebble = new T.SphereGeometry(1, 7, 5)

export function group(parent: Root, x = 0, y = 0, z = 0, turn = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.rotation.y = turn
  parent.add(g)
  return g
}
export function paint(color: Color) {
  if (!palette.has(color)) {
    const material = new T.MeshLambertMaterial({ color })
    reusable.add(material)
    palette.set(color, material)
  }
  return palette.get(color)!
}
export function shape(parent: Root, geo: T.BufferGeometry, x: number, y: number, z: number, color: Shade) {
  const m = new T.Mesh(geo, paint(typeof color === "object" ? color.tint : color))
  m.userData.finish = typeof color === "object" ? color.finish : 0
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  parent.add(m)
  return m
}
/** Indeksowany profil fazy daje płaskie powierzchnie i gładkie krawędzie. */
function fillet(w: number, h: number, d: number, r: number) {
  const seg = r > 0.067 ? 5 : 3
  const geo = new T.BoxGeometry(1, 1, 1, seg, seg, seg)
  const pos = geo.attributes.position,
    ns = geo.attributes.normal
  const sx = w * 0.5 - r,
    sy = h * 0.5 - r,
    sz = d * 0.5 - r
  const k = 1 / seg
  const n = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 2,
      y = pos.getY(i) * 2,
      z = pos.getZ(i) * 2
    const a = Math.sign(x),
      b = Math.sign(y),
      c = Math.sign(z)
    n.set(x - a * k, y - b * k, z - c * k).normalize()
    ns.setXYZ(i, n.x, n.y, n.z)
    pos.setXYZ(i, a * sx + n.x * r, b * sy + n.y * r, c * sz + n.z * r)
  }
  return geo
}
/** Rzut płaskich detali materiału na lokalną płaszczyznę XZ. */
export function planUV(geometry: T.BufferGeometry, width: number, depth: number, x = 0, z = 0) {
  const pos = geometry.attributes.position
  const coordinates = new T.BufferAttribute(new Float32Array(pos.count * 2), 2)
  for (let i = 0; i < pos.count; i++)
    coordinates.setXY(i, (x + pos.getX(i)) / width + 0.5, (z + pos.getZ(i)) / depth + 0.5)
  geometry.setAttribute("detailUV", coordinates)
}

export function box(
  p: Root,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: Shade,
  r = 0,
) {
  const b = shape(p, r ? fillet(w, h, d, Math.min(r, w / 2, h / 2, d / 2)) : cube, x, y, z, c)
  if (!r) b.scale.set(w, h, d)
  return b
}
export function oval(
  p: Root,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: Shade,
  faceted = false,
) {
  const extent = Math.max(w, h, d)
  const m = shape(
    p,
    faceted ? pebble : extent < 0.089 ? smallOrb : extent > 0.29 ? largeOrb : orb,
    x,
    y,
    z,
    c,
  )
  m.scale.set(w, h, d)
  return m
}
export function cylinder(
  p: Root,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  c: Shade,
  base = r,
  segments = 12,
) {
  const common = r === base && segments === 12
  const mesh = shape(p, common ? unitCylinder : new T.CylinderGeometry(r, base, h, segments), x, y, z, c)
  if (common) mesh.scale.set(r, h, r)
  return mesh
}
export function bar(
  p: Root,
  from: [number, number, number],
  to: [number, number, number],
  r: number,
  c: Shade,
) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to)
  const center = a.clone().lerp(b, 0.5)
  const rod = cylinder(p, center.x, center.y, center.z, r, a.distanceTo(b), c)
  rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize())
  return rod
}
export function ring(p: Root, x: number, y: number, z: number, r: number, t: number, c: Shade) {
  return shape(p, new T.TorusGeometry(r, t, 6, 24), x, y, z, c)
}

export function texture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext("2d")!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function panel(
  p: Root,
  tex: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  horizontal = false,
  lit = false,
) {
  const params = { map: tex, transparent: true, side: T.DoubleSide, depthWrite: false }
  const mat = lit ? surfaceMaterial(tex) : new T.MeshBasicMaterial(params)
  if (lit) {
    mat.transparent = true
    mat.depthWrite = false
    mat.side = T.DoubleSide
  }
  // Pojedyncza płaszczyzna nie przesłania samej siebie.
  mat.forceSinglePass = true
  const obj = new T.Mesh(new T.PlaneGeometry(w, h), mat)
  obj.position.set(x, y, z)
  obj.receiveShadow = lit
  if (horizontal) obj.rotation.x = -Math.PI / 2
  p.add(obj)
  return obj
}

let ovalShade: T.CanvasTexture | undefined
export function shadow(p: Root, x: number, z: number, w: number, d: number, opacity = 0.39, y = 0.018) {
  ovalShade ??= texture(96, 96, (c) => {
    const f = c.createRadialGradient(48, 48, 3, 48, 48, 48)
    f.addColorStop(0, "#352134")
    f.addColorStop(0.42, "rgba(49,31,42,.75)")
    f.addColorStop(1, "rgba(57,36,43,0)")
    c.fillStyle = f
    c.fillRect(0, 0, 96, 96)
  })
  const o = panel(p, ovalShade, x, y, z, w, d, true)
  o.material.opacity = opacity
  return o
}

// Każdy nieruchomy model scalamy w geometrię ze wspólnym materiałem i kolorem
// przypisanym do wierzchołków. Etykiety i cienie kontaktowe pozostają oddzielne.
export function bake(root: T.Group, cast = true) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const geo = new T.BufferGeometry()
  const items: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>[] = []
  let count = 0,
    length = 0
  root.traverse((obj) => {
    if (
      obj instanceof T.Mesh &&
      obj.material instanceof T.MeshLambertMaterial &&
      !obj.material.map &&
      !obj.material.transparent &&
      !obj.material.vertexColors
    ) {
      items.push(obj as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>)
      count += obj.geometry.attributes.position.count
      length += obj.geometry.index?.count ?? obj.geometry.attributes.position.count
    }
  })
  if (!items.length) return root
  const positions = new Float32Array(count * 3),
    normals = new Float32Array(count * 3),
    colors = new Float32Array(count * 3),
    surfaces = new Float32Array(count * 3)
  const indices = count > 65535 ? new Uint32Array(length) : new Uint16Array(length)
  const mat = new T.Matrix4(),
    normal = new T.Matrix3(),
    v = new T.Vector3()
  let offset = 0,
    index = 0
  for (const item of items) {
    mat.multiplyMatrices(inverse, item.matrixWorld)
    normal.getNormalMatrix(mat)
    const shape = item.geometry
    const { position, normal: ns } = shape.attributes,
      c = item.material.color
    for (let i = 0; i < position.count; i++) {
      const n = (offset + i) * 3
      v.fromBufferAttribute(position, i).applyMatrix4(mat).toArray(positions, n)
      v.fromBufferAttribute(ns, i).applyNormalMatrix(normal).toArray(normals, n)
      c.toArray(colors, n)
      const tint = shape.attributes.color
      if (tint) {
        colors[n] *= tint.getX(i)
        colors[n + 1] *= tint.getY(i)
        colors[n + 2] *= tint.getZ(i)
      }
      const surf = item.userData.finish
      surfaces[n + 2] = surf ?? 0
      const custom = shape.attributes.detailUV
      if (custom) {
        surfaces[n] = custom.getX(i)
        surfaces[n + 1] = custom.getY(i)
      } else if (surf) {
        const px = position.getX(i) * item.scale.x,
          py = position.getY(i) * item.scale.y,
          pz = position.getZ(i) * item.scale.z
        surfaces[n] = px + 0.31 * pz + 0.077 * item.position.x
        surfaces[n + 1] = py + pz + 0.193 * item.position.z
        if (surf === 1 && item.userData.vertical) {
          surfaces[n] = py + 0.077 * item.position.y
          surfaces[n + 1] = px + pz
        }
      }
    }
    const idx = shape.index
    const reflected = mat.determinant() < 0
    for (let i = 0; i < (idx?.count ?? position.count); i++) {
      const j = reflected && i % 3 !== 0 ? i + (i % 3 === 1 ? 1 : -1) : i
      indices[index++] = offset + (idx ? idx.getX(j) : j)
    }
    offset += position.count
    item.removeFromParent()
  }
  for (const child of [...root.children]) prune(child)
  geo.setAttribute("position", new T.BufferAttribute(positions, 3))
  geo.setAttribute("normal", new T.BufferAttribute(normals, 3))
  geo.setAttribute("color", new T.BufferAttribute(colors, 3))
  geo.setAttribute("surface", new T.BufferAttribute(surfaces, 3))
  geo.setIndex(new T.BufferAttribute(indices, 1))
  const result = new T.Mesh(geo, flat)
  result.castShadow = cast
  result.receiveShadow = true
  root.add(result)
  return root
}
function prune(o: Root) {
  for (const child of [...o.children]) prune(child)
  if (o instanceof T.Group && o.children.length === 0) o.removeFromParent()
}
let mist: T.CanvasTexture | undefined
export function vapor(p: Root) {
  mist ??= texture(48, 48, (c) => {
    const gradient = c.createRadialGradient(24, 24, 0, 24, 24, 24)
    gradient.addColorStop(0, "#fff9eb")
    gradient.addColorStop(0.52, "rgba(255,249,235,.45)")
    gradient.addColorStop(1, "rgba(255,249,235,0)")
    c.fillStyle = gradient
    c.fillRect(0, 0, 48, 48)
  })
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: mist, transparent: true, depthWrite: false }))
  p.add(sprite)
  return sprite
}
const sharedGeometries = new Set<T.BufferGeometry>([cube, orb, smallOrb, largeOrb, unitCylinder, pebble])
export function disposeObject(o: Root) {
  o.removeFromParent()
  const disposed = new Set<T.BufferGeometry | T.Texture | T.Material>()
  function release(resource: T.BufferGeometry | T.Texture | T.Material) {
    if (!disposed.has(resource)) {
      resource.dispose()
      disposed.add(resource)
    }
  }
  o.traverse((child) => {
    if (child instanceof T.InstancedMesh) child.dispose()
    if (child instanceof T.Mesh || child instanceof T.LineSegments || child instanceof T.Sprite) {
      if (!(child instanceof T.Sprite) && !sharedGeometries.has(child.geometry)) release(child.geometry)
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      for (const m of materials) {
        if (reusable.has(m)) continue
        if (m.map && m.map !== ovalShade && m.map !== mist) release(m.map)
        release(m)
      }
    }
  })
}

// Wzory dekoracyjne wynikają ze współrzędnych, bez korzystania z generatora symulacji.
export const pattern = (x: number, z: number) => Math.abs(Math.sin(7.23 * x + 21.33 * z) * 4213) % 1
