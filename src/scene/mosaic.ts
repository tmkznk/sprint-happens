import * as T from "three"

// Próbkujemy tylko mały prostokąt wokół bioder. Ten sam bufor 7 × 4
// służy każdej postaci i każdemu lustru niezależnie od rozdzielczości.
export class Mosaic {
  private pixels = new T.WebGLRenderTarget(7, 4, {
    depthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    colorSpace: T.SRGBColorSpace,
  })
  private center = { value: new T.Vector3() }
  private span = { value: new T.Vector2() }
  private depth = { value: 0 }
  private capture = new T.ShaderMaterial({
    uniforms: {
      center: this.center,
      span: this.span,
      depth: this.depth,
      colorMap: { value: null },
      depthMap: { value: null },
    },
    vertexShader: `
      varying vec2 coord;
      uniform vec3 center;
      uniform vec2 span;
      void main() {
        coord = .5 * (center.xy + position.xy * span + 1.);
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D colorMap, depthMap;
      uniform vec3 center;
      uniform float depth;
      void main() {
        float z = texture2D(depthMap, coord).r * 2. - 1.;
        gl_FragColor = abs(z - center.z) < depth ? texture2D(colorMap, coord) : vec4(0.);
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
  })
  private overlay = new T.ShaderMaterial({
    uniforms: {
      center: this.center,
      span: this.span,
      depth: this.depth,
      pixels: { value: this.pixels.texture },
    },
    vertexShader: `
      varying vec2 coord;
      uniform vec3 center;
      uniform vec2 span;
      uniform float depth;
      void main() {
        coord = uv;
        gl_Position = vec4(center.xy + position.xy * span, center.z - depth, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D pixels;
      void main() {
        gl_FragColor = texture2D(pixels, coord);
        if (gl_FragColor.a < .01) discard;
        #include <colorspace_fragment>
      }
    `,
    depthWrite: false,
  })
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.capture)

  render(
    r: T.WebGLRenderer,
    source: T.WebGLRenderTarget,
    view: T.OrthographicCamera,
    hips: readonly T.Vector3[],
  ) {
    if (!hips.length) return
    const center = this.center.value
    const span = this.span.value.set(
      (this.pixels.width * 0.072 * view.zoom) / (view.right - view.left),
      (this.pixels.height * 0.072 * view.zoom) / (view.top - view.bottom),
    )
    this.depth.value = (2 * 0.315) / (view.far - view.near)
    this.capture.uniforms.colorMap.value = source.texture
    this.capture.uniforms.depthMap.value = source.depthTexture
    this.quad.frustumCulled = false
    const clear = r.autoClear
    try {
      r.autoClear = false
      for (const point of hips) {
        center.copy(point).project(view)
        if (Math.abs(center.z) > 1 || Math.abs(center.x) > 1 + span.x || Math.abs(center.y) > 1 + span.y)
          continue
        this.quad.material = this.capture
        r.setRenderTarget(this.pixels)
        r.render(this.quad, view)
        // Test głębokości zachowuje przedmioty przed postacią. Szyby
        // i przygaszone ściany nałożymy dopiero na gotową mozaikę.
        this.quad.material = this.overlay
        r.setRenderTarget(source)
        r.render(this.quad, view)
      }
    } finally {
      r.autoClear = clear
    }
  }

  dispose() {
    this.pixels.dispose()
    this.capture.dispose()
    this.overlay.dispose()
    this.quad.geometry.dispose()
  }
}
