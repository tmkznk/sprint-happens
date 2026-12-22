import * as T from "three"
import type { Furniture } from "../engine/types"
import { dimensions } from "../engine/grid"
import { station } from "./seat"

/** Na każdą komórkę mapy światła przypadają tylko dwa źródła. Koszt cieniowania
 * pojedynczego piksela nie rośnie przy dokupowaniu kolejnych biurek. */
export const fixtureSpan = { value: 25 }
const size = 160,
  origin = -3
const pixels = new Float32Array(size * size * 4)
export const fixtures = new T.DataTexture(pixels, size, size, T.RGBAFormat, T.FloatType)
fixtures.magFilter = fixtures.minFilter = T.NearestFilter
fixtures.generateMipmaps = false
export function taskLighting(items: readonly Furniture[], span = 25) {
  fixtureSpan.value = span
  pixels.fill(-64)
  const plot = (x: number, z: number, channel: 0 | 2, angle?: number) => {
    const toIndex = (n: number) => Math.max(0, Math.min(size - 1, Math.floor(((n - origin) * size) / span)))
    const x0 = toIndex(x - 1.754),
      x1 = toIndex(x + 1.754),
      y0 = toIndex(z - 1.754),
      y1 = toIndex(z + 1.754)
    const sn = Math.sin(angle ?? 0),
      cs = Math.cos(angle ?? 0)
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const wx = ((i + 0.5) * span) / size + origin,
          wz = ((j + 0.5) * span) / size + origin
        const idx = (j * size + i) * 4 + channel
        const dx = wx - x,
          dz = wz - z
        if (angle !== undefined && dx * sn + dz * cs < -0.05) continue
        const original = (pixels[idx] - wx) ** 2 + (pixels[idx + 1] - wz) ** 2
        if (dx * dx + dz * dz >= original) continue
        pixels[idx] = x
        pixels[idx + 1] = z
      }
  }
  for (const f of items)
    if (f.kind === "desk") {
      const { w, h } = dimensions(f)
      const yaw = (-Math.PI * f.rotation) / 180,
        s = Math.sin(yaw),
        c = Math.cos(yaw)
      const x = f.x + (w - 1) / 2,
        z = f.y + (h - 1) / 2
      const lx = station.lampX + 0.356 * Math.cos(station.lampTurn) + 0.042 * Math.sin(station.lampTurn)
      const lz = station.lampZ - 0.356 * Math.sin(station.lampTurn) + 0.042 * Math.cos(station.lampTurn)
      plot(x + c * lx + s * lz, z - s * lx + c * lz, 0)
      plot(x + s * (station.monitorZ + 0.08), z + c * (station.monitorZ + 0.08), 2, yaw)
    }
  fixtures.needsUpdate = true
}

export const localLightShader = /* glsl */ `
uniform sampler2D fixtures;
uniform float fixtureSpan;
vec3 contribution(vec3 origin,vec3 p,vec3 n,vec3 eye,float gloss,float gleam,vec3 albedo,float strength){
  vec3 ray=origin-p;
  float fall=dot(ray,ray);
  vec3 source=ray*inversesqrt(max(.002,fall));
  float reach=(1.-smoothstep(.85,2.77,fall))/(1.+4.7*fall);
  float reflection=pow(max(0.,dot(n,normalize(eye+source))),gloss)*gleam;
  float diffuse=max(0.,dot(n,source));
  return (albedo*(diffuse+.077)+reflection)*reach*strength;
}
vec3 localLights(vec3 p,vec3 n,vec3 eye,float gloss,float gleam,vec3 albedo) {
  vec4 positions=texture2D(fixtures,(p.xz+3.)/fixtureSpan);
  vec3 result=vec3(0.);
  if(positions.x>-20.){
    vec3 lamp=vec3(positions.x,1.465,positions.y);
    float cone=smoothstep(.15,.83,normalize(lamp-p).y);
    float intensity=(.07+cone)*smoothstep(.29,.83,p.y);
    result+=vec3(1.,.57,.14)*contribution(lamp,p,n,eye,gloss,gleam,albedo,intensity*(.83+warmth*1.48));
  }
  if(positions.z>-20.){
    vec3 display=vec3(positions.z,1.5,positions.w);
    result+=vec3(.29,.69,1.)*contribution(display,p,n,eye,gloss,gleam,albedo,.42+warmth*.83);
  }
  if(locationId>1.5){
    vec3 ceiling=vec3(11.331,3.349,1.49);
    float power=1.-smoothstep(.31,10.36,dot(p.xz-ceiling.xz,p.xz-ceiling.xz));
    result+=albedo*vec3(1.,.692,.342)*max(0.,dot(n,normalize(ceiling-p)))*power*(.221+.31*warmth);
  }
  return result;
}
`
