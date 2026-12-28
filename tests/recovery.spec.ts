import { expect, test, type Page } from '@playwright/test'

const play = (page: Page) =>
  expect(page.locator('body')).toHaveAttribute('data-page', 'play', { timeout: 25000 })
const click = (page: Page, key: string) => page.locator('[data-act="' + key + '"]').click()
async function open(page: Page) {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    window.qa.config.quality = 0
    window.qa.config.reduced = true
    window.qa.config.music = false
  })
}

test('A denied audio context cannot disable navigation, starting or firing', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    Object.defineProperty(window, 'AudioContext', {
      value: class {
        constructor() {
          throw Error('Audio disabled')
        }
      },
    })
  })
  await open(page)
  await click(page, 'start')
  await play(page)
  await page.mouse.click(370, 270)
  await expect.poll(() => page.evaluate(() => window.qa.run.shots)).toBe(1)
  expect(errors).toEqual([])
})

type Mixer = {
  bed?: AudioBufferSourceNode
  bedOffset: number
  active: Set<AudioScheduledSourceNode>
  ctx: AudioContext
}
test('Menu defers the effects bank, late samples join play and pause silences pending cues', async ({
  page,
}) => {
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  const samples: string[] = []
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname
    if (path.endsWith('.mp3') && !path.endsWith('jenerik.mp3')) samples.push(path)
  })
  await page.route('**/foghorn.mp3', async (r) => {
    await held
    await r.continue()
  })
  await open(page)
  await click(page, 'settings')
  await click(page, 'back')
  expect(samples).toEqual([])
  try {
    await click(page, 'start')
    await play(page)
    expect(samples).toContain('/foghorn.mp3')
    expect(await page.evaluate(() => window.qa.audio.loaded)).not.toContain('foghorn')
  } finally {
    release()
  }
  await page.waitForFunction(
    () => window.qa.audio.loaded.includes('foghorn') && window.qa.audio.loaded.includes('karakoy')
  )
  await page.evaluate(() => {
    const { audio, run } = window.qa
    run.enemies = []
    audio.play('shot')
  })
  await page.keyboard.press('KeyP')
  const state = await page.evaluate(() => {
    const mixer = window.qa.audio as unknown as Mixer
    return { count: mixer.active.size, offset: mixer.bedOffset, stopped: !mixer.bed }
  })
  expect(state.count).toBe(0)
  expect(state.offset).toBeGreaterThan(0)
  expect(state.stopped).toBeTruthy()
  await click(page, 'resume')
  await play(page)
  expect(await page.evaluate(() => !!(window.qa.audio as unknown as Mixer).bed?.loop)).toBeTruthy()
})

test('WebGL recovery pauses play, restores the environment and preserves the live run', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(page)
  await click(page, 'start')
  await play(page)
  const result = await page.evaluate(async () => {
    const { view, run } = window.qa
    const gl = view.display.renderer.getContext()
    const ext = gl.getExtension('WEBGL_lose_context')
    if (!ext) return null
    run.enemies = []
    run.hp = 72
    run.ammo[0] = 9
    const old = view.display.env
    const canvas = gl.canvas as HTMLCanvasElement
    const lost = new Promise<void>((resolve) =>
      canvas.addEventListener('webglcontextlost', () => resolve(), { once: true })
    )
    const restored = new Promise<void>((resolve) =>
      canvas.addEventListener('webglcontextrestored', () => resolve(), { once: true })
    )
    ext.loseContext()
    await lost
    const time = run.time
    await new Promise((resolve) => setTimeout(resolve, 300))
    const elapsed = run.time - time
    ext.restoreContext()
    await restored
    return {
      elapsed,
      kept: run === window.qa.run,
      rebuilt: old !== window.qa.view.display.env,
      dialog: !!document.querySelector('.graphics-wait'),
    }
  })
  test.skip(result === null, 'The browser cannot simulate a WebGL interruption')
  expect(result).toEqual({ elapsed: 0, kept: true, rebuilt: true, dialog: false })
  await expect(page.locator('body')).toHaveAttribute('data-page', 'pause')
  await click(page, 'resume')
  await play(page)
  await page.waitForFunction(() => window.qa.view.display.renderer.info.render.calls > 0)
  expect(
    await page.evaluate(() => [
      window.qa.run.hp,
      window.qa.run.rounds,
      window.qa.view.display.renderer.getContext().getError(),
    ])
  ).toEqual([72, 9, 0])
  expect(errors).toEqual([])
})

test('Retry after a missing asset preserves both the checkpoint and its score', async ({ page }) => {
  await open(page)
  await page.evaluate(() => {
    const { qa } = window
    qa.config.quality = 2
    qa.start(0)
    qa.freeze(true)
    qa.run.resumeCheckpoint(214)
    qa.run.damage(100)
  })
  await expect(page.locator('body')).toHaveAttribute('data-page', 'dead')
  await page.route('**/denim_fabric_nor_gl_1k.jpg', (r) => r.abort(), { times: 1 })
  await click(page, 'retry')
  await expect(page.locator('[data-act=load-retry]')).toBeVisible({ timeout: 22000 })
  await click(page, 'load-retry')
  await play(page)
  expect(
    await page.evaluate(() => {
      const r = window.qa.run
      return [
        r.stage,
        r.checkpoint,
        r.wallet.score,
        r.hp,
        r.player.x === r.map.stops[0].x,
        r.player.z === r.map.stops[0].z,
      ]
    })
  ).toEqual([1, 214, 214, 100, true, true])
})
