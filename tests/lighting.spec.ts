import { expect, test, type Page } from '@playwright/test'

test.use({ viewport: { width: 800, height: 450 } })

async function openGame(page: Page) {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    window.qa.config.quality = 2
    window.qa.freeze(true)
  })
}

const lighting = (page: Page) =>
  page.evaluate(() => {
    const { scene, hands, display } = window.qa.view
    return {
      room: scene.environment === display.env,
      pmrem: scene.environment?.isPMREMTexture,
      intensity: scene.environmentIntensity,
      shared: hands.environment === display.env && display.shop.environment === display.env,
    }
  })

test('High quality loads Karaköy and pier HDRIs and releases their PMREM targets', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.url().endsWith('.hdr')) requests.push(new URL(r.url()).pathname)
  })
  await openGame(page)
  await page.locator('[data-act=start]').click()
  await expect(page.locator('body[data-page=play]')).toBeVisible({ timeout: 25000 })
  expect(await lighting(page)).toEqual({
    room: false,
    pmrem: true,
    intensity: 0.113,
    shared: true,
  })
  const disposal = await page.evaluate(() => {
    const { qa } = window
    const { scene, display } = qa.view
    const previous = scene.environment
    const allocated = display.renderer.properties.has(previous)
    qa.config.quality = 1
    qa.start(0)
    return {
      allocated,
      released: !display.renderer.properties.has(previous),
      restored: scene.environment === display.env,
      roomRetained: display.renderer.properties.has(display.env),
    }
  })
  expect(disposal).toEqual({ allocated: true, released: true, restored: true, roomRetained: true })
  expect((await lighting(page)).room).toBe(true)
  await page.evaluate(() => {
    const { qa } = window
    qa.config.quality = 0
    qa.start(8)
    qa.config.quality = 2
    qa.start(3)
    qa.start(8)
  })
  await expect
    .poll(() => lighting(page))
    .toEqual({
      room: false,
      pmrem: true,
      intensity: 0.296,
      shared: true,
    })
  expect(requests).toEqual([
    '/lighting/cobblestone_street_night_1k.hdr',
    '/lighting/festival_island_dusk_1k.hdr',
  ])
})

test('A broken optional HDR cannot block the real chapter loader', async ({ page }) => {
  await page.route('**/*.hdr', (route) => route.fulfill({ status: 200, body: 'invalid HDR' }))
  await openGame(page)
  await page.locator('[data-act=start]').click()
  await expect(page.locator('body[data-page=play]')).toBeVisible({ timeout: 25000 })
  expect(await lighting(page)).toMatchObject({ room: true, intensity: 0.113, shared: true })
})

test('Rebuilding a view cancels the previous HDR before decoding', async ({ page }) => {
  await openGame(page)
  const pending = page.waitForEvent('requestfailed', (r) => r.url().endsWith('.hdr'))
  const initial = await page.evaluate(() => {
    const { qa } = window
    qa.start(8)
    const { scene, display } = qa.view
    qa.config.quality = 1
    qa.start(8)
    return scene.environment === display.env
  })
  expect(initial).toBe(true)
  expect((await pending).failure()?.errorText).toContain('ABORTED')
  expect(await lighting(page)).toMatchObject({ room: true, shared: true })
})
