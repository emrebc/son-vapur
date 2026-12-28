import { test, expect } from '@playwright/test'
import * as T from 'three'
import { BatchedRenderer, type ParticleSystem } from 'three.quarks'
import type { Impact } from '../src/impact'
import { ImpactFX } from '../src/impactFX'

test('Distinct impact masks and the latest contact survive pool saturation', () => {
  const scene = new T.Scene()
  const fx = new ImpactFX(scene)
  const batch = scene.children.find((o) => o instanceof BatchedRenderer)!
  const systems = Array.from(batch.systemToBatchIndex.keys()) as ParticleSystem[]
  const active = () => systems.flatMap((s) => s.particles.slice(0, s.particleNum))
  const add = (kind: Impact['kind'], x: number) =>
    fx.add(
      {
        kind,
        x,
        y: 1,
        z: -2,
        nx: 0,
        ny: 0,
        nz: 1,
        weapon: 0,
        lethal: false,
      },
      3,
      false,
      2
    )
  const tiles = new Set<number>()
  for (const kind of ['wood', 'glass', 'stone', 'flesh', 'metal'] as const) {
    add(kind, 1)
    for (const p of active()) tiles.add(p.uvTile)
  }
  expect(tiles.size).toBe(6)
  for (let i = 0; i < 10; i++) {
    add('stone', 1)
    add('metal', 1)
  }
  const ceiling = active().length
  add('head', 2)
  add('metal', 3)
  fx.update(1 / 90)
  expect(active().length).toEqual(ceiling)
  for (const x of [2, 3])
    expect(active().filter((p) => Math.abs(p.position.x - x) < 0.13).length).toBeGreaterThan(12)
  fx.dispose()
})

test('First-person muzzle follows the shot, with a cheaper mobile path and no reduced-motion flash', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const results = await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.start(3)
    const { run, view } = qa
    const jet = view.hands.getObjectByName('Muzzle jet')!
    const flare = jet.parent!.children.find((o) => o.type === 'Sprite')!
    return [0, 1, 2, 3, 4, 5].map((id) => {
      Object.assign(run.profile, { weapon: id, reduced: false, quality: 2 })
      view.weapon.update(run, 0.6)
      run.shots++
      view.weapon.update(run, 1 / 60)
      const pulse = jet.visible && flare.visible
      const width = jet.scale.x
      view.weapon.update(run, 0.062)
      const tail = jet.visible
      view.weapon.update(run, 0.1)
      const settled = !jet.visible && !flare.visible
      run.profile.quality = 0
      run.shots++
      view.weapon.update(run, 1 / 30)
      const low = !jet.visible && flare.visible
      run.profile.reduced = true
      run.shots++
      view.weapon.update(run, 1 / 30)
      const reduced = !jet.visible && !flare.visible
      return { pulse, width, tail, settled, low, reduced }
    })
  })
  expect(results.every((o) => o.pulse && o.settled && o.low && o.reduced)).toBeTruthy()
  expect(new Set(results.map((o) => o.width)).size).toBe(6)
  expect(results[1].tail).toBeTruthy()
  expect(results[4].tail).toBeFalsy()
})

test('Same-role infected vary resting footprints and release their posture during a strike', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const samples = await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.start(0)
    const { run, view } = qa
    run.enemies = []
    const actors = [2, 4, 6, 8].map((id) => {
      const e = run.spawn({ x: 0, z: -3 }, 0, true, 0)
      e.id = id
      e.yaw = 0
      return e
    })
    const sample = () => {
      view.infected.update(run, 0)
      view.scene.updateMatrixWorld(true)
      return actors.map((e) => {
        const root = view.scene.getObjectByName('Enfekte ' + e.id)!
        const foot = root.getObjectByName('boot')!
        const shoulder = root.getObjectByName('shoulder')!.parent!
        return { rear: (foot.matrixWorld.elements[14] - e.z) / e.scale, angle: shoulder.rotation.x }
      })
    }
    const idle = sample()
    for (const e of actors) e.strike = 0.134
    return { idle, attack: sample() }
  })
  expect(new Set(samples.idle.map((r) => r.rear.toFixed(2))).size).toBeGreaterThanOrEqual(3)
  const angles = samples.idle.map((r) => r.angle)
  expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(0.26)
  samples.attack.forEach((r, i) => expect(r.rear).toBeCloseTo(samples.idle[i].rear, 5))
})

test('Pistol reload keeps fingers and magazine in frame and reseats the magazine', async ({ page }) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const samples = await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.start(3)
    const { run, view } = qa
    run.time = 7
    return [0, 2, 3].flatMap((weapon) =>
      [false, true].map((reduced) => {
        Object.assign(run.profile, { weapon, reduced })
        run.reload = run.gun.reload * (1 - 0.42)
        view.weapon.update(run, 0.6)
        view.hands.updateMatrixWorld(true)
        const magazine = view.hands.getObjectByName('magazine')!
        const point = magazine.position.clone()
        const glove = view.hands.getObjectByName('Support_fabric')!.parent!
        const bottom = (root: T.Object3D) => {
          let lowest = Infinity
          root.traverse((object) => {
            const mesh = object as T.Mesh
            if (!mesh.isMesh) return
            const positions = mesh.geometry.attributes.position
            for (let i = 0; i < positions.count; i++) {
              point.fromBufferAttribute(positions, i)
              // Sample the finger side of the glove, excluding the wrist and cuff.
              if (root === glove && (point.z > 0 || point.y < -142)) continue
              point.applyMatrix4(mesh.matrixWorld).project(view.lens)
              lowest = Math.min(lowest, point.y)
            }
          })
          return lowest
        }
        const fingers = bottom(glove)
        const base = bottom(magazine)
        const travel = magazine.position.length()
        run.reload = 0
        view.weapon.update(run, 1 / 60)
        const reset = magazine.position.length() + Math.abs(magazine.rotation.z)
        return { fingers, base, travel, reset }
      })
    )
  })
  for (const sample of samples) {
    expect(sample.travel).toBeGreaterThan(100)
    for (const y of [sample.fingers, sample.base]) {
      expect(y).toBeGreaterThan(-0.94)
      expect(y).toBeLessThan(0)
    }
    expect(sample.reset).toBeCloseTo(0, 5)
  }
})
