import * as T from 'three'
import { assemble, Assembly } from './gunModels'
import { hands } from './hands'
import type { Run } from './game'
import { clamp } from './map'
import { reloadTiming as timing } from './reload'
import { createSeededRandom } from './random'
export { gunModel } from './gunModels'

type Pose = ReturnType<typeof hands>
function artifact(id: number, skin: number, poses: Map<boolean, Pose>) {
  const gun = assemble(id, skin, true)
  const rifle = id >= 4
  let pose = poses.get(rifle)
  if (pose) gun.root.add(pose.right, pose.left)
  else {
    pose = hands(gun.root, rifle)
    poses.set(rifle, pose)
  }
  return { ...gun, ...pose, id, skin }
}

function removeModel(model: T.Group) {
  const materials = new Set<T.Material>(),
    maps = new Set<T.Texture>()
  model.removeFromParent()
  model.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose()
      materials.add(o.material)
    }
  })
  for (const m of materials) {
    for (const v of Object.values(m)) if (v instanceof T.Texture) maps.add(v)
    m.dispose()
  }
  for (const map of maps) map.dispose()
}

// A central gas plume with radial vents. Each lobe tapers along the bore
// and has a hotter root. All lobes share a single draw while the gun fires.
function flame() {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const noise = createSeededRandom(176)
  for (let j = 0; j < 8; j++) {
    const a = (2 * Math.PI * j) / 7 + noise() * 0.27
    const length = j ? 0.24 + noise() * 0.48 : 1
    const reach = j ? 0.59 + noise() * 0.43 : 0.08
    for (let k = 0; k < 4; k++) {
      const t = [0, 0.18, 0.52, 1][k]
      const width = [0.035, 0.24, 0.16, 0][k] * (j ? 0.52 : 1.2)
      const radius = reach * t
      for (let i = 0; i < 5; i++) {
        const b = i * Math.PI * 0.4 + a
        const r = width * (0.71 + 0.51 * noise())
        const at = vertices.length / 3
        vertices.push(
          radius * Math.cos(a) + r * Math.cos(b),
          radius * Math.sin(a) + r * Math.sin(b),
          -length * t
        )
        colors.push(1 - t * t, 0.71 * (1 - t) ** 2, 0.23 * (1 - t) ** 4)
        if (k < 3) {
          const next = i < 4 ? at + 1 : at - 4
          indices.push(at, next, at + 5, next, next + 5, at + 5)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const jet = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexColors: true,
      toneMapped: false,
    })
  )
  jet.material.forceSinglePass = true
  jet.name = 'Muzzle jet'
  return jet
}

function muzzle() {
  const root = new T.Group()
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!,
    rng = createSeededRandom(32)
  const gradient = g.createRadialGradient(128, 128, 1, 128, 128, 126)
  for (const [r, color] of [
    [0, '#ffffff'],
    [0.075, '#fff9bc'],
    [0.17, '#ffbf41cf'],
    [0.45, '#ff78294d'],
    [1, '#ff431000'],
  ] as const)
    gradient.addColorStop(r, color)
  g.fillStyle = gradient
  g.fillRect(0, 0, 256, 256)
  g.shadowColor = '#ffc322'
  g.shadowBlur = 13
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2,
      r = 26 + rng() ** 2 * 93
    g.fillStyle = i % 3 ? '#fff6ae72' : '#ffc33268'
    g.beginPath()
    g.moveTo(125, 125)
    g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r)
    g.lineTo(133, 132)
    g.fill()
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  const mat = new T.SpriteMaterial({
    map: tex,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
    depthWrite: false,
  })
  const sprite = new T.Sprite(mat)
  const jet = flame()
  root.add(sprite, jet)
  const light = new T.PointLight(0xffa156, 0, 0.94)
  light.position.set(0.046, 0.056, 0.032)
  root.add(light)
  return { root, sprite, mat, light, jet }
}

function ejector(parent: T.Group) {
  const m = new T.MeshStandardMaterial({ color: 0xd9ac56, metalness: 0.85, roughness: 0.27 })
  const cut = new T.MeshStandardMaterial({ color: 0x37240a, metalness: 0.43 })
  const rounds = Array.from({ length: 5 }, () => {
    const a = new Assembly()
    a.cyl(m, 0, 0, 0, 0.0046, 0.019)
    a.cyl(m, 0, 0, 0.011, 0.0048, 0.0017)
    a.cyl(cut, 0, 0, 0.01, 0.0037, 0.0014)
    a.cyl(cut, 0, 0, -0.0095, 0.004, 0.0002)
    const shell = a.bake(parent, 'cartridge')
    shell.visible = false
    return { shell, velocity: new T.Vector3(), spin: new T.Vector3(), age: 1 }
  })
  return rounds
}

function ease(t: number, start: number, end: number) {
  const p = clamp((t - start) / (end - start), 0, 1)
  return p * p * (3 - 2 * p)
}

export class ViewModel {
  private group = new T.Group()
  private poses = new Map<boolean, Pose>()
  private held: ReturnType<typeof artifact>
  private brass = ejector(this.group)
  private fire = muzzle()
  private lastShot = 0
  private elapsed = 1
  private equip = 1
  private palm = new T.Vector3()
  private grip = new T.Vector3()
  private wrist = new T.Quaternion()
  private graspAngles = new T.Euler()
  private roll = 0
  private recoil = 0
  private lastYaw = 0
  private lastPitch = 0
  private readonly fill: T.DirectionalLight
  private readonly tint = new T.Color()
  private readonly fillBase = new T.Color()
  setAmbient(light?: T.Color) {
    this.fill.color.copy(this.fillBase)
    if (light) this.fill.color.add(this.tint.copy(light).multiplyScalar(0.76))
  }
  private swayX = 0
  private swayY = 0
  private rng = createSeededRandom(1321)
  constructor(
    scene: T.Scene,
    private camera: T.PerspectiveCamera,
    run: Run
  ) {
    const { weapon: id, skin } = run.profile
    this.lastShot = run.shots
    this.held = artifact(id, skin[id], this.poses)
    camera.near = 0.008
    camera.far = 3
    camera.fov = 55
    camera.updateProjectionMatrix()
    scene.add(camera, this.group)
    const warm = run.theme === 1 || run.theme === 4
    const key = new T.DirectionalLight(
      run.theme === 4 ? 0xffc9a8 : warm ? 0xffbb80 : run.theme === 3 ? 0x729abf : 0xaed8ef,
      warm ? 2.9 : 1.9
    )
    const fill = new T.DirectionalLight(
      warm ? 0xd4e8ff : run.theme === 2 ? 0x68edd7 : run.theme === 3 ? 0x49ded6 : 0xff7553,
      warm ? 2.2 : 2.5
    )
    this.fill = fill
    if (!warm) {
      key.intensity *= 0.81
      fill.intensity *= 0.64
    }
    this.fillBase.copy(fill.color)
    key.position.set(-2, 4, -1)
    fill.position.set(2, 0.8, -2.3)
    this.group.add(this.held.root, this.fire.root, key, fill)
    this.update(run, 0)
  }

  update(run: Run, dt: number) {
    const { weapon: id, skin, reduced } = run.profile
    if (this.held.id !== id || this.held.skin !== skin[id]) {
      this.held.root.remove(this.held.left, this.held.right)
      removeModel(this.held.root)
      this.held = artifact(id, skin[id], this.poses)
      this.group.add(this.held.root)
      this.equip = 0
      this.elapsed = 1
      this.recoil = 0
    }
    const { root, action, magazine, sight, left, z } = this.held
    const { fire, camera } = this,
      rev = id === 1,
      rifle = id >= 4
    const aim = run.aim,
      hip = 1 - aim,
      motion = reduced ? 0 : 1
    const t = run.time
    const fired = this.lastShot !== run.shots
    this.elapsed = fired ? 0 : this.elapsed + dt
    this.equip = Math.min(1, this.equip + dt * 4.5)
    if (fired) {
      this.lastShot = run.shots
      this.roll = (this.rng() - 0.52) * 0.061
      this.recoil = Math.min(rifle ? 0.022 : 0.05, this.recoil + (rifle ? 0.009 : 0.014))
      fire.mat.rotation = this.rng() * Math.PI * 2
      fire.jet.rotation.z = fire.mat.rotation
    }
    const shot = this.elapsed
    this.recoil *= Math.exp(-dt * 7.6)
    // Fast impulse, delayed rise, then a short counter-movement back to zero.
    const power = [0.105, 0.28, 0.085, 0.235, 0.052, 0.067][id]
    const kick =
      (0.68 + 0.32 * ease(shot, 0, 0.032)) * (1 - ease(shot, 0.035, 0.187)) -
      0.075 * ease(shot, 0.105, 0.18) * (1 - ease(shot, 0.18, 0.28))
    const impulse = kick * (1 - aim * 0.48) * (reduced ? 0.15 : 1)
    const load = run.reloadPhase
    const exchange = load * 1.19
    const reload = rifle ? 0 : ease(load, 0, 0.17) * (1 - ease(load, 0.881, 1)),
      raise = 1 - ease(this.equip, 0, 1)
    const transfer = ease(exchange, 0.15, 0.38) * (1 - ease(exchange, 0.49, 0.66))
    const reach = ease(load, 0.557, timing.grip) * (1 - ease(load, rev ? 0.86 : timing.release, 0.993))
    const pull = ease(load, timing.pull, timing.back)
    const latch = 1 - ease(load, timing.release, timing.slam)
    const rack = pull * latch
    const lock = ease(load, timing.slam - 0.016, timing.slam) * (1 - ease(load, timing.slam, 0.94))
    const handleTravel = id === 4 ? 68 : id === 5 ? 56 : id === 3 ? 44 : 39
    const slideHold = !rifle && !rev && !run.rounds && load < timing.slam ? 21 : 0
    const draw = slideHold + (handleTravel - slideHold) * pull
    const cock = rev ? (run.cocked && !load ? 1 : ease(load, 0.711, timing.hammer)) : 0
    const shift = (-0.043 * reload + 0.11 * raise) * (reduced ? 0.38 : 1)
    const walk = run.stride.speed * (1 + run.stride.pace * 0.39) * motion * hip
    const sx = Math.sin(run.bob) * walk,
      sy = Math.sin(run.bob * 2) * walk
    this.swayX = clamp(this.swayX + (run.yaw - this.lastYaw) * 0.27, -0.09, 0.09) * Math.exp(-dt * 10)
    this.swayY = clamp(this.swayY + (run.pitch - this.lastPitch) * 0.27, -0.08, 0.08) * Math.exp(-dt * 10)
    this.lastYaw = run.yaw
    this.lastPitch = run.pitch
    const sway = hip * motion
    const fov = 55 - aim * 7
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    const side = Math.min(1, camera.aspect / 1.45)
    // Keep the Eagle's longer barrel in profile, with a clear sight line
    // through the rear notch and the same screen-space centre when aiming.
    const eagle = id === 3 && !!root.userData.source
    const displayPose = eagle ? hip * (1 - raise) * (1 - reload) : 0
    root.position.set(
      (rifle ? 0.124 : 0.134) * hip * side +
        0.008 * side * displayPose +
        0.009 * sx -
        0.008 * run.stride.lean * walk +
        (0.003 * Math.sin(t * 1.62) + this.swayX * 0.2) * sway -
        0.034 * reload,
      -(rifle ? 0.145 : 0.084) * hip +
        0.007 * displayPose -
        aim * (sight - 2) * 0.001 -
        shift +
        0.006 * sy -
        0.012 * run.stride.pace * walk +
        (0.0024 * Math.sin(t * 2) - this.swayY * 0.21) * sway +
        0.009 * impulse,
      -(rifle ? 0.272 : 0.351) +
        0.032 * displayPose +
        aim * (rifle ? -0.04 : 0.08) +
        0.024 * impulse +
        0.003 * sy +
        0.022 * reload
    )
    root.rotation.set(
      hip * (rifle ? 0.09 : 0.103) +
        power * impulse +
        this.recoil * motion -
        0.06 * reload -
        0.42 * raise -
        0.5 * this.swayY * sway,
      hip * (rifle ? 0.163 : 0.246) * side +
        0.048 * side * displayPose +
        0.19 * reload +
        sx * 0.025 +
        this.swayX * sway * 0.52,
      -0.058 * hip - 0.035 * displayPose + this.roll * impulse + sx * 0.027 + 0.66 * reload + 0.17 * raise,
      'YXZ'
    )
    const slide = (0.7 + 0.3 * ease(shot, 0, 0.025)) * (1 - ease(shot, 0.025, 0.088))
    if (rev) {
      const swing = ease(load, 0.12, 0.25) * (1 - ease(load, 0.48, timing.closeDrum))
      action.position.x = -41 * swing
      const yoke = this.held.yoke
      if (yoke && root.userData.source) yoke.position.x = action.position.x
      else if (yoke) {
        yoke.visible = swing > 0.14
        yoke.scale.x = Math.max(0.14, swing)
      }
      action.rotation.z =
        (-(run.shots - 1 + ease(shot, 0, 0.11)) * Math.PI) / 3 + ease(load, 0.18, 0.527) * Math.PI * 4
      if (this.held.hammer) this.held.hammer.rotation.x = cock * 0.6
    } else {
      action.position.z = Math.max((rifle ? 41 : 27) * slide, draw * latch)
      if (this.held.chargingHandle)
        this.held.chargingHandle.position.z = id === 5 ? action.position.z : handleTravel * rack
      if (!rifle) {
        // Rotate the withdrawn magazine around its feed end so the base
        // turns clear of the wrist, then line it up again before seating.
        magazine.rotation.z = -0.41 * transfer
        magazine.position.set(-13 * transfer, -115 * transfer, 24 * transfer)
      }
    }
    if (rifle) {
      // Roll the bottom of the rifle toward the support hand, preserving
      // a clear centre. During the middle beat the spent magazine leaves
      // the lower edge before the fresh one arrives from the left.
      const ak = id === 5
      const ready = ease(load, 0, 0.186) * (1 - ease(load, 0.854, 1))
      const grasp = ease(exchange, 0.013, 0.192) * (1 - ease(exchange, 0.691, 0.945))
      const out = ease(exchange, 0.193, 0.351) * (1 - ease(exchange, 0.515, 0.644))
      const swap = ease(exchange, 0.334, 0.417) * (1 - ease(exchange, 0.446, 0.531))
      const seat = ease(exchange, 0.626, 0.653) * (1 - ease(exchange, 0.653, 0.702))
      const fresh = ease(exchange, 0.38, 0.48)
      const dip = out * (72 + 16 * fresh) + 148 * swap
      const brace = ready * (reduced ? 0.68 : 1)
      root.position.x += 0.013 * ready * side + 0.006 * seat
      root.position.y += 0.078 * ready + 0.008 * seat
      root.position.z -= 0.116 * ready + 0.019 * rack
      root.rotation.x += -0.057 * ready - 0.035 * seat + 0.033 * rack
      root.rotation.y += 0.404 * brace - 0.025 * out
      root.rotation.z -= (reduced ? 0.683 : 0.82) * ready + 0.058 * out
      const expose = ease(load, 0.538, 0.703) * (1 - ease(load, 0.888, 0.99))
      root.rotation.y += (ak ? -0.99 : -0.148) * expose
      root.rotation.z += (ak ? 1.82 : 0.561) * expose
      root.position.x -= (ak ? 0.228 : 0.077) * expose
      root.position.y += (ak ? -0.021 : -0.02) * expose
      root.position.z -= (ak ? 0.025 : 0.032) * expose
      root.rotation.x += (ak ? 0.207 : 0.009) * expose
      magazine.position.set(-13 * out + 72 * swap, -dip, -8 * out + 36 * swap - 26 * fresh * out)
      magazine.rotation.x = (ak ? 0.147 : 0.036) * out - 0.095 * swap
      // Position the palm (not the wrist) relative to the magazine.
      // Releasing it lets the wrist sweep back under the fore-end.
      const sweep = Math.sin(Math.PI * grasp)
      left.rotation.set(1.215 * grasp + magazine.rotation.x, 0.025 * grasp, 0.038 * grasp)
      this.palm.set(-45, -8, -265).applyQuaternion(left.quaternion)
      left.position
        .set(
          -45 + 12 * grasp - 52 * sweep,
          -8 - (ak ? 128 : 123) * grasp - 26 * sweep,
          -265 + (ak ? 146 : 153) * grasp
        )
        .applyQuaternion(magazine.quaternion)
        .add(magazine.position)
        .sub(this.palm)
    } else {
      left.position.set(
        -transfer * 37 - 6 * reload,
        -117 * transfer - 59 * reload,
        15 * reload + 49 * transfer
      )
      left.rotation.set(0, 0, reload * 0.24)
      // Keep the supporting palm on the open cylinder or the moving
      // magazine; the previous grip drifted below the bottom of the lens.
      const guide = ease(load, 0.08, 0.23) * (1 - ease(load, 0.5, 0.61))
      if (guide > 0) {
        const pivot = this.palm.set(-32, -78, -1)
        const start = this.grip.copy(pivot).applyQuaternion(left.quaternion).add(left.position)
        const target = rev
          ? pivot.set(action.position.x - 37, -49, 29 + 8 * transfer)
          : pivot.set(-31, -85, 11).applyQuaternion(magazine.quaternion).add(magazine.position)
        start.lerp(target, guide)
        left.rotation.x = (rev ? 0.81 : 0.42) * guide
        left.rotation.z -= 0.46 * guide
        left.position.copy(start).sub(pivot.set(-32, -78, -1).applyQuaternion(left.quaternion))
        root.position.z -= 0.052 * guide
        root.position.y += (rev ? 0.008 : 0.053) * guide
        if (!rev) {
          // Carry the whole rig out and up through the extraction. This
          // keeps both palms in frame without detaching the support hand.
          root.position.z -= 0.09 * transfer
          root.position.y += 0.051 * transfer
          root.position.x += 0.014 * transfer
        }
      }
      root.rotation.z -= 0.789 * reach
      root.rotation.y += 0.187 * reach
      root.position.x -= 0.029 * reach
      root.position.z -= 0.045 * reach
    }

    if (rifle) this.held.curl(ease(load, 0.62, 0.708) * (1 - ease(load, 0.83, 0.928)))
    if (reach > 0) {
      // Blend in palm space: the exported glove pivots are at the receiver,
      // so rotating them directly would sweep the forearm through the gun.
      const palm = this.palm.set(rifle ? -45 : -32, rifle ? -8 : -78, rifle ? -265 : -1)
      const base = this.grip.copy(palm).applyQuaternion(left.quaternion).add(left.position)
      const arc = 4 * reach * (1 - reach)
      const away = ease(load, timing.release, timing.clear)
      const carried = draw * (1 - away)
      const angles = this.graspAngles
      if (id === 5) {
        angles.set(-0.08, 0.07, -1.365, 'ZXY')
        base.lerp(palm.set(32, 75, -79 + carried), reach)
        base.y += arc * 72
        base.x -= arc * 94
      } else if (id === 4) {
        angles.set(1.24, 0.24, 0.64, 'ZXY')
        base.lerp(palm.set(-93, -28, 52 + carried), reach)
        base.x -= arc * 49
        base.z += arc * 27
      } else if (rev) {
        angles.set(0.977, -0.22, -0.21, 'XYZ')
        base.lerp(palm.set(-48, -17 - 13 * cock, 51 + 13 * cock), reach)
        base.x -= arc * 42
      } else {
        angles.set(0.95, -0.19, -0.28, 'XYZ')
        base.lerp(palm.set(id === 3 ? -43 : -41, -24, 11 + carried), reach)
        base.x -= arc * 54
      }
      left.quaternion.slerp(this.wrist.setFromEuler(angles), reach)
      palm.set(rifle ? -45 : -32, rifle ? -8 : -78, rifle ? -265 : -1)
      left.position.copy(base).sub(palm.applyQuaternion(left.quaternion))
      // A short counter-push on release contrasts with the slower pull.
      const force = reduced ? 0.32 : 1
      root.position.z += (-0.016 * rack + 0.009 * lock) * force
      root.rotation.x += (0.047 * rack - 0.038 * lock) * force
      root.rotation.y += 0.015 * lock * force
    }

    // Eject the case into camera space, leaving it independent of recoil.
    if (fired && !rev && !reduced) {
      const b = this.brass[this.lastShot % this.brass.length]
      b.shell.position
        .set(24, 2, rifle ? -75 : -49)
        .multiplyScalar(0.001)
        .applyQuaternion(root.quaternion)
        .add(root.position)
      b.velocity.set(1.2 + this.rng() * 0.62, 0.7 + this.rng() * 0.5, 0.4 + this.rng() * 0.29)
      b.spin.set(29 + this.rng() * 21, 10 + this.rng() * 19, 6 + this.rng() * 11)
      b.shell.scale.set(1, 1, rifle ? 2.1 : 1)
      b.age = 0
    }
    for (const b of this.brass) {
      if (b.age > 0.52) continue
      // The ejection socket is already in this frame's pose. Starting the
      // trajectory one dt earlier made cases jump on slower devices.
      const step = fired && b.age === 0 ? 0 : dt
      b.age += step
      b.shell.position.addScaledVector(b.velocity, step)
      b.shell.position.y -= 4.905 * step * step
      b.velocity.y -= step * 9.81
      b.shell.visible = b.age < 0.52 && b.shell.position.z < -0.025
      b.shell.rotation.set(b.spin.x * b.age, b.spin.y * b.age, b.spin.z * b.age)
    }
    // Short flashes on compact automatics, broader side vents on the
    // revolver, a longer muted cone on the rifles. Leave the sight readable.
    const burst = 1 - ease(shot, 0.009, [0.058, 0.076, 0.049, 0.071, 0.046, 0.053][id])
    const visible = burst > 0 && !reduced
    fire.sprite.visible = visible
    fire.jet.visible = visible && run.profile.quality > 0 && burst > 0.07
    fire.light.intensity = reduced ? 0 : burst * (rev || id === 3 ? 0.46 : 0.33)
    if (visible) {
      fire.root.position
        .set(0, 0, z * 0.001 - 0.004)
        .applyQuaternion(root.quaternion)
        .add(root.position)
      fire.root.quaternion.copy(root.quaternion)
      const width = [0.044, 0.075, 0.037, 0.064, 0.048, 0.069][id]
      const length = [0.108, 0.139, 0.089, 0.154, 0.195, 0.166][id]
      const envelope = 1 - 0.32 * (1 - burst)
      fire.jet.scale.set(
        width * envelope,
        width * (rev ? 0.76 : 1) * envelope,
        length * (0.65 + 0.35 * burst)
      )
      fire.jet.material.opacity = 0.72 * burst * burst * (1 - aim * 0.48)
      fire.sprite.position.z = -0.022
      fire.sprite.scale.setScalar(width * 4.09 * envelope)
      fire.mat.opacity = burst * (fire.jet.visible ? 0.55 : 0.85) * (1 - aim * 0.43)
    }
  }
  dispose() {
    // Return detached poses to the disposal tree to release their GPU buffers.
    for (const pose of this.poses.values()) this.group.add(pose.left, pose.right)
    this.poses.clear()
    removeModel(this.group)
    this.fire.mat.map?.dispose()
    this.fire.mat.dispose()
    this.camera.removeFromParent()
  }
}
