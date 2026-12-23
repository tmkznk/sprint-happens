import * as T from "three"
import { newGame } from "../engine"
import { at } from "../engine/cells"
import { founder, type PlayerProfile } from "../engine/profile"
import { employee } from "../engine/staff"
import { character } from "./character"
import { cylinder, disposeObject, group, ring } from "./kit"
import { taskLighting } from "./practicals"

/** Osobny plan zdjęciowy. Poza kreatorem renderer i geometria nie są potrzebne. */
export function profilePreview(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  camera.position.set(0, 2.43, 7)
  camera.lookAt(0, 1.12, 0)
  const key = new T.DirectionalLight(0xffefd8, 2.26)
  key.position.set(-4, 6, 5)
  const rim = new T.DirectionalLight(0xffecb4, 2.68)
  rim.position.set(3, 5, -4)
  const fill = new T.DirectionalLight(0xd0eeff, 0.94)
  fill.position.set(4, 2, 4)
  scene.add(key, rim, fill, new T.HemisphereLight(0xfffaff, 0xffc7a6, 1.52))
  taskLighting([])
  const stand = group(scene)
  cylinder(stand, 0, -0.104, 0, 0.76, 0.092, 0x103246, 0.72, 80)
  cylinder(stand, 0, -0.061, 0, 0.755, 0.04, 0xffb52b, 0.762, 80)
  cylinder(stand, 0, -0.025, 0, 0.735, 0.05, 0xffe6a3, 0.755, 80)
  ring(stand, 0, 0, 0, 0.675, 0.009, 0xffbf4b).rotation.x = -Math.PI / 2

  const { game } = newGame(0, 0)
  const subject = employee(0)
  subject.cell = subject.target = at(0, 0)
  subject.activity = "floor"
  const pivot = group(scene)
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  let doll: ReturnType<typeof character> | undefined
  let angle = 0.24
  let frame = 0
  let last = 0
  function render(now: number) {
    if (!doll) return
    doll.pose(game, subject, 0, now / 1000, false, reduced.matches)
    pivot.rotation.y = angle
    renderer.render(scene, camera)
    last = now
  }
  function animate(now: number) {
    if (!reduced.matches && now - last >= 1000 / 24) render(now)
    frame = requestAnimationFrame(animate)
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setDrawingBufferSize(w, h, Math.min(window.devicePixelRatio || 1, 2))
    const y = Math.max(1.46, (0.91 * h) / w)
    camera.top = y
    camera.bottom = -y
    camera.right = (y * w) / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    render(performance.now())
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  frame = requestAnimationFrame(animate)
  return {
    show(profile: PlayerProfile) {
      if (doll) disposeObject(doll.root)
      doll = character(founder(profile))
      pivot.add(doll.root)
      render(performance.now())
    },
    turn(delta: number) {
      angle += delta
      render(performance.now())
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      disposeObject(scene)
      renderer.dispose()
    },
  }
}
