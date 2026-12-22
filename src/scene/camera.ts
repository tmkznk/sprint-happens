import * as T from "three"
import { offices } from "../data/balance"
import type { Level } from "../engine/level"
import type { Chapter } from "../engine/types"

const rad = Math.PI / 180
export interface ScreenPoint {
  x: number
  y: number
}

export interface Frame {
  point: T.Vector3
  zoom: number
  azimuth: number
  pitch: number
}

export const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

/** Rzut ortograficzny jest wspólny dla rysowania, wyboru pól i etykiet.
 * Panorama obraca się wokół miejsca pod środkiem kadru, także po przesunięciu. */
export class OfficeCamera {
  readonly view = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 180)
  readonly ray = new T.Raycaster()
  cutaway: T.Plane[] | null = null
  private pan = { x: 0, y: 0 }
  private target: T.Vector3
  private pivotHeight = 1
  private autoFrame = true
  private readonly initialPitch: number
  private beforeTop: null | { a: number; p: number } = null
  azimuth = Math.PI / 4
  pitch: number
  zoom = 1
  width = 1
  height = 1
  scale = 1
  // Wymiary płótna i początek wolnego kadru w pikselach CSS.
  // Współrzędne gestów, etykiet i środka obrotu pozostają lokalne dla kadru.
  viewport = { width: 1, height: 1, x: 0, y: 0 }
  constructor(
    readonly chapter: Chapter,
    readonly level?: Level,
  ) {
    const [w, d] = level ? [level.width, level.depth] : offices[chapter].size
    this.initialPitch = this.pitch = (chapter ? 37 : 34.8) * rad
    this.target = new T.Vector3(
      (w - 1) / 2 - (chapter ? 1.065 : 0),
      chapter ? 0.77 : 0.97,
      (d - 1) / 2 + (chapter ? 1.08 : 0.04),
    )
    if (level) this.target.set((w - 1) / 2, 1.22, (d - 1) / 2)
    this.updatePose()
  }
  private updatePose() {
    const a = this.azimuth,
      p = this.pitch,
      radius = 65 * Math.cos(p)
    this.view.position.set(Math.sin(a) * radius, 65 * Math.sin(p), Math.cos(a) * radius).add(this.target)
    // Także przy pionowym rzucie ściany mają jednoznaczny kierunek.
    this.view.up.set(-Math.sin(a) * Math.sin(p), Math.cos(p), -Math.cos(a) * Math.sin(p))
    this.view.lookAt(this.target)
    this.view.updateMatrixWorld()
  }
  size(w: number, h: number, viewport = { width: w, height: h, x: 0, y: 0 }) {
    // Po obróceniu telefonu dobierz ujęcie dla nowej orientacji, o ile gracz
    // nie ustawił wcześniej własnego kadru.
    const reflow =
      this.width === 1 || viewport.width !== this.viewport.width || viewport.height !== this.viewport.height
    if (!this.level && this.autoFrame && reflow && w > 1 && h > 1) {
      this.zoom = 1
      if (viewport.width < 540 && h > w * 0.85) this.zoom = [1.37, 1.106, 1.1][this.chapter]
      else if (viewport.height > h) this.zoom = this.chapter ? 1.075 : 1.05
    }
    if (this.width > 1 && this.height > 1) {
      const factor = this.fit(w, h) / this.fit(this.width, this.height)
      this.pan.x *= factor
      this.pan.y *= factor
    }
    this.width = Math.max(w, 1)
    this.height = Math.max(h, 1)
    this.viewport = viewport
    // Rozszerzenie bryły widzenia o marginesy pod interfejsem nie zmienia skali
    // ani punktu, w który patrzy gracz po otwarciu np. panelu rekrutacji.
    this.view.setViewOffset(
      this.width,
      this.height,
      -viewport.x,
      -viewport.y,
      viewport.width,
      viewport.height,
    )
    this.apply()
  }
  reset() {
    this.autoFrame = false
    this.pan = { x: 0, y: 0 }
    this.beforeTop = null
    this.zoom = 1
    this.pivotHeight = 1
    this.azimuth = Math.PI / 4
    this.pitch = this.initialPitch
    this.updatePose()
    this.apply()
  }
  orient(a: number, p: number, center: ScreenPoint = { x: this.width / 2, y: this.height / 2 }) {
    if (!Number.isFinite(a + p)) return
    const pivot = this.mapped(center, this.pivotHeight)
    this.azimuth = wrapAngle(a)
    this.pitch = T.MathUtils.clamp(p, 17 * rad, Math.PI / 2)
    this.updatePose()
    this.apply()
    const after = this.project(pivot)
    this.shift(center.x - after.x, center.y - after.y)
  }
  get overhead() {
    return this.pitch >= Math.PI / 2 - 1e-6
  }
  toggleTop() {
    const scale = this.scale
    if (this.overhead) {
      this.orient(this.beforeTop?.a ?? Math.PI / 4, this.beforeTop?.p ?? this.initialPitch)
      this.beforeTop = null
    } else {
      this.beforeTop = { a: this.azimuth, p: this.pitch }
      this.orient(0, Math.PI / 2)
    }
    // Pole siatki zachowuje rozmiar, również w trakcie przesuwania mebla.
    this.magnify(scale / this.scale)
  }
  orbit(yaw: number, tilt: number, center?: ScreenPoint) {
    this.orient(this.azimuth + yaw, this.pitch + tilt, center)
  }
  capture(): Frame {
    return {
      point: this.mapped({ x: this.width / 2, y: this.height / 2 }, this.pivotHeight),
      zoom: this.zoom,
      azimuth: this.azimuth,
      pitch: this.pitch,
    }
  }
  compose(frame: Frame) {
    this.pivotHeight = frame.point.y
    this.pan = { x: 0, y: 0 }
    this.azimuth = wrapAngle(frame.azimuth)
    this.pitch = T.MathUtils.clamp(frame.pitch, 17 * rad, Math.PI / 2)
    this.zoom = T.MathUtils.clamp(frame.zoom, 0.65, this.chapter ? 8.5 : 4.8)
    this.updatePose()
    this.apply()
    const pos = this.project(frame.point)
    this.shift(this.width / 2 - pos.x, this.height / 2 - pos.y)
  }
  // Zachowaj najkrótszy łuk również przy przekraczaniu południka 180°.
  portrait(from: Frame, point: T.Vector3, targetYaw: number, portion: number) {
    const t = T.MathUtils.smoothstep(portion, 0, 1)
    const pitch = T.MathUtils.lerp(from.pitch, 29 * rad, t)
    const size = Math.min(this.height / 4.28, this.width / 4.62)
    const zoom = Math.max(from.zoom, size / this.fit(this.width, this.height, pitch))
    this.compose({
      point: from.point.clone().lerp(point, t),
      azimuth: from.azimuth + wrapAngle(targetYaw - from.azimuth) * t,
      pitch,
      zoom: from.zoom * Math.pow(zoom / from.zoom, t),
    })
  }
  shift(dx: number, dy: number) {
    this.autoFrame = false
    this.pan.x += dx
    this.pan.y += dy
    this.apply()
  }
  magnify(factor: number, around?: ScreenPoint) {
    if (!Number.isFinite(factor) || factor <= 0) return
    this.autoFrame = false
    const before = this.zoom
    this.zoom = T.MathUtils.clamp(before * factor, 0.65, this.chapter ? 8.5 : 4.8)
    const delta = this.zoom / before
    const x = (around?.x ?? this.width / 2) - this.width / 2
    const y = (around?.y ?? this.height / 2) - this.height / 2
    this.pan.x = x + (this.pan.x - x) * delta
    this.pan.y = y + (this.pan.y - y) * delta
    this.apply()
  }
  focus(x: number, y: number, z: number, scale: number) {
    if (this.scale < scale) this.magnify(scale / this.scale)
    this.pivotHeight = y
    const pos = this.project(new T.Vector3(x, y, z))
    this.shift(this.width / 2 - pos.x, this.height / 2 - pos.y)
  }
  private fit(w: number, h: number, pitch = this.pitch) {
    if (this.level) {
      const span = Math.hypot(this.level.width, this.level.depth) + 2.8
      return Math.max(0.001, Math.min(w / span, h / (span * Math.sin(pitch) + 4.8 * Math.cos(pitch) + 0.8)))
    }
    const W = [12.66, 29.45, 34.8][this.chapter]
    const H = [10.03, 19.95, 23.4][this.chapter]
    const rise = Math.max(0, Math.sin(pitch) - Math.sin(this.initialPitch))
    return Math.max(0.001, Math.min(w / W, h / (H + W * rise * 0.85)))
  }
  private apply() {
    const a = this.view,
      w = this.width,
      h = this.height
    this.scale = this.fit(w, h) * this.zoom
    const reach =
      (this.level
        ? Math.hypot(this.level.width, this.level.depth) / 2 + 2.6
        : [6.32, 13.4, 16.3][this.chapter]) * this.scale
    const maxX = Math.max(w * 0.22, reach - w * 0.155)
    const maxY = Math.max(h * 0.18, reach * Math.sin(this.pitch) + this.scale * 1.6 - h * 0.136)
    const x = (this.pan.x = T.MathUtils.clamp(this.pan.x, -maxX, maxX))
    const y = (this.pan.y = T.MathUtils.clamp(this.pan.y, -maxY, maxY))
    a.left = (-w / 2 - x) / this.scale
    a.right = (w / 2 - x) / this.scale
    a.top = (h / 2 + y) / this.scale
    a.bottom = (-h / 2 + y) / this.scale
    a.updateProjectionMatrix()
  }
  // Przekrój dotyczy tylko ścian działowych w widoku gracza. Zwykła
  // płaszczyzna near przecięłaby też pracownika w drodze do umywalki.
  reveal(mirror: T.Object3D | null) {
    if (!mirror || this.overhead) {
      this.cutaway = null
      return
    }
    const [plane] = (this.cutaway ??= [new T.Plane()])
    const center = mirror.getWorldPosition(new T.Vector3())
    // Pionowy przekrój zachowuje całą wysokość widocznych odcinków.
    const forward = this.view.getWorldDirection(plane.normal)
    forward.y = 0
    plane.setFromNormalAndCoplanarPoint(forward.normalize(), center)
    plane.constant += 2.1
  }
  project(world: T.Vector3) {
    const p = world.clone().project(this.view)
    const { width, height, x, y } = this.viewport
    return { x: ((1 + p.x) * width) / 2 - x, y: ((1 - p.y) * height) / 2 - y }
  }
  private mapped({ x, y }: ScreenPoint, level: number) {
    const v = this.viewport
    this.ray.setFromCamera(
      new T.Vector2(((x + v.x) * 2) / v.width - 1, 1 - ((y + v.y) * 2) / v.height),
      this.view,
    )
    return this.ray.ray.at((level - this.ray.ray.origin.y) / this.ray.ray.direction.y, new T.Vector3())
  }
  cast({ x, y }: ScreenPoint) {
    return this.mapped({ x, y }, 0)
  }
}
