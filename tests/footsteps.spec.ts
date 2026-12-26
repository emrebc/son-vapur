import { test, expect } from '@playwright/test'
import { fresh } from '../src/data'
import { Footsteps, surfaces } from '../src/footsteps'
import { idle, Run } from '../src/game'
import { createSeededRandom } from '../src/random'

test('Five material banks have disjoint walk and sprint regions and avoid the last three takes', () => {
  const library = new Set<string>()
  let valid = true
  for (const chapter of surfaces.keys()) {
    const feet = new Footsteps(createSeededRandom(830 + chapter))
    for (const pressure of [1, 1.32]) {
      const history: number[] = []
      for (let j = 0; j < 80; j++) {
        const sign = j % 2 ? 1 : -1
        const { bank, pan, offset, duration, volume, rate, send } = feet.next(chapter, sign * 0.12, pressure)
        const key = bank + '-' + offset
        if (j < 8) library.add(key)
        if (history.slice(-3).includes(offset) || Math.sign(pan) !== sign) valid = false
        if (duration <= 0 || offset + duration > (bank === 'stone' ? 19.2 : 9.6) || offset < 0) valid = false
        if (!(rate > 0.86 && rate < 1.11 && volume > 0.2 && volume < 0.5 && send > 0 && send < 1))
          valid = false
        history.push(offset)
        if (j % 8 === 7 && new Set(history.slice(-8)).size !== 8) valid = false
      }
    }
  }
  expect(valid).toBeTruthy()
  expect(library.size).toBe(80)
})

test('Foot contacts track real travel and head bob at different speeds and stop against walls', () => {
  function walk(sprint = false, aim = false, rate = 60) {
    const run = new Run(0, fresh())
    run.enemies = []
    run.waves = []
    const contacts: { side: number; pressure: number }[] = []
    run.sound = (name, side, pressure) => {
      if (name === 'step') contacts.push({ side: side!, pressure: pressure! })
    }
    const input = { ...idle, forward: 1, sprint, aim }
    for (let i = 0; i < rate * 2; i++) {
      const before = run.step
      run.update(1 / rate, input)
      if (run.step > before) expect(Math.sin(2 * run.bob)).toBeLessThan(-0.69)
    }
    expect(contacts.length).toBe(run.step)
    contacts.forEach(({ side }, i) => expect(Math.sign(side)).toBe(i % 2 ? 1 : -1))
    const count = run.step
    for (let i = 0; i < rate; i++) run.update(1 / rate, idle)
    expect(run.step).toBe(count)
    run.map.blocks = [{ x: run.player.x, z: run.player.z - 0.84, w: 3, d: 1 }]
    for (let i = 0; i < rate * 2; i++) run.update(1 / rate, input)
    expect(run.step).toBe(count)
    expect(run.moving).toBeLessThan(0.001)
    return { count, pressure: contacts[0].pressure }
  }
  const normal = walk(),
    fast = walk(true),
    slow = walk(false, true)
  expect(fast.count).toBeGreaterThan(normal.count)
  expect(slow.count).toBeLessThan(normal.count)
  expect(fast.pressure).toBeGreaterThan(normal.pressure)
  expect(slow.pressure).toBeLessThan(normal.pressure)
  expect(walk(false, false, 30)).toEqual(normal)
  expect(walk(true, false, 120)).toEqual(fast)
})
