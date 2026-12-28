import * as T from 'three'
import { BatchedRenderer, ParticleSystem, RenderMode, SpriteParticle } from 'three.quarks'
import type { Impact } from './impact'
import { createSeededRandom } from './random'

const puff = 0,
  shard = 1,
  drop = 2,
  spark = 3,
  splinter = 4,
  grit = 5,
  tiles = 6

// Six masks in one linear atlas. Stretched billboards put the moving tip at u=0.
function masks() {
  const n = 64,
    pixels = new Uint8Array(n * n * 4 * tiles)
  const noise = createSeededRandom(27)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n,
        x = 2 * u - 1,
        y = (2 * j + 1) / n - 1
      const r = Math.hypot(x, y)
      const cloud = Math.max(0, 1 - r + 0.1 * Math.sin(11 * x + 4 * Math.cos(3 * y)) * Math.sin(9 * y))
      const edge = Math.abs(y + 0.22 * x)
      const chip = edge < 0.74 * (1 - u) && x > -0.8 + 0.32 * y ? 1 : 0
      const tail = (1 - u) ** 0.68 * Math.exp(-y * y * (7 + u * 20))
      const fleck = 0.68 + 0.14 * Math.sin(5.1 * Math.atan2(y, x)) + 0.059 * Math.cos(y * 17 + x * 7)
      const stone = (fleck - r) * 13
      const split = 0.86 - 0.38 * Math.abs(x) + 0.07 * Math.sin(9 * x)
      const sliver = edge < split && Math.abs(x) < 0.68 + 0.21 * Math.sin(14 * y + x) ? 1 : 0
      const bead = (0.8 - Math.hypot(x, y * (1 + 0.47 * x))) * 12
      let k = 4 * (j * n * tiles + i)
      for (const alpha of [cloud ** 1.45 * (0.7 + noise() * 0.3), chip, bead, tail, sliver, stone]) {
        pixels[k] = pixels[k + 1] = pixels[k + 2] = 255
        pixels[k + 3] = 255 * T.MathUtils.clamp(alpha, 0, 1)
        k += 4 * n
      }
    }
  }
  const map = new T.DataTexture(pixels, tiles * n, n)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export class ImpactFX {
  private readonly batch = new BatchedRenderer()
  private readonly atlas = masks()
  private readonly rng = createSeededRandom(83)
  private readonly normal = new T.Vector3()
  private readonly tangent = new T.Vector3()
  private readonly up = new T.Vector3()
  private readonly dir = new T.Vector3()
  private readonly debris = this.pool(false)
  private readonly sparks = this.pool(true)
  private nextChip = 0
  private nextSpark = 0

  constructor(
    scene: T.Scene,
    private mobile = false
  ) {
    scene.add(this.batch, this.debris.emitter, this.sparks.emitter)
    this.batch.update(0)
    this.batch.visible = false
  }

  private pool(hot: boolean) {
    const system = new ParticleSystem({
      material: new T.MeshBasicMaterial({
        map: this.atlas,
        transparent: true,
        depthWrite: false,
        blending: hot ? T.AdditiveBlending : T.NormalBlending,
      }),
      onlyUsedByOther: true,
      worldSpace: true,
      uTileCount: tiles,
      renderMode: hot ? RenderMode.StretchedBillBoard : RenderMode.BillBoard,
      renderOrder: hot ? 3 : 2,
      rendererEmitterSettings: { speedFactor: 1, lengthFactor: 0.7 },
    })
    // Quarks integrates and retires the live prefix, swapping expired particles
    // to the end. Populate its free list once so even overlapping hits reuse it.
    for (let i = 0; i < 96; i++) system.particles.push(new SpriteParticle())
    this.batch.addSystem(system)
    return system
  }

  add(hit: Impact, distance: number, reduced: boolean, quality: number) {
    const { kind, nx, ny, nz } = hit
    const head = kind === 'head',
      soft = head || kind === 'flesh',
      metal = kind === 'metal'
    const lite = reduced || this.mobile || quality === 0
    const rand = this.rng
    const scale = T.MathUtils.clamp(distance * 0.27, 0.28, 1.5)
    const n = this.normal.set(nx, ny, nz).normalize()
    if (!n.lengthSq()) n.set(0, 1, 0)
    const side = this.tangent.set(0, 1, 0)
    if (Math.abs(n.y) > 0.95) side.set(0, 0, 1)
    side.cross(n).normalize()
    const up = this.up.crossVectors(n, side)
    const pieces = Math.ceil((metal ? 26 : head ? 21 : soft ? 11 : 14) * (lite ? 0.5 : 1))
    const clouds = lite ? 2 : kind === 'stone' ? 8 : metal || kind === 'glass' ? 3 : 5
    const mask = soft ? drop : kind === 'wood' ? splinter : kind === 'glass' ? shard : grit
    for (let i = -clouds; i < pieces; i++) {
      const haze = i < 0,
        hot = metal && !haze
      const system = hot ? this.sparks : this.debris
      // Reuse a ring of live particles when simultaneous hits fill the pool.
      // Skipping the latest burst would hide the feedback for an accurate shot.
      const slot =
        system.particleNum < system.particles.length
          ? system.particleNum++
          : (hot ? this.nextSpark++ : this.nextChip++) % system.particles.length
      const p = system.particles[slot]
      p.age = 0
      p.rotation = rand() * Math.PI * 2
      p.uvTile = haze ? puff : hot ? spark : mask
      const angle = rand() * Math.PI * 2
      const spread = 0.3 + rand() * 0.95
      const speed = haze
        ? 0.3 + rand() * 0.95
        : hot
          ? 3 + rand() * 6.8
          : 1.7 + rand() * (soft && !head ? 1.9 : 3.5)
      const d = this.dir
        .copy(n)
        .multiplyScalar(0.25 + rand() * 0.6)
        .addScaledVector(side, Math.cos(angle) * spread)
        .addScaledVector(up, Math.sin(angle) * spread + (head ? 0.44 : 0.15))
        .normalize()
        .multiplyScalar(speed * Math.min(1, scale + 0.18))
      p.velocity.set(d.x, d.y, d.z)
      const offset = soft ? 0.095 : 0.035
      p.position.set(hit.x + nx * offset, hit.y + ny * offset, hit.z + nz * offset)
      const v = 0.4 + rand() * 0.6
      if (haze) {
        p.life = (soft ? 0.21 : 0.4) + rand() * 0.19
        const size = (head ? 0.62 : soft ? 0.4 : 0.55) * scale * v
        p.startSize.set(size, size, size)
        if (soft) p.startColor.set(0.21, 0.004, 0.002, head ? 0.77 : 0.56)
        else if (kind === 'wood') p.startColor.set(0.55, 0.26, 0.1, 0.55)
        else if (metal || kind === 'glass') p.startColor.set(0.53, 0.6, 0.64, 0.35)
        else p.startColor.set(0.63, 0.55, 0.45, 0.62)
      } else if (hot) {
        p.life = 0.14 + rand() * 0.23
        p.startSize.setScalar((0.016 + v * 0.022) * scale)
        p.startColor.set(6, 0.65 + v * 2.6, v * 0.38, reduced ? 0.16 : 1)
      } else {
        p.life = 0.21 + rand() * 0.25
        // Keep thin slivers wider than a pixel on low-resolution canvases.
        const size = v * scale * (head ? 0.049 : soft ? 0.036 : lite ? 0.119 : 0.096)
        const aspect = kind === 'wood' ? 0.16 + v * 0.12 : soft ? 0.5 + v * 0.25 : 0.61
        p.startSize.set(size, size * aspect, size)
        if (soft) p.startColor.set(0.38 * v, 0.005, 0.002, 0.98)
        else if (kind === 'wood') p.startColor.set(v, 0.42 * v, 0.11 * v, 1)
        else if (kind === 'glass') p.startColor.set(v, 1.6 * v, 2 * v, 0.84)
        else p.startColor.set(0.49 * v, 0.42 * v, 0.33 * v, 1)
      }
      p.size.copy(p.startSize)
      p.color.copy(p.startColor)
    }
  }

  private evolve(system: ParticleSystem, dt: number) {
    for (let i = 0; i < system.particleNum; i++) {
      const p = system.particles[i]
      const t = Math.min(1, (p.age + dt) / p.life)
      const haze = p.uvTile === puff
      p.velocity.multiplyScalar(Math.exp(-(haze ? 3 : 1.65) * dt))
      p.velocity.y += (haze ? 0.51 : -9.81) * dt
      if (p.position.y < 0) p.age = p.life
      if (typeof p.rotation === 'number') {
        const spin = haze ? 0.7 : p.uvTile === drop ? 2 : p.uvTile === splinter ? 19 : 12
        p.rotation += (p.velocity.x < 0 ? -1 : 1) * spin * dt
      }
      p.size.copy(p.startSize).multiplyScalar(haze ? 0.58 + t * 1.63 : 1 - t * t * 0.57)
      p.color.w = p.startColor.w * (haze ? (1 - t) ** 1.6 : 1 - t * t)
      if (p.uvTile === spark) {
        p.color.y = p.startColor.y * (1 - t) ** 2
        p.color.z = p.startColor.z * (1 - t) ** 4
      }
    }
  }

  update(dt: number) {
    if (!this.debris.particleNum && !this.sparks.particleNum) return
    this.evolve(this.debris, dt)
    this.evolve(this.sparks, dt)
    this.batch.update(dt)
    this.batch.visible = !!(this.debris.particleNum || this.sparks.particleNum)
  }

  dispose() {
    for (const system of [this.debris, this.sparks]) {
      system.dispose()
      system.material.dispose()
    }
    for (const b of this.batch.batches) {
      b.dispose()
      b.settings.material.dispose()
      ;(b.material as T.ShaderMaterial).dispose()
    }
    this.batch.removeFromParent()
    this.atlas.dispose()
  }
}
