import * as T from 'three'
import type { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Meter the linear scene before bloom. Limit individual samples so muzzle
// flashes and deep shadows have little influence on overall exposure.
const meter = `
uniform sampler2D sceneLight;
uniform sampler2D handsDepth;
uniform sampler2D history;
uniform bool hasHistory;
uniform float baseExposure;
uniform vec2 response;
void main(){
  float previous=hasHistory?texelFetch(history,ivec2(0),0).r:0.;
  float sum=0., weight=0.;
  for(int y=0;y<8;y++){
    for(int x=0;x<12;x++){
      vec2 uv=(vec2(float(x),float(y))+.5)/vec2(12.,8.);
      vec2 offset=uv-.5;
      float w=(1.-1.8*dot(offset,offset))*step(.99999,texture2D(handsDepth,uv).r);
      float luminance=dot(texture2D(sceneLight,uv).rgb,vec3(.2126,.7152,.0722));
      sum+=w*log2(clamp(luminance*baseExposure,.008,2.));
      weight+=w;
    }
  }
  // A partial correction towards 18% grey preserves the level's lighting.
  float target=previous;
  if(weight>0.)target=clamp(.24*(log2(.18)-sum/weight),-.36,.32);
  float alpha=target<previous?response.x:response.y;
  gl_FragColor=vec4(mix(previous,target,alpha),0.,0.,1.);
}`

export class Exposure {
  private read = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    format: T.RedFormat,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthBuffer: false,
  })
  private write = this.read.clone()
  private material: T.ShaderMaterial
  private lastTime = 0
  private ready = false

  constructor(vertexShader: string, light: T.Texture, depth: T.DepthTexture) {
    this.material = new T.ShaderMaterial({
      vertexShader,
      fragmentShader: meter,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        sceneLight: { value: light },
        handsDepth: { value: depth },
        history: { value: null },
        hasHistory: { value: false },
        baseExposure: { value: 1 },
        response: { value: new T.Vector2() },
      },
    })
  }

  reset() {
    this.lastTime = 0
    this.ready = false
  }

  update(renderer: T.WebGLRenderer, quad: FullScreenQuad, time: number, baseExposure: number) {
    const elapsed = time - this.lastTime
    // The film clock is zero in reduced motion. A paused clock holds the
    // current exposure without accumulating additional adaptation frames.
    // Seeking or resuming across a cut must not integrate the new frame's
    // luminance over the entire unobserved interval.
    if (!this.lastTime || time <= 0 || elapsed < 0 || elapsed > 0.5) {
      this.lastTime = time
      this.ready = false
      return null
    }
    if (!elapsed) return this.ready ? this.read.texture : null
    this.lastTime = time
    const u = this.material.uniforms
    u.history.value = this.ready ? this.read.texture : null
    u.hasHistory.value = this.ready
    u.baseExposure.value = baseExposure
    // Contract faster in bright light than we open up in darkness.
    u.response.value.set(-Math.expm1(-3.4 * elapsed), -Math.expm1(-1.6 * elapsed))
    quad.material = this.material
    renderer.setRenderTarget(this.write)
    quad.render(renderer)
    const previous = this.read
    this.read = this.write
    this.write = previous
    this.ready = true
    return this.read.texture
  }

  dispose() {
    this.material.dispose()
    this.read.dispose()
    this.write.dispose()
  }
}
