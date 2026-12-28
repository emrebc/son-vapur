import { expect, test } from '@playwright/test'
import { Run, idle } from '../src/game'
import { fresh, chapters } from '../src/data'
import { dist } from '../src/map'
import type { SkinnedMesh } from 'three'

const tick = 1 / 90
test('Bridge lookouts can see across two rails and walk the long way round', () => {
  const r = new Run(2, fresh())
  r.waves = []
  r.enemies = []
  r.player = { x: 0, z: -27 }
  const e = r.spawn({ x: -14, z: -27 }, 0, false, 0)
  expect(r.map.clear(e, r.player)).toBe(false)
  expect(r.map.canSee(e, r.player)).toBe(true)
  r.update(tick, idle)
  expect(e.active).toBe(true)
  let crossed = false
  for (let i = 0; i < 48 * 90 && dist(e, r.player) > 1.45; i++) {
    r.update(tick, idle)
    if (Math.abs(e.x + 7) < 2) crossed = true
    if (!r.map.at(e.x, e.z)) throw Error('Cut across the water')
  }
  expect(crossed).toBe(true)
  expect(dist(e, r.player)).toBeLessThan(1.46)
  expect(r.hp).toBe(100)
})
test('No free shot on a clearly visible 28 m target, no sight through masonry', () => {
  for (const i of [0, 1]) {
    const r = new Run(i, fresh())
    r.waves = []
    r.enemies = []
    r.map.blocks = r.map.blocks.filter((b) => !b.car)
    const pair = r.map.route
      .flatMap((p) => r.map.route.map((q) => ({ p, q })))
      .find(({ p, q }) => dist(p, q) > 27 && dist(p, q) < 34 && r.map.clear(p, q, 0.35))!
    expect(pair).toBeDefined()
    r.player = { ...pair.p }
    const e = r.spawn(pair.q, 0, false, 0)
    const divider = { x: (pair.p.x + pair.q.x) * 0.5, z: (pair.p.z + pair.q.z) * 0.5, w: 0.4, d: 0.4 }
    r.map.blocks.push(divider)
    r.update(tick, idle)
    expect(e.active).toBe(false)
    r.map.blocks.pop()
    const before = dist(e, r.player)
    for (let j = 0; j < 24; j++) r.update(tick, idle)
    expect(e.active).toBe(true)
    expect(dist(e, r.player)).toBeLessThan(before - 0.17)
    expect(r.shots).toBe(0)
  }
})
test('Shared chase routes pick the same next bend as a full search', () => {
  for (const i of chapters.keys()) {
    const { map } = new Run(i, fresh())
    for (const q of [...map.stops, map.arena, map.route[0]])
      for (const p of map.cells.values()) {
        const first = map.path(p, q)[0]
        if (map.nextStep(p, q) !== first) throw Error('Route mismatch in ' + chapters[i].name)
      }
  }
})
test('A live rendered bridge shot crosses open space while the metal rail still stops a lower shot', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    Object.assign(qa.config, { quality: 2, volume: 0, weapon: 0, music: false })
    qa.start(2)
    const r = qa.run
    r.waves = []
    r.enemies = []
    r.player = { x: 0, z: -27 }
    r.yaw = Math.PI / 2
    r.spawn({ x: -14, z: -27 }, 0, false, 0)
  })
  await page.waitForLoadState('networkidle')
  const result = await page.evaluate(() => {
    const r = window.qa.run
    const e = r.enemies[0]
    const contacts: string[] = []
    r.impact = (c) => contacts.push(c.kind)
    const skull = e.head!
    r.pitch = Math.atan2(skull.y - r.eye, Math.hypot(skull.x - r.player.x, skull.z - r.player.z))
    r.yaw = Math.atan2(r.player.x - skull.x, r.player.z - skull.z)
    r.shoot()
    const hit = r.critical
    r.cooldown = 0
    r.yaw = Math.PI / 2
    r.pitch = Math.atan2(1.19 - r.eye, 3.5)
    r.shoot()
    return { hit, contacts }
  })
  expect(result.hit).toBe(true)
  expect(result.contacts).toEqual(['head', 'metal'])
})
test('The new rig walks, carries its own head target and releases its skeleton after a fall', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    Object.assign(qa.config, { quality: 2, volume: 0, music: false })
    qa.start(0)
  })
  await page.waitForFunction(
    () => window.qa.view.scene.getObjectByName('Enfekte 4')?.userData.source === 'gaunt'
  )
  const s = await page.evaluate(() => {
    const { run: r, view: v } = window.qa
    const e = r.enemies[4]
    r.enemies = [e]
    Object.assign(e, { x: 0, z: -4, yaw: 0 })
    function step() {
      r.time += 1 / 60
      v.infected.update(r, 1 / 60)
    }
    step()
    const rig = v.scene.getObjectByName('Enfekte 4')!
    let body!: SkinnedMesh
    rig.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh) body = o as SkinnedMesh
    })
    const skeleton = body.skeleton
    const lod = [-4, -5.8, -7, -5.8, -4].map((z) => {
      e.z = z
      step()
      return body.geometry.index!.count / 3
    })
    const unchanged = body.skeleton === skeleton
    const head = { ...e.head! }
    for (let j = 0; j < 32; j++) {
      e.walk += 0.095
      e.z += 0.017
      step()
    }
    const motion = Math.hypot(head.x - e.head!.x, head.y - e.head!.y)
    r.yaw = Math.atan2(-e.head!.x, -e.head!.z)
    r.pitch = Math.atan2(e.head!.y - r.eye, Math.hypot(e.head!.x, e.head!.z))
    r.shoot()
    const critical = r.critical
    for (let i = 0; i < 62; i++) {
      e.hp = 0
      e.dead += 1 / 60
      step()
    }
    const down = e.head!.y
    r.enemies = []
    step()
    return { lod, unchanged, head, motion, critical, down, gone: !v.scene.getObjectByName('Enfekte 4') }
  })
  expect(s.lod).toEqual([145448, 145448, 36362, 36362, 145448])
  expect(s.unchanged).toBe(true)
  expect(s.head.y).toBeGreaterThan(1.4)
  expect(s.motion).toBeGreaterThan(0.008)
  expect(s.critical).toBe(true)
  expect(s.down).toBeLessThan(0.5)
  expect(s.gone).toBe(true)
  expect(errors).toEqual([])
})

test('Every district has patrolled detours, regular street encounters and a mixed cast', () => {
  for (const i of chapters.keys()) {
    const { map, enemies, escorts, boss } = new Run(i, fresh())
    const street = enemies.filter((e) => e !== boss && !escorts.includes(e))
    expect(street.some((e) => e.gaunt)).toBe(true)
    expect(street.some((e) => !e.gaunt)).toBe(true)
    for (const p of map.caches) expect(street.some((e) => e.patrol && dist(p, e) < map.side * 0.5)).toBe(true)
    const gap = Math.max(...map.route.map((p) => Math.min(...enemies.map((e) => dist(p, e)))))
    expect(gap).toBeLessThan(2.5 * map.side)
    for (const e of street) if (e.patrol) expect(map.clear(e.patrol.from, e.patrol.to, 0.31)).toBe(true)
  }
})

test('The hospital trolley blocks a leg shot and movement but leaves the head visible', () => {
  const r = new Run(4, fresh())
  r.enemies = []
  const { x, z } = r.map.props[0]
  r.player = { x, z: z + 2 }
  const e = r.spawn({ x, z: z - 2 }, 0, false, 0)
  expect(r.map.clear(r.player, e)).toBe(false)
  expect(r.map.canSee(r.player, e)).toBe(true)
  r.yaw = 0
  r.pitch = Math.atan2(0.3 - r.eye, 4)
  const hp = e.hp
  r.shoot()
  expect(e.hp).toBe(hp)
  r.cooldown = 0
  r.pitch = Math.atan2(1.63 - r.eye, 4)
  r.shoot()
  expect(r.critical).toBe(true)
  expect(e.hp).toBeLessThan(hp)
})

test('Dock ropes and open decks have different sight and shot boundaries from cargo and cabin walls', () => {
  for (const i of [7, 8, 9]) {
    const r = new Run(i, fresh())
    const { map } = r
    const points = [...map.cells.values()]
    const line = points
      .flatMap((p) => points.map((q) => ({ p, q })))
      .find(({ p, q }) => dist(p, q) < 26 && !map.at((p.x + q.x) / 2, (p.z + q.z) / 2) && map.canSee(p, q))
    expect(line).toBeDefined()
    const { p, q } = line!
    expect(map.clear(p, q)).toBe(false)
    r.enemies = []
    r.player = { ...p }
    const e = r.spawn(q, 0, false, 0)
    r.update(tick, idle)
    expect(e.active).toBe(true)
    r.yaw = Math.atan2(p.x - e.x, p.z - e.z)
    r.pitch = Math.atan2(1.63 - r.eye, dist(e, p))
    r.shoot()
    expect(r.critical).toBe(true)
    const from = i === 9 ? { x: 0, z: -35 } : { x: 0, z: -7 }
    const to = i === 9 ? { x: 0, z: -41 } : { x: -6, z: -7 }
    expect(map.canSee(from, to)).toBe(false)
    expect(
      map.range(from, (to.x - from.x) / 6, (to.z - from.z) / 6, 6, 0, undefined, { eye: r.eye, slope: 0 })
    ).toBeLessThan(4)
  }
})

test('A missing optional walker falls back to a single hittable procedural character', async ({ page }) => {
  await page.route('**/cast/gaunt.glb', (request) => request.abort())
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    window.qa.freeze(true)
    window.qa.start(0)
  })
  await page.waitForFunction(() => window.qa.run.enemies[4].head !== undefined)
  const fallback = await page.evaluate(() => {
    const { run, view } = window.qa
    const e = run.enemies[4]
    return {
      named: view.scene.children.filter((o) => o.name === 'Enfekte ' + e.id && o.visible).length,
      requested: e.gaunt,
      head: e.head!.y,
    }
  })
  expect(fallback.requested).toBe(true)
  expect(fallback.named).toBe(1)
  expect(fallback.head).toBeGreaterThan(1.25)
})
