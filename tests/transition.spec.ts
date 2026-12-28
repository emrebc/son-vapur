import { expect, test, chromium, type Page } from '@playwright/test'

const click = (page: Page, action: string) => page.locator('[data-act="' + action + '"]').click()
const body = (page: Page, stage: string) =>
  expect(page.locator('body')).toHaveAttribute('data-page', stage, { timeout: 18000 })
const angle = (page: Page) => page.evaluate(() => window.qa.run.yaw)
test('Pointer lock is acquired on the initial click and supports multiple turns, pause and resume', async ({
  baseURL,
}, info) => {
  test.setTimeout(90000)
  // The transient incognito context on macOS can refuse Pointer Lock with
  // WrongDocumentError. Use a fresh, temporary profile for the native path.
  const ctx = await chromium.launchPersistentContext('', {
    baseURL,
    channel: info.project.use.channel,
    viewport: { width: 1200, height: 720 },
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await ctx.newPage()
    await page.goto('/?qa')
    await click(page, 'start')
    await body(page, 'play')
    const locked = () => page.evaluate(() => document.pointerLockElement?.id)
    await expect.poll(locked).toBe('game')
    await page.evaluate(() => {
      window.qa.run.enemies = []
    })
    const initial = await angle(page)
    // CDP sends the real mouse movement beyond the viewport boundary.
    await page.mouse.move(7900, 362, { steps: 18 })
    expect(initial - (await angle(page))).toBeGreaterThan(Math.PI * 4)
    await page.mouse.move(600, 362, { steps: 18 })
    expect(Math.abs((await angle(page)) - initial)).toBeLessThan(2.5)
    await page.keyboard.press('p')
    await body(page, 'pause')
    await expect.poll(locked).toBeUndefined()
    await click(page, 'resume')
    await body(page, 'play')
    await expect.poll(locked).toBe('game')
    await page.keyboard.press('b')
    await body(page, 'shop')
    await expect.poll(locked).toBeUndefined()
    await click(page, 'back')
    await body(page, 'play')
    await expect.poll(locked).toBe('game')
    await page.keyboard.press('p')
    await body(page, 'pause')
    await expect.poll(locked).toBeUndefined()
  } finally {
    for (const tab of ctx.pages()) await tab.close()
    await ctx.close()
  }
})
test('A browser that refuses capture can turn both ways indefinitely without holding fire', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))
  })
  await page.goto('/?qa')
  await click(page, 'start')
  await body(page, 'play')
  await expect(page.locator('#lock-tip')).toBeVisible()
  await page.evaluate(() => {
    window.qa.run.enemies = []
  })
  const center = () => page.mouse.move(683, 384)
  await center()
  const initial = await angle(page)
  await page.mouse.move(1365, 384)
  await page.waitForFunction((start) => window.qa.run.yaw < start - 2 * Math.PI, initial)
  await center()
  const stopped = await angle(page)
  await page.waitForTimeout(240)
  expect(await angle(page)).toBeCloseTo(stopped, 4)
  await page.mouse.move(1, 384)
  await page.waitForFunction((start) => window.qa.run.yaw > start + 2 * Math.PI, stopped)
  await center()
  expect(await page.evaluate(() => window.qa.run.shots)).toBe(0)
  await page.keyboard.press('Escape')
  await body(page, 'pause')
})
test('Loading reflects real asset completion, cancels and retries without starting a stale run', async ({
  page,
}) => {
  let release!: () => void
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  let mode = 'hold'
  await page.route('**/denim_fabric_nor_gl_1k.jpg', async (route) => {
    if (mode === 'hold') await hold
    if (mode === 'fail') await route.abort()
    else await route.continue()
  })
  await page.goto('/?qa')
  const meter = page.getByRole('progressbar')
  await click(page, 'start')
  await body(page, 'loading')
  await expect(meter).toBeVisible()
  await expect.poll(async () => Number(await meter.getAttribute('aria-valuenow'))).toBeGreaterThan(70)
  await page.waitForTimeout(290)
  expect(Number(await meter.getAttribute('aria-valuenow'))).toBeLessThan(100)
  await page.keyboard.press('Escape')
  await body(page, 'home')
  mode = 'fail'
  release()
  await page.waitForLoadState('networkidle')
  await body(page, 'home')
  await click(page, 'start')
  await expect(page.locator('#transit [role=alert]')).toBeVisible({ timeout: 16000 })
  await page.evaluate(() => {
    const history: number[] = []
    Object.assign(window, { loadHistory: history })
    const observer = new MutationObserver(() => {
      const bar = document.querySelector('[role=progressbar]')
      if (bar) history.push(Number(bar.getAttribute('aria-valuenow')))
    })
    observer.observe(document.querySelector('#transit')!, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-valuenow'],
    })
  })
  mode = 'pass'
  await click(page, 'load-retry')
  await body(page, 'play')
  const history = await page.evaluate(() => (window as unknown as { loadHistory: number[] }).loadHistory)
  expect(history.length).toBeGreaterThan(3)
  expect(history).toEqual([...history].sort((a, b) => a - b))
  expect(history.at(-1)).toBe(100)
  await expect(page.locator('#transit')).toBeHidden()
  await expect(page.locator('#boss')).toBeHidden()
  const ids = await page.evaluate(() => window.qa.run.enemies.map((e) => e.id))
  // Karaköy starts with the increased street population and one boss.
  expect(ids).toHaveLength(Math.round(17 * 1.5) + 1)
  expect(new Set(ids).size).toBe(ids.length)
})
