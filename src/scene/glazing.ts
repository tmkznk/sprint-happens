import * as T from "three"
import { surfaceMaterial } from "./surfaces"

/** W kamerze ortograficznej kąt obserwacji jest wspólny dla całej tafli.
 * Smugi odbitego światła przesuwają się przy obrocie kamery i skrzydła.
 * Krycie materiału pozostaje sterowane razem z resztą przegrody. */
export function glassMaterial(opacity: number) {
  const material = new T.MeshBasicMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    opacity,
  })
  material.forceSinglePass = true
  material.onBeforeCompile = (shader) => {
    const pane = "varying vec2 paneUV; varying vec2 paneXY; varying vec3 eye;\n"
    shader.vertexShader =
      pane +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        /* glsl */ `
      #include <begin_vertex>
      paneUV = uv;
      paneXY = position.xy;
      eye = vec3(normalize(modelViewMatrix[0].xyz).z,
                 normalize(modelViewMatrix[1].xyz).z,
                 normalize(modelViewMatrix[2].xyz).z);
    `,
      )
    shader.fragmentShader =
      pane +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        /* glsl */ `
      float fresnel = pow(1.0 - min(1.0, abs(eye.z)), 3.0);
      float rim = 1.0 - smoothstep(0.0, 0.058, min(min(paneUV.x, 1.0-paneUV.x), min(paneUV.y, 1.0-paneUV.y)));
      float offset = dot(paneXY, vec2(1.0, -0.57)) + eye.x * 0.62 - eye.y * 0.29;
      float u = fract(offset / 2.45 + 0.57);
      float wide = 1.0 - smoothstep(0.043, 0.068, abs(u - 0.34));
      float fine = 1.0 - smoothstep(0.009, 0.019, abs(u - 0.44));
      float glow = 1.0 - smoothstep(0.0, 0.31, abs(u - 0.34));
      float light = 0.61 * wide + 0.78 * fine + 0.24 * glow;
      vec3 sky = mix(vec3(0.052,0.31,0.38),vec3(0.19,0.56,0.69),paneUV.y);
      diffuseColor.rgb = mix(sky, vec3(0.91,1.0,1.0), light);
      diffuseColor.a *= 0.84 + 0.85 * fresnel + 0.58 * rim + 0.66 * light;
    `,
      )
  }
  return material
}

// Stała warstwa na każdą stronę budynku. Przynależność obiektu i jego
// cień są niezależne od pozycji kamery. Kolejność na ekranie jest zmienna.
export const wallLayers = [1, 2, 3, 4] as const
export const dividerLayer = 5
export const exitLayer = 6
export const buildingLayers = [...wallLayers, dividerLayer, exitLayer]

/** Przednia elewacja jest całkowicie przezroczysta już na osi kamery.
 * Przejście odbywa się po stronie tła. Mała tolerancja obsługuje sin(π). */
export function wallOpacity(facing: number, pitch: number) {
  const away = T.MathUtils.smoothstep(facing, 1e-6, 0.32)
  const top = T.MathUtils.smoothstep(pitch, 1.316, Math.PI / 2)
  return away * (1 - top)
}

export type WallStack = { layer: number; facing: number; opacity: number }[]

/** Z progu może korzystać jedna osoba. Nakładamy ją tak jak elewację,
 * jednym kryciem dla całego modelu, bez prześwitów między częściami ciała
 * i bez zmiany materiałów współdzielonych przez pozostałych pracowników. */
export function departure() {
  let actor: T.Group | null = null
  const shadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  const coverage = { value: 1 }
  // W mapie cieni jeden próg dla wszystkich części ciała na danym pikselu.
  // Filtr PCF wygładza stopniowo rozrzedzający się cień kierunkowy.
  shadow.onBeforeCompile = (shader) => {
    shader.uniforms.coverage = coverage
    shader.fragmentShader =
      "uniform float coverage;\n" +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
       if (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) >= coverage) discard;`,
      )
  }
  function update(root: T.Group | null, opacity: number) {
    if (actor !== root) {
      actor?.traverse((o) => {
        o.layers.set(0)
        if (o instanceof T.Mesh) o.customDepthMaterial = undefined
      })
      actor = root
      actor?.traverse((o) => {
        o.layers.set(exitLayer)
        if (o instanceof T.Mesh && o.castShadow) o.customDepthMaterial = shadow
      })
    }
    coverage.value = opacity
  }
  return { update, dispose: () => shadow.dispose() }
}

export function elevations(
  north: T.Group,
  west: T.Group,
  south: T.Group,
  east: T.Group,
  corners: T.Group[] = [],
) {
  const sides: WallStack = [north, west, south, east].map((group, i) => {
    const layer = wallLayers[i]
    group.traverse((o) => o.layers.set(layer))
    return { layer, facing: 0, opacity: 1 }
  })
  // Każdy narożnik należy do lepiej widocznej z dwóch sąsiednich ścian.
  // Dzięki temu znika razem z nimi, bez zdublowania przezroczystych warstw.
  const joints = corners.map((post, i) => {
    const a = sides[i],
      b = sides[(i + 1) % 4]
    const assign = (layer: number) => post.traverse((child) => child.layers.set(layer))
    assign(a.layer)
    return () => {
      const layer = a.facing > b.facing ? a.layer : b.layer
      if (!post.layers.isEnabled(layer)) assign(layer)
    }
  })
  const order = [...sides]
  return (angle: number, pitch: number) => {
    const x = Math.sin(angle),
      z = Math.cos(angle)
    sides[0].facing = z
    sides[1].facing = x
    sides[2].facing = -z
    sides[3].facing = -x
    for (const side of sides) side.opacity = wallOpacity(side.facing, pitch)
    for (const update of joints) update()
    return order.sort((a, b) => b.facing - a.facing)
  }
}

/** Przeszklone ścianki i drzwi wewnętrzne zachowują wysokość oraz położenie zawiasów. */
export function divider(group: T.Group) {
  const frame = surfaceMaterial()
  frame.transparent = true
  const windows = new Map<T.Material, number>()
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    o.layers.set(dividerLayer)
    if (o.material.vertexColors) {
      o.material = frame
      // Najpierw pełne bryły i ościeżnice, później szyby bez zapisu głębokości.
      o.renderOrder = -1
    } else windows.set(o.material, o.material.opacity)
  })
  return (amount: number, cutaway: T.Plane[] | null = null) => {
    frame.opacity = amount
    frame.clippingPlanes = cutaway
    for (const [m, alpha] of windows) {
      m.opacity = amount * alpha
      m.clippingPlanes = cutaway
    }
  }
}
