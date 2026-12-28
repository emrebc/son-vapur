import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { createModelLoader } from './modelLoader'
import type { Enemy } from './game'
import { clamp } from './map'

// The original skeleton and clips stay in authoring units. Bind coordinates
// let the torn hems and fine wale follow the model without screen-space swim.
function workwear(mat: T.MeshStandardMaterial, colour: number, band: number) {
  mat.customProgramCacheKey = () => 'quay-workwear-1'
  mat.normalScale.setScalar(0.83)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.svDye = { value: new T.Color(colour) }
    shader.uniforms.svBand = { value: band }
    shader.vertexShader =
      'varying vec3 cutPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncutPos=position;')
    shader.fragmentShader =
      'uniform vec3 svDye;uniform float svBand;varying vec3 cutPos;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    vec3 p=cutPos;
    float x=abs(p.x), y=p.y, z=p.z;
    float noiseSV=sin(14.*p.x+9.*z)*sin(y*31.-p.z*16.)+.5*sin(p.x*49.+y*35.);
    float grain=dot(diffuseColor.rgb,vec3(.3,.58,.12));
    vec3 skin=diffuseColor.rgb*vec3(5.0,5.46,4.42);
    float rag=.045*noiseSV+.075*sin(p.x*15.+z*13.);
    float neck=length(vec2(x,z-.17));
    float top=smoothstep(6.87,7.06,y+.06*rag)*(1.-smoothstep(.30,.37,neck));
    float cuff=step(x+rag,1.87)*step(y,7.13+rag);
    float shirt=step(4.04+rag,y)*cuff*(1.-top);
    float trousers=1.-step(4.20,y);
    vec3 cotton=mix(vec3(.055,.082,.113),svDye,shirt);
    float stripe=abs(y-.048*noiseSV-svBand);
    cotton=mix(cotton,vec3(.54,.36,.12),shirt*(1.-smoothstep(.09,.107,stripe)));
    float thread=sin(128.*y+14.*z)*sin(p.x*116.+z*95.);
    float wear=clamp(grain*19.+.18*noiseSV+.07*thread,.27,1.43);
    cotton*=wear;
    cotton=mix(cotton,vec3(.034,.021,.017),.84*(1.-smoothstep(.48,.61,y+rag)));
    cotton*=1.-.46*step(abs(y-4.01+rag),.055);
    float stain=smoothstep(.72,1.46,noiseSV+.55*sin(p.x*9.+p.y*6.))*smoothstep(3.1,4.8,y);
    cotton=mix(cotton,vec3(.09,.015,.007),stain*.64);
    diffuseColor.rgb=mix(skin,cotton,max(shirt,trousers));
  `
      )
  }
}

async function template() {
  const asset = await createModelLoader().loadAsync('./cast/gaunt.glb')
  let mesh: T.SkinnedMesh | undefined
  asset.scene.traverse((o) => {
    if (o instanceof T.SkinnedMesh) mesh = o
  })
  if (!mesh || !mesh.skeleton.bones[9] || asset.animations.length !== 6) throw Error('Invalid infected rig')
  const base = mesh.material as T.MeshStandardMaterial
  const dye = [0x387973, 0x91422f, 0x99917a].map((colour, i) => {
    const cloth = i ? base.clone() : base
    workwear(cloth, colour, [5.83, 5.23, 0][i])
    return cloth
  })
  return { scene: asset.scene, animations: asset.animations, dye, standard: mesh.geometry }
}
type Template = Awaited<ReturnType<typeof template>>
let prepared: Promise<Template | undefined> | undefined
export function prepareGaunt() {
  return (prepared ??= template().catch(() => {
    prepared = undefined
    return undefined
  }))
}

// The close-up file carries only geometry and rig bindings. Mobile and
// medium quality keep the original mesh. Both levels share one live pose.
let closer: Promise<T.BufferGeometry | undefined> | undefined
function closeGeometry() {
  return (closer ??= createModelLoader()
    .loadAsync('./cast/gaunt-close.glb')
    .then((asset) => {
      let geometry: T.BufferGeometry | undefined
      asset.scene.traverse((o) => {
        if (o instanceof T.SkinnedMesh) {
          geometry = o.geometry
          o.skeleton.dispose()
          o.material.dispose()
        }
      })
      return geometry
    })
    .catch(() => {
      closer = undefined
      return undefined
    }))
}

class Walker {
  readonly root = new T.Group()
  private body: T.SkinnedMesh
  private standard: T.BufferGeometry
  private mixer: T.AnimationMixer
  private clips: Record<string, T.AnimationAction> = {}
  private pace = 0
  private attack = 1
  private phase = 0
  private lastWalk = 0
  private skull = new T.Vector3()
  private ready = false
  private lastStrike = 0
  private knock = 0
  private lastPain = 0
  constructor(asset: Template, e: Enemy, shade: T.Mesh, chapter: number) {
    const model = clone(asset.scene)
    let mesh: T.SkinnedMesh | undefined
    model.traverse((o) => {
      if (o instanceof T.SkinnedMesh) {
        mesh = o
        o.material = asset.dye[(chapter + e.id) % asset.dye.length]
        o.castShadow = true
        o.receiveShadow = true
        o.frustumCulled = false
      }
    })
    this.body = mesh!
    this.standard = asset.standard
    this.root.name = 'Enfekte ' + e.id
    this.root.userData.source = 'gaunt'
    this.root.add(model)
    model.scale.multiplyScalar(0.729)
    this.root.scale.setScalar(e.scale)
    this.root.rotation.y = e.yaw
    const shadow = shade.clone()
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.set(0.8, 1.02, 1)
    shadow.position.y = 0.012
    this.root.add(shadow)
    this.phase = (e.id * 0.287) % 1
    this.mixer = new T.AnimationMixer(model)
    for (const clip of asset.animations) {
      if (clip.name === 'DEAD' + (e.id % 2 ? 1 : 2)) continue
      const action = this.mixer.clipAction(clip).play()
      action.paused = true
      this.clips[clip.name] = action
    }
  }
  update(e: Enemy, dt: number, time: number, visible: boolean, distance: number, close?: T.BufferGeometry) {
    const root = this.root
    root.visible = visible
    if (!visible) {
      e.head = undefined
      this.ready = false
      return
    }
    // Separate enter/leave thresholds prevent flicker when backing away.
    const limit = this.body.geometry === close ? 6.25 : 5.25
    this.body.geometry = close && distance < limit * e.scale ? close : this.standard
    const dx = e.yaw - root.rotation.y
    root.rotation.y += Math.atan2(Math.sin(dx), Math.cos(dx)) * (this.ready ? 1 - Math.exp(-12 * dt) : 1)
    root.position.set(e.x, -clamp((e.dead - 2.28) / 0.64, 0, 1) * 0.58, e.z)
    const travel = this.ready ? Math.max(0, (e.walk - this.lastWalk) / 5.5) : 0
    this.lastWalk = e.walk
    this.ready = true
    const speed = dt > 0 ? travel / dt : 0
    if (dt > 0) this.pace += (Math.min(speed, 3.4) - this.pace) * (1 - Math.exp(-13 * dt))
    const rush = clamp((this.pace - 1.48) / 0.78, 0, 1)
    this.phase = (this.phase + travel / (1.63 + 0.49 * rush)) % 1
    if (e.strike > this.lastStrike) this.attack = 0
    this.lastStrike = e.strike
    this.attack = Math.min(1, this.attack + dt / 0.69)
    const strike = Math.min(1, this.attack * 5, (1 - this.attack) * 4)
    const moving = clamp(this.pace / 0.6, 0, 1)
    const fallen = clamp(e.dead / 0.16, 0, 1)
    const normal = (1 - strike) * (1 - fallen)
    const set = (name: string, weight: number, t: number) => {
      const action = this.clips[name]
      action.setEffectiveWeight(weight)
      action.time = Math.min(0.99999, t) * action.getClip().duration
    }
    set('STATIK', (1 - moving) * normal, (time * 0.61 + e.id * 0.257) % 1)
    set('step', moving * (1 - rush) * normal, this.phase)
    set('run', moving * rush * normal, this.phase)
    set('ATACK1', strike * (1 - fallen), this.attack)
    set(e.id % 2 ? 'DEAD2' : 'DEAD1', fallen, e.dead / 0.94)
    this.mixer.update(0)
    if (e.pain > this.lastPain) this.knock = e.headHit ? 0.145 : 0.087
    this.knock *= Math.exp(-14 * dt)
    this.lastPain = e.pain
    root.rotation.x = -this.knock
    root.rotation.z = this.knock * e.wound
    root.updateMatrixWorld(true)
    const head = this.body.skeleton.bones[9]
    this.skull.setFromMatrixPosition(head.matrixWorld)
    this.skull.y += 0.054 * e.scale
    e.head = this.skull
  }
  dispose() {
    this.root.removeFromParent()
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mixer.getRoot())
    this.body.skeleton.dispose()
  }
}

// An unavailable optional rig keeps the procedural infected for that life.
export class GauntCast {
  private actors = new Map<Enemy, Walker>()
  private source?: Template
  private close?: T.BufferGeometry
  private waiting = true
  private load: Promise<void>
  constructor(
    private scene: T.Scene,
    private shade: T.Mesh,
    private chapter: number,
    high: boolean
  ) {
    this.load = Promise.all([prepareGaunt(), high ? closeGeometry() : undefined]).then(([asset, close]) => {
      this.close = close
      this.source = asset
      this.waiting = false
    })
  }
  async ready() {
    let timer: ReturnType<typeof setTimeout> | undefined
    await Promise.race([
      this.load,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, 2800)
      }),
    ])
    clearTimeout(timer)
    this.waiting = false
  }
  warm(visit: (part: T.Mesh) => void) {
    if (this.source && this.close) visit(new T.Mesh(this.close, this.source.dye[0]))
  }
  update(e: Enemy, dt: number, time: number, visible: boolean, distance: number) {
    if (!this.source) return this.waiting
    let w = this.actors.get(e)
    if (!w) {
      w = new Walker(this.source, e, this.shade, this.chapter)
      this.actors.set(e, w)
      this.scene.add(w.root)
    }
    w.update(e, dt, time, visible, distance, this.close)
    return true
  }
  prune(enemies: Enemy[]) {
    for (const [e, w] of this.actors)
      if (!enemies.includes(e)) {
        w.dispose()
        this.actors.delete(e)
      }
  }
  dispose() {
    this.prune([])
  }
}
