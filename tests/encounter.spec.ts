import { expect, test } from '@playwright/test'
import { chapters, fresh } from '../src/data'
import { idle, Run } from '../src/game'
import { dist } from '../src/map'

const dt = 1 / 90
const squads = [2, 4, 2, 2, 3]
test('All five gate squads are present from frame zero and wait until the approach is clear', () => {
  for (const i of chapters.keys()) {
    const r = new Run(i, fresh()),
      { boss, escorts, map } = r
    const group = [boss, ...escorts]
    const initial = group.map(({ x, z }) => ({ x, z }))
    expect(escorts).toHaveLength(squads[i])
    expect(r.enemies.filter((e) => !group.includes(e))).toHaveLength(8)
    expect(r.enemies.filter((e) => e.boss)).toEqual([boss])
    expect(r.open).toBe(false)
    expect(r.fighting).toBe(false)
    const line = boss.z + r.engagementDistance
    const turn = map.route.find((p) => p.x === boss.x && Math.abs(p.z - line - 1.8) < 0.001)
    expect(turn).toBeDefined()
    r.player = { x: boss.x, z: line + 0.15 }
    expect(map.clear(r.player, boss)).toBe(true)
    // Fire away from the formation. The sound alone should not start it.
    r.yaw = Math.PI
    r.shoot()
    for (let n = 0; n < 100; n++) r.update(dt, idle)
    expect(group.every((e) => !e.active)).toBe(true)
    expect(group.map(({ x, z }) => ({ x, z }))).toEqual(initial)
    expect(boss.ability).toBe(1.45)
    r.player.z = line - 0.2
    const wall = { x: r.player.x, z: r.player.z - 2, w: 5, d: 0.3 }
    map.blocks.push(wall)
    r.update(dt, idle)
    expect(r.fighting).toBe(false)
    map.blocks.pop()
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
      r.player = { x: r.boss.x, z: r.boss.z + r.engagementDistance + 0.3 }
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
test('Both waves double for low health, normal play and high accuracy in every chapter', () => {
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
        expect(wave).toHaveLength(2 * (3 + i + modifier))
        expect(wave.every((e) => e.active && !e.boss)).toBe(true)
        expect(wave.every((e) => !r.map.clear(r.player, e))).toBe(true)
        expect(wave.every((e) => wave.every((q) => q === e || dist(e, q) > 0.7))).toBe(true)
      }
    }
})
test('Summons arrive as complete groups outside the view and respect the active limit', () => {
  for (const i of [1, 4])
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
      const cap = i === 1 ? 18 : 14
      while (r.enemies.filter((e) => e.active).length < cap - 1) r.spawn(r.map.route[1], 0)
      const full = r.enemies.length
      r.boss.wind = dt * 0.5
      r.special(r.boss, dt)
      expect(r.enemies).toHaveLength(full)
    }
})
