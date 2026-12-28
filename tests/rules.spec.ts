import { test, expect } from '@playwright/test'
import { District, directions, dist } from '../src/map'
import { chapters, fresh, purchase, skins, weapons } from '../src/data'
import { Accents } from '../src/accents'
import { impulse } from '../src/acoustics'
import { Run, idle } from '../src/game'
import { readFileSync } from 'node:fs'

test('Every outside edge of every cell, including north and south, has a collider', () => {
  for (const i of chapters.keys()) {
    const map = new District(i),
      s = map.side
    for (const p of map.cells.values())
      for (const [dx, dz] of directions) {
        if (map.at(p.x + dx * s, p.z + dz * s)) continue
        expect(map.range(p, dx, dz)).toBeLessThan(s / 2)
        const walker = { ...p }
        for (let k = 0; k < 90; k++) map.move(walker, 0.065 * dx, 0.065 * dz, 0.31)
        expect(dist(p, walker)).toBeLessThan(s / 2)
      }
  }
})

test('Purchases are atomic, finishes are per gun, and death keeps inventory', () => {
  const s = fresh(),
    run = new Run(0, s)
  for (const id of weapons.keys()) {
    if (id) expect(purchase(s, id)).toBe(false)
    s.points = weapons[id].cost
    expect(purchase(s, id)).toBe(true)
    expect(purchase(s, id)).toBe(true)
    for (const j of skins.keys()) {
      s.points = skins[j].cost
      expect(purchase(s, id, j)).toBe(true)
      expect(s.points).toBe(0)
      expect(purchase(s, id, j)).toBe(true)
    }
  }
  run.reward(179)
  run.damage(100)
  const retry = new Run(0, s)
  expect(retry.profile.points).toBe(179)
  expect(s.owned).toHaveLength(6)
  expect(s.finishes.every((f) => f.length === skins.length)).toBeTruthy()
  expect(retry.hp).toBe(100)
  expect(retry.kills).toBe(0)
})

test('Every magazine depletes and can be refilled repeatedly', () => {
  for (const id of weapons.keys()) {
    const profile = fresh()
    profile.points = 5000
    purchase(profile, id)
    const r = new Run(0, profile)
    r.enemies = []
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < r.gun.mag; i++) {
        r.shoot()
        r.update(r.gun.interval + 0.01, idle)
      }
      expect(r.rounds).toBe(0)
      r.shoot()
      expect(r.reload).toBeGreaterThan(0)
      r.update(r.reload + 0.02, idle)
      expect(r.rounds).toBe(r.gun.mag)
    }
  }
})
test('Each zone makes at most one sound and backtracking cannot rearm it', () => {
  for (const i of chapters.keys()) {
    const m = new District(i),
      fx = new Accents(m, 712)
    let now = 0
    const history: string[] = []
    for (const z of fx.zones) {
      for (const dt of [0, 0.2, 1.4, 18, 19, 25]) {
        fx.tick(z.center, 1, now + dt, (clip, pan, gain) => {
          expect(Math.abs(pan)).toBeLessThanOrEqual(1)
          expect(gain).toBeGreaterThan(0)
          history.push(clip)
        })
      }
      now += 26
    }
    expect(history.length).toBe(fx.zones.length)
    for (const p of m.route.reverse())
      fx.tick(p, 0, (now += 10), () => {
        throw Error('Repeated cue')
      })
    expect(new Set(history).size).toBe(history.length)
  }
})
test('Each gun has unique audio and every chapter its own stereo decay', () => {
  const files = ['p20', 'revolver', 'glock', 'deagle', 'm4', 'ak47'].map((k) =>
    readFileSync('public/' + k + '.mp3')
  )
  expect(new Set(files.map((f) => f.toString('base64'))).size).toBe(6)
  const times = chapters.map((_, i) => {
    const l = impulse(i, 24000, 0),
      r = impulse(i, 24000, 1)
    expect(l.some((n, j) => n !== r[j])).toBe(true)
    expect(l.some((n) => Math.abs(n) > 0.3)).toBe(true)
    return l.length
  })
  expect(new Set(times).size).toBe(chapters.length)
  expect(times[6]).toBeGreaterThan(times[8] * 4)
})
test('Line of sight, headshot bonus and death are enforced', () => {
  const r = new Run(0, fresh())
  r.enemies = []
  const e = r.spawn({ x: 0, z: -6 }, 0, false, 0)
  r.yaw = Math.PI
  r.shoot()
  expect(r.hits).toBe(0)
  r.yaw = 0
  r.cooldown = 0
  r.shoot()
  expect(e.hp).toBe(0)
  expect(r.profile.points).toBe(11)
  r.cooldown = 0
  r.shoot()
  expect(r.kills).toBe(1)
  const other = r.spawn({ x: 0, z: -31 }, 0, false, 0)
  r.cooldown = 0
  r.shoot()
  expect(other.hp).toBe(66)
  r.damage(100)
  r.update(1, idle)
  expect(r.state).toBe('dead')
})

test('Sprinting cannot pass through a standing attacker or a charging boss', () => {
  for (const boss of [false, true]) {
    const r = new Run(0, fresh())
    r.enemies = []
    const e = r.spawn({ x: 0, z: -1.25 }, 0, true, 0, boss)
    if (boss) e.rush = 1
    let minGap = Infinity
    for (let i = 0; i < 90; i++) {
      r.update(1 / 90, { ...idle, forward: 1, sprint: true })
      minGap = Math.min(minGap, r.player.z - e.z)
    }
    expect(minGap).toBeGreaterThan(boss ? 0.959 : 0.649)
    expect(r.hp).toBeLessThan(100)
  }
})

test('The infected breathe toward the player, announce a strike, react to shots, die and call a horde', () => {
  const r = new Run(0, fresh())
  const events: { name: string; pan: number; t: number }[] = []
  r.sound = (name, pan = 0) => events.push({ name, pan, t: r.time })
  r.enemies = []
  const enemy = r.spawn({ x: 0.52, z: -1 }, 0, true, 0)
  for (let i = 0; i < 26; i++) r.update(1 / 90, idle)
  expect(events.find((s) => s.name === 'snarl')?.pan).toBeGreaterThan(0)
  expect(events.some((s) => s.name === 'wheeze' || s.name === 'growl')).toBeTruthy()
  expect(r.hp).toBe(100)
  for (let i = 0; i < 17; i++) r.update(1 / 90, idle)
  expect(r.hp).toBe(89)
  r.yaw = Math.atan2(r.player.x - enemy.x, r.player.z - enemy.z)
  r.pitch = Math.atan2(1.15 - r.eye, dist(r.player, enemy))
  r.shoot()
  for (let i = 0; i < 30; i++) r.update(1 / 90, idle)
  r.shoot()
  expect(events.filter((s) => s.name === 'wound')).toHaveLength(1)
  expect(events.filter((s) => s.name === 'collapse')).toHaveLength(1)
  Object.assign(r.player, r.map.route[3])
  r.update(1 / 90, idle)
  expect(events.filter((s) => s.name === 'mob')).toHaveLength(1)
})

test('An already playing voice follows turning, distance and walls', () => {
  const r = new Run(0, fresh())
  let track: import('../src/game').VoicePosition | undefined
  r.sound = (_n, _p, _l, follow) => {
    if (follow) track = follow
  }
  r.enemies = []
  const target = r.spawn({ x: 1.7, z: -1.6 }, 0, true, 0)
  r.update(1 / 90, idle)
  expect(track).toBeDefined()
  const first = track!()
  expect(first.blocked).toBe(false)
  expect(first.pan).toBeGreaterThan(0.5)
  r.yaw = Math.PI
  expect(track!().pan).toBeCloseTo(-first.pan)
  target.x = 0.3
  expect(track!().level).toBeGreaterThan(first.level)
  const hidden = r.map.route.find((p) => !r.map.clear(p, r.player))!
  Object.assign(target, hidden)
  expect(track!().blocked).toBe(true)
  expect(track!().level).toBeLessThan(0.32)
})
