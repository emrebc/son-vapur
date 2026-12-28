import * as T from 'three'
import type { Run } from './game'

// A floor irradiance map in slice 0, then four diffuse probe layers. RGB
// stores square-root radiance. A is the unoccluded fraction of the sphere.
export function parseField(data: ArrayBuffer) {
  if (data.byteLength < 36) throw Error('Truncated light field')
  const [w, d, h, x, z, step, y, dy] = new Float32Array(data, 0, 8)
  if (
    ![w, d, h].every((v) => Number.isInteger(v) && v > 0 && v <= 256) ||
    data.byteLength !== 32 + 4 * w * d * h ||
    ![x, z, step, y, dy].every(Number.isFinite) ||
    step <= 0 ||
    dy <= 0
  )
    throw Error('Invalid light field')
  return {
    w,
    d,
    h,
    origin: new T.Vector3(x, z, y),
    stride: new T.Vector3(1 / step, 1 / step, 1 / dy),
    data: new Uint8Array(data, 32),
  }
}

const uniforms = `
uniform highp sampler3D svField;
uniform vec3 svOrigin,svStride,svReturn,svPatch,svFacing;
uniform float svBounce;
`
// Three 360-degree scene captures in one log-encoded atlas. Weight the
// nearest views continuously rather than switching at a room boundary.
const atlasUniforms = `
uniform highp sampler2D svLocal;
uniform vec2 svSites[3];
uniform float svLocalMix;
vec3 svLookup(vec2 uv,float row,float lod) {
  vec3 bits=textureLod(svLocal,vec2(uv.x,(uv.y+row)/3.),lod).rgb;
  return (exp2(bits*8.)-1.)/32.;
}`
const specular = `
if(svLocalMix>0. && material.roughness<.72 && wp.y<7.){
  vec3 R=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
  float rough=material.roughness;
  float lod=clamp(rough*6.5,.7,4.95);
  float pad=exp2(ceil(lod))/512.;
  vec2 uv=vec2(.5+atan(R.x,-R.z)*.15915494,
     clamp(.5-asin(clamp(R.y,-1.,1.))*.31830989,pad,1.-pad));
  vec3 weights;
  for(int i=0;i<3;i++){
    vec2 delta=wp.xz-svSites[i];
    weights[i]=1./(16.+dot(delta,delta));
  }
  float w=weights.x+weights.y+weights.z;
  vec3 local=(weights.x*svLookup(uv,0.,lod)+weights.y*svLookup(uv,1.,lod)+weights.z*svLookup(uv,2.,lod))/w;
  float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),5.);
  vec3 F=mix(material.specularColor,vec3(1.),grazing*(1.-rough));
  float influenceSV=svLocalMix*(1.-smoothstep(.24,.72,rough))*smoothstep(.0009,.011,w);
  reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,local*F,influenceSV);
}
`
const indirect = `
#include <lights_fragment_end>
{
 vec3 wp = cameraPosition-vViewPosition*mat3(viewMatrix);
 vec3 wn = normal*mat3(viewMatrix);
 vec3 uvw=((wp+wn*.31).xzy-svOrigin)*svStride+.5;
 vec3 dim=vec3(textureSize(svField,0));
 vec4 env=texture(svField,uvw/dim);
 float edge=1.-smoothstep(3.45,5.,wp.y);
 if(any(lessThan(uvw.xy,vec2(0.)))||any(greaterThan(uvw.xy,dim.xy)))edge=0.;
 float influence=edge*svBounce;
 vec3 diffuse=env.rgb*env.rgb*influence;
 // Retain contact contrast in sheltered recesses. Material AO is applied
 // by Three after this chunk, including to the new indirect component.
 reflectedLight.indirectDiffuse *= 1.-influence*(1.-env.a)*.32;
 vec3 r=svPatch-wp;
 float d2=dot(r,r);
 if(d2<10.24 && dot(svFacing,r)<.01){
   float weight=max(0.,dot(r,wn))*inversesqrt(.04+d2);
   float falloff=max(0.,1.-d2/10.24);
   diffuse+=svReturn*weight*falloff*falloff/(1.+d2*.85);
 }
 reflectedLight.indirectDiffuse+=diffuse*material.diffuseColor;
}
`

type ReflectingSurface = { box: T.Box3; color: T.Color }

// Broad, opaque panels only. Do not raycast the full instanced scene on
// each step. These bounds also supply the local paint tint of the hit.
function surfaces(scene: T.Scene) {
  const panels: ReflectingSurface[] = []
  const matrix = new T.Matrix4()
  scene.traverse((m) => {
    if (
      !(m instanceof T.InstancedMesh) ||
      !m.instanceColor ||
      !m.geometry.attributes.position.count ||
      !(m.material instanceof T.MeshStandardMaterial) ||
      m.material.transparent ||
      m.geometry.userData.detail
    )
      return
    const geo = m.geometry
    if (!geo.boundingBox) geo.computeBoundingBox()
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, matrix)
      const box = geo.boundingBox!.clone().applyMatrix4(matrix.premultiply(m.matrixWorld))
      const a = box.min,
        b = box.max
      if (a.y > 5 || b.y < -0.05) continue
      const w = b.x - a.x,
        h = b.y - a.y,
        d = b.z - a.z
      if (Math.max(w * d, d * h, h * w) < 1.55 || w * d > 160 || w * h * d > 260) continue
      const color = new T.Color()
      m.getColorAt(i, color)
      color.multiply(m.material.color).multiplyScalar(0.72).addScalar(0.18)
      panels.push({ box, color })
    }
  })
  return panels
}

export class IndirectLight {
  private readonly controller = new AbortController()
  private readonly grid = new T.Data3DTexture(new Uint8Array(4), 1, 1, 1)
  private readonly u = {
    svField: { value: this.grid },
    svOrigin: { value: new T.Vector3() },
    svStride: { value: new T.Vector3() },
    svReturn: { value: new T.Color(0) },
    svPatch: { value: new T.Vector3() },
    svFacing: { value: new T.Vector3() },
    svBounce: { value: 0 },
    svLocal: { value: null as T.Texture<ImageBitmap> | null },
    svLocalMix: { value: 0 },
    svSites: { value: [] as T.Vector2[] },
  }
  private panels?: ReflectingSurface[]
  private ray = new T.Ray()
  private tmp = new T.Vector3()
  private bounce = new T.Color()
  private lastTime = -1
  readonly ambient = new T.Color(0)
  private cell = new T.Vector3()
  // Match the hand light to the local probe, even though the rig is drawn
  // with a different camera. Trilinear filtering avoids steps at cell edges.
  private sample(pos: T.Vector3) {
    this.ambient.set(0)
    if (!this.gain || !this.active) return
    const { width: w, height: d, depth: h, data } = this.grid.image
    if (!data) return
    const q = this.cell.set(pos.x, pos.z, pos.y).sub(this.u.svOrigin.value).multiply(this.u.svStride.value)
    if (q.x < 0 || q.x >= w - 1 || q.y < 0 || q.y >= d - 1 || q.z < 0 || q.z >= h - 1) return
    const x = Math.floor(q.x),
      y = Math.floor(q.y),
      z = Math.floor(q.z)
    const fx = q.x - x,
      fy = q.y - y,
      fz = q.z - z
    for (let k = 0; k < 2; k++)
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) {
          const offset = 4 * (x + i + w * (y + j + d * (z + k)))
          const weight = ((i ? fx : 1 - fx) * (j ? fy : 1 - fy) * (k ? fz : 1 - fz)) / 255
          this.ambient.r += weight * data[offset]
          this.ambient.g += weight * data[offset + 1]
          this.ambient.b += weight * data[offset + 2]
        }
    this.ambient.multiply(this.ambient)
  }
  private gain = 0
  private active = true
  private scene: T.Scene
  constructor(scene: T.Scene, run: Run, manager?: T.LoadingManager) {
    this.scene = scene
    this.grid.minFilter = this.grid.magFilter = T.LinearFilter
    this.grid.needsUpdate = true
    const materials = new Set<T.MeshStandardMaterial>()
    scene.traverse((m) => {
      if (
        m instanceof T.Mesh &&
        m.material instanceof T.MeshStandardMaterial &&
        !m.material.transparent &&
        !m.geometry.userData.detail
      )
        materials.add(m.material)
    })
    const local = run.profile.quality === 2
    if (local) {
      this.u.svSites.value = [run.map.route[1], run.map.stops[0], run.map.arena].map(
        (p) => new T.Vector2(p.x, p.z)
      )
      if (!(import.meta.env.DEV && location.search.includes('captureReflections')))
        void this.loadAtlas(run.spec.key)
    }
    const code = local
      ? indirect.replace('reflectedLight.indirectDiffuse+=', specular + '\n reflectedLight.indirectDiffuse+=')
      : indirect
    for (const m of materials) {
      const previous = m.onBeforeCompile,
        key = m.customProgramCacheKey()
      m.onBeforeCompile = (shader, renderer) => {
        previous.call(m, shader, renderer)
        Object.assign(shader.uniforms, this.u)
        shader.fragmentShader =
          (local ? atlasUniforms + '\n' : '') +
          uniforms +
          shader.fragmentShader.replace('#include <lights_fragment_end>', code)
      }
      m.customProgramCacheKey = () => key + '-transport3-' + local
    }
    const path = './indirect/' + run.spec.key + '.bin'
    manager?.itemStart(path)
    // A first shader compile can block the event loop longer than a network
    // budget. Let the loading screen move on without discarding a late bake.
    let pending = true
    const release = () => {
      if (pending) manager?.itemEnd(path)
      pending = false
    }
    const soft = setTimeout(release, 1600)
    const timer = setTimeout(() => this.controller.abort(), 12000)
    fetch(path, { signal: this.controller.signal })
      .then(async (r) => {
        if (!r.ok) return
        const field = parseField(await r.arrayBuffer())
        if (this.controller.signal.aborted) return
        // A late result may replace a 1x1x1 texture already allocated by WebGL.
        this.grid.dispose()
        this.grid.image = { data: field.data, width: field.w, height: field.d, depth: field.h }
        this.grid.needsUpdate = true
        this.u.svOrigin.value.copy(field.origin)
        this.u.svStride.value.copy(field.stride)
        this.gain = [0.41, 0.49, 0.56, 0.48, 0.46][run.theme]
        this.enabled = this.active
      })
      .catch(() => {
        /* A missing optional bake keeps the original direct lighting. */
      })
      .finally(() => {
        clearTimeout(timer)
        clearTimeout(soft)
        release()
      })
  }
  private async loadAtlas(key: string) {
    const signal = this.controller.signal
    try {
      const response = await fetch('./indirect/' + key + '.webp', { signal })
      if (!response.ok) return
      const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' })
      if (signal.aborted) {
        image.close()
        return
      }
      const texture = new T.Texture(image)
      texture.flipY = false
      texture.wrapS = T.RepeatWrapping
      texture.needsUpdate = true
      this.u.svLocal.value = texture
      this.u.svLocalMix.value = 0.64
    } catch {
      /* Room environment remains available without the optional atlas. */
    }
  }
  get localReady() {
    return this.u.svLocalMix.value > 0
  }
  set enabled(on: boolean) {
    this.active = on
    this.u.svBounce.value = on ? this.gain : 0
    if (!on) this.u.svReturn.value.set(0)
  }
  get enabled() {
    return this.active
  }
  get ready() {
    return this.gain > 0
  }
  update(camera: T.PerspectiveCamera, intensity: number, time: number) {
    this.sample(camera.position)
    const u = this.u
    if (!this.active || intensity <= 0) {
      u.svReturn.value.set(0)
      this.lastTime = -1
      return
    }
    const ray = this.ray
    const dir = ray.direction.set(0, 0, -1).applyQuaternion(camera.quaternion)
    ray.origin.copy(camera.position)
    if (!this.panels) {
      this.scene.updateMatrixWorld(true)
      this.panels = surfaces(this.scene)
    }
    let closest = 9
    let hit: ReflectingSurface | undefined
    for (const p of this.panels) {
      if (p.box.distanceToPoint(ray.origin) > closest || !ray.intersectBox(p.box, this.tmp)) continue
      const distance = this.tmp.distanceTo(ray.origin)
      if (distance < 0.12 || distance >= closest || p.box.containsPoint(ray.origin)) continue
      hit = p
      closest = distance
    }
    const smoothing = this.lastTime < 0 ? 1 : 1 - Math.exp(-26 * Math.max(0, time - this.lastTime))
    this.lastTime = time
    if (!hit) {
      u.svReturn.value.lerp(this.bounce.set(0), smoothing)
      return
    }
    const point = ray.at(closest, u.svPatch.value),
      a = hit.box.min,
      b = hit.box.max
    const normal = u.svFacing.value
    if (Math.min(b.x - point.x, point.x - a.x) < 0.002) normal.set(-Math.sign(dir.x), 0, 0)
    else if (Math.min(b.z - point.z, point.z - a.z) < 0.002) normal.set(0, 0, -Math.sign(dir.z))
    else normal.set(0, -Math.sign(dir.y), 0)
    const energy =
      Math.min(0.78, (intensity * 0.078) / (1 + closest * closest * 0.19)) * Math.max(0.1, -normal.dot(dir))
    point.addScaledVector(normal, 0.19)
    u.svReturn.value.lerp(this.bounce.copy(hit.color).multiplyScalar(energy), smoothing)
  }
  dispose() {
    this.controller.abort()
    this.u.svLocal.value?.image.close()
    this.u.svLocal.value?.dispose()
    this.grid.dispose()
    this.panels = undefined
  }
}
