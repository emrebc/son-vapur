import { test, expect } from '@playwright/test'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 812, height: 375 } })
test('Landscape touch controls, simultaneous movement and fire, rotation and recovery', async ({ page }) => {
  test.setTimeout(180000)
  await page.goto('/?qa')
  const pad = (key: string) => page.locator('[data-pad="' + key + '"]')
  await page.tap('[data-act=start]')
  await expect(pad('fire')).toBeVisible({ timeout: 90000 })
  await page.evaluate(() => {
    window.qa.run.enemies = []
  })
  expect(await page.evaluate(() => document.pointerLockElement)).toBeNull()
  const initial = await page.evaluate(() => window.qa.run.yaw)
  const flash = await page.evaluate(() => window.qa.run.flash)
  const score = (await page.locator('#score').boundingBox())!
  expect(score.x + score.width).toBeLessThan((await pad('route').boundingBox())!.x)
  await pad('route').tap()
  await expect(page.locator('#routeMap')).toBeVisible()
  await pad('route').tap()
  await expect(page.locator('#routeMap')).toBeHidden()
  await pad('flash').tap()
  expect(await page.evaluate(() => window.qa.run.flash)).toBe(!flash)
  const cdp = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...points: number[][]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  const b = (await pad('fire').boundingBox())!
  const x = b.x + b.width / 2,
    y = b.y + b.height / 2
  await send('touchStart', [90, 300], [x, y])
  await send('touchMove', [90, 232], [x - 53, y + 10])
  await expect(page.locator('#stick')).toHaveClass(/running/)
  await page.waitForFunction(() => window.qa.run.player.z < -0.1)
  expect(await page.evaluate(() => window.qa.run.yaw)).toBeGreaterThan(initial + 0.1)
  expect(await page.evaluate(() => window.qa.run.shots)).toBe(1)
  await send('touchCancel')
  await expect(page.locator('#stick')).not.toHaveClass(/active/)
  await pad('reload').tap()
  await expect(page.locator('#loading')).toBeVisible()
  await pad('aim').tap()
  await expect(pad('aim')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => window.qa.config.owned.push(4))
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(page.locator('#rotate')).toBeVisible()
  await expect(page.locator('body')).toHaveAttribute('data-page', 'pause')
  await page.setViewportSize({ width: 568, height: 320 })
  await page.tap('[data-act=resume]')
  await expect(pad('aim')).toHaveAttribute('aria-pressed', 'false')
  await expect(pad('fire')).toBeInViewport({ ratio: 1 })
  await pad('swap').tap()
  await expect(page.locator('#slot small')).toHaveText('M4A1')
  const fire = (await pad('fire').boundingBox())!
  await send('touchStart', [fire.x + fire.width / 2, fire.y + fire.height / 2])
  await page.waitForFunction(() => window.qa.run.shots >= 3)
  await send('touchEnd')
  const stopped = await page.evaluate(() => window.qa.run.shots)
  await page.waitForFunction(
    (t) => window.qa.run.time > t + 0.3,
    await page.evaluate(() => window.qa.run.time)
  )
  expect(await page.evaluate(() => window.qa.run.shots)).toBe(stopped)
  await pad('pause').tap()
  await expect(page.locator('[data-act=resume]')).toBeVisible()
})
