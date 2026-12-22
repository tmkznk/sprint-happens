import * as T from "three"
import { offices } from "../data/balance"
import type { Chapter } from "../engine/types"
import type { Level } from "../engine/level"
import { climate } from "./surfaces"
import { buildingLayers } from "./glazing"

/** Antyaliasing wykonujemy raz, na buforze sceny 3D. Na ekran trafia pełna
 * prostokątna płaszczyzna. Rozmiar jej bufora ogranicza koszt ekranów Retina. */
export function resolution(w: number, h: number, ratio: number, touch: boolean) {
  const budget = touch ? 2_050_000 : 4_194_304
  return Math.min(ratio || 1, 2, Math.sqrt(budget / Math.max(1, w * h)), 4096 / Math.max(1, w, h))
}
export function rendererFor(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "high-performance",
  })
  renderer.setClearColor(0, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  return renderer
}
export function illuminate(scene: T.Scene, chapter: Chapter, level?: Level) {
  const [w, d] = level ? [level.width, level.depth] : offices[chapter].size
  const soft = new T.HemisphereLight(0xfffaff, 0xffc48e, 1.43)
  const key = new T.DirectionalLight(0xffefd7, 2.38)
  const sky = new T.DirectionalLight(0xc9e6ff, 0.82)
  const fill = new T.DirectionalLight(0xffecd4, 1.08)
  sky.position.set(-5.3, 4.2, 2.7)
  fill.position.set(6, 4.2, 6)
  key.target.position.set(w / 2 - 0.6, 1, d / 2)
  const span = level ? Math.hypot(w, d) / 2 + 3 : [6.65, 13.2, 16.9][chapter]
  key.shadow.camera = new T.OrthographicCamera(-span, span, span, -span, 0.2, Math.max(65, span * 2 + 5))
  key.shadow.bias = -0.00015
  key.shadow.normalBias = chapter ? 0.018 : 0.009
  const pixels = window.innerWidth < 650 ? 1536 : 2048
  key.shadow.mapSize.set(pixels, pixels)
  key.shadow.radius = chapter ? 1.69 : 2.33
  key.castShadow = true
  key.userData.climate = { chapter: level ? 1 : chapter, soft, sky, fill, distance: Math.max(29, span + 1) }
  for (const light of [soft, key, sky, fill]) for (const layer of buildingLayers) light.layers.enable(layer)
  scene.add(soft, key, key.target, sky, fill)
  daylight(key, 0.25)
  return key
}
const morning = new T.Color(0xffdb9e)
const noon = new T.Color(0xfff2d6)
const evening = new T.Color(0xffa55e)
const duskSky = new T.Color(0xa6bef4)
const clearSky = new T.Color(0xfffbff)
const fillLight = new T.Color(0xffecd4)
const lampLight = new T.Color(0xffbf89)
export function daylight(key: T.DirectionalLight, progress: number) {
  const { chapter, soft, sky, fill } = key.userData.climate
  const high = Math.sin(progress * Math.PI)
  const dusk = Math.max(0, (progress - 0.54) / 0.46) ** 2
  climate.room.value = chapter
  climate.warmth.value = dusk
  key.color.lerpColors(morning, noon, high).lerp(evening, dusk)
  key.intensity = 2.52 + 0.27 * high + 0.32 * dusk
  soft.color.lerpColors(clearSky, duskSky, dusk)
  soft.intensity = 1.144 + 0.15 * high - 0.364 * dusk
  sky.intensity = 0.76 + 0.06 * high - 0.05 * dusk
  fill.color.lerpColors(fillLight, lampLight, dusk)
  fill.intensity = 1.03 - 0.1 * high - 0.035 * dusk
  const dir = climate.sun.value.set(0.82 - 1.42 * progress, 0.92 + 0.43 * high - 0.41 * dusk, -1).normalize()
  key.position.copy(key.target.position).addScaledVector(dir, key.userData.climate.distance)
}
