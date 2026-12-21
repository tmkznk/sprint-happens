import * as T from "three"
import { offices } from "../data/balance"
import { people } from "../data/copy"
import { shirt } from "../data/labels"
import {
  at,
  distance,
  dimensions,
  footprint,
  placementError,
  placed,
  rect,
  seats,
  xOf,
  yOf,
} from "../engine/grid"
import type { Chapter, Employee, Furniture, Game } from "../engine/types"
import { jobFor } from "../engine/work"
import type { OfficeCamera } from "./camera"
import { poseAt } from "./character"
import { gait, walkCycle, weightShift } from "./stride"
import type { SceneUI } from "./office"
import { northWindows, type Location } from "./rooms"

const ink = "#1e4051",
  wood = "#d38b56",
  light = "#ffd18a",
  white = "#fff8e4",
  green = "#0a806e"
type Point = [number, number]

/** Obiekty do zaznaczania na planie mają te same współrzędne co w Three.
 * Prostokątne bryły służą wyłącznie do trafiania palcem. */
export function simpleModel(f: Furniture) {
  const { w, h } = dimensions(f)
  const root = new T.Group()
  root.userData.id = f.id
  root.position.set(f.x + (w - 1) / 2, 0, f.y + (h - 1) / 2)
  const height = f.kind === "plant" || f.kind === "coffee" ? 1.5 : 1
  const mesh = new T.Mesh(new T.BoxGeometry(w, height, h), new T.MeshBasicMaterial())
  mesh.position.y = height / 2
  root.add(mesh)
  root.updateMatrixWorld()
  return root
}
export function simpleRoom(chapter: Chapter): Location {
  const z = offices[chapter].doors[0][1]
  return {
    root: new T.Group(),
    doors: [],
    clocks: [],
    entry: new T.Vector3(0.5, 1.75, z),
    notice: chapter ? new T.Vector3(0.57, 2, z - 2.24) : new T.Vector3(2.7, 1.48, 0.67),
  }
}
type PlanPose = ReturnType<typeof poseAt> & { phase: number; strength: number }

/** Lekka scena wektorowa. Korzysta z tej samej kamery, siatki, sterowania,
 * obrotów, interpolacji i reguł ustawiania co widok WebGL. */
export class Plan {
  private readonly ctx: CanvasRenderingContext2D
  private readonly poses = new Map<number, PlanPose>()
  createPerson() {
    const root = new T.Group(),
      label = new T.Vector3(),
      cycle = walkCycle()
    const pose = (
      g: Game,
      e: Employee,
      fraction: number,
      time: number,
      _selected: boolean,
      reduced = false,
    ) => {
      root.visible = e.cell !== null
      if (!root.visible) return cycle.clear()
      const frame = poseAt(g, e, fraction, true)
      const move = cycle.advance(e, fraction, time, g)
      const { x, z } = move ?? frame
      const sitting = frame.sitting && !move
      root.position.set(x, 0, z)
      label.set(x, sitting ? 1.77 : 1.9, z)
      this.poses.set(e.id, {
        ...frame,
        x,
        z,
        sitting,
        rot: move?.heading ?? (frame.sofa ? frame.rot + Math.PI : frame.rot),
        phase: move?.phase ?? 0,
        strength: reduced ? 0 : (move?.strength ?? 0),
      })
    }
    return { root, pose, label }
  }
  private readonly ratio = Math.min(1.5, devicePixelRatio || 1)
  private vx = 0
  private vy = 0
  private vz = 0
  private u = 0
  private origin = { x: 0, y: 0 }
  constructor(
    private canvas: HTMLCanvasElement,
    private camera: OfficeCamera,
  ) {
    const ctx = canvas.getContext("2d")
    if (!ctx) throw Error("Brak kontekstu Canvas")
    this.ctx = ctx
  }
  resize(w: number, h: number) {
    this.canvas.width = Math.round(this.ratio * w)
    this.canvas.height = Math.round(this.ratio * h)
  }
  private point(x: number, z: number, y = 0): Point {
    return [this.origin.x + this.vx * (x - z), this.origin.y + this.vy * (x + z) - this.vz * y]
  }
  private poly(color: string, ...points: Point[]) {
    const c = this.ctx
    c.fillStyle = color
    c.beginPath()
    c.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i])
    c.closePath()
    c.fill()
  }
  private box(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    top: string,
    front = wood,
    side = ink,
  ) {
    const l = x - w / 2,
      r = x + w / 2,
      n = z - d / 2,
      s = z + d / 2
    const a = this.point(l, n, y + h),
      b = this.point(r, n, y + h),
      c = this.point(r, s, y + h),
      e = this.point(l, s, y + h)
    if (h) {
      this.poly(front, e, c, this.point(r, s, y), this.point(l, s, y))
      this.poly(side, c, b, this.point(r, n, y), this.point(r, s, y))
    }
    this.poly(top, a, b, c, e)
  }
  private disc(x: number, y: number, w: number, h: number, color: string) {
    const c = this.ctx
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  private plant(x: number, z: number, size: number) {
    const [a, b] = this.point(x, z),
      s = size * this.u
    this.disc(a, b, s * 0.47, s * 0.15, "#12384737")
    this.box(x, z, 0.56 * size, 0.56 * size, 0.02, 0.43 * size, "#763e32", "#c86a3b", "#a85136")
    for (let i = 0; i < 5; i++) {
      const offset = (i - 2) * 0.131
      this.disc(
        a + s * offset,
        b - s * (0.58 + 0.22 * Math.cos(offset * 4)),
        s * 0.216,
        s * 0.345,
        ["#27826c", "#6ba950", "#197361", "#85b045", "#46a369"][i],
      )
    }
  }
  private floor(g: Game, guide: boolean) {
    const ch = g.chapter,
      o = offices[ch]
    const [w, d] = o.size
    this.box(
      (w - 1) / 2,
      (d - 1) / 2,
      w - 0.73,
      d - 0.67,
      -0.51,
      0.49,
      ch ? "#378273" : "#8bb44b",
      green,
      ink,
    )
    const shades =
      ch === 0 ? ["#edd8b5", "#e9ceaa"] : ch === 1 ? ["#fec279", "#f8b86f"] : ["#9cd4c2", "#95cbb9"]
    o.rooms.forEach(([x, z, width, depth], index) => {
      const colors =
        index === 0
          ? shades
          : index === 1
            ? ["#e9b475", "#efc183"]
            : index === o.rooms.length - 1
              ? ["#fff0c8", "#fff6d8"]
              : ["#9db8c0", "#accacf"]
      const cx = x + (width - 1) / 2,
        cz = z + (depth - 1) / 2
      this.box(cx, cz, width, depth, 0, 0, guide ? "#46737a" : colors[0])
      for (const cell of rect([x, z, width, depth])) {
        const a = xOf(cell),
          b = yOf(cell)
        this.box(a, b, guide ? 0.941 : 1.04, guide ? 0.941 : 1.04, 0, 0, colors[(a + b) % 2])
      }
    })
    for (const [x, z, width, depth] of o.outdoor) {
      this.box(x + (width - 1) / 2, z + (depth - 1) / 2, width, depth, -0.47, 0.47, wood, "#785039")
      for (let i = 0; i < width; i++)
        this.box(x + i, z + (depth - 1) / 2, 0.93, depth, 0, 0, i % 2 ? "#de9561" : "#d5905e")
    }
    if ("ashtray" in o) {
      const [x, z] = o.ashtray
      this.box(x, z, 0.52, 0.52, 0, 0.92, "#8d9da2", ink, ink)
      this.box(2.5, z + 0.43, 9.9, 0.13, 0.43, 0.09, light)
    }
    const back = ch ? "#ffebc1" : "#e08356"
    this.box((w - 1) / 2, 0.04, w - 1, 0.24, 0, 2.77, ink, back)
    const entry = o.doors[0][1]
    for (const [a, b] of [
      [0, entry - 0.5],
      [entry + 0.5, d - 1],
    ])
      this.box(0.04, (a + b) / 2, 0.24, b - a, 0, 2.77, ink, green, ch ? "#63b4ad" : "#d9724a")
    for (const { x, w: width } of northWindows[ch]) {
      this.box(x, 0.188, width, 0.1, 0.84, 1.47, ink, ink)
      for (let i = -1; i <= 1; i++) {
        const pane = [x + (width * i) / 3, 0.264, width / 3 - 0.08, 0.051, 0.937, 1.27] as const
        // Wytnij otwór w narysowanej już ścianie i pokaż to samo niebo co nad dachem.
        this.ctx.save()
        this.ctx.globalCompositeOperation = "destination-out"
        this.box(...pane, white)
        this.ctx.restore()
        this.box(...pane, white, "#90d6dc11")
      }
      this.box(x, 0.315, width + 0.1, 0.32, 0.8, 0.123, white)
    }
    if (!ch) {
      this.box(1.94, 0.315, 2.39, 0.32, 1.97, 0.16, light)
      for (let j = 0; j < 4; j++)
        this.box(1.2 + j * 0.39, 0.315, 0.3, 0.28, 2.13, 0.37, white, j % 2 ? green : ink)
      for (let j = 0; j < 4; j++)
        this.box(0.205, 1.07 + j * 0.58, 0.065, 0.244, 1.37, 0.68, ink, ink, j % 2 ? light : ink)
    } else {
      const cut = ch === 1 ? 5 : 6
      for (let x = 1; x < w - 1; x++) {
        if (!o.doors.some(([a]) => a === x)) this.box(x, cut, 1, 0.21, 0, 0.9, ink, "#528994")
      }
      for (const [x, ,] of o.rooms.slice(2))
        this.box(x - 1, cut / 2, 0.27, cut - 0.34, 0, 1.2, ink, "#367878", "#7bb3b4")
      const z = o.doors[0][1] - 2.24
      this.box(0.247, z, 0.15, 2.41, 1.03, 1.48, light, wood, "#c77d45")
      for (let i = 0; i < 8; i++)
        this.box(
          0.34,
          z - 0.828 + (i % 4) * 0.517,
          0.025,
          0.435,
          1.21 + Math.floor(i / 4) * 0.602,
          0.413,
          white,
          white,
          [white, "#ffd335", "#78cbb2"][i % 3],
        )
      for (let i = 1; i <= 3; i++) this.plant(w - 1.1, 1 + i * 3.1, 0.86)
    }
    for (const [x, z] of o.doors) {
      const open = g.staff.some(
        (e) => e.cell !== null && (distance(e.cell, at(x, z)) < 2 || e.next === at(x, z)),
      )
      this.box(x, z, 1.012, 1.012, 0, 0, wood)
      if (!x) this.box(0.04, z, 0.24, 1, 2.19, 0.58, ink, green, ch ? "#63b4ad" : "#d9724a")
      if (!open)
        this.box(x || 0.075, z, x ? 1 : 0.11, x ? 0.09 : 0.925, 0, x ? 0.711 : 2.18, light, green, ink)
      if (!x && !open) this.box(0.15, z, 0.05, 0.622, 1.08, 0.7, ink, green, "#a4d7de")
    }
    for (let i = 0; i < 3; i++) this.plant(w - 1.87 - i * 1.14, d - 1.259, 0.65)
  }
  private prop(f: Furniture) {
    const { w, h } = dimensions(f)
    const x = f.x + (w - 1) / 2,
      z = f.y + (h - 1) / 2
    const a = (-f.rotation * Math.PI) / 180
    const sin = Math.sin(a),
      cos = Math.cos(a)
    const block = (
      dx: number,
      dz: number,
      width: number,
      depth: number,
      y: number,
      rise: number,
      top: string,
      front = wood,
      side = ink,
    ) =>
      this.box(
        x + dx * cos + dz * sin,
        z + dz * cos - dx * sin,
        f.rotation % 180 ? depth : width,
        f.rotation % 180 ? width : depth,
        y,
        rise,
        top,
        front,
        side,
      )
    block(
      0,
      0,
      w === h ? 0.91 : f.rotation % 180 ? h : w,
      w === h ? 0.91 : f.rotation % 180 ? w : h,
      0.01,
      0,
      "#15334226",
    )
    if (f.kind === "plant") {
      this.plant(x, z, 1)
      return
    }
    if (f.kind === "coffee") {
      block(0, 0, 0.94, 0.87, 0, 0.91, "#b46c40", wood, "#854730")
      block(0, 0, 0.78, 0.62, 0.91, 0.85, "#a8b7b2", ink, "#273c50")
      block(0, 0.334, 0.376, 0.27, 1.04, 0.243, white, white, "#c9d4c8")
      return
    }
    if (f.kind === "couch") {
      block(0, 0, 2.84, 1.69, 0, 0.66, "#ffaf55", "#e47439", "#b65535")
      block(0, -0.624, 2.9, 0.38, 0.48, 0.958, "#ffaf56", "#ef843b", "#df6941")
      for (const a of [-1, 1]) block(a * 1.29, 0.132, 0.35, 1.62, 0.39, 0.66, "#ffb457", "#ef843b", "#df6941")
      return
    }
    const table = f.kind === "table"
    for (const a of [-1, 1]) block(a * (table ? 1.54 : 1.19), 0, 0.193, 1.24, 0, 0.849, ink, ink, "#27677a")
    block(0, 0, table ? 3.92 : 2.91, 1.75, 0.79, 0.112, light, wood, "#b87343")
    for (const seat of seats(f)) this.box(xOf(seat), yOf(seat), 0.69, 0.67, 0.29, 0.26, "#20958b", green, ink)
    if (table) {
      for (let i = 0; i < 7; i++)
        block(
          -1.26 + i * 0.403,
          0.17 * Math.cos(2 * i),
          0.318,
          0.49,
          0.904,
          0.01,
          [white, "#49af9f", "#ed7d47"][i % 3],
        )
    } else {
      block(0, -0.229, 0.115, 0.193, 0.901, 0.54, ink, ink)
      block(0, -0.261, 1.39, 0.192, 1.143, 0.803, ink, ink)
      block(0, -0.153, 1.223, 0.051, 1.19, 0.67, "#257da1", "#285b79", "#295c7c")
      for (let j = 0; j < 4; j++)
        block(
          -0.162,
          -0.106,
          0.478 + j * 0.111,
          0.029,
          1.296 + j * 0.128,
          0.042,
          light,
          j % 2 ? "#72ddd0" : white,
        )
      block(0, 0.454, 1, 0.36, 0.91, 0.055, "#667c84")
      block(-0.98, 0.37, 0.308, 0.32, 0.91, 0.331, white, green, green)
      block(0.977, -0.234, 0.29, 0.36, 0.91, 0.65, "#ffd457", "#e5a839", "#c67e3e")
    }
  }
  private person(g: Game, e: Employee, pose: PlanPose, time: number, selected: boolean) {
    const [x, y] = this.point(pose.x, pose.z)
    const p = people[e.id],
      u = this.u
    const walk = weightShift(pose.phase, pose.strength)
    const h = pose.sitting ? 0.12 : 0.933 - walk.height
    const c = this.ctx
    c.save()
    c.translate(x, y)
    c.scale(u, u)
    this.disc(0, 0.026, 0.566, 0.285, "#1d385444")
    if (selected) {
      c.strokeStyle = "#ffe066"
      c.lineWidth = 0.093
      c.beginPath()
      c.ellipse(0, 0, 0.643, 0.38, 0, 0, Math.PI * 2)
      c.stroke()
    }
    c.translate(0, h)
    c.lineCap = "round"
    const line = (x: number, y: number, a: number, b: number, width: number, color: string) => {
      c.strokeStyle = color
      c.lineWidth = width
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(a, b)
      c.stroke()
    }
    const turned = Math.sin(pose.rot) + Math.cos(pose.rot) < 0
    const dir = Math.sin(pose.rot) > Math.cos(pose.rot) ? 1 : -1
    const job = jobFor(
      g,
      e,
      g.projects.find((v) => v.id === e.project),
    )
    const working = pose.desk && ["code", "test", "repair", "coordinate", "design"].includes(job)
    const hand = working ? 0.113 * Math.sin(time * 23) : 0
    for (const s of [-1, 1]) {
      const foot = gait(pose.phase, s)
      const forward = foot.front * pose.strength
      const fx = s * 0.134 + ((Math.sin(pose.rot) - Math.cos(pose.rot)) * forward * this.vx) / u
      const fy = pose.sitting
        ? -0.356
        : -0.099 -
          h +
          ((Math.sin(pose.rot) + Math.cos(pose.rot)) * forward * this.vy -
            foot.lift * pose.strength * this.vz) /
            u
      const knee = 0.5 * (s * 0.11 + fx) + 0.29 * dir * foot.lift * pose.strength
      line(s * 0.11, -0.649, knee, (fy - 0.649) / 2, 0.185, ink)
      line(knee, (fy - 0.649) / 2, fx, fy - 0.02, 0.185, ink)
      this.disc(fx + 0.046 * dir, fy, 0.148, 0.085, "#192e39")
    }
    line(0, -0.878, 0, -0.526, 0.534, shirt[p.role])
    for (const s of [-1, 1]) {
      const arm = s * 0.31 - s * dir * walk.arm * 0.134
      const top = working ? -0.735 + hand * s : pose.drink || pose.smoking ? -0.937 : -0.516
      line(s * 0.199, -0.91, arm, top, 0.143, shirt[p.role])
      this.disc(arm, top, 0.091, 0.092, p.skin)
    }
    this.disc(0, -1.288, 0.416, 0.431, p.skin)
    if (p.cut !== "bez włosów") {
      this.disc(-0.059 * dir, -1.469, 0.424, 0.289, p.hair)
      this.disc(-0.321 * dir, -1.337, 0.131, 0.241, p.hair)
      if (p.cut === "kok" || p.cut === "kucyk") this.disc(-0.322 * dir, -1.694, 0.159, 0.178, p.hair)
    }
    if (turned && p.cut !== "bez włosów") this.disc(-dir * 0.035, -1.324, 0.404, 0.337, p.hair)
    else {
      for (const a of [dir * 0.241, dir * -0.048]) {
        this.disc(a, -1.263, 0.039, 0.061, ink)
        if (p.glasses) {
          c.strokeStyle = ink
          c.lineWidth = 0.025
          c.strokeRect(a - 0.1, -1.351, 0.2, 0.16)
        }
      }
      line(0.039 * dir, -1.089, 0.181 * dir, -1.097, 0.03, "#854136")
      if (!e.id) line(-0.062, -1.141, 0.267, -1.134, 0.069, p.hair)
    }
    if (pose.drink || pose.smoking) {
      if (pose.drink) {
        c.fillStyle = white
        c.fillRect(0.24, -1.131, 0.23, 0.224)
      } else line(0.28, -1.06, 0.523, -1.014, 0.06, white)
      for (let i = 0; i < 3; i++)
        this.disc(0.48, -1.16 - ((time + i * 0.334) % 1) * 0.52, 0.053, 0.065, "#ffffffce")
    }
    c.restore()
  }
  paint(g: Game, ui: SceneUI, time: number) {
    const c = this.ctx,
      v = this.camera
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    c.clearRect(0, 0, v.viewport.width, v.viewport.height)
    c.translate(v.viewport.x, v.viewport.y)
    this.origin = v.project(new T.Vector3())
    const right = v.project(new T.Vector3(1, 0, 0))
    this.vx = right.x - this.origin.x
    this.vy = right.y - this.origin.y
    this.vz = this.origin.y - v.project(new T.Vector3(0, 1, 0)).y
    this.u = v.scale
    this.floor(g, !!ui.placement)
    if (ui.floor !== null) this.box(xOf(ui.floor), yOf(ui.floor), 0.98, 0.98, 0.035, 0, "#079880")
    const list: { depth: number; draw: () => void }[] = []
    for (const f of g.furniture) {
      if (ui.placement?.move === f.id) continue
      if (ui.item === f.id)
        for (const cell of footprint(f)) this.box(xOf(cell), yOf(cell), 1, 1, 0, 0, "#ffc940")
      const dim = dimensions(f)
      list.push({ depth: f.x + f.y + (dim.w + dim.h) / 2 - 1, draw: () => this.prop(f) })
    }
    for (const e of g.staff) {
      if (e.cell === null) continue
      const point = this.poses.get(e.id)!
      list.push({
        depth: point.x + point.z + 0.48,
        draw: () => this.person(g, e, point, time, ui.selected === e.id),
      })
    }
    this.poses.clear()
    list.sort((a, b) => a.depth - b.depth)
    for (const item of list) item.draw()
    if (ui.placement) {
      const f = placed(g, ui.placement)
      const color = placementError(g, ui.placement) ? "#f04748" : "#04ce85"
      for (const cell of footprint(f)) this.box(xOf(cell), yOf(cell), 0.97, 0.97, 0.033, 0, color)
      for (const cell of seats(f)) this.box(xOf(cell), yOf(cell), 0.62, 0.62, 0.041, 0, color)
      c.globalAlpha = 0.6
      this.prop(f)
      c.globalAlpha = 1
    }
  }
}
