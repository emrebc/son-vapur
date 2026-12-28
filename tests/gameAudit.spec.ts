import { test, expect } from '@playwright/test'
import { chapters, fresh, migrate, purchase, weapons } from '../src/data'
import { Run, idle } from '../src/game'
import { clamp, dist } from '../src/map'
import { rates } from '../src/economy'

const tick = 1 / 90
function alone(index: number) {
  const r = new Run(index, fresh())
  r.waves = []
  r.enemies = []
  return r
}

test('Each opening has a distinct first threat, visible second lookout and three seconds to respond', () => {
  const first = new Set<string>()
  const rear = new Set<string>()
  for (const [i, chapter] of chapters.entries()) {
    const r = new Run(i, fresh())
    const [lead, watch] = [r.enemies[0], r.enemies[4]]
    first.add(lead.x + ',' + lead.z)
    rear.add(watch.x + ',' + watch.z)
    expect(dist(r.player, lead), chapter.key).toBeGreaterThan(8)
    expect(dist(r.player, lead), chapter.key).toBeLessThan(10)
    expect(dist(r.player, watch), chapter.key).toBeGreaterThan(14)
    for (const e of [lead, watch]) {
      expect(r.map.clear(r.player, e), chapter.key).toBe(true)
      let clearance = Infinity
      for (const b of r.map.blocks) {
        clearance = Math.min(
          clearance,
          Math.hypot(
            e.x - clamp(e.x, b.x - b.w / 2, b.x + b.w / 2),
            e.z - clamp(e.z, b.z - b.d / 2, b.z + b.d / 2)
          )
        )
      }
      expect(clearance, chapter.key).toBeGreaterThan(0.6)
    }
    while (r.hp === 100 && r.time < 10) r.update(tick, idle)
    expect(r.time, chapter.key).toBeGreaterThan(3)
    expect(r.time, chapter.key).toBeLessThan(10)
  }
  expect(first.size).toEqual(chapters.length)
  expect(rear.size).toEqual(chapters.length)
})

test('Bosses pursue around corners before launching their special move', () => {
  for (const i of chapters.keys()) {
    const r = alone(i)
    const e = r.boss
    e.active = true
    r.enemies = [e]
    e.ability = 0
    r.player = {
      ...r.map.route
        .slice()
        .reverse()
        .find((p) => !r.map.clear(p, e))!,
    }
    const origin = { x: e.x, z: e.z }
    for (let step = 0; step < 270; step++) r.update(tick, idle)
    expect(dist(e, origin)).toBeGreaterThan(1)
    expect(r.map.clear(r.player, e)).toBe(false)
    expect(r.hp).toBe(100)
    expect(e.wind).toBe(0)
    expect(r.enemies).toHaveLength(1)
    expect(r.pools).toHaveLength(0)
    r.player = { x: e.x, z: e.z + 2 }
    if (r.map.clear(r.player, e, 0.12)) {
      r.update(tick, idle)
      expect(e.wind).toBeGreaterThan(1)
    }
  }
})

test('Poison and shockwaves stay where the wind-up started, and cover blocks residual damage', () => {
  for (const i of [4, 5, 6]) {
    const r = alone(i)
    const e = r.boss
    const p = { ...r.map.arena }
    r.player = { ...p }
    e.ability = 0
    r.special(e, tick)
    expect(e.wind).toBeGreaterThan(1)
    r.player.x += 4
    for (let step = 0; step < 115; step++) r.special(e, tick)
    expect(r.pools).toHaveLength(1)
    const pool = r.pools[0]
    expect(dist(p, pool)).toBe(0)
    r.player.x = p.x + 1.2
    r.map.blocks.push({ x: p.x + 0.6, z: p.z, w: 0.2, d: 2 })
    pool.life = 0.25
    r.update(tick, idle)
    expect(r.hp).toBe(100)
    r.map.blocks.pop()
    r.update(tick, idle)
    expect(r.hp).toBe(i === 6 ? 73 : 91)
  }
})

test('A charging boss cannot hit through a thin divider', () => {
  const r = alone(0)
  const e = r.boss
  Object.assign(e, { x: 0, z: -1.44, rush: 1, yaw: 0 })
  r.map.blocks.push({ x: 0, z: -0.62, w: 3, d: 0.3 })
  for (let step = 0; step < 20; step++) r.special(e, tick)
  expect(r.hp).toBe(100)
  r.map.blocks.pop()
  r.special(e, tick)
  expect(r.hp).toBe(66)
})

test('Continuous fire never accumulates more than one simulation step of drift across a magazine', () => {
  for (const [i, w] of weapons.entries()) {
    for (const hz of [24, 30, 60, 90, 120, 144]) {
      const r = alone(0)
      r.profile.weapon = i
      const firing = { ...idle, fire: true }
      r.shoot()
      while (r.shots < w.mag && r.time < 12) {
        for (let dt = 1 / hz; dt > 0 && r.shots < w.mag; dt -= tick) r.update(Math.min(dt, tick), firing)
      }
      expect(r.shots).toBe(w.mag)
      const drift = r.time - (w.mag - 1) * w.interval
      expect(drift, w.name + ' @ ' + hz).toBeGreaterThanOrEqual(-1e-8)
      expect(drift, w.name + ' @ ' + hz).toBeLessThan(tick + 1e-8)
    }
  }
})

test('Rapid slot and shop swaps cannot skip a slow hammer or refill a cancelled drum', () => {
  for (const direct of [true, false]) {
    const r = alone(0)
    r.profile.owned.push(1)
    r.profile.weapon = 1
    const swap = (id: number) => {
      if (direct) r.switchWeapon(id)
      else {
        r.profile.weapon = id
        r.equip()
      }
    }
    r.shoot()
    r.load()
    swap(0)
    swap(1)
    r.update(0.25, idle)
    r.shoot()
    expect(r.shots).toBe(1)
    expect(r.rounds).toBe(5)
    expect(r.reload).toBe(0)
    r.update(0.2, idle)
    r.shoot()
    expect(r.shots).toBe(2)
    expect(r.rounds).toBe(4)
  }
})

test('A paid kit survives a full-health revisit and can be used after taking damage', () => {
  for (const i of chapters.keys()) {
    const r = alone(i)
    const cache = r.map.caches[0]
    r.player = { ...cache }
    r.update(tick, idle)
    expect(r.earned).toBe(rates.kit)
    const retry = new Run(i, r.profile)
    retry.enemies = []
    retry.player = { ...cache }
    retry.update(tick, idle)
    expect(retry.map.caches).toHaveLength(3)
    retry.damage(54)
    retry.update(tick, idle)
    expect(retry.hp).toBe(86)
    expect(retry.map.caches).toHaveLength(2)
    expect(retry.earned).toBe(0)
    expect(retry.profile.points).toBe(rates.kit)
  }
})

test('Damaged save slots recover independently without unlocking unpaid weapons or finishes', () => {
  const damaged = JSON.parse(
    JSON.stringify({
      ...fresh(),
      weapon: 5,
      owned: [1, 1, -1, '0', 44],
      skin: [4, 2],
      finishes: [null, [2, 2, 81]],
      volume: 'bad',
      sensitivity: 0,
      quality: 70,
      music: false,
      points: 'damaged',
      won: ['karakoy', 'unknown', 'karakoy'],
      paid: { 'karakoy/combat': 'n/a', 'karakoy/task0': 45 },
    })
  )
  const s = migrate(damaged, 1)
  expect(s.owned).toEqual([0, 1])
  expect(s.weapon).toBe(0)
  expect(s.finishes[1]).toEqual([0, 2])
  expect(s.skin).toEqual([0, 2, 0, 0, 0, 0])
  expect([s.points, s.quality, s.sensitivity, s.volume, s.music]).toEqual([0, 1, 1, 0.55, false])
  expect(s.won).toEqual(['karakoy'])
  expect(s.completed).toBe(1)
  const r = new Run(0, s)
  r.reward(r.wallet.defeat(false, false))
  expect(r.wallet.claim('task0', rates.task)).toBe(0)
  expect(s.points).toBe(rates.kill)
  expect(purchase(s, 5)).toBe(false)
  expect(migrate(s)).toEqual(s)
  s.points = Number.NaN
  expect(purchase(s, 5)).toBe(false)
})

test('Version 2 preserves the completed prefix alongside later wins in a partial save', () => {
  const keys = chapters.map((c) => c.key)
  const cleared = migrate({ ...fresh(), completed: chapters.length, won: [] })
  expect(cleared.won).toEqual(keys)
  expect(cleared.completed).toBe(chapters.length)
  expect(cleared.unlocked).toBe(chapters.length - 1)
  expect(migrate(cleared)).toEqual(cleared)

  const partial = migrate({ ...fresh(), completed: 2, won: [keys[5], keys[2], keys[5], 'unknown'] })
  expect(partial.won).toEqual([...keys.slice(0, 3), keys[5]])
  expect(partial.completed).toBe(3)
  expect(migrate(partial)).toEqual(partial)
})

test('All 20 objective timers award on the first eligible tick at 90 and 120 Hz', () => {
  for (const hz of [90, 120]) {
    for (const [i, chapter] of chapters.entries()) {
      const r = alone(i)
      for (const [stage, seconds] of chapter.hold.entries()) {
        Object.assign(r.player, r.objective)
        const steps = Math.ceil(seconds * hz)
        for (let j = 1; j < steps; j++) r.update(1 / hz, idle)
        const location = chapter.key + ' / ' + stage + ' / ' + hz
        expect(r.stage, location).toBe(stage)
        r.update(1 / hz, idle)
        expect(r.stage, location).toBe(stage + 1)
      }
    }
  }
})

test('An unversioned save beyond the five legacy chapters keeps its progress without a wins list', () => {
  for (const completed of [6, 9, 10]) {
    const recovered = migrate({ completed })
    expect(recovered.completed).toBe(completed)
    expect(recovered.won).toEqual(chapters.slice(0, completed).map((c) => c.key))
    expect(recovered.unlocked).toBe(Math.min(completed, chapters.length - 1))
    expect(migrate(recovered)).toEqual(recovered)
  }
  expect(migrate({ completed: 5 }).won).toEqual(migrate({ version: 1, completed: 5 }).won)
})
