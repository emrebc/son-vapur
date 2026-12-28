import { test, expect } from '@playwright/test'

for (const mobile of [false, true]) {
  test.describe(mobile ? 'Touch' : 'Keyboard', () => {
    if (mobile) test.use({ isMobile: true, hasTouch: true, viewport: { width: 568, height: 320 } })
    test('Discover an objective only in view and preserve it at both map scales', async ({ page }) => {
      await page.goto('/?qa')
      await page.waitForFunction(() => !!window.qa)
      await page.evaluate(() => {
        const { qa } = window
        qa.freeze(true)
        Object.assign(qa.config, { music: false, quality: 0, volume: 0 })
        qa.start(0)
        const r = qa.run
        r.time = 12
      })
      const switchMap = () => (mobile ? page.tap('[data-pad=route]') : page.keyboard.press('KeyM'))
      const task = page.locator('#objective b')
      const distance = page.locator('#objective em')
      const local = page.locator('#radar')
      const full = page.locator('#routeMap')
      const hasMarker = (selector: string) =>
        page.locator(selector).evaluate((el: HTMLCanvasElement) => {
          const pixels = el.getContext('2d')!.getImageData(0, 60, el.width, el.height - 120).data
          for (let i = 0; i < pixels.length; i += 4)
            if (pixels[i] === 255 && pixels[i + 1] === 188 && pixels[i + 2] === 104) return true
          return false
        })
      await expect(task).toHaveText('Eczaneden sigortayı al')
      const taskBelow = async () => {
        const chart = (await page.locator('#objective canvas:visible').boundingBox())!
        const label = (await task.boundingBox())!
        expect(label.y).toBeGreaterThan(chart.y + chart.height)
        expect(label.x).toBeLessThan(chart.x + chart.width)
        expect(label.y + label.height).toBeLessThan(page.viewportSize()!.height)
      }
      await taskBelow()
      await expect(distance).toBeEmpty()
      expect(await hasMarker('#radar')).toBe(false)
      await switchMap()
      await expect(full).toBeVisible()
      await expect(local).toBeHidden()
      expect(await hasMarker('#routeMap')).toBe(false)
      await taskBelow()
      await switchMap()
      await page.evaluate(() => {
        const r = window.qa.run
        r.player.x = 2 * r.map.side
        r.player.z = -3 * r.map.side
        r.pitch = 1.1
        r.time += 1
      })
      await expect
        .poll(() => page.evaluate(() => window.qa.run.exploration.survey.scans.length))
        .toBeGreaterThan(1)
      await expect(distance).toBeEmpty()
      await page.evaluate(() => {
        const r = window.qa.run
        r.pitch = 0
        r.time += 1
      })
      await expect(distance).toHaveText('13 m')
      await expect.poll(() => hasMarker('#radar')).toBe(true)
      await page.evaluate(() => {
        window.qa.run.yaw = Math.PI
      })
      await switchMap()
      await expect(full).toBeVisible()
      await expect(distance).toHaveText('13 m')
      await taskBelow()
      await expect.poll(() => hasMarker('#routeMap')).toBe(true)
      await switchMap()
      await expect(local).toBeVisible()
      expect(
        await page.evaluate(() => window.qa.run.exploration.survey.has(window.qa.run.map.stops[1]))
      ).toBe(false)
    })
  })
}
