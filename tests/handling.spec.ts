import { expect, test } from '@playwright/test'
import { fresh, weapons } from '../src/data'
import { idle, Run } from '../src/game'
import { actionSound } from '../src/actionSounds'
import { reloadTiming as t } from '../src/reload'
import { dist } from '../src/map'

test('Both empty and partial reloads seat, pull, latch, then return control for all six weapons', () => {
  const offsets = new Set<number>()
  for (const id of weapons.keys())
    for (const start of [0, 3])
      for (const rate of [24, 90]) {
        const r = new Run(0, fresh())
        r.enemies = []
        r.profile.weapon = id
        r.ammo[id] = start
        const played: { phase: number; name: string }[] = []
        r.sound = (name) => played.push({ name, phase: r.reloadPhase })
        r.load()
        const expected = id === 1 ? ['remove', 'pull', 'release'] : ['remove', 'seat', 'pull', 'release']
        const times = id === 1 ? [t.remove, t.closeDrum, t.hammer] : [t.remove, t.seat, t.pull, t.slam]
        while (r.reload > 0) {
          if (r.rounds !== start) throw new Error('Premature refill')
          r.shoot()
          r.update(1 / rate, idle)
        }
        expect(played.map((e) => e.name)).toEqual(expected)
        expect(
          played.every(
            (cue, i) => cue.phase >= times[i] && cue.phase - times[i] < 1 / (rate * r.gun.reload) + 0.0001
          )
        ).toBe(true)
        expect(r.rounds).toBe(r.gun.mag)
        expect(r.shots).toBe(0)
        expect(r.cocked).toBe(id === 1)
        r.shoot()
        expect(r.shots).toBe(1)
        expect(r.cocked).toBe(false)
        for (const phase of ['pull', 'release'] as const) offsets.add(actionSound(id, phase).offset)
      }
  expect(offsets.size).toBe(12)
})
test('Switching weapons halfway through a reload cancels its pending action and ammunition refill', () => {
  const run = new Run(0, fresh())
  run.profile.owned.push(5)
  run.enemies = []
  run.ammo[0] = 0
  const events: string[] = []
  run.sound = (name) => events.push(name)
  run.load()
  run.update(run.gun.reload * 0.58, idle)
  run.switchWeapon(5)
  run.update(2, idle)
  expect(events).toEqual(['remove', 'seat', 'reload'])
  expect(run.ammo[0]).toBe(0)
  expect(run.rounds).toBe(30)
})
test('Only runners surge within sight, lose speed when hurt and cannot chain sprints', () => {
  const tick = 1 / 90
  for (const type of [0, 1, 2, 3]) {
    const r = new Run(0, fresh())
    r.enemies = []
    const e = r.spawn({ x: 0, z: -9.5 }, type, true, 0)
    for (let i = 0; i < 35; i++) r.update(tick, idle)
    const first = dist(e, r.player)
    r.update(tick, idle)
    const ratio = (first - dist(e, r.player)) / tick / e.speed
    expect(ratio).toBeCloseTo(type === 1 ? 1.22 : 1)
    if (type === 1) {
      e.pain = 0.5
      for (let i = 0; i < 25; i++) r.update(tick, idle)
      expect(e.burst).toBe(0)
      for (let i = 0; i < 110; i++) r.update(tick, idle)
      expect(e.burst).toBe(0)
      expect(e.burstWait).toBeGreaterThan(0)
    }
  }
  const r = new Run(0, fresh())
  r.enemies = []
  const e = r.spawn({ x: 0, z: -8 }, 1, true, 0)
  r.map.blocks.push({ x: 0, z: -4, w: 2, d: 0.45 })
  r.update(tick, idle)
  expect(e.burstWait).toBe(0)
})
