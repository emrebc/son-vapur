import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Keep the light transport linear until presentation. A quarter-size bright
// pass feeds a separable glow. The HUD stays in CSS and never blooms.
const vert = `varying vec2 tex;
void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`
const blur = `
varying vec2 tex;
uniform sampler2D source;
uniform vec2 stride;
uniform bool first;
vec3 readLight(vec2 coord){
  vec3 c=texture2D(source,coord).rgb;
  float l=max(max(c.r,c.g),c.b);
  if(first)c*=smoothstep(.45,1.5,l);
  return min(c,vec3(3.8));
}
void main(){
  vec3 sum=.19648255*readLight(tex);
  for(int i=0;i<3;i++){
    float d=i==0?1.411765:i==1?3.294118:5.176471;
    float w=i==0?.29690696:i==1?.0944704:.01038136;
    sum+=w*(readLight(tex+d*stride)+readLight(tex-d*stride));
  }
  gl_FragColor=vec4(sum,1.);
}`
// Half-resolution contact occlusion. View-space samples avoid a black halo
// around silhouettes. The HUD and separately lit hands bypass this pass.
const contact = `
varying vec2 tex;
uniform sampler2D depthScene;
uniform vec2 slope;
float linearDepth(vec2 st){
  float d=texture2D(depthScene,st).r;
  return .042*145./max(.042,145.-d*(145.-.042));
}
vec3 pointAt(vec2 st){
  return vec3((st*2.-1.)*slope,-1.)*linearDepth(st);
}
void main(){
  vec3 p=pointAt(tex);
  if(p.z < -22.){gl_FragColor=vec4(1.);return;}
  vec3 normal=normalize(cross(dFdx(p),dFdy(p))+vec3(0.,0.,.000001));
  float sum=0.;
  float phi=fract(dot(floor(gl_FragCoord.xy),vec2(.7833,.4183)))*6.283;
  vec2 axis=vec2(cos(phi),sin(phi));
  for(int k=0;k<12;k++){
    float rad=.03+float(k)*.018;
    vec2 samplePoint=tex+axis*rad/(slope*max(.42,-p.z)*2.);
    vec3 v=pointAt(samplePoint)-p;
    float d=length(v);
    float weight=1.-smoothstep(.08,.49,d);
    sum+=weight*max(0.,dot(normal,v)/(d+.0001)-.12);
    axis=mat2(-.73737,-.67549,.67549,-.73737)*axis;
  }
  float ao=1.-min(.57,sum*.155);
  gl_FragColor=vec4(vec3(ao),1.);
}`
const composite = `
varying vec2 tex;
uniform sampler2D source;
uniform sampler2D bloom;
uniform float clock;
uniform float warmth;
uniform float focus;
uniform bool useContact;
uniform sampler2D occlusion;
uniform sampler2D handsDepth;
uniform float amount;
uniform float exposureScale;
void main(){
  vec3 rgb=texture2D(source,tex).rgb;
  // A gentle falloff outside the central 60% without a scope mask.
  float edge=smoothstep(.252,.62,length(tex-vec2(.5)));
  if(focus*edge>.005){
    vec2 delta=vec2(.0017,.0027)*edge*focus;
    vec3 peripheral=texture2D(source,tex+delta).rgb+texture2D(source,tex-delta).rgb;
    delta.x=-delta.x;
    peripheral+=texture2D(source,tex+delta).rgb+texture2D(source,tex-delta).rgb;
    rgb=mix(rgb,peripheral*.25,edge*focus*.87)*(1.-edge*focus*.26);
  }
  vec3 glow=texture2D(bloom,tex).rgb;
  if(useContact && texture2D(handsDepth,tex).r>.99999){
    vec2 px=vec2(1.)/vec2(textureSize(occlusion,0));
    float ao=texture2D(occlusion,tex).r*.4;
    ao+=.15*(texture2D(occlusion,tex+px).r+texture2D(occlusion,tex-px).r);
    px.x=-px.x;
    ao+=.15*(texture2D(occlusion,tex+px).r+texture2D(occlusion,tex-px).r);
    rgb*=ao;
  }
  float luma=dot(rgb,vec3(.21,.72,.07));
  vec3 shadowTint=mix(vec3(.68,.93,1.11),vec3(.86,.96,1.05),warmth);
  rgb*=mix(shadowTint,vec3(1.035,1.,.97),smoothstep(.0,.33,luma));
  rgb+=glow*amount;
  rgb=mix(vec3(dot(rgb,vec3(.21,.72,.07))),rgb,.90);
  rgb=max(rgb,vec3(0.));
  gl_FragColor=vec4(rgb*exposureScale,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy+floor(clock*12.),vec2(.06711056,.00583715))));
  gl_FragColor.rgb+=.024*(noise-.5);
}`

export class Film {
  private main = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: 2,
    depthTexture: new T.DepthTexture(1, 1),
  })
  private ao = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private occlude = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      depthScene: { value: this.main.depthTexture },
      slope: { value: new T.Vector2() },
    },
    vertexShader: vert,
    fragmentShader: contact,
  })
  private glow = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  private temp = this.glow.clone()
  private size = new T.Vector2()
  private blur = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      source: { value: this.main.texture },
      stride: { value: new T.Vector2() },
      first: { value: true },
    },
    vertexShader: vert,
    fragmentShader: blur,
  })
  private grade = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      source: { value: this.main.texture },
      bloom: { value: this.glow.texture },
      clock: { value: 0 },
      useContact: { value: false },
      occlusion: { value: this.ao.texture },
      handsDepth: { value: this.main.depthTexture },
      focus: { value: 0 },
      warmth: { value: 0 },
      amount: { value: 0.23 },
      exposureScale: { value: 1 },
    },
    vertexShader: vert,
    fragmentShader: composite,
  })
  private quad = new FullScreenQuad(this.blur)
  constructor(private renderer: T.WebGLRenderer) {}
  begin(q: number) {
    const r = this.renderer
    if (!q || !r.extensions.has('EXT_color_buffer_float')) return false
    const { x, y } = r.getDrawingBufferSize(this.size)
    this.grade.uniforms.useContact.value = q === 2
    const samples = q === 2 ? 4 : 2
    if (this.main.samples !== samples) {
      this.main.dispose()
      this.main.samples = samples
    }
    this.main.setSize(x, y)
    this.temp.setSize(Math.ceil(x / 4), Math.ceil(y / 4))
    this.glow.setSize(this.temp.width, this.temp.height)
    r.setRenderTarget(this.main)
    return true
  }
  shadows(c: T.PerspectiveCamera) {
    if (!this.grade.uniforms.useContact.value) return
    const r = this.renderer,
      half = Math.tan((c.fov * Math.PI) / 360)
    this.ao.setSize(Math.ceil(this.main.width * 0.5), Math.ceil(this.main.height * 0.5))
    this.occlude.uniforms.slope.value.set(half * c.aspect, half)
    this.quad.material = this.occlude
    r.setRenderTarget(this.ao)
    this.quad.render(r)
    r.setRenderTarget(this.main)
  }
  present(i: number, time: number, focus: number) {
    const r = this.renderer,
      b = this.blur.uniforms,
      g = this.grade.uniforms
    this.quad.material = this.blur
    b.source.value = this.main.texture
    b.first.value = true
    b.stride.value.set(1.36 / this.temp.width, 0)
    r.setRenderTarget(this.temp)
    this.quad.render(r)
    b.source.value = this.temp.texture
    b.first.value = false
    b.stride.value.set(0, 1.36 / this.glow.height)
    r.setRenderTarget(this.glow)
    this.quad.render(r)
    this.quad.material = this.grade
    g.clock.value = time
    g.focus.value = focus
    g.warmth.value = i === 1 || i === 4 ? 1 : 0
    g.amount.value = [0.32, 0.14, 0.23, 0.3, 0.16][i]
    g.exposureScale.value = [0.85, 0.93, 1.01, 1, 0.93][i]
    r.setRenderTarget(null)
    this.quad.render(r)
  }
  dispose() {
    this.quad.dispose()
    this.blur.dispose()
    this.grade.dispose()
    this.main.dispose()
    this.glow.dispose()
    this.temp.dispose()
    this.ao.dispose()
    this.occlude.dispose()
  }
}
