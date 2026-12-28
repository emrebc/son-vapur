import { expect, test } from '@playwright/test'
import { chapters, fresh } from '../src/data'
import { idle, Run } from '../src/game'
import { clamp, dist } from '../src/map'

function street() {
  const run = new Run(8, fresh())
  run.enemies = []
  run.waves = []
  run.time = 6.6
  return run
}

test('The nine infected fan out on both sides and every row reaches striking distance', () => {
  // Match the crowd in scripts/inspect-impacts.mjs, including the fast second row.
  for (const rate of [24, 90]) {
    const run = street()
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++)
        run.spawn({ x: (col - 1) * 0.8, z: -6.6 - row * 1.05 }, (row + col) % 4, true, 0)
    const attackers = new Set<number>()
    let closest = Infinity
    for (let frame = 1; frame <= rate * 7; frame++) {
      run.update(1 / rate, idle)
      if (frame === Math.round(2.4 * rate)) {
        expect(run.hp).toBeLessThan(100)
        const xs = run.enemies.map((e) => e.x)
        expect(Math.min(...xs)).toBeLessThan(-1.5)
        expect(Math.max(...xs)).toBeGreaterThan(1.5)
      }
      for (const e of run.enemies) {
        if (e.strike) attackers.add(e.id)
        for (const q of run.enemies) if (e !== q) closest = Math.min(closest, dist(e, q))
      }
    }
    expect(closest).toBeGreaterThan(0.57)
    expect(attackers.size).toBe(9)
    expect(run.enemies.some((e) => e.z > run.player.z + 0.5)).toBe(true)
  }
})

test('Runners pass a barrier and a single-file bottleneck without entering the colliders', () => {
  for (const obstacles of [
    [{ x: 0, z: -4, w: 2, d: 0.45 }],
    [-1, 1].map((sign) => ({ x: sign * 1.88, z: -4, w: 2.85, d: 4 })),
  ]) {
    const run = street()
    run.map.blocks.push(...obstacles)
    for (const x of [-0.72, 0, 0.72]) run.spawn({ x, z: -8 }, 1, true, 0)
    let clearance = Infinity
    const attackers = new Set<number>()
    for (let frame = 0; frame < 4 * 90; frame++) {
      run.update(1 / 90, idle)
      for (const e of run.enemies) {
        if (e.strike) attackers.add(e.id)
        for (const b of obstacles) {
          const x = clamp(e.x, b.x - b.w / 2, b.x + b.w / 2)
          const z = clamp(e.z, b.z - b.d / 2, b.z + b.d / 2)
          clearance = Math.min(clearance, Math.hypot(e.x - x, e.z - z))
        }
      }
    }
    expect(clearance).toBeGreaterThan(0.30999)
    expect(attackers.size).toBe(3)
  }
})

test('The Karaköy taxi detour advances to the far corner at every tick rate', () => {
  for (const rate of [24, 30, 60, 90, 120])
    for (const type of [0, 1, 2, 3]) {
      const run = new Run(0, fresh())
      run.enemies = []
      run.waves = []
      run.player = { x: -2.57, z: -9.7 }
      const e = run.spawn({ x: -0.26, z: -4.4 }, type, true, 0)
      const b = run.map.props[0]
      let clearance = Infinity
      let backtrack = 0
      for (let i = 0; i < 8 * rate && !e.strike; i++) {
        const previous = e.z
        run.update(1 / rate, idle)
        backtrack += Math.max(0, e.z - previous)
        const x = clamp(e.x, b.x - b.w / 2, b.x + b.w / 2)
        const z = clamp(e.z, b.z - b.d / 2, b.z + b.d / 2)
        clearance = Math.min(clearance, Math.hypot(e.x - x, e.z - z))
      }
      expect(e.strike, `type ${type} at ${rate} Hz`).toBeGreaterThan(0)
      expect(clearance).toBeGreaterThan(0.30999)
      expect(backtrack).toBeLessThan(0.15)
    }
})

test('A single file of runners takes different lines around bends without clipping the walls', () => {
  for (const [i, chapter] of chapters.entries()) {
    const r = new Run(i, fresh())
    const { route, side, blocks } = r.map
    const j = route.findIndex((b, j) => {
      const a = route[j - 1],
        c = route[j + 1]
      return (
        a &&
        c &&
        a.x !== c.x &&
        a.z !== c.z &&
        !r.map.clear(a, c, 0.55) &&
        r.map.clear(a, b, 0.7) &&
        r.map.clear(b, c, 0.7)
      )
    })
    expect(j, chapter.name).toBeGreaterThan(0)
    const a = route[j - 1],
      b = route[j],
      c = route[j + 1]
    const corner = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }
    r.player = { ...c }
    r.enemies = []
    r.waves = []
    const runners = Array.from({ length: 5 }, (_, n) =>
      r.spawn(
        {
          x: a.x + ((a.x - b.x) * n * 0.75) / side,
          z: a.z + ((a.z - b.z) * n * 0.75) / side,
        },
        1,
        true,
        0
      )
    )
    const widths = runners.map(() => Infinity)
    const reached = new Set<number>()
    const walls = blocks.filter((b) => b.boundary)
    let clearance = Infinity
    for (let frame = 0; frame < 660 && reached.size < runners.length; frame++) {
      r.hp = 100
      r.update(1 / 60, idle)
      for (const [n, e] of runners.entries()) {
        if (e.strike) reached.add(e.id)
        widths[n] = Math.min(widths[n], dist(e, corner))
        for (const wall of walls) {
          const dx = Math.max(0, Math.abs(e.x - wall.x) - wall.w / 2)
          const dz = Math.max(0, Math.abs(e.z - wall.z) - wall.d / 2)
          clearance = Math.min(clearance, dx * dx + dz * dz)
        }
      }
    }
    expect(reached.size, chapter.name).toBe(runners.length)
    expect(Math.sqrt(clearance), chapter.name).toBeGreaterThan(0.54)
    expect(Math.max(...widths) - Math.min(...widths), chapter.name).toBeGreaterThan(0.8)
  }
})

test('A hospital trolley cannot squeeze a runner through the wall or trap it behind the corner', () => {
  const r = new Run(4, fresh())
  r.enemies = []
  r.waves = []
  const e = r.spawn({ x: -1.93, z: -7.1 }, 1, true, 0)
  const wall = -r.map.side / 2 + 0.16
  for (let i = 0; i < 10; i++) {
    e.move(r.map, -0.03, 0.16)
    expect(e.x - wall).toBeGreaterThanOrEqual(e.wallRadius - 1e-6)
  }
  for (let i = 0; i < 4 * 60 && !e.strike; i++) r.update(1 / 60, idle)
  expect(e.strike).toBeGreaterThan(0)
})
