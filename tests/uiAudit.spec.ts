import { test, expect, type Page } from '@playwright/test'

const act = (page: Page, name: string) => page.locator('[data-act="' + name + '"]')
async function ready(page: Page) {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(async () => {
    await document.fonts.ready
    Object.assign(window.qa.config, { points: 12500, quality: 0, volume: 0.55, music: false })
    window.qa.freeze(true)
  })
}
test('Keyboard users retain context across menus, swatch groups and mute', async ({ page }) => {
  await ready(page)
  const key = (s: string) => page.keyboard.press(s)
  await act(page, 'settings').focus()
  await key('Enter')
  const volume = page.locator('#volume')
  await expect(volume).toBeFocused()
  await key('Home')
  await expect(volume).toHaveAttribute('aria-valuetext', '%0')
  await expect(act(page, 'mute')).toHaveAttribute('aria-pressed', 'true')
  await key('End')
  await expect(page.locator('#volume-value')).toHaveText('%100')
  await expect(act(page, 'mute')).toHaveAttribute('aria-pressed', 'false')
  await key('Escape')
  await expect(act(page, 'settings')).toBeFocused()
  await key('ArrowUp')
  await key('Enter')
  await expect(act(page, 'select-0')).toBeFocused()
  await act(page, 'skin-3').focus()
  await key('Enter')
  await key('ArrowDown')
  await expect(act(page, 'buy')).toBeFocused()
  await key('Enter')
  await expect(act(page, 'cancel-buy')).toBeFocused()
  await key('Escape')
  await expect(act(page, 'buy')).toBeFocused()
  await act(page, 'mute').focus()
  await key('Enter')
  await expect(act(page, 'mute')).toBeFocused()
  await key('Escape')
  await expect(act(page, 'shop')).toBeFocused()
  expect(await page.evaluate(() => window.qa.config.points)).toBe(12500)
})

test.describe('Compact landscape', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true })
  test('Phone armoury keeps finish tools and order action on screen', async ({ page }) => {
    await ready(page)
    await act(page, 'shop').tap()
    await act(page, 'select-5').tap()
    await act(page, 'camo').tap()
    await act(page, 'skin-6').tap()
    for (const [width, height] of [
      [568, 320],
      [667, 375],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height })
      for (const name of [
        'select-0',
        'select-5',
        'skin-6',
        'camo',
        'classic',
        'zoom-in',
        'reset-angle',
        'buy',
        'back',
      ]) {
        const item = act(page, name)
        await expect(item).toBeInViewport({ ratio: 0.99 })
        const b = (await item.boundingBox())!
        expect(Math.min(b.width, b.height), name).toBeGreaterThanOrEqual(40)
      }
      const preview = (await page.locator('#preview').boundingBox())!
      expect(preview.height).toBeGreaterThanOrEqual(64)
      expect(
        await page.locator('#menu').evaluate((el) => el.scrollHeight - el.clientHeight)
      ).toBeLessThanOrEqual(1)
    }
    await act(page, 'buy').tap()
    await expect(page.getByRole('dialog')).toBeVisible()
    await act(page, 'cancel-buy').tap()
    expect(await page.evaluate(() => window.qa.config.owned)).toEqual([0])
  })
  test('Boss health, wallet, touch targets and map stay separated', async ({ page }) => {
    await ready(page)
    await page.evaluate(() => {
      window.qa.start(2)
      const r = window.qa.run
      r.boss = r.spawn({ x: 0, z: -8 }, 1, true, 0, true)
      r.boss.wind = 0.9
      r.kills = 117
    })
    await expect(page.locator('#message.warning')).toBeVisible()
    for (const [width, height] of [
      [568, 320],
      [667, 375],
      [700, 375],
      [812, 375],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height })
      const rect = async (k: string) => (await page.locator(k).boundingBox())!
      const boss = await rect('#boss'),
        score = await rect('#score'),
        map = await rect('[data-pad=route]')
      expect(boss.x + boss.width).toBeLessThan(score.x)
      expect(score.x + score.width).toBeLessThan(map.x)
      expect((await rect('#message')).y).toBeGreaterThan(boss.y + boss.height)
    }
    await page.setViewportSize({ width: 568, height: 320 })
    await page.locator('[data-pad=route]').tap()
    await expect(page.locator('#routeMap')).toBeVisible()
    const stick = (await page.locator('#stick').boundingBox())!
    const map = (await page.locator('#routeMap').boundingBox())!
    expect(stick.x + stick.width).toBeLessThan(map.x)
    expect(map.x + map.width).toBeLessThan(284)
  })
})
