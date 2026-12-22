import * as T from "three"
import { accessoryMap } from "./contact"
import { station, conferenceTop } from "./seat"
import { fixtures, fixtureSpan, localLightShader } from "./practicals"

/** Wszystkie wykończenia da się połączyć w jeden bufor, również po obrocie mebla.
 * Ostatnia współrzędna materiału jest stała na całym trójkącie. */
export type Color = number | string
export type Shade = Color | { tint: Color; finish: number }
const family =
  (finish: number) =>
  (tint: Color): Shade => ({ tint, finish })
export const oak = family(1),
  textile = family(2),
  glaze = family(3),
  metal = family(4),
  stone = family(5)
export const hairFinish = 7
export const skinTone = family(6),
  hairTone = family(hairFinish),
  leafTone = family(8),
  luminous = family(9)
export const turf = family(10),
  inkPaper = family(11),
  denim = family(12),
  rubber = family(13),
  desktop = family(14),
  veinedLeaf = family(15),
  conferenceWood = family(16),
  keyFinish = family(17)
export const climate = {
  sun: { value: new T.Vector3(0.55, 1, -1).normalize() },
  warmth: { value: 0 },
  room: { value: 0 },
}

/** Bezszwowe pola szumu o różnych częstotliwościach. Raz na całą sesję.
 * R = drobny relief, G = usłojenie cięte wzdłuż X, B = skupiska, A = drobne ziarno. */
let grainMap: T.DataTexture | undefined
function grain() {
  if (grainMap) return grainMap
  const size = 512,
    pixels = new Uint8Array(size * size * 4)
  let seed = 812216
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function smoothField(w: number, h: number) {
    const a = Float32Array.from({ length: w * h }, rand)
    return (x: number, y: number) => {
      const u = x * w,
        v = y * h,
        i = Math.floor(u),
        j = Math.floor(v)
      let fx = u - i,
        fy = v - j
      fx = fx * fx * (3 - 2 * fx)
      fy = fy * fy * (3 - 2 * fy)
      const left = i & (w - 1),
        right = (i + 1) & (w - 1),
        top = (j & (h - 1)) * w,
        bottom = ((j + 1) & (h - 1)) * w
      const a0 = a[top + left] * (1 - fx) + a[top + right] * fx
      return a0 * (1 - fy) + (a[bottom + left] * (1 - fx) + a[bottom + right] * fx) * fy
    }
  }
  const low = smoothField(4, 4),
    m = smoothField(16, 16),
    t = smoothField(32, 32),
    h = smoothField(64, 64),
    s = smoothField(128, 128)
  const rings = smoothField(4, 128),
    fiber = smoothField(16, 256),
    wav = smoothField(4, 16)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        i = (y * size + x) * 4
      const a = low(u, v),
        b = m(u, v),
        c = t(u, v),
        d = h(u, v),
        e = s(u, v),
        r = rand()
      const warp = v + (wav(u, v) - 0.5) * 0.032 + (a - 0.5) * 0.085 + 0.003 * (c - 0.5)
      pixels[i] = 255 * (0.15 * b + 0.2 * c + 0.23 * d + 0.19 * e + 0.23 * r)
      pixels[i + 1] =
        255 *
        (rings(u, warp) * 0.43 +
          fiber(u, warp) * 0.28 +
          0.17 * (0.5 + 0.5 * Math.sin(Math.PI * 2 * warp * 35)) +
          0.12 * r)
      pixels[i + 2] = 255 * (a * 0.34 + b * 0.3 + c * 0.2 + d * 0.11 + e * 0.05)
      pixels[i + 3] = r * 255
    }
  const tex = new T.DataTexture(pixels, size, size, T.RGBAFormat)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  grainMap = tex
  return tex
}

const varyings = /* glsl */ `
varying vec3 vSurface;
varying vec3 vPlace;
`
const shared = /* glsl */ `
uniform sampler2D patina;
uniform sampler2D contactMap;
uniform vec3 sunVector;
uniform float warmth;
uniform float locationId;
`
const finishCode = /* glsl */ `
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 vec3 eye=normalize(vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z));
 vec3 base=diffuseColor.rgb;
 float fresnel=pow(1.-clamp(dot(wn,eye),0.,1.),3.);
 float ao=1.,gleam=.022,gloss=38.,fuzz=.0;
 int surface=int(vSurface.z+.5);
 vec2 uvp=vSurface.xy;
 if(surface==14||surface==16){
   vec2 local=(uvp-.5)*(surface==14?vec2(${station.width},${station.depth}):vec2(${conferenceTop.width},${conferenceTop.depth}));
   uvp=vec2(local.x+.31*local.y,local.y-.03);
 }
 vec4 detail=texture2D(patina,uvp*.66);
 vec3 glint=vec3(1.);
 float sun=max(0.,dot(wn,sunVector));
 float back=max(0.,dot(-wn,sunVector));
 float facing=max(0.,dot(wn,normalize(vec3(5.,4.,5.))));
 if(surface==1||surface==14||surface==16){
   float knots=texture2D(patina,uvp*vec2(.33,.56)).g;
   float pale=texture2D(patina,uvp*vec2(.35,.12)).b;
   ao=.975+.38*(pale-.5)+.78*(knots-.5)+.1*(detail.a-.5);
   gleam=.057;gloss=45.;
 }else if(surface==2||surface==12){
   ao=.987+.62*(detail.r-.5)+.38*(detail.a-.5);
   fuzz=surface==2?.115:.076;
   gleam=.01;
 }else if(surface==18){
   // Posadzka ma własny wzór, cienie i fugi. Brak dodatkowej warstwy szumu kamienia.
   gleam=.009;
 }else if(surface==3){
   gleam=.34;gloss=79.;
 }else if(surface==4){
   gleam=.63;gloss=63.;glint=mix(vec3(1.),base,.48);
   float band=reflect(-eye,wn).y;
   outgoingLight+=glint*(.16*smoothstep(.05,.4,band)+.26*exp(-abs(band-.16)*19.)+.07*fresnel);
 }else if(surface==5){
   ao=.965+.45*(detail.r-.5)+.29*(detail.b-.5)+.12*(detail.a-.5);
   gleam=.012;
 }else if(surface==6){
   gleam=.092;gloss=21.;
   outgoingLight+=base*vec3(.35,.219,.156)*(.64*back+.54*fresnel+.41*facing);
 }else if(surface==7){
   float wave=texture2D(patina,uvp*vec2(.237,.924)).g;
   ao=.928+.69*(wave-.5)+.19*(detail.g-.5);
   gleam=.054+.036*wave;gloss=32.;fuzz=.049;
   glint=mix(vec3(1.,.839,.66),base,.236);
   outgoingLight+=base*back*vec3(.32,.147,.05);
 }else if(surface==15){
   // Główny nerw i pary ukośnych żyłek zwężają się przy brzegu liścia.
   float u=abs(uvp.x), t=uvp.y;
   float mid=1.-smoothstep(.006,.073+.022*t,u);
   float veins=abs(fract(6.7*t-1.153*u*(.5+.5*t)-.19*u*u+.058*detail.r)-.5);
   float branch=(1.-smoothstep(.0,.105,veins))*(1.-smoothstep(.12,1.,u));
   float edge=smoothstep(.77,1.,u);
   ao=.86+.34*(detail.b-.5)+.19*(detail.r-.5)+.216*t+.149*edge;
   gleam=.061;gloss=37.;fuzz=.024;
   outgoingLight+=base*vec3(1.34,.83,.253)*back*.64;
   outgoingLight*=vec3(.895,.99,.943)+vec3(.519,.299,.112)*(mid+.54*branch+edge*.42);
 }else if(surface==8){
   ao=.98+.5*(detail.r-.5)+.38*(detail.b-.5);
   gleam=.054;gloss=22.;fuzz=.056;
   outgoingLight+=base*vec3(1.14,.91,.39)*back*.59;
 }else if(surface==9){
   outgoingLight=mix(outgoingLight,base*1.74,.94);
   gleam=0.;
 }else if(surface==10){
   ao=.956+.69*(detail.b-.5)+.87*(detail.r-.5)+.44*(detail.a-.5);
   gleam=.004;fuzz=.055;
 }else if(surface==11){
   gleam=.01;
 }else if(surface==13){
   gleam=.017;ao=.965+.37*(detail.r-.5);
 }
 vec3 sunTint=mix(vec3(1.,.806,.49),vec3(1.,.47,.16),warmth);
 vec3 skyTint=vec3(.73,.88,1.);
 float facingLight=max(0.,dot(wn,normalize(eye+sunVector)));
 float highlight=pow(facingLight,gloss);
 float studio=pow(max(0.,dot(wn,normalize(eye+normalize(vec3(-.6,.68,.74))))),gloss);
 float occ=mix(1.,.75,smoothstep(.14,1.,1.-vPlace.y)*smoothstep(.0,.85,1.-wn.y));
 float energy=clamp(dot(reflectedLight.directDiffuse,vec3(.32,.43,.25))/max(.02,dot(base,vec3(.32,.43,.25))),.0,1.15);
 vec3 bounce=vec3(.082,.043,.027)*max(0.,.5-wn.y)*max(0.,1.-.32*vPlace.y);
 outgoingLight+=base*(sunTint*.083*energy*sun+bounce);
 outgoingLight*=clamp(ao,.33,1.47)*mix(1.,occ,.64);
 outgoingLight+=gleam*glint*(sunTint*highlight*(.21+energy*1.12)+skyTint*studio*.56+fresnel*.43);
 if(surface!=9)outgoingLight+=localLights(vPlace,wn,eye,gloss,gleam,base);
 outgoingLight+=(fuzz+gleam*.034)*fresnel*(.32+.92*sun)*(.5+base);
 outgoingLight+=fresnel*sunTint*(.028+.129*sun)*.82;
 // Odbite światło od okien na krawędziach postaci.
 if(surface==7||surface==6||surface==2||surface==12){
    float silhouette=pow(1.-clamp(dot(wn,eye),0.,1.),1.79);
    outgoingLight+=sunTint*silhouette*(.035+.357*sun)*.79;
 }
 if(surface==17){
   float printMask=texture2D(contactMap,vSurface.xy).b;
   outgoingLight*=mix(vec3(1.),vec3(.108,.139,.166),printMask);
 }
 if(surface==14||surface==16){
   vec2 stamp=texture2D(contactMap,vSurface.xy).rg;
   float contact=surface==14 ? stamp.r : stamp.g;
   outgoingLight*=mix(vec3(.135,.062,.015),vec3(1.),contact);
 }
 // Łagodne przejście świateł przed zapisaniem do ośmiobitowego bufora sRGB.
 // Zachowuje drobne słoje jasnego drewna oraz pełny odcień skóry pod słońce.
 if(surface!=9){
    vec3 shine=max(vec3(0.),outgoingLight-.562);
    outgoingLight=min(outgoingLight,.562)+shine/(1.+shine*1.83);
 }
`

/** Pomieszczenie, skóra, emalia i tkaniny korzystają z tych samych map cieni. */
export function surfaceMaterial(mapped?: T.Texture) {
  const material = new T.MeshLambertMaterial({ vertexColors: !mapped, map: mapped ?? null })
  material.customProgramCacheKey = () => (mapped ? "floor-finish-1" : "studio-finish-1")
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      fixtures: { value: fixtures },
      fixtureSpan,
      contactMap: { value: accessoryMap() },
      patina: { value: grain() },
      sunVector: climate.sun,
      warmth: climate.warmth,
      locationId: climate.room,
    })
    shader.vertexShader =
      (mapped ? "" : "attribute vec3 surface;\n") +
      varyings +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vPlace=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
          #else
            vPlace=(modelMatrix*vec4(position,1.)).xyz;
          #endif
          vSurface=` +
          (mapped ? "vec3(vPlace.xz,18.)" : "surface") +
          ";",
      )
    shader.fragmentShader =
      varyings +
      shared +
      localLightShader +
      shader.fragmentShader.replace("#include <opaque_fragment>", finishCode + "\n#include <opaque_fragment>")
  }
  return material
}
