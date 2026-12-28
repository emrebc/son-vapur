import { expect, test } from '@playwright/test'
import { chapters, fresh } from '../src/data'
import { idle, Run } from '../src/game'
import { dist } from '../src/map'

const dt = 1 / 90
const squads = chapters.map((c) => [3, 6, 3, 3, 5][c.theme])
const originalPopulation = [17, 19, 20, 21, 21, 19, 19, 20, 18, 18]
test('All ten gate squads are present from frame zero and wait until the approach is clear', () => {
  for (const i of chapters.keys()) {
    const r = new Run(i, fresh()),
      { boss, escorts, map } = r
    const group = [boss, ...escorts]
    const initial = group.map(({ x, z }) => ({ x, z }))
    expect(escorts).toHaveLength(squads[i])
    expect(r.enemies.filter((e) => !e.boss)).toHaveLength(Math.round(originalPopulation[i] * 1.5))
    expect(r.enemies.every((e) => r.enemies.every((q) => q === e || dist(e, q) > 1))).toBe(true)
    expect(r.enemies.filter((e) => e.boss)).toEqual([boss])
    expect(r.open).toBe(false)
    expect(r.fighting).toBe(false)
    // Stand at the first visible portion of the last straight, on the
    // approach side of the former distance threshold.
    const turn = map.route
      .slice()
      .reverse()
      .find((p) => p.x !== boss.x)!
    const line = Math.min(turn.z, boss.z + r.sightDistance - 0.25)
    r.player = { x: boss.x, z: line }
    expect(map.canSee(r.player, boss)).toBe(true)
    const wall = { x: r.player.x, z: r.player.z - 2, w: 5, d: 0.3 }
    map.blocks.push(wall)
    r.yaw = Math.PI
    r.shoot()
    for (let n = 0; n < 100; n++) r.update(dt, idle)
    expect(group.every((e) => !e.active)).toBe(true)
    expect(group.map(({ x, z }) => ({ x, z }))).toEqual(initial)
    expect(boss.ability).toBe(1.45)
    expect(r.fighting).toBe(false)
    map.blocks.pop()
    r.yaw = 0
    r.update(dt, idle)
    expect(r.fighting).toBe(true)
    expect(group.every((e) => e.active && r.enemies.includes(e))).toBe(true)
    expect(boss.ability).toBeLessThan(1.45)
    r.player.z = line + 1
    r.update(dt, idle)
    expect(r.fighting).toBe(true)
    expect(r.enemies.filter((e) => e.boss)).toEqual([boss])
  }
})
test('Landing a hit on a waiting boss or escort starts the fight before another shot', () => {
  for (const i of chapters.keys())
    for (const guard of [false, true]) {
      const r = new Run(i, fresh()),
        e = guard ? r.escorts[0] : r.boss
      r.player = { x: r.boss.x, z: r.boss.z + 12 }
      r.yaw = Math.atan2(r.player.x - e.x, r.player.z - e.z)
      r.pitch = Math.atan2(e.scale * 1.1 - r.eye, dist(e, r.player))
      const hp = e.hp
      r.shoot()
      expect(e.hp).toBeLessThan(hp)
      expect(r.fighting).toBe(true)
      expect(r.escorts.every((a) => a.active)).toBe(true)
      expect(r.open).toBe(false)
    }
})
test('All three waves gain 50% more infected for low health, normal play and high accuracy in every chapter', () => {
  for (const i of chapters.keys())
    for (const modifier of [-1, 0, 2]) {
      const r = new Run(i, fresh())
      if (modifier === -1) r.hp = 35
      if (modifier === 2) r.hits = r.headshots = r.shots = 5
      for (const k of [...r.waves]) {
        const count = r.enemies.length
        r.player = { ...r.map.route[k] }
        for (const e of r.enemies) e.active = false
        r.update(dt, idle)
        const wave = r.enemies.slice(count)
        expect(wave).toHaveLength(3 * (3 + r.tier + modifier))
        expect(wave.every((e) => e.active && !e.boss)).toBe(true)
        expect(
          wave.every((e) => !r.map.clear(r.player, e)),
          JSON.stringify({
            i,
            k,
            modifier,
            visible: wave.filter((e) => r.map.clear(r.player, e)).map((e) => [e.x, e.z]),
          })
        ).toBe(true)
        expect(wave.every((e) => wave.every((q) => q === e || dist(e, q) > 0.7))).toBe(true)
      }
    }
})
test('Summons arrive as complete groups outside the view and respect the active limit', () => {
  for (const i of [3, 8])
    for (const yaw of [0, Math.PI * 0.5, Math.PI]) {
      const r = new Run(i, fresh())
      r.yaw = yaw
      r.player = { ...r.map.arena }
      r.update(dt, idle)
      const size = r.enemies.length
      r.boss.wind = dt * 0.5
      r.special(r.boss, dt)
      const wave = r.enemies.slice(size)
      expect(wave).toHaveLength(squads[i])
      for (const e of wave) {
        expect(dist(e, r.player)).toBeGreaterThanOrEqual(7)
        const behind = (e.x - r.player.x) * Math.sin(yaw) + (e.z - r.player.z) * Math.cos(yaw)
        expect(!r.map.clear(r.player, e) || behind >= 2.5).toBe(true)
      }
      const cap = r.theme === 1 ? 27 : 21
      while (r.enemies.filter((e) => e.active).length < cap - 1) r.spawn(r.map.route[1], 0)
      const full = r.enemies.length
      r.boss.wind = dt * 0.5
      r.special(r.boss, dt)
      expect(r.enemies).toHaveLength(full)
    }
})
