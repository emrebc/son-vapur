import { test, expect, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import type { Run } from '../src/game'
import type { AudioBus } from '../src/audio'
import type { LevelView } from '../src/view'
import type { Save } from '../src/data'
import { storageKey, chapters } from '../src/data'

declare global {
  interface Window {
    qa: {
      run: Run
      view: LevelView
      config: Save
      freeze: (b: boolean) => void
      start: (i: number) => void
      audio: AudioBus
    }
  }
}
const button = (page: Page, act: string) => page.locator('[data-act="' + act + '"]')
const play = (page: Page) => page.locator('body[data-page="play"]')
const ready = async (page: Page) => {
  const failures: string[] = []
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') failures.push(e.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.url())
  })
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => document.fonts.ready)
  return failures
}
test('Real browser controls, theme, focus, hit feedback, reload, pause, purchase, persistence and retry', async ({
  page,
}, info) => {
  const errors = await ready(page)
  await button(page, 'chapters').click()
  await expect(button(page, 'level-1')).toBeDisabled()
  await expect.poll(() => page.evaluate(() => window.qa.audio.soundtrack)).toBeTruthy()
  await button(page, 'back').click()
  await button(page, 'start').click()
  await expect(play(page)).toBeVisible()
  await page.waitForFunction(() => window.qa.audio.loaded.length === 31)
  await expect.poll(() => page.evaluate(() => window.qa.audio.soundtrack)).toBeFalsy()
  await page.keyboard.down('KeyW')
  await page.waitForFunction(() => window.qa.run.player.z < -0.21)
  await page.keyboard.up('KeyW')
  await page.mouse.move(600, 370)
  await page.mouse.down({ button: 'right' })
  await page.waitForFunction(() => window.qa.view.camera.fov < 47)
  await page.mouse.up({ button: 'right' })
  await page.keyboard.press('KeyF')
  expect(await page.evaluate(() => window.qa.run.flash)).toBe(false)
  await page.evaluate(() => {
    const r = window.qa.run,
      e = r.enemies[0],
      h = e.head!
    r.yaw = Math.atan2(r.player.x - h.x, r.player.z - h.z)
    r.pitch = Math.atan2(h.y - r.eye, Math.hypot(h.x - r.player.x, h.z - r.player.z))
  })
  await page.mouse.down()
  await page.mouse.up()
  await expect.poll(() => page.evaluate(() => window.qa.run.kills)).toBe(1)
  expect(await page.evaluate(() => window.qa.run.rounds)).toBe(14)
  await page.keyboard.press('KeyR')
  await page.waitForFunction(() => window.qa.run.rounds === 15)
  await page.keyboard.press('KeyP')
  await expect(button(page, 'resume')).toBeVisible()
  await page.evaluate(() => window.qa.run.reward(450))
  await button(page, 'shop').click()
  await button(page, 'select-1').click()
  await button(page, 'buy').click()
  await button(page, 'back').click()
  await button(page, 'resume').click()
  await expect(page.locator('#ammo small')).toHaveText('REVOLVER')
  await page.evaluate(() => window.qa.run.damage(100))
  await button(page, 'retry').click()
  expect(await page.evaluate(() => window.qa.run.hp)).toBe(100)
  await page.reload()
  await page.waitForFunction(() => !!window.qa)
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), storageKey)
  expect(saved.weapon).toBe(1)
  expect(saved.points).toBe(125)
  await info.attach('menu', { body: await page.screenshot(), contentType: 'image/png' })
  expect(errors).toEqual([])
})
test('Five environments render non-blank and boss lock, summary, next and home work', async ({
  page,
}, info) => {
  test.setTimeout(120000)
  const errors = await ready(page)
  await button(page, 'start').click()
  for (let index = 0; index < 5; index++) {
    await expect(play(page)).toBeVisible()
    await page.waitForFunction((i) => window.qa.run.index === i, index)
    await page.waitForTimeout(780)
    await page.evaluate(() => window.qa.freeze(true))
    const bytes = await page.screenshot()
    await info.attach('chapter-' + index, { body: bytes, contentType: 'image/png' })
    const { data } = PNG.sync.read(bytes)
    const colors = new Set<number>()
    for (let i = 0; i < data.length; i += 148)
      colors.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4))
    expect(colors.size).toBeGreaterThan(40)
    await page.evaluate(() => {
      const { run: r } = window.qa
      Object.assign(r.player, r.map.exit)
      window.qa.freeze(false)
    })
    await expect(page.locator('#boss')).toBeVisible()
    await expect(play(page)).toBeVisible()
    await page.evaluate(() => {
      const r = window.qa.run
      r.boss!.hp = 0
    })
    await expect(page.locator('.results')).toBeVisible()
    if (index < 4) await button(page, 'next').click()
    else await button(page, 'home').click()
  }
  await button(page, 'chapters').click()
  await expect(button(page, 'level-4')).toBeEnabled()
  expect(errors).toEqual([])
})

test('Animated targets, boss warnings and reticle stay aligned in a compact viewport', async ({ page }) => {
  test.setTimeout(120000)
  const errors = await ready(page)
  await page.setViewportSize({ width: 800, height: 600 })
  await page.evaluate(() => window.qa.freeze(true))
  for (let index = 0; index < 5; index++) {
    const hits = await page.evaluate((index) => {
      const { qa } = window
      qa.start(index)
      const { run: r, view: v } = qa
      const input = { forward: 0, side: 0, sprint: false, aim: false, fire: false }
      const results: boolean[] = []
      for (const boss of [false, true]) {
        r.enemies = []
        const e = r.spawn({ x: 0.62, z: -3.42 }, 1, true, 0, boss)
        if (boss) r.boss = e
        for (let j = 0; j < 16; j++) {
          r.update(1 / 90, input)
          v.infected.update(r, 1 / 90)
        }
        const h = e.head!
        r.yaw = Math.atan2(r.player.x - h.x, r.player.z - h.z)
        r.pitch = Math.atan2(h.y - r.eye, Math.hypot(h.x - r.player.x, h.z - r.player.z))
        const previous = r.hits
        r.cooldown = 0
        r.shoot()
        results.push(r.hits === previous + 1 && r.critical)
        if (boss) e.wind = 0.95
      }
      return results
    }, index)
    expect(hits).toEqual([true, true])
    await expect(page.locator('#message.warning')).toBeVisible()
    await expect(page.locator('#boss b')).toHaveText(chapters[index].boss.toLocaleUpperCase('tr'))
    const bounds = await page.evaluate(() => {
      const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      const c = rect('#cross')
      return [
        rect('#boss').bottom < rect('#message').top,
        Math.abs(c.x + c.width / 2 - 400) < 1,
        Math.abs(c.y + c.height / 2 - 300) < 1,
      ]
    })
    expect(bounds).toEqual([true, true, true])
  }
  expect(errors).toEqual([])
})
