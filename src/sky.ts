import * as T from 'three'
import type { Kit } from './props'
import { createSeededRandom } from './random'
import { dawn } from './pierShade'

// The disc, volumetric lighting, shadow camera and baked pier shadow all
// share the horizontal bearing of this light.
export function lightOffset(theme: number) {
  return theme === 4 ? dawn : new T.Vector3(1.8, theme === 1 ? 16 : 29, dawn.z)
}

type Weather = {
  field: number
  zenith: number
  middle: number
  haze: number
  shadow: number
  bounce: number
  light: number
  power: number
  veil: number
  wind: number
  turn: number
  disc: number
}

// Artist-selected sRGB colours are converted to linear light at upload.
// A turn is in revolutions relative to the key light.
const skies: Record<string, Weather> = {
  karakoy: {
    field: 2,
    zenith: 0x0a192f,
    middle: 0x1c3449,
    haze: 0x596873,
    shadow: 0x0e192b,
    bounce: 0x274054,
    light: 0x97cbe2,
    power: 0.16,
    veil: 0.61,
    wind: 1.35,
    turn: -0.082,
    disc: 0.07,
  },
  galata: {
    field: 0,
    zenith: 0x071631,
    middle: 0x233f67,
    haze: 0x46637b,
    shadow: 0x121e35,
    bounce: 0x304563,
    light: 0xb7defc,
    power: 0.24,
    veil: 0.43,
    wind: 1.06,
    turn: 0.034,
    disc: 0.42,
  },
  kopru: {
    field: 2,
    zenith: 0x325376,
    middle: 0x7493ac,
    haze: 0xcac5b7,
    shadow: 0x536775,
    bounce: 0x8192a6,
    light: 0xffd7a8,
    power: 1.31,
    veil: 0.55,
    wind: 1.18,
    turn: 0.048,
    disc: 0.32,
  },
  balat: {
    field: 1,
    zenith: 0x334275,
    middle: 0xbd8191,
    haze: 0xffac6a,
    shadow: 0x614455,
    bounce: 0xbc7e76,
    light: 0xffaf63,
    power: 1.93,
    veil: 0.32,
    wind: 0.82,
    turn: -0.185,
    disc: 0.88,
  },
  tersane: {
    field: 2,
    zenith: 0x142643,
    middle: 0x36547a,
    haze: 0xc58979,
    shadow: 0x252f46,
    bounce: 0x565d79,
    light: 0xff9962,
    power: 0.89,
    veil: 0.42,
    wind: 1.01,
    turn: -0.146,
    disc: 0,
  },
  iskele: {
    field: 0,
    zenith: 0x203e68,
    middle: 0x517597,
    haze: 0xe9ad7a,
    shadow: 0x333f52,
    bounce: 0x737687,
    light: 0xffbf77,
    power: 2.13,
    veil: 0.185,
    wind: 0.94,
    turn: -0.019,
    disc: 0.93,
  },
  vapur: {
    field: 1,
    zenith: 0x124574,
    middle: 0x417eac,
    haze: 0xe4bd90,
    shadow: 0x374e65,
    bounce: 0x8297ac,
    light: 0xffdaa5,
    power: 1.7,
    veil: 0.155,
    wind: 0.97,
    turn: 0.036,
    disc: 1,
  },
}

// A second wind field for high, thin ice clouds. An independent random
// stream prevents weather from changing the placement of buildings or loot.
function highClouds() {
  const rng = createSeededRandom(117)
  const values = new Uint8Array(128 * 128)
  for (let i = 0; i < values.length; i++) values[i] = rng() * 256
  const texture = new T.DataTexture(values, 128, 128, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}
// The low setting uses the same panorama coordinates for the sea, but
// omits the fine wind ripples and ice clouds in its rough reflection.
const cloudProjection = /* glsl */ `
  uniform sampler2D transport;
  uniform vec3 zenith, middle, haze, shadowTint, bounce, lightTint, source;
  uniform float time, wind, turn, power, lift;

  vec2 bankUV(vec3 d,float t){
    // Bound the drift so light never travels to the wrong side of a cloud.
    // The marine layer lifts as the mist over the hillside clears.
    d.y-=lift*(1.-smoothstep(.28,.88,d.y));
    float a=t*.006;
    d.xz+=d.y*vec2(.44*sin(a),.16*(1.-cos(a)));
    d=normalize(d);
    vec2 axis=normalize(source.xz);
    float lon=atan(dot(d.xz,vec2(-axis.y,axis.x)),dot(d.xz,axis));
    float v=pow(max(.00001,asin(clamp(d.y,0.,1.))*.63661977),.70);
    return vec2(lon*.15915494+.5+turn,v);
  }

  vec3 airColor(float y, float forwardLight){
    vec3 air=mix(haze,middle,1.-exp(-5.8*y));
    air=mix(air,zenith,smoothstep(.15,1.,y));
    return air+lightTint*power*(.154*exp(-9.*y)+.22*forwardLight);
  }

  // The premultiplied responses include opacity. Low elevation means
  // a longer path through the sea mist, especially under the cloud base.
  vec3 cloudLight(vec3 bank, float y, float forwardLight){
    vec3 ambientLight=shadowTint*bank.r+bounce*bank.b*.63;
    vec3 sunLight=lightTint*power*bank.g*(.55+1.25*forwardLight);
    float fog=exp(-y*4.27)*.96;
    return mix(ambientLight+sunLight,haze*bank.r,fog);
  }
`
const fragmentShader = /* glsl */ `
  ${cloudProjection}
  varying vec3 sight;
  uniform sampler2D wisps;
  uniform float disc, veil, night;

  // Bend the streaks at two scales so gaps in the veil vary across the sky.
  float cirrus(vec3 d, float t){
    vec2 p=d.xz/(.68+max(d.y,0.));
    p=mat2(.91,-.42,.42,.91)*p*vec2(.104,.209)+vec2(t,-.37*t)*.00028;
    p+=vec2(.136,.018)*night;
    float n=texture2D(wisps,p*.27).r;
    // Curl the higher filaments across the prevailing wind. A broader
    // passing front breaks up the straight lines at the horizon.
    vec2 crossWind=mat2(.48,-.877,.877,.48)*p;
    float front=texture2D(wisps,crossWind*.164+vec2(.21,t*.000105)).r;
    p.x+=(1.-night)*(.055*d.y+.028*(front-.5));
    p.y+=.023*(n-.5)+.006*sin(p.x*93.+n*3.)+(1.-night)*.039*(front-.5);
    float f=.38*n+.32*texture2D(wisps,p).r+.21*texture2D(wisps,p*2.83).r+.09*texture2D(wisps,p*6.27).r;
    float filament=smoothstep(.44,.8,f);
    return filament*mix(.24+.91*smoothstep(.12,.74,front),1.,night);
  }

  vec3 sampleBank(vec3 d,float t){
    // Small billows change shape more quickly than the bank travels.
    vec2 flow = d.xz*.22+vec2(.13,.25)*d.y;
    vec2 shear = vec2(texture2D(wisps,flow+t*.00051).r,
                   texture2D(wisps,flow*1.78-t*.00032).r)-.5;
    // Large updrafts reshape the silhouette. They move independently of
    // the fine edge erosion and are continuous at the longitude seam.
    vec2 broad=d.xz*.049+vec2(.076,-.045)*d.y;
    vec2 eddy=vec2(texture2D(wisps,broad+vec2(.00104,-.00036)*t).r,
                   texture2D(wisps,broad.yx*.71+vec2(.00026,.00081)*t).r)-.5;
    float strength=smoothstep(.04,.38,d.y);
    vec2 gust=(shear*.013+eddy*.071)*strength;
    d+=vec3(gust.x,gust.y,-gust.x*.55);
    d=normalize(d);
    vec2 uv=bankUV(d,t);
    // Keep mip selection continuous on the far side of the sphere.
    vec2 x=dFdx(uv),y=dFdy(uv);
    x.x-=floor(x.x+.5);y.x-=floor(y.x+.5);
    vec3 sampleRGB=textureGrad(transport,uv,x,y).rgb;
    // The lower deck sheds pockets of vapour that travel at a different
    // velocity. Interpolate optical thickness, not two translucent images.
    if(lift>0.){
      vec2 drift=vec2(.023*sin(.029*t)+.018,.055+.053*cos(.051*t));
      vec2 pockets=uv+drift+vec2(.021,.082)*eddy;
      vec3 vapour=textureGrad(transport,pockets,x,y).rgb;
      float wetness=smoothstep(-.26,.28,eddy.x+.33*shear.y);
      float pocket=1.-smoothstep(.69,.96,d.y);
      float coverage=clamp(mix(sampleRGB.r,vapour.r,wetness*.76*pocket),0.,1.);
      float erosion=.27*(eddy.y+shear.x)*pocket;
      float optical=smoothstep(.07,.86,coverage+erosion)*.72+.28*coverage;
      vec3 flux=mix(sampleRGB,vapour,wetness*.76*pocket);
      sampleRGB=flux*optical/max(.055,coverage);
    }
    // Grow and evaporate the partly transparent fringe, preserving the
    // light-to-opacity ratio and keeping fully saturated cores opaque.
    float growth=1.+(eddy.y+.52*shear.y)*strength*(1.-sampleRGB.r);
    return sampleRGB*growth*smoothstep(.025,.116,d.y);
  }

  // A soft, uneven lunar terminator. Surface coordinates stay attached
  // to the disc as the player looks up or sees it in a puddle.
  float moonFace(vec3 d, float radius){
    vec3 right=normalize(vec3(-source.z,0.,source.x));
    vec2 p=vec2(dot(right,d),dot(cross(right,source),d))/radius;
    float z=sqrt(max(0.,1.-dot(p,p)));
    float basins=textureLod(wisps,p*.022+.71,0.).r*.47+
                 textureLod(wisps,p*.047,0.).r*.31+
                 textureLod(wisps,p*.106,0.).r*.22;
    float phase=smoothstep(-.05,.18,dot(vec3(p,z),vec3(.46,-.22,.84)));
    return (.065+phase*(.51+.49*z))*(.54+.74*basins);
  }

  void main(){
    vec3 d=normalize(sight);
    float y=max(0.,d.y);
    float t=time*wind;
    float distanceToLight=length(d-source);
    float forwardLight=exp(-3.7*distanceToLight);
    vec3 air=airColor(y,forwardLight);
    vec3 glow=lightTint*power;
    float ice=cirrus(d,t)*smoothstep(.06,.39,y);
    air=mix(air,(bounce*.68+glow*.54),ice*veil);
    float r=mix(.012,.021,night);
    float aa=clamp(fwidth(distanceToLight),.0006,.004);
    float core=1.-smoothstep(r-aa,r+aa,distanceToLight);
    float halo=exp(-18.*distanceToLight);
    // The ice halo spreads as thin cloud crosses the moon.
    air+=night*halo*glow*(.08+.39*ice);
    if(night>.5 && distanceToLight<r+.005)core*=moonFace(d,r)*exp(-2.4*ice);
    air+=glow*disc*(core*6.3+halo*.54+exp(-62.*distanceToLight)*.93)*(1.-ice*.68);

    vec3 bank=sampleBank(d,t);
    vec3 clouds=cloudLight(bank,y,forwardLight);
    clouds+=glow*(.074*forwardLight+.105*halo)*bank.r;
    vec3 radiance=air*(1.-bank.r)+clouds;
    gl_FragColor=vec4(radiance,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

function reflectSky(surface: T.MeshStandardMaterial, sky: T.ShaderMaterial) {
  const before = surface.onBeforeCompile.bind(surface)
  const key = surface.customProgramCacheKey()
  surface.customProgramCacheKey = () => key + '-sky'
  surface.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer)
    Object.assign(shader.uniforms, sky.uniforms)
    shader.fragmentShader =
      cloudProjection +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 seaRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float elevation=max(0.,seaRay.y);
        float forwardLight=exp(-3.7*length(seaRay-source));
        vec3 bank=textureLod(transport,bankUV(seaRay,time*wind),2.7).rgb;
        vec3 skyColor=airColor(elevation,forwardLight)*(1.-bank.r)+cloudLight(bank,elevation,forwardLight);
        float weight=(.16+.48*pow(1.-clamp(elevation,0.,1.),3.))*smoothstep(.015,.14,elevation);
        outgoingLight=mix(outgoingLight,skyColor,weight);
        #include <opaque_fragment>
      `
      )
  }
}

// A lost panorama must not prevent entry into a chapter. An empty texture
// samples zero opacity, leaving the atmosphere, disc and upper clouds intact.
function cloudMap(field: number, lite: boolean, manager?: T.LoadingManager) {
  const base = './sky/field-' + field
  const small = base + '-lite.webp'
  const path = lite ? small : base + '.webp'
  const texture = new T.Texture()
  texture.wrapS = T.RepeatWrapping
  texture.colorSpace = T.NoColorSpace
  const image = new Image()
  manager?.itemStart(path)
  const timeout = setTimeout(finish, 5000)
  function finish() {
    clearTimeout(timeout)
    texture.removeEventListener('dispose', finish)
    image.onerror = image.onload = null
    if (!texture.image) image.removeAttribute('src')
    manager?.itemEnd(path)
  }
  image.onload = () => {
    texture.image = image
    texture.needsUpdate = true
    finish()
  }
  image.onerror = () => {
    if (lite) return finish()
    image.onerror = finish
    image.src = small
  }
  texture.addEventListener('dispose', finish)
  image.src = path
  return texture
}

export function addSky(k: Kit, chapter: string, clock: T.Uniform<number>, water?: T.MeshStandardMaterial) {
  const art = skies[chapter]
  if (!art) return
  const lite = k.quality === 0
  const texture = cloudMap(art.field, lite, k.manager)
  const wisps = highClouds()
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      time: clock,
      source: { value: lightOffset(k.index).clone().normalize() },
      transport: { value: texture },
      wisps: { value: wisps },
      night: { value: k.index === 0 ? 1 : 0 },
      disc: { value: art.disc },
      zenith: { value: new T.Color(art.zenith) },
      middle: { value: new T.Color(art.middle) },
      haze: { value: new T.Color(art.haze) },
      shadowTint: { value: new T.Color(art.shadow) },
      bounce: { value: new T.Color(art.bounce) },
      lightTint: { value: new T.Color(art.light) },
      power: { value: art.power },
      wind: { value: art.wind },
      lift: { value: chapter === 'iskele' ? 0.151 : chapter === 'vapur' ? 0.062 : 0 },
      turn: { value: art.turn },
      veil: { value: art.veil },
    },
    vertexShader: `
      varying vec3 sight;
      void main(){
        sight=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }
    `,
    fragmentShader,
  })
  if (lite && water) reflectSky(water, mat)
  // Shader uniform textures are not direct properties of the material.
  mat.addEventListener('dispose', () => {
    texture.dispose()
    wisps.dispose()
  })
  const sky = new T.Mesh(new T.BoxGeometry(2, 2, 2), mat)
  sky.name = 'Haliç göğü'
  sky.frustumCulled = false
  sky.renderOrder = 10
  k.scene.add(sky)
}
