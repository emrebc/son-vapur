import { expect, test } from '@playwright/test'
import * as T from 'three'
import { BatchedRenderer, type ParticleSystem } from 'three.quarks'
import type { Impact } from '../src/impact'
import { ImpactFX } from '../src/impactFX'

const contact: Impact = {
  x: 1,
  y: 1,
  z: -2,
  nx: -1,
  ny: 0,
  nz: 0,
  kind: 'metal',
  weapon: 0,
  lethal: false,
}

function setup(mobile = false) {
  const scene = new T.Scene()
  const fx = new ImpactFX(scene, mobile)
  const batch = scene.children.find((o) => o instanceof BatchedRenderer)!
  const pools = Array.from(batch.systemToBatchIndex.keys()) as ParticleSystem[]
  const live = () => pools.flatMap((s) => s.particles.slice(0, s.particleNum))
  return { scene, fx, batch, pools, live }
}

test('Impacts eject from the hit face and settle independently of the next shot', () => {
  const { fx, batch, live } = setup()
  fx.add(contact, 4, false, 2)
  fx.update(1 / 60)
  const first = live()
  expect(first.length).toBeGreaterThan(0)
  expect(first.every((p) => p.position.x < contact.x && p.velocity.x < 0)).toBeTruthy()
  fx.add({ ...contact, kind: 'stone', y: 0, nx: 0, ny: 1 }, 4, false, 2)
  fx.update(1 / 60)
  const second = live().filter((p) => !first.includes(p))
  expect(second.length).toBeGreaterThan(0)
  expect(second.every((p) => p.position.y > 0 && Number.isFinite(p.position.x))).toBeTruthy()
  expect(first.every((p) => p.position.x < contact.x)).toBeTruthy()
  for (let i = 0; i < 40; i++) fx.update(1 / 60)
  expect(live()).toHaveLength(0)
  expect(batch.visible).toBe(false)
  fx.dispose()
})

test('Mobile and reduced settings limit impacts, and head hits spread more than chest hits', () => {
  function sample(kind: Impact['kind'], mobile = false, reduced = false, quality = 2) {
    const { fx, live } = setup(mobile)
    fx.add({ ...contact, kind }, 4, reduced, quality)
    fx.update(1 / 30)
    const particles = live()
    const energy = particles.reduce((total, p) => total + p.color.x * p.color.w, 0)
    const spread = Math.max(...particles.map((p) => Math.hypot(p.velocity.y, p.velocity.z)))
    fx.dispose()
    return { count: particles.length, energy, spread }
  }
  const full = sample('metal')
  expect(sample('metal', true).count).toBeLessThan(full.count)
  expect(sample('metal', false, false, 0).count).toBeLessThan(full.count)
  expect(sample('metal', false, true).energy).toBeLessThan(full.energy / 4)
  expect(sample('head').count).toBeGreaterThan(sample('flesh').count)
  expect(sample('head').spread).toBeGreaterThan(sample('flesh').spread)
})

test('Repeated bursts reuse a fixed pool and release both GPU batches on chapter change', () => {
  const { fx, scene, pools, batch } = setup()
  const particles = new Set(pools.flatMap((s) => s.particles))
  const kinds = ['wood', 'glass', 'stone', 'metal', 'head', 'flesh'] as const
  for (let i = 0; i < 600; i++) {
    fx.add({ ...contact, kind: kinds[i % kinds.length] }, 3, false, 2)
    if (i % 5 === 0) fx.update(1 / 60)
  }
  expect(batch.batches).toHaveLength(2)
  expect(pools.every((s) => s.particleNum <= s.particles.length)).toBeTruthy()
  const reused = pools.flatMap((s) => s.particles)
  expect(reused).toHaveLength(particles.size)
  expect(reused.every((p) => particles.has(p))).toBeTruthy()
  let materials = 0,
    geometries = 0,
    textures = 0
  for (const b of batch.batches) {
    b.geometry.addEventListener('dispose', () => geometries++)
    ;(b.material as T.ShaderMaterial).addEventListener('dispose', () => materials++)
  }
  ;(pools[0].material as T.MeshBasicMaterial).map!.addEventListener('dispose', () => textures++)
  fx.dispose()
  expect([geometries, materials, textures]).toEqual([2, 2, 1])
  expect(batch.systemToBatchIndex.size).toBe(0)
  expect(scene.children).toHaveLength(0)
})
