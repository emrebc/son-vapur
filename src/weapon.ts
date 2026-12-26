import * as T from 'three'
import { assemble, Assembly } from './gunModels'
import { hands } from './hands'
import type { Run } from './game'
import { clamp } from './map'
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
  for (let i = 0; i < 17; i++) {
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
  root.add(sprite)
  const light = new T.PointLight(0xffa156, 0, 0.94)
  light.position.set(0.046, 0.056, 0.032)
  root.add(light)
  return { root, sprite, mat, light }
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
    return { shell, velocity: new T.Vector3(), age: 1 }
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
  private roll = 0
  private recoil = 0
  private lastYaw = 0
  private lastPitch = 0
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
    const warm = run.index === 1 || run.index === 4
    const key = new T.DirectionalLight(
      run.index === 4 ? 0xffc9a8 : warm ? 0xffbb80 : run.index === 3 ? 0x729abf : 0xaed8ef,
      warm ? 2.9 : 1.9
    )
    const fill = new T.DirectionalLight(
      warm ? 0xd4e8ff : run.index === 2 ? 0x68edd7 : run.index === 3 ? 0x49ded6 : 0xff7553,
      warm ? 2.2 : 2.5
    )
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
    }
    const shot = this.elapsed
    this.recoil *= Math.exp(-dt * 7.6)
    // Fast impulse, delayed rise, then a short counter-movement back to zero.
    const power = [0.105, 0.28, 0.085, 0.235, 0.052, 0.067][id]
    const kick =
      (0.68 + 0.32 * ease(shot, 0, 0.032)) * (1 - ease(shot, 0.035, 0.187)) -
      0.075 * ease(shot, 0.105, 0.18) * (1 - ease(shot, 0.18, 0.28))
    const impulse = kick * (1 - aim * 0.48) * (reduced ? 0.15 : 1)
    const load = run.reload > 0 ? 1 - run.reload / run.gun.reload : 0
    const reload = rifle ? 0 : ease(load, 0, 0.2) * (1 - ease(load, 0.76, 1)),
      raise = 1 - ease(this.equip, 0, 1)
    const transfer = ease(load, 0.15, 0.38) * (1 - ease(load, 0.49, 0.66))
    const rack = ease(load, 0.68, 0.77) * (1 - ease(load, 0.77, 0.85))
    const shift = (-0.043 * reload + 0.11 * raise) * (reduced ? 0.38 : 1)
    const walk = run.moving * motion * hip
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
    root.position.set(
      (rifle ? 0.124 : 0.134) * hip * side +
        0.009 * sx +
        (0.003 * Math.sin(t * 1.62) + this.swayX * 0.2) * sway -
        0.034 * reload,
      -(rifle ? 0.145 : 0.084) * hip -
        aim * (sight - 2) * 0.001 -
        shift +
        0.006 * sy +
        (0.0024 * Math.sin(t * 2) - this.swayY * 0.21) * sway +
        0.009 * impulse,
      -(rifle ? 0.272 : 0.351) + aim * (rifle ? -0.04 : 0.08) + 0.024 * impulse + 0.003 * sy + 0.022 * reload
    )
    root.rotation.set(
      hip * (rifle ? 0.09 : 0.103) +
        power * impulse +
        this.recoil * motion -
        0.06 * reload -
        0.42 * raise -
        0.5 * this.swayY * sway,
      hip * (rifle ? 0.163 : 0.246) * side + 0.19 * reload + sx * 0.025 + this.swayX * sway * 0.52,
      -0.058 * hip + this.roll * impulse + sx * 0.027 + 0.66 * reload + 0.17 * raise,
      'YXZ'
    )
    const slide = (0.7 + 0.3 * ease(shot, 0, 0.025)) * (1 - ease(shot, 0.025, 0.088))
    if (rev) {
      const swing = ease(load, 0.14, 0.29) * (1 - ease(load, 0.69, 0.84))
      action.position.x = -41 * swing
      const yoke = this.held.yoke
      if (yoke) {
        yoke.visible = swing > 0.14
        yoke.scale.x = Math.max(0.14, swing)
      }
      action.rotation.z = (-(run.shots - 1 + ease(shot, 0, 0.11)) * Math.PI) / 3 + load * Math.PI * 4
    } else {
      action.position.z =
        (rifle ? 41 : 27) * Math.max(slide, rack, !rifle && !run.rounds && load < 0.76 ? 1 : 0)
      if (!rifle) magazine.position.set(-20 * transfer, -149 * transfer, 34 * transfer)
    }
    if (rifle) {
      // Roll the bottom of the rifle toward the support hand, preserving
      // a clear centre. During the middle beat the spent magazine leaves
      // the lower edge before the fresh one arrives from the left.
      const ak = id === 5
      const ready = ease(load, 0, 0.222) * (1 - ease(load, 0.739, 1))
      const grasp = ease(load, 0.013, 0.192) * (1 - ease(load, 0.691, 0.945))
      const out = ease(load, 0.193, 0.351) * (1 - ease(load, 0.515, 0.644))
      const swap = ease(load, 0.334, 0.417) * (1 - ease(load, 0.446, 0.531))
      const seat = ease(load, 0.626, 0.653) * (1 - ease(load, 0.653, 0.702))
      const fresh = ease(load, 0.38, 0.48)
      const dip = out * (72 + 16 * fresh) + 148 * swap
      const brace = ready * (reduced ? 0.68 : 1)
      root.position.x += 0.013 * ready * side + 0.006 * seat
      root.position.y += 0.078 * ready + 0.008 * seat
      root.position.z -= 0.116 * ready + 0.019 * rack
      root.rotation.x += -0.057 * ready - 0.035 * seat + 0.033 * rack
      root.rotation.y += 0.404 * brace - 0.025 * out
      root.rotation.z -= (reduced ? 0.683 : 0.82) * ready + 0.058 * out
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
        -117 * transfer - 59 * reload + 82 * rack,
        15 * reload + 49 * transfer
      )
      left.rotation.z = reload * 0.24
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
      b.shell.scale.set(1, 1, rifle ? 2.1 : 1)
      b.age = 0
    }
    for (const b of this.brass) {
      if (b.age > 0.52) continue
      b.age += dt
      b.shell.visible = b.age < 0.52 && b.shell.position.z < -0.025
      b.shell.position.addScaledVector(b.velocity, dt)
      b.velocity.y -= dt * 6.9
      b.shell.rotation.set(32 * b.age, 17 * b.age, 6 * b.age)
    }
    const burst = 1 - ease(shot, 0.009, 0.066)
    fire.sprite.visible = burst > 0 && !reduced
    fire.light.intensity = reduced ? 0 : burst * 0.38
    if (burst > 0) {
      fire.root.position
        .set(0, 0, z * 0.001 - 0.027)
        .applyQuaternion(root.quaternion)
        .add(root.position)
      fire.sprite.scale.setScalar((rifle ? 0.33 : 0.197) * (0.75 + burst * 0.25))
      fire.mat.opacity = burst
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
