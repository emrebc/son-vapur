import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { barrier, aidCase } from './objects'
import { Film } from './film'
import { World } from './world'
import { ViewModel, gunModel } from './weapon'
import { Infected } from './infected'
import { Run } from './game'
import type { Point } from './map'
import { createSeededRandom } from './random'

function disposeGroup(root: T.Object3D) {
  const materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>()
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points || o instanceof T.Sprite) {
      if (!(o instanceof T.Sprite)) geometries.add(o.geometry)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m)
      if (o instanceof T.InstancedMesh) o.dispose()
    }
  })
  for (const geo of geometries) geo.dispose()
  for (const m of materials) {
    for (const val of Object.values(m))
      if (val instanceof T.Texture && !val.isRenderTargetTexture) val.dispose()
    m.dispose()
  }
  root.clear()
}

export class Display {
  renderer: T.WebGLRenderer
  env: T.Texture
  shop = new T.Scene()
  cam = new T.PerspectiveCamera(33, 1, 0.01, 6)
  model?: T.Group
  private inspection?: { pitch: number; yaw: number }
  private specimen = -1
  private finish = -1
  pinnedFinish?: number
  private magnification = 1
  private panOffset = new T.Vector2()
  private bounds = new T.Box3()
  private extent = new T.Vector3()
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    const r = this.renderer
    r.autoClear = false
    r.info.autoReset = false
    r.toneMapping = T.ACESFilmicToneMapping
    r.shadowMap.type = T.PCFShadowMap
    const gen = new T.PMREMGenerator(r),
      room = new RoomEnvironment()
    this.env = gen.fromScene(room, 0.04).texture
    room.dispose()
    gen.dispose()
    this.shop.environment = this.env
    const light = new T.DirectionalLight(0xfff4df, 3.2),
      rim = new T.DirectionalLight(0x8bcaff, 5)
    light.position.set(-2, 3, 1)
    rim.position.set(1, 2, -2)
    this.shop.add(light, rim)
  }
  resize(quality: number) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [0.85, 1.25, 1.75][quality]))
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.renderer.shadowMap.enabled = quality > 0
  }
  turn(dx: number, dy: number) {
    if (!this.model) return
    this.inspection = {
      yaw: this.model.rotation.y + dx,
      pitch: T.MathUtils.clamp(this.model.rotation.x + dy, -1.36, 1.36),
    }
    this.model.rotation.set(this.inspection.pitch, this.inspection.yaw, 0, 'XYZ')
  }
  resetInspection(clearFinish = true) {
    if (clearFinish) this.pinnedFinish = undefined
    this.inspection = undefined
    this.magnification = 1
    this.panOffset.set(0, 0)
  }
  movePreview(dx: number, dy: number) {
    const range = Math.max(0, (this.magnification - 1) / 2)
    this.panOffset.x = T.MathUtils.clamp(this.panOffset.x + dx, -range, range)
    this.panOffset.y = T.MathUtils.clamp(this.panOffset.y + dy, -range, range)
  }
  zoomPreview(delta: number) {
    this.magnification = T.MathUtils.clamp(this.magnification + delta, 0.8, 2.5)
    this.movePreview(0, 0)
    return Math.round(this.magnification * 100)
  }
  preview(weapon: number, skin: number) {
    if (this.specimen === weapon && this.finish === skin && this.model) return
    if (weapon !== this.specimen) this.resetInspection()
    this.specimen = weapon
    this.finish = skin
    if (this.model) {
      this.shop.remove(this.model)
      disposeGroup(this.model)
    }
    this.model = gunModel(weapon, skin)
    this.shop.add(this.model)
  }
  drawPreview(rect: DOMRect, t: number) {
    const r = this.renderer,
      m = this.model
    if (!m || !rect.width || !rect.height) return
    if (this.inspection) m.rotation.set(this.inspection.pitch, this.inspection.yaw, 0)
    else m.rotation.set(0.15, 1.3 + Math.sin(t * 0.48) * 0.13, -0.045)
    // Set the camera from a stable viewing box. Zoom changes only the lens,
    // keeping the closest end of a long weapon in front of the near plane.
    const size = this.bounds.setFromObject(m).getSize(this.extent)
    this.cam.aspect = rect.width / rect.height
    this.cam.zoom = this.magnification
    this.cam.position.z = Math.max(size.x / this.cam.aspect, size.y) * 1.93 + size.z * 0.49
    this.cam.setViewOffset(
      rect.width,
      rect.height,
      -this.panOffset.x * rect.width,
      -this.panOffset.y * rect.height,
      rect.width,
      rect.height
    )
    r.info.reset()
    r.setClearColor(0, 0)
    r.clear()
    const bottom = innerHeight - rect.bottom
    r.setViewport(rect.left, bottom, rect.width, rect.height)
    r.setScissor(rect.left, bottom, rect.width, rect.height)
    r.setScissorTest(true)
    r.render(this.shop, this.cam)
    r.setScissorTest(false)
    r.setViewport(0, 0, innerWidth, innerHeight)
  }
}

function label(text: string, color: string) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 94
  const g = c.getContext('2d')!
  g.fillStyle = '#091010'
  g.fillRect(0, 0, 512, 94)
  g.textAlign = 'center'
  g.fillStyle = color
  g.font = 'bold 52px sans-serif'
  g.fillText(text, 256, 66)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map, toneMapped: false })
}
type Layout = { scene: T.Scene; world: World; infected: Infected }
export class LevelView {
  // Build the expensive parts on separate frames so the loading UI can
  // paint between city generation and baking the character meshes.
  static async prepare(
    display: Display,
    run: Run,
    manager: T.LoadingManager,
    report: (stage: 'world' | 'actors') => Promise<void>
  ) {
    const scene = new T.Scene()
    scene.environment = display.env
    const world = new World(scene, run, manager)
    let infected: Infected | undefined
    try {
      await report('world')
      infected = new Infected(scene, run, manager)
      await report('actors')
      return new LevelView(display, run, { scene, world, infected })
    } catch (error) {
      infected?.dispose()
      world.dispose()
      disposeGroup(scene)
      throw error
    }
  }
  scene: T.Scene
  camera = new T.PerspectiveCamera(72, 1, 0.042, 145)
  hands = new T.Scene()
  lens = new T.PerspectiveCamera()
  film: Film
  world: World
  infected: Infected
  weapon: ViewModel
  torch = new T.SpotLight(0xfff4dd, 36, 24, 0.43, 0.78, 1.38)
  fire = new T.PointLight(0xff9a4a, 0, 6)
  kits = new Map<Point, T.Mesh>()
  doors: T.Group[]
  slider = 0
  exit = new T.Group()
  locked = label('KİLİTLİ', '#ff6d54')
  opened: T.MeshBasicMaterial
  lamp = new T.MeshBasicMaterial({ color: 0xff4326 })
  sign = new T.Mesh(new T.PlaneGeometry(1.93, 0.387), this.locked)
  pools: T.Mesh[] = []
  rng = createSeededRandom(83)
  bursts: { part: T.Mesh; dir: T.Vector3; life: number; size: number }[] = []
  constructor(
    public display: Display,
    public run: Run,
    prepared?: Layout
  ) {
    this.scene = prepared?.scene ?? new T.Scene()
    this.scene.environment = this.hands.environment = display.env
    if (!prepared) this.scene.environmentIntensity = 0.24
    this.hands.environmentIntensity = 0.85
    this.film = new Film(display.renderer)
    this.world = prepared?.world ?? new World(this.scene, run)
    this.scene.add(this.camera)
    this.infected = prepared?.infected ?? new Infected(this.scene, run)
    this.weapon = new ViewModel(this.hands, this.lens, run)
    this.camera.add(this.torch, this.torch.target, this.fire)
    this.torch.position.set(0.15, -0.12, -0.16)
    this.torch.target.position.set(0, 0, -8)
    this.fire.position.set(0.2, -0.1, -0.82)
    for (const p of run.map.caches) {
      const o = aidCase()
      o.position.set(p.x, 0.015, p.z)
      this.scene.add(o)
      this.kits.set(p, o)
    }
    const p = run.map.exit
    this.exit.position.set(p.x, 0.04, p.z)
    const gate = barrier(run.index)
    this.doors = gate.panels
    this.exit.add(gate.root)
    for (let i = -1; i <= 1; i++) {
      const frame = new T.Mesh(new T.BoxGeometry(i ? 0.034 : 2.59, i ? 2.86 : 0.043, 0.12), this.lamp)
      frame.position.set(i * 1.28, i ? 1.44 : 2.86, 0.12)
      this.exit.add(frame)
    }
    this.opened = label(
      ['GEÇİŞ  ›', 'HASTANE  ›', 'SIĞINAK  ›', 'RIHTIM  ›', 'VAPUR  ›'][run.index],
      '#86ffbf'
    )
    this.sign.position.set(0, 2.48, 0.189)
    this.exit.add(this.sign)
    const rim = new T.Mesh(new T.RingGeometry(1.58, 1.68, 50), this.lamp)
    rim.rotation.x = -Math.PI / 2
    this.exit.add(rim)
    this.scene.add(this.exit)
    for (let i = 0; i < 2; i++) {
      const o = new T.Mesh(
        new T.CircleGeometry(run.index === 3 ? 3.25 : 2.62, 44),
        new T.MeshBasicMaterial({
          color: run.index === 3 ? 0x0cdde3 : 0x93f348,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      )
      o.rotation.x = -Math.PI / 2
      this.scene.add(o)
      this.pools.push(o)
    }
    for (let i = 0; i < 54; i++) {
      const part = new T.Mesh(new T.IcosahedronGeometry(0.018), new T.MeshBasicMaterial({ color: 0xff5511 }))
      part.visible = false
      this.scene.add(part)
      this.bursts.push({ part, dir: new T.Vector3(), life: 0, size: 1 })
    }
    run.impact = (p, y, hit) => {
      const distance = Math.hypot(p.x - run.player.x, p.z - run.player.z)
      for (let j = 0; j < 12; j++) {
        const b = this.bursts.shift()!
        this.bursts.push(b)
        b.life = 0.13 + this.rng() * 0.18
        b.size = (hit ? 0.36 + this.rng() * 0.43 : 0.75) * Math.min(1, 0.32 + distance * 0.15)
        b.part.position.set(p.x, y, p.z)
        b.part.visible = true
        ;(b.part.material as T.MeshBasicMaterial).color.set(hit ? (j % 3 ? 0x8a150c : 0xe43313) : 0xffbf63)
        b.dir.set(this.rng() - 0.5, this.rng() - 0.2, this.rng() - 0.5).multiplyScalar(hit ? 3 : 5)
        if (hit) {
          const side = (j % 2 ? 1 : -1) * (0.5 + this.rng() * 0.7)
          b.dir.x += Math.cos(run.yaw) * side
          b.dir.z -= Math.sin(run.yaw) * side
        }
        b.part.lookAt(b.part.position.clone().add(b.dir))
      }
    }
  }
  update(dt: number) {
    const {
      run: r,
      display: { renderer },
      camera: c,
    } = this
    const motion = r.profile.reduced ? 0 : 1
    c.position.set(r.player.x, r.eye, r.player.z)
    c.rotation.set(
      r.pitch + r.kick ** 2 * 0.018 * motion,
      r.yaw,
      (r.kick * 0.004 + Math.max(r.hurt, 0) * 0.04) * motion,
      'YXZ'
    )
    this.lens.aspect = c.aspect = innerWidth / innerHeight
    c.fov = 72 - r.aim * 28
    c.updateProjectionMatrix()
    this.lens.updateProjectionMatrix()
    let near = 5
    for (const e of r.enemies)
      if (e.hp > 0) near = Math.min(near, Math.hypot(e.x - r.player.x, e.z - r.player.z))
    const reach = r.map.range(r.player, -Math.sin(r.yaw), -Math.cos(r.yaw), 8)
    this.torch.intensity = r.flash ? Math.min(31, 1.15 + 1.22 * near ** 1.87, 1 + reach ** 1.85) : 0
    this.fire.intensity = motion * (r.kick > 0.69 ? Math.min(5, 0.3 + near ** 2 * 0.5) : 0)
    this.world.update(r, dt)
    this.infected.update(r, dt)
    this.weapon.update(r, dt)
    for (const [p, o] of this.kits) {
      o.visible = r.map.caches.includes(p)
      o.rotation.y = Math.abs(p.x) > 1 ? Math.PI * 0.5 : 0
    }
    this.exit.visible = Math.hypot(r.map.exit.x - r.player.x, r.map.exit.z - r.player.z) < 37
    this.lamp.color.set(r.open ? 0x46ffaf : 0xff3f22)
    this.sign.material = r.open ? this.opened : this.locked
    this.slider = Math.min(1, this.slider + (r.open ? dt * 1.2 : 0))
    for (let i = 0; i < 2; i++) this.doors[i].position.x = (i ? 1 : -1) * (0.648 + 1.23 * this.slider)
    this.pools.forEach((o, i) => {
      const a = r.pools[i]
      o.visible = !!a
      if (a) {
        o.position.set(a.x, 0.085, a.z)
        o.scale.setScalar(r.index === 3 ? 1 : Math.min(1, (6.3 - a.life) * 2.2))
        if (r.index === 3) (o.material as T.MeshBasicMaterial).opacity = 0.28 + 0.24 * Math.sin(r.time * 9)
      }
    })
    for (const b of this.bursts)
      if (b.life > 0) {
        b.life -= dt
        b.part.position.addScaledVector(b.dir, dt)
        b.dir.y -= dt * 6
        b.part.visible = b.life > 0
        b.part.scale.set(1, 1, 2.6).multiplyScalar(b.size * Math.min(1, b.life * 8))
      }
    const post = this.film.begin(r.profile.quality)
    renderer.info.reset()
    renderer.clear()
    renderer.render(this.scene, c)
    if (post) this.film.shadows(c)
    renderer.clearDepth()
    renderer.render(this.hands, this.lens)
    if (post) this.film.present(r.index, r.profile.reduced ? 0 : r.time, r.profile.reduced ? 0 : r.aim)
  }
  dispose() {
    this.film.dispose()
    this.weapon.dispose()
    this.world.dispose()
    this.infected.dispose()
    disposeGroup(this.scene)
    disposeGroup(this.hands)
    for (const m of [this.locked, this.opened]) {
      m.map?.dispose()
      m.dispose()
    }
  }
}
