import { expect, test } from '@playwright/test'
import type { Mesh } from 'three'
import { loopTrack } from '../src/bodyMotion'
import { stride } from '../src/infectedMotion'

test('All gait channels preserve the poses and match angular velocity through each loop', () => {
  const h = 1e-7
  let jump = 0,
    overshoot = 0,
    error = 0
  for (const gait of stride)
    for (const keys of Object.values(gait)) {
      const sample = loopTrack(keys)
      const n = keys.length - 1
      for (let i = 0; i < n; i++) {
        const phase = i / n
        const a = keys[i] * 0.001,
          b = keys[i + 1] * 0.001
        error = Math.max(error, Math.abs(sample(phase) - a))
        const before = (a - sample(phase - h)) / h
        const after = (sample(phase + h) - a) / h
        jump = Math.max(jump, Math.abs(after - before))
        for (let j = 1; j < 20; j++) {
          const value = sample((i + j / 20) / n)
          overshoot = Math.max(overshoot, value - Math.max(a, b), Math.min(a, b) - value)
        }
      }
    }
  expect(error).toBeLessThan(1e-9)
  expect(overshoot).toBeLessThan(1e-9)
  expect(jump).toBeLessThan(0.003)
})

test('The gate squad uses its loaded rigs and a mid-step stop has no abrupt boot or torso snap', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    window.qa.freeze(true)
    Object.assign(window.qa.config, { quality: 0, music: false, volume: 0, reduced: true })
  })
  await page.locator('[data-act="start"]').click()
  await expect(page.locator('body')).toHaveAttribute('data-page', 'play', { timeout: 25000 })
  const sample = await page.evaluate(() => {
    const { run, view } = window.qa
    const { scene, infected } = view
    infected.update(run, 0)
    const bank = (infected as unknown as { models: Map<number, unknown> }).models
    const styles = [...bank.keys()].sort((a, b) => a - b)
    const squad = [run.boss, ...run.escorts]
    const names = squad.map((e) => (e.boss ? 'Bölüm sonu' : 'Enfekte ' + e.id))
    const initial = names.map((name) => scene.getObjectByName(name)!)
    const ready = initial.every(
      (root, i) => !root.visible && root.position.x === squad[i].x && root.position.z === squad[i].z
    )
    run.player = { x: run.boss.x, z: run.boss.z + 2.2 }
    infected.update(run, 1 / 60)
    const reused = initial.every((root, i) => {
      const face = root.getObjectByName('face') as Mesh
      return (
        root.visible &&
        scene.getObjectByName(names[i]) === root &&
        face.geometry.drawRange.count > 3 &&
        !!face.morphTargetInfluences?.length
      )
    })
    const uploads = !!scene.getObjectByName('Infected buffer upload')

    run.enemies = []
    run.waves = []
    run.player = { x: 0, z: 0 }
    const walker = run.spawn({ x: 0, z: -4 }, 0, true, 0)
    walker.id = 42
    walker.yaw = 0
    infected.update(run, 0)
    const root = scene.getObjectByName('Enfekte 42')!
    const boots = root.getObjectsByProperty('name', 'boot')
    const advance = () => {
      run.time += 1 / 60
      infected.update(run, 1 / 60)
      root.updateMatrixWorld(true)
    }
    for (let j = 0; j < 19; j++) {
      walker.z += walker.speed / 60
      advance()
    }
    const before = boots.map((boot) => boot.matrixWorld.elements.slice(12, 15))
    advance()
    const distance = Math.max(
      ...boots.map((boot, i) => {
        const m = boot.matrixWorld.elements
        const p = before[i]
        return Math.hypot(m[12] - p[0], m[13] - p[1], m[14] - p[2])
      })
    )
    for (let j = 0; j < 30; j++) advance()
    const rest = boots.map((boot) => boot.matrixWorld.elements[13] / walker.scale)
    walker.yaw = Math.PI
    const yaw = root.rotation.y
    advance()
    const turn = Math.abs(root.rotation.y - yaw)
    walker.z = -80
    advance()
    return { styles, ready, reused, uploads, distance, rest, turn, stale: !!walker.head }
  })
  expect(sample.styles).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  expect(sample.ready).toBe(true)
  expect(sample.reused).toBe(true)
  expect(sample.uploads).toBe(false)
  expect(sample.distance).toBeLessThan(0.12)
  expect(sample.rest).toHaveLength(2)
  for (const y of sample.rest) expect(y).toBeCloseTo(0.114, 3)
  expect(sample.turn).toBeGreaterThan(0)
  expect(sample.turn).toBeLessThan(0.16)
  expect(sample.stale).toBe(false)
})
