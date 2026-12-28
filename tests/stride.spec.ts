import { test, expect } from '@playwright/test'
import { migrate, fresh } from '../src/data'
import { idle, Run } from '../src/game'
import { District } from '../src/map'

function measure(hz: number, headMotion = 1, reduced = false, aim = false) {
  const r = new Run(0, { ...fresh(), reduced, headMotion })
  r.enemies = []
  r.waves = []
  const heights: number[] = []
  const shifts: number[] = []
  for (let frame = 0; frame < 2 * hz; frame++) {
    for (let dt = 1 / hz; dt > 1e-9; dt -= 1 / 90)
      r.update(Math.min(dt, 1 / 90), { ...idle, forward: 1, sprint: true, aim })
    if (frame >= hz / 2) {
      heights.push(r.eye)
      shifts.push(r.cameraOrigin.x - r.player.x)
    }
  }
  const span = (values: number[]) => Math.max(...values) - Math.min(...values)
  for (let i = 0; i < 90; i++) r.update(1 / 90, idle)
  expect(r.eye).toBeCloseTo(1.58, 6)
  expect(r.cameraOrigin.x).toBeCloseTo(r.player.x, 6)
  return { lift: span(heights), shift: span(shifts), steps: r.step }
}

test('Stride follows travel across frame rates and preserves contacts when disabled', () => {
  const run = measure(60)
  expect(run.steps).toBe(7)
  expect(run.lift).toBeGreaterThan(0.046)
  expect(run.lift).toBeLessThan(0.055)
  expect(run.shift).toBeCloseTo(0.032, 3)
  for (const hz of [24, 30, 90, 120, 144]) {
    const other = measure(hz)
    expect(other.steps).toBe(run.steps)
    expect(other.lift).toBeCloseTo(run.lift, 2)
  }
  expect(measure(60, 0.5).lift).toBeCloseTo(run.lift / 2, 6)
  expect(measure(60, 1, false, true).lift).toBeLessThan(0.002)
  for (const off of [measure(60, 0), measure(60, 1, true)])
    expect(off).toEqual({ lift: 0, shift: 0, steps: run.steps })
  expect(migrate({ version: 2 }).headMotion).toBe(1)
  expect(migrate({ version: 2, headMotion: 0 }).headMotion).toBe(0)
  expect(migrate({ version: 2, headMotion: -4 }).headMotion).toBe(1)
})

test('Ferry benches stop feet without blocking shots at eye level or narrowing the open deck', () => {
  const map = new District(9)
  const p = { x: 14, z: -42 }
  const shot = map.range(p, 1, 0, 8, 0, undefined, true)
  expect(shot).toBeCloseTo(3.34)
  expect(map.range(p, 1, 0)).toBeCloseTo(3.5 - 0.585)
  for (let i = 0; i < 60; i++) map.move(p, 0.08, 0, 0.34)
  expect(p.x).toBeCloseTo(14 + 3.5 - 0.585 - 0.34)
  expect(map.range({ x: 0, z: 0 }, 1, 0)).toBeCloseTo(3.34)
})

test('Motion level persists independently from the motion reduction override on small screens', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 667, height: 375 },
  })
  const page = await ctx.newPage()
  try {
    await page.goto('/?qa')
    const open = () => page.locator('[data-act="settings"]').tap()
    await open()
    const level = page.locator('#headMotion'),
      reduced = page.locator('#reduced')
    for (const selector of ['#headMotion', '#reduced', '.settings [data-act="back"]'])
      await expect(page.locator(selector)).toBeInViewport({ ratio: 0.99 })
    await level.selectOption('0.5')
    await reduced.check()
    await expect(level).toBeDisabled()
    await page.reload()
    await open()
    await expect(reduced).toBeChecked()
    await reduced.uncheck()
    await expect(level).toBeEnabled()
    await expect(level).toHaveValue('0.5')
  } finally {
    await ctx.close()
  }
})
