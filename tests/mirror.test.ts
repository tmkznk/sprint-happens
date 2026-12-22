import * as T from "three"
import { describe, expect, it, vi } from "vitest"
import { Mirror, MirrorCamera, Reflections, mirrorAt } from "../src/scene/mirror"
import { buildingLayers, divider, wallLayers } from "../src/scene/glazing"
import { OfficeCamera } from "../src/scene/camera"

function camera(x: number, y: number, z: number) {
  const view = new T.OrthographicCamera(-3, 3, 2, -2, 0.1, 120)
  view.position.set(x, y, z)
  view.lookAt(0, 0, 0)
  view.updateMatrixWorld()
  return view
}

describe("Lustro nad umywalką", () => {
  it.each([0, 90, 180, 270])("pokazuje właściwy punkt odbitego promienia po obrocie o %i°", (angle) => {
    const glass = new Mirror()
    const base = new T.Group()
    base.position.set(12, 0, 6)
    base.rotation.y = T.MathUtils.degToRad(angle)
    glass.position.set(0, 1.89, -0.75)
    base.add(glass)
    const center = glass.getWorldPosition(new T.Vector3())
    const normal = glass.getWorldDirection(new T.Vector3())
    const view = new MirrorCamera()
    const main = camera(0, 0, 10)
    for (const x of [-4, 0, 5]) {
      main.position.set(x, 6, 8).applyQuaternion(base.quaternion).add(center)
      main.lookAt(center)
      main.updateMatrixWorld()
      expect(view.align(glass, main)).toBe(true)
      // Obserwator i obiekt leżą po tej samej stronie szyby.
      // Współrzędne UV odwracają oś X przy odczycie z bufora.
      const ray = main.getWorldDirection(new T.Vector3()).reflect(normal)
      const point = glass.localToWorld(new T.Vector3(0.15, 0.18, 0))
      for (const distance of [0.2, 1.4, 2.6]) {
        const p = point.clone().addScaledVector(ray, distance).project(view)
        expect(p.x).toBeCloseTo((-2 * 0.15) / glass.geometry.parameters.width)
        expect(p.y).toBeCloseTo((2 * 0.18) / glass.geometry.parameters.height)
        expect(p.z).toBeGreaterThan(-1)
        expect(p.z).toBeLessThan(1)
      }
      expect(point.clone().addScaledVector(normal, -0.01).project(view).z).toBeLessThan(-1)
    }
    main.position.copy(center).addScaledVector(normal, -7)
    main.lookAt(center)
    expect(view.align(glass, main)).toBe(false)
  })

  it("rozdziela obrazy, pomija ukryte tafle i zwalnia bufory po zamknięciu biura", () => {
    const scene = new T.Scene()
    const view = camera(0, 0, 10)
    const a = new Mirror(),
      b = new Mirror(),
      c = new Mirror(),
      d = new Mirror(),
      e = new Mirror()
    const mirrors = [a, b, c, d, e]
    scene.add(...mirrors)
    a.position.x = -1
    b.position.x = 1
    b.layers.set(wallLayers[0])
    c.position.x = 7
    d.rotation.y = Math.PI
    e.visible = false
    const walls = [{ layer: wallLayers[0], opacity: 1, facing: 1 }]
    const buffers = new Set<T.WebGLRenderTarget>()
    const render = vi.fn((_scene: T.Scene, reflected: MirrorCamera) => {
      expect(mirrors.every((m) => !m.visible)).toBe(true)
      expect(buildingLayers.every((layer) => reflected.layers.isEnabled(layer))).toBe(true)
    })
    const renderer = {
      setRenderTarget: (target: T.WebGLRenderTarget) => buffers.add(target),
      shadowMap: { autoUpdate: true },
      render,
    } as unknown as T.WebGLRenderer
    const pass = new Reflections()
    pass.render(renderer, scene, view, mirrors, walls, 100)
    expect(render).toHaveBeenCalledTimes(2)
    expect(mirrors.map((m) => m.reflecting)).toEqual([true, true, false, false, false])
    expect(a.material.uniforms.reflection.value).not.toBe(b.material.uniforms.reflection.value)
    walls[0].opacity = 0
    pass.render(renderer, scene, view, mirrors, walls, 100)
    expect(render).toHaveBeenCalledTimes(3)
    expect(b.reflecting).toBe(false)
    expect(buffers.size).toBe(2)
    expect(mirrors.map((m) => m.visible)).toEqual([true, true, true, true, false])
    render.mockImplementationOnce(() => {
      throw Error("WebGL")
    })
    expect(() => pass.render(renderer, scene, view, mirrors, walls, 100)).toThrow("WebGL")
    expect(a.visible).toBe(true)
    expect(e.visible).toBe(false)
    const disposed = vi.fn()
    for (const target of buffers) target.addEventListener("dispose", disposed)
    pass.dispose()
    expect(disposed).toHaveBeenCalledTimes(2)
  })

  it("zbliżenie odsłania lustro przez działówkę bez przecinania przechodzących postaci", () => {
    const camera = new OfficeCamera(1)
    camera.size(880, 710)
    camera.orient(-0.375, 0.69)
    const glass = new Mirror()
    glass.position.set(17, 1.89, 0.295)
    glass.material.uniforms.reflection.value = new T.Texture()
    const front = camera.view.getWorldDirection(new T.Vector3()).negate()
    const scene = new T.Scene()
    const wall = new T.Group()
    const panel = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ vertexColors: true }))
    panel.position.copy(glass.position).addScaledVector(front, 4)
    wall.add(panel)
    const fade = divider(wall)
    const head = new T.Mesh(new T.SphereGeometry(0.25), new T.MeshBasicMaterial())
    head.position.copy(panel.position)
    head.visible = false
    scene.add(glass, wall, head)
    scene.updateMatrixWorld()
    const pick = () => mirrorAt(camera.ray, [glass], scene, [])
    camera.cast(camera.project(glass.position))
    expect(pick()).toBeUndefined()
    const before = camera.view.near
    camera.reveal(glass)
    fade(1, camera.cutaway)
    expect(camera.cutaway![0].normal.y).toBe(0)
    expect(pick()).toBe(glass)
    expect(camera.view.near).toBe(before)
    head.visible = true
    expect(pick()).toBeUndefined()
    expect(head.material.clippingPlanes).toBeNull()
    head.visible = false
    camera.reveal(null)
    fade(1, camera.cutaway)
    expect(pick()).toBeUndefined()
  })

  it("wybiera tylko odsłonięte lustro, również przez przezroczystą przegrodę", () => {
    const glass = new Mirror()
    glass.layers.set(wallLayers[0])
    const ray = new T.Raycaster(new T.Vector3(0, 0, 10), new T.Vector3(0, 0, -1))
    const blocker = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial())
    const scene = new T.Scene()
    scene.add(glass, blocker)
    blocker.position.z = 2
    scene.updateMatrixWorld()
    const pick = () => mirrorAt(ray, [glass], scene, [])
    glass.material.uniforms.reflection.value = new T.Texture()
    expect(pick()).toBeUndefined()
    blocker.visible = false
    expect(pick()).toBe(glass)
    blocker.visible = true
    blocker.material.transparent = true
    blocker.material.opacity = 0.3
    expect(pick()).toBe(glass)
    glass.material.uniforms.reflection.value = null
    expect(pick()).toBeUndefined()
  })
})
