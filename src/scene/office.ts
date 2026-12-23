import * as T from "three"
import { personFor } from "../engine/profile"
import { B, offices } from "../data/balance"
import { DAY } from "../engine/util"
import type { Bathroom } from "../engine/bathrooms"
import { waitingCells } from "../engine/toilet"
import { at, dimensions, footprint, grid, placed, placementError, seats, xOf, yOf } from "../engine/grid"
import type { Game, Placement, Chapter, Furniture, Cell } from "../engine/types"
import { controls, freeSlot, overlaps } from "./pins"
import { Finish } from "./finish"
import { mirrorAt, type Mirror } from "./mirror"
import { departure, exitLayer, type WallStack } from "./glazing"
import { OfficeCamera, type ScreenPoint, type Frame, wrapAngle } from "./camera"
import { character } from "./character"
import { gestures } from "./gestures"
import { disposeObject } from "./kit"
import { rendererFor, resolution, illuminate, daylight } from "./lights"
import { updateDisplay } from "./display"
import { taskLighting } from "./practicals"
import { model, alignModel, updateChairs } from "./props"
import type { ChairStep } from "./seat"
import { buildLocation, type Location } from "./rooms"
import { buildLevel } from "./level"
import { updateDoors } from "./doors"

export type Hit =
  | { person: number }
  | { item: number }
  | { cell: number }
  | { board: true }
  | { bathroom: Bathroom }
  | { mirror: Mirror }
  | null
export interface FrameInfo {
  game: Game
  fraction: number
  time: number
  playing: boolean
}
export interface SceneUI {
  title?: "still" | "moving"
  showFacades?: boolean
  autoRevealMirrors?: boolean
  photo?: boolean
  orbit?: boolean
  overheadChanged?: (on: boolean) => void
  floor: Cell | null
  selected: number | null
  item: number | null
  placement: Placement | null
  tap: (hit: Hit) => void
  setPosition: (x: number, y: number) => void
}
type Doll = ReturnType<typeof character>
const flat = new T.PlaneGeometry(1, 1)
function marker(p: T.Group, x: number, z: number, color: number, opacity: number, size = 0.954, h = 0.042) {
  const plane = new T.Mesh(
    flat,
    new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }),
  )
  plane.rotation.x = -Math.PI / 2
  plane.position.set(x, h, z)
  plane.scale.set(size, size, 1)
  p.add(plane)
}
function gridLayer(g: Game) {
  const mesh = new T.Group()
  const map = grid(g)
  const lines: number[] = []
  for (const c of map.floor) {
    const x = xOf(c),
      z = yOf(c)
    lines.push(
      x - 0.5,
      0.022,
      z - 0.5,
      x + 0.5,
      0.022,
      z - 0.5,
      x - 0.5,
      0.022,
      z - 0.5,
      x - 0.5,
      0.022,
      z + 0.5,
    )
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute("position", new T.Float32BufferAttribute(lines, 3))
  const line = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ color: 0x735737, transparent: true, opacity: 0.409 }),
  )
  mesh.add(line)
  return mesh
}

export class Office {
  private scene = new T.Scene()
  private garageStill?: string
  private view: OfficeCamera
  private renderer: T.WebGLRenderer
  private finish: Finish
  private key: T.DirectionalLight
  private room: Location
  private walls: WallStack = []
  private departure = departure()
  private mosaics: T.Vector3[] = []
  private actors = new Map<number, Doll>()
  private turns = new Map<Cell, ChairStep>()
  private items = new Map<number, { model: T.Group; source: Furniture }>()
  private stop: () => void
  private observer: ResizeObserver
  private frame: HTMLElement | null
  private shadow = ""
  private dirty = true
  private last = 0
  private titleTime = 0
  private motionUntil = 0
  private closedAt = 0
  private current: Game | null = null
  private currentUI: SceneUI | null = null
  private grid: T.Group | null = null
  private ghost: T.Group | null = null
  private cue = new T.Group()
  private offset = { x: 0, z: 0 }
  private topDown = false
  private frameId = 0
  private tracking: number | null = null
  private inspecting: Mirror | null = null
  private automatic = false
  private previous: Frame | null = null
  private wide: null | {
    original: Frame
    tracking: number | null
    inspecting: Mirror | null
    automatic: boolean
    previous: Frame | null
  } = null
  private portrait: { from: Frame; yaw: number; start: number } | null = null
  private reduced = matchMedia("(prefers-reduced-motion: reduce)")
  private onChange = () => {
    this.dirty = true
  }
  constructor(
    private canvas: HTMLCanvasElement,
    chapter: Chapter,
    private read: () => FrameInfo,
    private ui: () => SceneUI,
  ) {
    const { level } = read().game
    this.view = new OfficeCamera(chapter, level)
    this.renderer = rendererFor(canvas)
    this.room = level ? buildLevel(level) : buildLocation(chapter)
    this.finish = new Finish(this.renderer, this.room.mirrors)
    this.scene.add(this.room.root, this.cue)
    this.key = illuminate(this.scene, chapter, level)
    this.stop = ui().title
      ? () => {}
      : gestures(canvas, this.view, {
          change: this.adjust,
          orbitMode: () => !!this.ui().orbit,
          reset: () => this.reset(),
          tap: this.tap,
          startMove: this.startMove,
          move: this.move,
        })
    this.observer = new ResizeObserver(this.resize)
    this.frame = canvas.closest(".world")
    this.observer.observe(canvas)
    if (this.frame) this.observer.observe(this.frame)
    this.resize()
    if (ui().title) this.view.reset()
    this.update(0)
  }
  invalidate() {
    // Po zmianie panelu sam początek kadru może się przesunąć bez zmiany rozmiaru.
    if (this.frame) this.resize()
    this.onChange()
  }
  /** Ujęcie do prologu i karty misji. Druga kamera korzysta z gotowej sceny
   * i nie zmienia kadru gracza ani jego pozycji w symulacji. */
  garagePicture() {
    if (this.garageStill || this.current?.chapter !== 0) return this.garageStill
    const camera = new OfficeCamera(0)
    camera.size(840, 480)
    camera.orient(T.MathUtils.degToRad(125), T.MathUtils.degToRad(20))
    camera.focus(2, 1.24, 1.94, 220)
    const ratio = this.renderer.getPixelRatio()
    const { width, height } = this.view.viewport
    try {
      this.renderer.setDrawingBufferSize(camera.width, camera.height, 1)
      const walls = this.room.updateView(camera.azimuth, camera.pitch)
      this.finish.render(this.scene, camera, walls, true)
      try {
        this.garageStill = this.canvas.toDataURL("image/jpeg", 0.94)
      } catch {
        // Jeśli przeglądarka blokuje odczyt płótna, zachowujemy ilustrację rozdziału.
        return
      }
      return this.garageStill
    } finally {
      this.renderer.setDrawingBufferSize(width, height, ratio)
      this.dirty = true
      this.draw(performance.now())
    }
  }
  dispose() {
    window.cancelAnimationFrame(this.frameId)
    this.stop()
    this.observer.disconnect()
    this.key.shadow.dispose()
    this.departure.dispose()
    disposeObject(this.scene)
    this.finish.dispose()
    this.renderer.dispose()
  }
  private resize = () => {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    if (!w || !h) return
    const box = this.frame?.getBoundingClientRect()
    const canvas = this.canvas.getBoundingClientRect()
    const x = box ? box.left - canvas.left : 0
    const y = box ? box.top - canvas.top : 0
    const width = Math.max(1, box?.width ?? w)
    const height = Math.max(1, box?.height ?? h)
    const prev = this.view.viewport
    const dpr = resolution(w, h, window.devicePixelRatio, navigator.maxTouchPoints > 0)
    const bufferChanged = w !== prev.width || h !== prev.height || this.renderer.getPixelRatio() !== dpr
    if (
      !bufferChanged &&
      x === prev.x &&
      y === prev.y &&
      width === this.view.width &&
      height === this.view.height
    )
      return
    this.view.size(width, height, { x, y, width: w, height: h })
    if (bufferChanged) this.renderer.setDrawingBufferSize(w, h, dpr)
    this.dirty = true
    if (this.current) this.draw(performance.now())
  }
  private manual = () => {
    this.tracking = null
    this.inspecting = null
    this.automatic = false
    this.previous = null
    this.portrait = null
    this.dirty = true
  }
  private mirrorInFrame(mirror: Mirror, span: number) {
    const { width, height, scale } = this.view
    if (scale * span < Math.min(width, height)) return false
    const { x, y } = this.view.project(mirror.getWorldPosition(new T.Vector3()))
    if (x < 0 || x > width || y < 0 || y > height) return false
    const normal = mirror.getWorldDirection(new T.Vector3())
    return normal.dot(this.view.view.getWorldDirection(new T.Vector3())) < -0.001
  }
  private adjust = () => {
    if (this.inspecting && this.mirrorInFrame(this.inspecting, 5)) {
      this.dirty = true
      return
    }
    this.manual()
  }
  // Podgląd ma własny kadr. Zamknięcie go nie kasuje ręcznego ujęcia z gry.
  panorama(on: boolean) {
    if (on === !!this.wide) return
    if (on) {
      this.wide = {
        original: this.view.capture(),
        tracking: this.tracking,
        inspecting: this.inspecting,
        automatic: this.automatic,
        previous: this.previous,
      }
      if (!this.inspecting) this.manual()
      this.resize()
      const wanted = Math.min(1.87, (this.view.height / this.view.width) * 0.962)
      if (this.view.zoom < wanted) this.view.magnify(wanted / this.view.zoom)
    } else if (this.wide) {
      const backup = this.wide
      this.wide = null
      this.manual()
      this.resize()
      this.view.compose(backup.original)
      this.tracking = backup.tracking
      this.inspecting = backup.inspecting
      this.automatic = backup.automatic
      this.previous = backup.previous
    }
    this.invalidate()
  }
  zoom(factor: number) {
    this.view.magnify(factor)
    this.adjust()
  }
  toggleTop() {
    this.view.toggleTop()
    this.manual()
  }
  reset() {
    this.view.reset()
    this.manual()
  }
  release() {
    if (!this.automatic) return
    if (this.previous) this.view.compose(this.previous)
    else this.view.reset()
    this.manual()
  }
  focus(id: number) {
    this.inspecting = null
    this.tracking = id
    this.automatic = true
    const actor = this.actors.get(id)?.root
    const from = this.view.capture()
    this.previous ??= from
    const facing = actor?.rotation.y ?? from.azimuth
    const difference = wrapAngle(from.azimuth - facing)
    // Kierunek obserwacji zmienia jedynie kamera. Ciało jest wyrównane do mebla.
    const yaw =
      actor?.visible && Math.abs(difference) > 1.24 ? facing + Math.sign(difference) * 1.018 : from.azimuth
    this.portrait = { from, yaw, start: performance.now() }
    this.dirty = true
  }
  showItem(f: Pick<Furniture, "x" | "y" | "kind" | "rotation">) {
    this.inspecting = null
    this.tracking = null
    this.portrait = null
    this.previous ??= this.view.capture()
    this.automatic = true
    const { w, h } = dimensions(f)
    this.view.focus(
      f.x + (w - 1) / 2,
      0.75,
      f.y + (h - 1) / 2,
      Math.min(this.view.height / 4.8, this.view.width / (f.kind === "table" ? 5.85 : 5)),
    )
    this.dirty = true
  }
  showMirror(mirror: Mirror) {
    if (this.inspecting === mirror) return this.release()
    this.previous ??= this.view.capture()
    this.automatic = true
    this.tracking = null
    this.portrait = null
    this.inspecting = mirror
    const n = mirror.getWorldDirection(new T.Vector3())
    const target = mirror.getWorldPosition(new T.Vector3())
    const left = at(Math.round(target.x + n.x - n.z), Math.round(target.z + n.z + n.x))
    const side = grid(this.read().game).floor.has(left) ? -1 : 1
    // Znajdź ujęcie znad ramienia, w którym głowa nie zasłania odbicia.
    target.addScaledVector(n, 0.42)
    this.view.orient(Math.atan2(n.x, n.z) + side * 0.375, 0.69)
    const scale = Math.min(this.view.height / 3.23, this.view.width / 3.52)
    if (this.view.scale > scale) this.view.magnify(scale / this.view.scale)
    this.view.focus(target.x, 1.3, target.z, scale)
    this.dirty = true
  }
  showBathroom(room: Bathroom) {
    const { door, outside, toilet, sink = toilet } = room
    this.manual()
    // Patrzymy od strony korytarza, także gdy wejście jest w pionowej ścianie.
    const yaw = Math.atan2(xOf(outside) - xOf(door), yOf(outside) - yOf(door))
    // Patrz ponad nadprożem także wtedy, gdy toaleta stoi na środku pokoju.
    this.view.orient(yaw + 0.22, 1.065)
    const line = waitingCells(grid(this.read().game)).get(room) ?? []
    const frame = (a: number, b: number, coordinate: (c: Cell) => number) => {
      const center = (a + b + 2 * coordinate(door) + coordinate(outside)) / 5
      if (this.view.width >= 540 || !line.length) return center
      const side = coordinate(line[Math.min(2, line.length - 1)]) - coordinate(outside)
      return center + side * 0.24
    }
    const x = frame(toilet.x, sink.x, xOf)
    const z = frame(toilet.y, sink.y, yOf)
    const depth = Math.max(
      6,
      Math.hypot(toilet.x - xOf(outside), toilet.y - yOf(outside)),
      Math.hypot(sink.x - xOf(outside), sink.y - yOf(outside)),
    )
    this.view.focus(x, 0.98, z, Math.min(this.view.height / (depth + 2.35), this.view.width / (depth + 2.9)))
    this.dirty = true
  }
  private place(point: ScreenPoint, drag = false) {
    const p = this.ui().placement!
    const { w, h } = dimensions(p)
    const pos = this.view.cast(point)
    const x = Math.round(pos.x - (drag ? this.offset.x : (w - 1) / 2))
    const y = Math.round(pos.z - (drag ? this.offset.z : (h - 1) / 2))
    this.ui().setPosition(x, y)
  }
  private startMove = (point: ScreenPoint) => {
    const p = this.ui().placement
    if (!p || !this.ghost) return false
    const { w, h } = dimensions(p)
    const pos = this.view.cast(point)
    const hit = this.view.ray.intersectObject(this.ghost, true)
    if (
      !hit.length &&
      (pos.x < p.x - 0.6 || pos.x > p.x + w - 0.4 || pos.z < p.y - 0.6 || pos.z > p.y + h - 0.4)
    )
      return false
    this.offset = { x: pos.x - p.x, z: pos.z - p.y }
    return true
  }
  private move = (point: ScreenPoint) => {
    if (this.ui().placement) this.place(point, true)
  }
  private tap = (point: ScreenPoint) => {
    const ui = this.ui(),
      g = this.read().game
    if (ui.placement) return this.place(point)
    const hit = this.view.cast(point)
    // Pierwszy wybór ma większą strefę dotyku. Przy wydawaniu rozkazu
    // zostaw dostęp do blatu i podłogi obok osoby, także przy oddaleniu.
    const selecting = ui.selected === null
    if (selecting && this.room.mirrors.length) {
      const mirror = mirrorAt(this.view.ray, this.room.mirrors, this.scene, this.walls)
      if (mirror) return ui.tap({ mirror })
    }
    let person: null | number = null
    let best = Infinity
    for (const [id, doll] of this.actors) {
      if (!doll.root.visible) continue
      const screen = this.view.project(doll.root.position.clone().add(new T.Vector3(0, 1.076, 0)))
      const d = Math.hypot(
        (screen.x - point.x) / Math.max(selecting ? 17 : 10, this.view.scale * 0.51),
        (screen.y - point.y) / Math.max(selecting ? 20 : 12, this.view.scale * 0.85),
      )
      if (d < 1 && d < best) {
        best = d
        person = id
      }
    }
    if (person !== null && person !== ui.selected) return ui.tap({ person })
    const meshes = Array.from(this.items.values(), (f) => f.model)
    const first = this.view.ray
      .intersectObjects(meshes, true)
      .find((h) => h.object instanceof T.Mesh && !h.object.material.transparent)
    if (first) {
      let m: T.Object3D | null = first.object
      while (m && m.userData.id === undefined) m = m.parent
      if (m) return ui.tap({ item: m.userData.id })
    }
    const cell = at(Math.round(hit.x), Math.round(hit.z))
    const map = grid(g)
    const id = map.chairs.has(cell) ? map.seats.get(cell) : map.objects.get(cell)
    if (id !== undefined) return ui.tap({ item: id })
    const pin = this.view.project(this.room.notice)
    if (
      ui.selected === null &&
      Math.hypot(pin.x - point.x, pin.y - point.y) < Math.max(19, this.view.scale * 0.68)
    )
      return ui.tap({ board: true })
    if (person !== null) return ui.tap({ person })
    const bathroom = map.bathrooms.find((b) => b.door === cell || b.cells.has(cell))
    if (bathroom) return ui.tap({ bathroom })
    if (map.walk.has(cell)) return ui.tap({ cell })
    ui.tap(null)
  }
  private refresh(g: Game) {
    for (const [id, a] of this.actors)
      if (!g.staff.some((e) => e.id === id)) {
        disposeObject(a.root)
        this.actors.delete(id)
      }
    for (const e of g.staff)
      if (!this.actors.has(e.id)) {
        const doll = character(personFor(g, e.id))
        this.actors.set(e.id, doll)
        this.scene.add(doll.root)
      }
    if (g.furniture === this.current?.furniture) return
    taskLighting(g.furniture, g.level ? Math.max(25, g.level.width + 4, g.level.depth + 4) : 25)
    for (const [id, f] of this.items)
      if (!g.furniture.includes(f.source)) {
        disposeObject(f.model)
        this.items.delete(id)
      }
    for (const f of g.furniture)
      if (!this.items.has(f.id)) {
        const object = model(f)
        this.items.set(f.id, { model: object, source: f })
        this.scene.add(object)
      }
  }
  private updatePlacement(g: Game, ui: SceneUI) {
    if (
      this.currentUI?.floor === ui.floor &&
      this.currentUI?.item === ui.item &&
      this.currentUI?.placement === ui.placement &&
      this.current?.furniture === g.furniture
    )
      return
    const p = ui.placement
    for (const [id, f] of this.items) f.model.visible = id !== p?.move
    disposeObject(this.cue)
    this.cue = new T.Group()
    this.scene.add(this.cue)
    const actual = g.furniture.find((f) => f.id === ui.item)
    if (!p) {
      if (this.grid) {
        disposeObject(this.grid)
        this.grid = null
      }
      if (this.ghost) {
        disposeObject(this.ghost)
        this.ghost = null
      }
      if (ui.floor !== null) marker(this.cue, xOf(ui.floor), yOf(ui.floor), 0x079880, 0.96)
      if (actual) for (const c of footprint(actual)) marker(this.cue, xOf(c), yOf(c), 0xffd24b, 0.74)
      return
    }
    if (!this.grid) {
      this.grid = gridLayer(g)
      this.scene.add(this.grid)
    }
    const f = placed(g, p)
    const color = placementError(g, p) ? 0xef3e40 : 0x00cb80
    if (!this.ghost || this.currentUI?.placement?.kind !== p.kind) {
      if (this.ghost) disposeObject(this.ghost)
      this.ghost = model(f, true)
      this.ghost.traverse((m) => {
        if (m instanceof T.Mesh && !m.material.transparent) {
          m.material = m.material.clone()
          m.material.transparent = true
          m.material.opacity = 0.67
        }
      })
      this.scene.add(this.ghost)
    }
    this.ghost.traverse((m) => {
      if (m instanceof T.Mesh && m.material.vertexColors)
        m.material.emissive.setHex(color).multiplyScalar(0.27)
    })
    alignModel(this.ghost, f, 0.064)
    for (const c of footprint(f)) marker(this.cue, xOf(c), yOf(c), color, 0.806)
    for (const c of seats(f)) marker(this.cue, xOf(c), yOf(c), color, 0.782, 0.522)
  }

  private ambience() {
    if (!this.frame) return
    const v = this.view
    const [w, d] = v.level ? [v.level.width, v.level.depth] : offices[v.chapter].size
    const sin = Math.sin(v.azimuth),
      cos = Math.cos(v.azimuth)
    const floor = v.project(new T.Vector3((w - 1) / 2, -1.03, (d - 1) / 2))
    const rx = (Math.abs(w * cos) + Math.abs(d * sin)) * v.scale * 0.594
    const ry = (Math.abs(w * sin) + Math.abs(d * cos)) * v.scale * Math.sin(v.pitch) * 0.614
    const [a, b, x, y] = [rx, ry, floor.x + v.viewport.x, floor.y + v.viewport.y].map(Math.round)
    const shape = `${a}px ${b}px at ${x}px ${y}px`
    if (this.shadow !== shape) {
      this.frame.style.setProperty("--floor-shadow", shape)
      this.shadow = shape
    }
  }

  private labels() {
    const labels = this.canvas.parentElement?.querySelectorAll<HTMLElement>("[data-anchor]")
    if (!labels?.length || this.wide) return
    const occupied = controls(this.canvas)
    // Najpierw rozmieszczamy wybraną osobę, tablicę i stół. Symbole nad
    // pozostałymi głowami wracają, kiedy przybliżenie odsłoni wolne miejsce.
    const priority = (el: HTMLElement) =>
      Number(el.dataset.priority ?? (el.classList.contains("desk-pin") ? 3.5 : 3))
    const ordered = Array.from(labels).sort((a, b) => priority(b) - priority(a))
    const hasFreeDesk = ordered.some((el) => el.classList.contains("desk-pin"))
    // Przeczytaj wymiary obu dymków przed zmianą stylów. Treść licznika
    // zmienia się w trakcie spotkania, szerokość koperty zależy od widoku.
    const sizes = new Map<HTMLElement, { w: number; h: number; dx: number; dy: number }>()
    for (const el of ordered)
      if (el.dataset.meeting || el.dataset.anchor === "board" || el.dataset.anchor?.startsWith("wc")) {
        const w = el.offsetWidth,
          h = el.offsetHeight
        const transform = new DOMMatrixReadOnly(getComputedStyle(el).transform)
        sizes.set(el, { w, h, dx: transform.e + w / 2, dy: transform.f + h / 2 })
      }
    ordered.forEach((el) => {
      const key = el.dataset.anchor!
      let pos: T.Vector3 | undefined
      if (key === "board") pos = this.room.notice
      else if (key === "door") pos = this.room.entry
      else if (key.startsWith("wc")) {
        const c = +key.slice(2)
        pos = new T.Vector3(xOf(c), this.view.scale > 28 ? 2.12 : 1.86, yOf(c))
      } else if (key.startsWith("person")) {
        const a = this.actors.get(+key.slice(6))
        if (a?.root.visible) pos = a.label
        el.style.opacity = a && a.opacity < 1 ? String(a.opacity) : ""
      } else if (key.startsWith("item")) {
        const f = this.items.get(+key.slice(4))
        if (f) pos = f.model.position.clone().add(new T.Vector3(0, el.dataset.meeting ? 4.08 : 2.035, 0))
      }
      if (pos && this.view.cutaway && this.view.cutaway[0].distanceToPoint(pos) < 0) pos = undefined
      el.hidden = !pos
      if (pos) {
        const projected = this.view.project(pos)
        let x = Math.round(projected.x)
        const minY = key === "board" ? (hasFreeDesk ? 82 : 61) : el.dataset.meeting ? 41 : -Infinity
        let y = Math.round(Math.max(minY, projected.y))
        const { w, h, dx, dy } = sizes.get(el) ?? { w: el.dataset.crew ? 47 : 34, h: 33, dx: 0, dy: -16 }
        const rect = { x: x + dx, y: y + dy, w, h }
        if (
          key.startsWith("wc") &&
          (x < -40 || y < -40 || x > this.view.width + 40 || y > this.view.height + 40)
        ) {
          el.hidden = true
          return
        }
        if (sizes.has(el)) {
          // Z daleka dymek WC potrafi zakryć cały ekspres lub blat.
          // Zostaw miejsce na dotknięcie mebla również po obrocie kamery.
          const avoid = [...occupied]
          if (key.startsWith("wc") && this.view.scale < 28) {
            for (const { model, source } of this.items.values()) {
              if (source.kind === "plant") continue
              const center = model.position.clone()
              center.y += 1
              const target = { ...this.view.project(center), w: 16, h: 16 }
              if (overlaps(rect, target)) avoid.push(target)
            }
          }
          const free = freeSlot(rect, avoid, this.view.width, this.view.height)
          x = Math.round(free.x - dx)
          y = Math.round(free.y - dy)
          rect.x = x + dx
          rect.y = y + dy
        }
        if (priority(el) < 3 && occupied.some((r) => overlaps(r, rect))) {
          el.hidden = true
          return
        }
        occupied.push(rect)
        el.style.setProperty("--x", x + "px")
        el.style.setProperty("--y", y + "px")
      }
    })
  }
  private update = (now: number) => {
    this.frameId = requestAnimationFrame(this.update)
    this.draw(now)
  }
  private draw(now: number) {
    if (document.hidden) return
    const { game: g, time, fraction, playing } = this.read(),
      ui = this.ui()
    // Po wyjściu ostatniej osoby symulacja już stoi. Dokończ wyłącznie
    // domykanie drzwi, bez przesuwania zegara biura ani zwykłej pauzy.
    const closed = g.phase === "closed" || g.phase === "settled"
    if (!closed) this.closedAt = 0
    else if (!this.closedAt) this.closedAt = now
    // W chwili uderzenia kąt na moment wynosi zero, ale przed nami jeszcze odbicie.
    const closing = closed && this.room.doors.some((d) => d.closeFrom > 0)
    const rotating = ui.title === "moving" && !this.reduced.matches
    const changed =
      this.dirty ||
      this.portrait !== null ||
      this.currentUI?.floor !== ui.floor ||
      this.currentUI?.selected !== ui.selected ||
      this.currentUI?.showFacades !== ui.showFacades ||
      this.currentUI?.item !== ui.item ||
      this.currentUI?.placement !== ui.placement ||
      this.current?.furniture !== g.furniture ||
      this.current?.staff.length !== g.staff.length
    if (!changed) {
      if (!playing && !rotating && !closing && this.current === g) return
      if (rotating && now - this.last < 40) return
      // Dodatkowe klatki podczas marszu i krótkich gestów przy 2× i 4×.
      // Na pauzie nadal pomijamy odrysowania.
      const period = this.reduced.matches ? 95 : now < this.motionUntil ? 15 : 30
      if (playing && now - this.last < period) return
    }
    if (rotating) {
      // Powolny łuk po otwartej stronie biura. Animacja korzysta z czasu
      // ekranu, a dzień, pracownicy i wyposażenie pozostają na pauzie.
      this.titleTime += Math.min(100, Math.max(0, now - this.last)) / 1000
      this.view.orient(Math.PI / 4 + 0.42 * Math.sin(this.titleTime * 0.095), this.view.pitch)
    }
    this.refresh(g)
    this.updatePlacement(g, ui)
    this.turns.clear()
    this.mosaics.length = 0
    const doorTime = closing ? time + (now - this.closedAt) / 1000 : time
    updateDoors(this.room.doors, g.staff, doorTime, this.reduced.matches, fraction)
    let leaving: Doll | undefined
    for (const e of g.staff) {
      const doll = this.actors.get(e.id)!
      const door =
        e.next !== null || e.opening ? this.room.doors.find((d) => d.action?.id === e.id)?.action : null
      const step = doll.pose(g, e, fraction, time, ui.selected === e.id, this.reduced.matches, door)
      if (playing && doll.inMotion) this.motionUntil = now + 150
      if (doll.mosaic) this.mosaics.push(doll.mosaic)
      if (doll.root.visible && doll.opacity < 1) leaving = doll
      if (step) this.turns.set(step.cell, step)
    }
    this.departure.update(leaving?.root ?? null, leaving?.opacity ?? 1)
    for (const [id, f] of this.items) {
      updateChairs(f.model, this.turns)
      if (f.source.kind === "desk") updateDisplay(f.model, id, g, this.reduced.matches ? 0 : time)
    }
    if (this.tracking !== null) {
      const a = this.actors.get(this.tracking)?.root
      if (a?.visible) {
        if (this.portrait) {
          const { from, yaw, start } = this.portrait
          const t = this.reduced.matches ? 1 : (now - start) / 445
          this.view.portrait(from, new T.Vector3(a.position.x, 1.027, a.position.z), yaw, t)
          if (t >= 1) this.portrait = null
        } else
          this.view.focus(
            a.position.x,
            1.027,
            a.position.z,
            Math.min(this.view.height / 4.28, this.view.width / 4.62),
          )
      } else if (ui.selected === null || g.phase === "exit" || g.phase === "closed") this.release()
      else this.portrait = null
    }
    this.room.updateFittings(g.staff, time, this.reduced.matches || closed)
    const dayFraction = Math.min(1, (g.tick + fraction) / DAY)
    const hours = B.fromHour + (B.toHour - B.fromHour) * dayFraction
    for (const clock of this.room.clocks) {
      clock.hour.rotation.z = (-Math.PI * 2 * hours) / 12
      clock.minute.rotation.z = -Math.PI * 2 * hours
    }
    daylight(this.key, dayFraction)
    if (this.topDown !== this.view.overhead) {
      this.topDown = this.view.overhead
      ui.overheadChanged?.(this.topDown)
    }
    // W wycieczce ten sam przekrój działa także podczas śledzenia osoby
    // i po powrocie z rzutu z góry. Przy oddaleniu wracają pełne ścianki.
    const mirror = ui.autoRevealMirrors ? this.room.mirrors.find((m) => this.mirrorInFrame(m, 9)) : null
    this.view.reveal(this.inspecting ?? mirror ?? null)
    const walls = this.room.updateView(this.view.azimuth, this.view.pitch, this.view.cutaway)
    if (ui.showFacades) for (const side of walls) side.opacity = 1
    this.walls = leaving ? [...walls, { layer: exitLayer, facing: 0, opacity: leaving.opacity }] : walls
    this.ambience()
    this.labels()
    this.finish.render(this.scene, this.view, this.walls, !!ui.photo && !ui.placement, this.mosaics)
    this.current = g
    this.currentUI = ui
    this.dirty = false
    this.last = now
  }
}
