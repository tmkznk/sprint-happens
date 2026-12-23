import * as T from "three"
import { buildingLayers, dividerLayer, type WallStack } from "./glazing"
import type { Mosaic } from "./mosaic"

const width = 0.73,
  height = 0.975

/** Płaszczyzna XY, lokalna oś +Z wskazuje pomieszczenie. */
export class Mirror extends T.Mesh<T.PlaneGeometry, T.ShaderMaterial> {
  constructor() {
    super(
      new T.PlaneGeometry(width, height),
      new T.ShaderMaterial({
        uniforms: { reflection: { value: null } },
        vertexShader: /* glsl */ `
          varying vec2 coord;
          void main(){
            coord = vec2(1.0 - uv.x, uv.y);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D reflection;
          varying vec2 coord;
          void main(){
            vec4 r = texture2D(reflection, coord);
            vec3 sky = vec3(.54,.79,.91);
            vec3 room = r.rgb + (1.0-r.a)*sky;
            gl_FragColor = vec4(room*vec3(.895,.956,.97) + vec3(.023,.035,.04), 1.0);
            #include <colorspace_fragment>
          }
        `,
      }),
    )
    this.name = "wc-reflection"
  }

  get reflecting() {
    return this.material.uniforms.reflection.value !== null
  }
}

/** Ortograficzne promienie są równoległe. Po odbiciu rzutujemy wnętrze
 * wzdłuż ich nowego kierunku na prostokąt lustra w jego lokalnym układzie.
 * Głębokość mierzymy prostopadle do tafli, więc mur za nią jest odcięty. */
export class MirrorCamera extends T.OrthographicCamera {
  private local = new T.Matrix4()
  private ray = new T.Vector3()
  private normal = new T.Vector3()

  constructor() {
    super(-width / 2, width / 2, height / 2, -height / 2, 0.001, 96)
    for (const layer of buildingLayers) this.layers.enable(layer)
  }

  align(mirror: Mirror, source: T.OrthographicCamera) {
    mirror.getWorldDirection(this.normal)
    source.getWorldDirection(this.ray).reflect(this.normal)
    if (this.ray.dot(this.normal) <= 0.001) return false
    this.position.setFromMatrixPosition(mirror.matrixWorld)
    this.lookAt(this.position.x + this.ray.x, this.position.y + this.ray.y, this.position.z + this.ray.z)
    this.updateMatrixWorld()
    this.local.copy(mirror.matrixWorld).invert()
    const { x, y, z } = this.ray.transformDirection(this.local)
    // Najwyższy promień wyznacza miejsce, w którym cały widok znajduje
    // się już pod gruntem. Pomiń dalsze pokoje przy patrzeniu z góry.
    this.far = y < 0 ? Math.min(96, ((this.position.y + height / 2 + 1) * z) / -y) : 96
    // Kamera spogląda z drugiej strony. Odwrócenie X (także w UV)
    // zachowuje kolejność wierzchołków widocznych trójkątów.
    const sx = 2 / width,
      sy = 2 / height,
      sz = 2 / (this.far - this.near)
    this.projectionMatrix
      .set(-sx, 0, (sx * x) / z, 0, 0, sy, (-sy * y) / z, 0, 0, 0, sz, -1 - this.near * sz, 0, 0, 0, 1)
      .multiply(this.local)
      .multiply(this.matrixWorld)
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert()
    return true
  }
}

/** Pierwszeństwo ma widoczny pracownik lub inny obiekt przed taflą.
 * Przeszkody sprawdzamy tylko przy trafieniu w samo lustro. */
export function mirrorAt(ray: T.Raycaster, mirrors: Mirror[], scene: T.Scene, walls: WallStack) {
  const hits: T.Intersection[] = []
  for (const mirror of mirrors) if (mirror.reflecting) mirror.raycast(ray, hits)
  const nearest = hits.sort((a, b) => a.distance - b.distance)[0]
  if (!nearest) return
  const opaque = new T.Layers()
  opaque.enable(dividerLayer)
  for (const side of walls) if (side.opacity >= 0.5) opaque.enable(side.layer)
  let blocked = false
  scene.traverseVisible((o) => {
    if (blocked || !(o instanceof T.Mesh) || o === nearest.object || !o.layers.test(opaque)) return
    if (o.material.visible === false || (o.material.transparent && o.material.opacity < 0.5)) return
    hits.length = 0
    o.raycast(ray, hits)
    const cutaway = o.material.clippingPlanes as T.Plane[] | null
    blocked = hits.some(
      (h) => h.distance < nearest.distance && !cutaway?.some((p) => p.distanceToPoint(h.point) < 0),
    )
  })
  if (!blocked) return nearest.object as Mirror
}

/** Małe bufory są współdzielone przez kolejne widoczne lustra. W odbiciu
 * występują wszystkie ściany, także te schowane przed główną kamerą. */
export class Reflections {
  private view = new MirrorCamera()
  private screen = new T.Frustum()
  private matrix = new T.Matrix4()
  private targets: T.WebGLRenderTarget[] = []
  private active: Mirror[] = []

  render(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.OrthographicCamera,
    mirrors: Mirror[],
    walls: WallStack,
    pixels: number,
    hips: readonly T.Vector3[] = [],
    mosaic?: Mosaic,
  ) {
    if (!mirrors.length) return
    this.screen.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const size = T.MathUtils.clamp(T.MathUtils.ceilPowerOfTwo(pixels), 32, 512)
    const w = Math.round(size * width),
      h = Math.round(size * height)
    // Jeden poziom odbić. Żadna tafla nie próbuje próbkować zapisywanego bufora.
    for (const mirror of mirrors) {
      mirror.material.uniforms.reflection.value = null
      if (!mirror.visible) continue
      this.active.push(mirror)
      mirror.visible = false
    }
    try {
      let i = 0
      for (const mirror of this.active) {
        if (
          !mirror.layers.isEnabled(0) &&
          !walls.some((s) => s.opacity > 0 && mirror.layers.isEnabled(s.layer))
        )
          continue
        mirror.updateWorldMatrix(true, false)
        if (!this.screen.intersectsObject(mirror) || !this.view.align(mirror, camera)) continue
        const target = (this.targets[i++] ??= new T.WebGLRenderTarget(w, h, {
          colorSpace: T.SRGBColorSpace,
          depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType),
          samples: 2,
        }))
        target.setSize(w, h)
        renderer.setRenderTarget(target)
        renderer.render(scene, this.view)
        // Mapa cieni obejmuje całą lokację. Wystarczy jedna na klatkę.
        renderer.shadowMap.autoUpdate = false
        mirror.material.uniforms.reflection.value = target.texture
        mosaic?.render(renderer, target, this.view, hips)
      }
    } finally {
      for (const mirror of this.active) mirror.visible = true
      this.active.length = 0
    }
  }

  dispose() {
    for (const target of this.targets) target.dispose()
    this.targets.length = 0
  }
}
