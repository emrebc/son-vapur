import { test, expect } from '@playwright/test'
import type { InstancedMesh } from 'three'

test('A real shot schedules one matching sample and only marks a measured surface', async ({ page }) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.locator('[data-act=chapters]').click()
  const result = await page.evaluate(async () => {
    const { qa } = window
    qa.freeze(true)
    qa.config.volume = 0.6
    qa.config.quality = 1
    qa.config.weapon = 0
    qa.start(0)
    await qa.audio.preload()
    const r = qa.run
    r.enemies = []
    const marks = qa.view.scene.getObjectByName('Impact marks') as InstancedMesh
    const start = AudioBufferSourceNode.prototype.start
    const groups: number[] = []
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      if (this.buffer && Math.abs(this.buffer.duration - 11.52) < 0.01 && duration === 0.44)
        groups.push(Math.floor(Math.round(offset! / 0.48) / 4))
      start.call(this, when, offset, duration)
    }
    try {
      function fire(yaw: number, pitch: number) {
        r.cooldown = 0
        r.yaw = yaw
        r.pitch = pitch
        r.shoot()
        return marks.count
      }
      const counts = [fire(-1.1, -0.035), fire(0, -0.65)]
      r.spawn({ x: 0, z: -4 }, 0, true, 0)
      counts.push(fire(0, -0.11), fire(0, 0))
      qa.config.volume = 0
      qa.audio.sync()
      counts.push(fire(-1.13, -0.035))
      for (let i = 0; i < 65; i++) {
        r.ammo[0] = 1
        fire(-1.1, -0.035)
      }
      return { groups, counts, cap: marks.count, hits: r.hits, kills: r.kills }
    } finally {
      AudioBufferSourceNode.prototype.start = start
    }
  })
  expect(result).toEqual({ groups: [0, 1, 3, 4], counts: [1, 2, 2, 2, 3], cap: 48, hits: 2, kills: 1 })
})

test('Missing impact recordings leave the hit cue and actual gameplay available', async ({ page }) => {
  await page.route('**/impacts.mp3', (r) => r.abort())
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.locator('[data-act=start]').click()
  await expect(page.locator('body[data-page=play]')).toBeVisible({ timeout: 25000 })
  const result = await page.evaluate(async () => {
    const { qa } = window
    qa.freeze(true)
    await qa.audio.preload()
    const start = AudioParam.prototype.setValueAtTime
    const tones: number[] = []
    AudioParam.prototype.setValueAtTime = function (value, when) {
      tones.push(value)
      return start.call(this, value, when)
    }
    try {
      const r = qa.run
      r.enemies = []
      r.spawn({ x: 0, z: -4 }, 0, true, 0)
      r.pitch = -0.11
      r.shoot()
      return { loaded: qa.audio.loaded.includes('impacts'), hits: r.hits, tones }
    } finally {
      AudioParam.prototype.setValueAtTime = start
    }
  })
  expect(result.loaded).toBe(false)
  expect(result.hits).toBe(1)
  expect(result.tones).toContain(260)
})
