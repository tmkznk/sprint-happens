import * as T from "three"
import type { OfficeCamera } from "./camera"
import { buildingLayers, dividerLayer, type WallStack } from "./glazing"
import { Reflections, type Mirror } from "./mirror"
import { Mosaic } from "./mosaic"

// Cztery próbki dwuliniowe obejmują 16 pikseli oryginalnego obrazu.
// Mały bufor jasnych partii eliminuje czerwone punkty przy ruchu kamery.
const lights = /* glsl */ `
 uniform sampler2D beauty;
 uniform vec2 texel;
 varying vec2 coord;
 vec3 flare(vec2 offset){
   vec3 c=texture2D(beauty,coord+offset*texel).rgb;
   float peak=dot(c,vec3(.436,.494,.07));
   return c*smoothstep(.525,.853,peak);
 }
 void main(){
   vec3 irradiance=flare(vec2(-1.,1.))+flare(vec2(1.,1.))+flare(vec2(1.,-1.))+flare(vec2(-1.,-1.));
   gl_FragColor=vec4(irradiance*.25,1.);
 }
`

/** Orthographic ambient obscurance. Dwie przeciwległe próbki znoszą się na
 * pochyłej płaszczyźnie. Zasięg jest określony w jednostkach sceny. */
const finish = /* glsl */ `
  uniform sampler2D beauty;
  uniform sampler2D depthTex;
  uniform sampler2D lightMap;
  uniform vec2 texel;
  uniform float px;
  uniform float depthSpan;
  varying vec2 coord;

  // Głębia ostrości w podglądzie zależy od odległości od płaszczyzny
  // przechodzącej przez punkt obrotu kamery. Sąsiedni, ostry obiekt
  // nie zostawia kolorowej obwódki na dalszym tle.
  uniform vec3 lens;
  float defocusAt(float depth) {
    float gap=abs(depth-lens.x)*depthSpan;
    return smoothstep(lens.y,lens.y*3.1,gap);
  }
  vec3 bokeh(vec3 center,float blur,float radius) {
    vec2 axis=vec2(1.,0.);
    mat2 stepAngle=mat2(-.73737,.67549,-.67549,-.73737);
    vec3 sum=center*1.52;
    float weight=1.52;
    for(int i=0;i<13;i++){
      float r=sqrt((float(i)+.4)/13.);
      vec2 uv=coord+axis*texel*radius*r;
      vec4 c=texture2D(beauty,uv);
      float neighbor=defocusAt(texture2D(depthTex,uv).r);
      float w=smoothstep(.04,.64,neighbor/blur)*(1.-.39*r*r);
      sum+=c.rgb*w;
      weight+=c.a*w;
      axis=stepAngle*axis;
    }
    return sum/weight;
  }
  float hash(vec2 p){
    return fract(52.982 * fract(dot(p,vec2(.06711056,.00583715))));
  }
  float visibility(float h,float radius){
    return h*inversesqrt(h*h+radius*radius+.00002)*(1.-smoothstep(.06,1.14,abs(h)));
  }
  float contact(float z,vec2 dir,float r){
    vec2 delta=texel*dir*r;
    float a=(z-texture2D(depthTex,coord+delta).x)*depthSpan;
    float b=(z-texture2D(depthTex,coord-delta).x)*depthSpan;
    float s=r/px;
    return max(0.,visibility(a,s)+visibility(b,s)-.095);
  }
  void main(){
    vec4 beautySample=texture2D(beauty,coord);
    if(beautySample.a<.004){gl_FragColor=vec4(0.);return;}
    float depth=texture2D(depthTex,coord).x;
    vec3 rgb=beautySample.rgb/max(.001,beautySample.a);
    if(depth<.99999){
      float blur=lens.z>0.?defocusAt(depth):0.;
      float radius=blur*lens.z;
      if(radius>.45)rgb=bokeh(rgb,blur,radius);
      float n=hash(floor(gl_FragCoord.xy));
      float phase=(n-.5)*.81;
      vec2 axis=vec2(cos(phase),sin(phase));
      mat2 spin=mat2(.36235775,.93203909,-.93203909,.36235775);
      float ao=0.;
      vec3 glow=vec3(0.);
      vec2 scatter=vec2(1.,0.);
      float extent=clamp(px*.087,3.8,28.);
      for(int i=0;i<12;i++){
        float f=(float(i)+n)/12.;
        float radius=1.6+f*f*max(6.,px*.54);
        ao+=contact(depth,axis,radius);
        if(i<8){
          float t=float(i)*.125;
          vec2 offset=texel*scatter*extent*(.27+t);
          glow+=texture2D(lightMap,coord+offset).rgb*(1.-t*.52);
          scatter=spin*scatter;
        }
        axis=spin*axis;
      }
      float shade=(1.-exp(-.111*ao))*(1.-blur*.45);
      rgb*=1.-vec3(.77,.85,.86)*shade;
      rgb+=glow*vec3(.017,.015,.013);
      rgb=max(vec3(0.),rgb);
      float lum=dot(rgb,vec3(.22,.7,.08));
      rgb=mix(vec3(lum),rgb,1.037);
      rgb=rgb*vec3(1.055,1.019,.989)+vec3(.0012,.0014,.0024);
      rgb=(rgb*(1.46*rgb+.63))/(rgb*(1.31*rgb+.76)+.14) * (rgb+.142);
      rgb=mix(rgb,1.-exp(-rgb*1.67),.11);
    }
    gl_FragColor=vec4(rgb,beautySample.a);
    #include <colorspace_fragment>
    gl_FragColor.rgb*=gl_FragColor.a;
  }
`
const glazing = /* glsl */ `
  uniform sampler2D facadeMap;
  uniform sampler2D facadeDepth;
  uniform sampler2D insideDepth;
  uniform float amount;
  uniform float depthWeight;
  varying vec2 coord;
  void main(){
    vec4 wall=texture2D(facadeMap,coord);
    if(wall.a<.004) discard;
    float wallZ=texture2D(facadeDepth,coord).x;
    gl_FragDepth=wallZ;
    if(depthWeight<1.){
      float behind=texture2D(insideDepth,coord).x;
      if(behind<wallZ)discard;
      gl_FragDepth=mix(behind,wallZ,depthWeight);
    }
    vec3 rgb=wall.rgb/max(.004,wall.a);
    gl_FragColor=vec4(rgb,wall.a*amount);
    #include <colorspace_fragment>
  }
`
export class Finish {
  private reflections = new Reflections()
  private mosaic = new Mosaic()
  private target: T.WebGLRenderTarget
  private facade = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    colorSpace: T.SRGBColorSpace,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  // Kopia głębokości jest potrzebna wyłącznie w trakcie przejścia.
  private inside = new T.WebGLRenderTarget(1, 1, {
    format: T.RedFormat,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  private highlights = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private prefilter: T.ShaderMaterial
  private composite: T.ShaderMaterial
  private plane = new T.Scene()
  private eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private rig = new T.ArrayCamera()
  private viewport = new T.Vector4()
  private grade: T.ShaderMaterial
  private pass: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private size = new T.Vector2()
  constructor(
    private renderer: T.WebGLRenderer,
    private mirrors: Mirror[],
  ) {
    this.rig.matrixAutoUpdate = false
    for (const layer of buildingLayers) this.rig.layers.enable(layer)
    this.target = new T.WebGLRenderTarget(1, 1, {
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
      colorSpace: T.SRGBColorSpace,
      samples: Math.min(4, renderer.capabilities.maxSamples),
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
    })
    const vertexShader = "varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}"
    const texel = { value: new T.Vector2(1, 1) },
      beauty = { value: this.target.texture }
    this.composite = new T.ShaderMaterial({
      uniforms: {
        depthWeight: { value: 1 },
        insideDepth: { value: this.facade.depthTexture },
        facadeMap: { value: this.facade.texture },
        facadeDepth: { value: this.facade.depthTexture },
        amount: { value: 1 },
      },
      vertexShader,
      fragmentShader: glazing,
      transparent: true,
      depthTest: true,
    })
    this.prefilter = new T.ShaderMaterial({
      uniforms: { beauty, texel },
      vertexShader,
      fragmentShader: lights,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    })
    const material = (this.grade = new T.ShaderMaterial({
      uniforms: {
        beauty,
        depthTex: { value: this.target.depthTexture },
        lightMap: { value: this.highlights.texture },
        texel,
        px: { value: 1 },
        depthSpan: { value: 180 },
        lens: { value: new T.Vector3(0, 1, 0) },
      },
      vertexShader,
      fragmentShader: finish,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    }))
    this.pass = new T.Mesh(new T.PlaneGeometry(2, 2), material)
    this.pass.frustumCulled = false
    this.plane.add(this.pass)
    renderer.info.autoReset = false
  }
  render(
    scene: T.Scene,
    camera: OfficeCamera,
    walls: WallStack = [],
    photo = false,
    hips: readonly T.Vector3[] = [],
  ) {
    const r = this.renderer
    r.info.reset()
    r.getDrawingBufferSize(this.size)
    const { x, y } = this.size
    this.target.setSize(x, y)
    // Drobne krawędzie szprosów i okapu potrzebują wygładzania zwłaszcza
    // przy jednej próbce na piksel CSS. Na ekranach Retina oszczędzamy pamięć.
    const samples = r.getPixelRatio() < 1.45 && x * y < 2_180_000 ? this.target.samples : 0
    if (samples !== this.facade.samples) {
      this.facade.samples = samples
      this.facade.dispose()
    }
    this.facade.setSize(x, y)
    this.highlights.setSize(Math.ceil(x / 4), Math.ceil(y / 4))
    const u = this.grade.uniforms
    u.px.value = camera.scale * r.getPixelRatio()
    u.depthSpan.value = camera.view.far - camera.view.near
    const lens = u.lens.value as T.Vector3
    if (photo && !camera.overhead) {
      const size = Math.min(x, y)
      const span = size / u.px.value
      const center = camera.capture().point.project(camera.view)
      lens.set(
        0.5 + 0.5 * center.z,
        Math.max(0.824, span * 0.167),
        Math.min(7.5, size * 0.0062) * (1 - 0.82 * T.MathUtils.smoothstep(span, 6, 22)),
      )
    } else lens.z = 0
    u.texel.value.set(1 / x, 1 / y)
    // Wspólna kamera obejmuje cztery elewacje i wnętrze przy obliczaniu cieni.
    // Jej jedyny widok rysuje samo wnętrze. Światło nie zmienia się przy obrocie.
    const views: T.Camera[] = this.rig.cameras
    views[0] = camera.view
    camera.view.viewport = this.viewport.set(0, 0, x, y)
    this.rig.matrix.copy(camera.view.matrixWorld)
    this.rig.matrixWorldNeedsUpdate = true
    this.rig.projectionMatrix.copy(camera.view.projectionMatrix)
    const mask = camera.view.layers.mask,
      update = r.shadowMap.autoUpdate,
      clipping = r.localClippingEnabled,
      clear = r.autoClear
    try {
      r.localClippingEnabled = false
      this.reflections.render(r, scene, camera.view, this.mirrors, walls, u.px.value, hips, this.mosaic)
      r.localClippingEnabled = !!camera.cutaway
      r.setRenderTarget(this.target)
      r.render(scene, this.rig)
      r.shadowMap.autoUpdate = false
      this.mosaic.render(r, this.target, camera.view, hips)
      this.pass.material = this.composite
      const blend = this.composite.uniforms
      // Jeden bufor wielokrotnego użytku. Najpierw rysujemy pełną elewację
      // razem z wnękami i ramami, a dopiero potem nakładamy ją na biuro.
      // Dzięki temu detale tej samej ściany nie sumują swoich kryć.
      for (const side of walls) {
        // Zerowe krycie nie zapisuje koloru, obrysu ani głębokości przed wnętrzem.
        if (side.opacity <= 0) continue
        const weight = T.MathUtils.smoothstep(side.opacity, 0, 0.9)
        blend.depthWeight.value = weight
        // Łagodnie przenosimy też płaszczyznę cieniowania i ostrości.
        if (weight < 1) {
          this.inside.setSize(x, y)
          r.initRenderTarget(this.inside)
          r.copyTextureToTexture(this.target.depthTexture!, this.inside.depthTexture!)
          blend.insideDepth.value = this.inside.depthTexture
        } else blend.insideDepth.value = this.facade.depthTexture
        camera.view.layers.set(side.layer)
        r.setRenderTarget(this.facade)
        r.autoClear = true
        r.render(scene, camera.view)
        blend.amount.value = side.opacity
        r.setRenderTarget(this.target)
        r.autoClear = false
        r.render(this.plane, this.eye)
      }
      // Szyby i przygaszone działówki potrzebują gotowego tła wraz z jego
      // głębokością. W przeciwnym razie elewacja z tyłu zasłania ich górę.
      if (camera.chapter !== 0) {
        camera.view.layers.set(dividerLayer)
        r.autoClear = false
        r.render(scene, camera.view)
      }
    } finally {
      camera.view.layers.mask = mask
      r.shadowMap.autoUpdate = update
      r.localClippingEnabled = clipping
      r.autoClear = clear
    }
    this.pass.material = this.prefilter
    r.setRenderTarget(this.highlights)
    r.render(this.plane, this.eye)
    this.pass.material = this.grade
    r.setRenderTarget(null)
    r.render(this.plane, this.eye)
  }
  dispose() {
    this.mosaic.dispose()
    this.reflections.dispose()
    this.target.dispose()
    this.facade.dispose()
    this.inside.dispose()
    this.pass.geometry.dispose()
    this.prefilter.dispose()
    this.composite.dispose()
    this.highlights.dispose()
    this.grade.dispose()
  }
}
