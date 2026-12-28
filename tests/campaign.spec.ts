import { expect, test } from '@playwright/test'
import { chapters, complete, fresh, migrate, weapons } from '../src/data'
import { Earnings, combatLimit, rates } from '../src/economy'
import { Run, idle } from '../src/game'
import { District, dist } from '../src/map'
import { trades } from '../src/streets'

test('All 30 bypasses leave and rejoin the main road and can be navigated in either direction', () => {
  for (const [i, c] of chapters.entries()) {
    const map = new District(i)
    expect(map.caches).toHaveLength(3)
    expect(new Set(map.caches).size).toBe(3)
    for (const [j, branch] of c.loops.entries()) {
      const ends = [branch[0], branch.at(-1)!].map(([x, z]) => map.at(x * map.side, z * map.side)!)
      expect(map.route.indexOf(ends[0])).toBeGreaterThanOrEqual(0)
      expect(map.route.indexOf(ends[1])).toBeGreaterThan(map.route.indexOf(ends[0]))
      for (const p of ends) {
        expect(map.path(p, map.caches[j]).at(-1)).toBe(map.caches[j])
        expect(map.path(map.caches[j], p).at(-1)).toBe(p)
      }
    }
    if (c.theme < 2) {
      const ids = trades(map, 10)
      expect(ids).toEqual(trades(map, 10))
      if (c.key === 'balat') {
        const market = map.walls.findIndex((w) => w.dir === 3 && w.x === -map.side / 2 && w.z === -map.side)
        expect(ids[market]).toBe(4)
      }
      for (const [j, w] of map.walls.entries())
        expect(
          map.walls.every((q, k) => q === w || dist(w, q) > map.side * 1.48 || ids[j] !== ids[k])
        ).toBeTruthy()
    }
  }
})

test('Earning the best possible payout without spending allows the first rifles after 5 / 7 clears', () => {
  const profile = fresh()
  let sum = 0
  const budgets = chapters.map((_, i) => {
    const wallet = new Earnings(i, profile.paid)
    let kills = 0
    for (let n = 0; n < 250; n++) kills += wallet.defeat(false, true)
    expect(kills).toBe(combatLimit(i))
    expect(wallet.defeat(true, true)).toBe(rates.boss)
    const retry = new Earnings(i, profile.paid)
    expect(retry.defeat(true, false)).toBe(0)
    expect(retry.defeat(false, true)).toBe(0)
    sum +=
      kills + rates.boss + rates.kit * 3 + rates.task * 2 + wallet.finish(false, i === chapters.length - 1)
    return sum
  })
  expect(sum).toBe(6505)
  expect(sum).toBeGreaterThanOrEqual(weapons[4].cost + weapons[5].cost)
  for (const i of chapters.keys()) {
    const again = new Earnings(i, profile.paid)
    expect(again.finish(true, false)).toBe(75)
    const revisit = again.finish(true, true)
    expect(revisit).toBe(220)
    expect(again.finish(true, true)).toBe(75)
    sum += revisit
  }
  expect(sum).toBeGreaterThanOrEqual(weapons.reduce((n, w) => n + w.cost, 0))
  expect(budgets[0]).toBe(580)
  expect(budgets.findIndex((v) => v >= weapons[4].cost) + 1).toBe(5)
  expect(budgets.findIndex((v) => v >= weapons[5].cost) + 1).toBe(7)
})

test('A checkpoint restores the earned combat baseline, not credit for future kills', () => {
  const profile = fresh()
  const r = new Run(0, profile)
  r.enemies = []
  r.waves = []
  const tick = () => r.update(1 / 90, idle)
  r.reward(r.wallet.defeat(false, true))
  const bag = r.map.caches[0]
  Object.assign(r.player, bag)
  tick()
  Object.assign(r.player, r.map.stops[0])
  for (let t = 0; t < 90; t++) tick()
  expect(r.stage).toBe(1)
  r.reward(r.wallet.defeat(false, false))
  const total = profile.points
  r.damage(100)
  const next = new Run(0, profile)
  next.resumeCheckpoint(r.checkpoint)
  expect(next.hp).toBe(100)
  expect(next.stage).toBe(1)
  expect(next.player).toEqual(r.map.stops[0])
  expect(next.wallet.defeat(false, false)).toBe(0)
  Object.assign(next.player, bag)
  next.update(1 / 90, idle)
  expect(profile.points).toBe(total)
  expect(next.wallet.defeat(false, true)).toBe(11)
})

test('The gate requires both tasks in order and a boss kill, even on repeat visits', () => {
  const profile = fresh()
  for (const repeat of [false, true]) {
    const r = new Run(0, profile)
    r.waves = []
    r.enemies = []
    r.boss.hp = 0
    const visit = (p: { x: number; z: number }, seconds: number) => {
      Object.assign(r.player, p)
      for (let i = 0; i < Math.ceil(seconds * 90); i++) r.update(1 / 90, idle)
    }
    visit(r.map.stops[1], 4)
    visit(r.map.exit, 0.1)
    expect(r.stage).toBe(0)
    expect(r.state).toBe('live')
    visit(r.map.stops[0], 1)
    visit(r.map.stops[1], 1)
    expect(r.open).toBeFalsy()
    visit(r.map.stops[1], 4)
    expect(r.open).toBeTruthy()
    visit(r.map.exit, 0.1)
    expect(r.state).toBe('won')
    expect(r.earned).toBe(repeat ? rates.encore : rates.task * 2 + rates.exit)
  }
})

test('A five-chapter save keeps all equipment and resumes at the first unplayed chapter', () => {
  const save = migrate({
    ...fresh(),
    version: 1,
    owned: [0, 4],
    weapon: 4,
    points: 187,
    unlocked: 4,
    completed: 5,
  })
  expect(save.won).toEqual(['karakoy', 'balat', 'hastane', 'sarnic', 'iskele'])
  expect(save.completed).toBe(1)
  expect(save.unlocked).toBe(9)
  expect(save.weapon).toBe(4)
  expect(save.points).toBe(187)
  expect(migrate(save)).toEqual(save)
  for (const i of [1, 2, 5, 7, 9]) complete(save, i)
  expect(save.completed).toBe(10)
})
