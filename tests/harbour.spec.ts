import { test, expect } from '@playwright/test'
import { PNG } from 'pngjs'
import type { Mesh, MeshStandardMaterial } from 'three'
import { chapters } from '../src/data'

// Project the same patch of timber from the 720p reference by vertical
// field of view. An ultrawide phone shows more of the scene on each side.
function average(image: PNG, x1: number, y1: number, x2: number, y2: number) {
  const scale = image.height / 720
  const x0 = Math.floor(image.width / 2 + (x1 - 640) * scale)
  const end = Math.floor(image.width / 2 + (x2 - 640) * scale)
  const rgb = [0, 0, 0]
  let samples = 0
  for (let y = Math.floor(y1 * scale); y < Math.ceil(y2 * scale); y++) {
    for (let x = x0; x < end; x++) {
      const offset = 4 * (y * image.width + x)
      for (let k = 0; k < 3; k++) rgb[k] += image.data[offset + k]
      samples++
    }
  }
  return rgb.map((x) => x / samples)
}

test('Pier timber keeps its colour in direct light and container shade on a wide phone', async ({
  browser,
  baseURL,
}) => {
  const frames: PNG[] = []
  const index = chapters.findIndex((c) => c.key === 'iskele')
  for (const phone of [false, true]) {
    const page = await browser.newPage({
      baseURL,
      viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      hasTouch: phone,
      isMobile: phone,
      deviceScaleFactor: 1,
    })
    try {
      await page.goto('/?qa')
      await page.waitForFunction(() => !!window.qa)
      await page.evaluate(
        ({ index, phone }) => {
          const { qa } = window
          Object.assign(qa.config, { reduced: true, volume: 0, quality: phone ? 0 : 2 })
          qa.freeze(true)
          qa.start(index)
          Object.assign(qa.run.player, { x: 0, z: 0 })
          Object.assign(qa.run, { time: 8, hp: 64, enemies: [], flash: true, yaw: 0.1, pitch: -0.67 })
          qa.run.profile.weapon = 0
        },
        { index, phone }
      )
      await page.waitForFunction((phone) => {
        const { view } = window.qa
        const ready = (image: unknown) =>
          image && typeof image === 'object' && 'width' in image && Number(image.width) > 0
        const wood = view.scene.children
          .map((o) => (o as Mesh).material as MeshStandardMaterial | undefined)
          .find((m) => m?.name?.startsWith('planks'))
        return (
          wood &&
          ready(wood.map?.image) &&
          ready(wood.normalMap?.image) &&
          ready(wood.roughnessMap?.image) &&
          (phone || (ready(wood.bumpMap?.image) && view.scene.environment !== view.display.env))
        )
      }, phone)
      await page.waitForLoadState('networkidle')
      await page.evaluate(async () => {
        for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
      })
      frames.push(PNG.sync.read(await page.screenshot()))
    } finally {
      await page.close()
    }
  }
  const [sun, low] = frames.map((image) => average(image, 429, 246, 733, 324))
  const [shade, mobileShade] = frames.map((image) => average(image, 550, 95, 691, 147))
  for (let c = 0; c < 3; c++) {
    expect(sun[c] - shade[c]).toBeGreaterThan(12)
    expect(Math.abs(sun[c] - low[c])).toBeLessThanOrEqual(6)
    expect(Math.abs(shade[c] - mobileShade[c])).toBeLessThanOrEqual(9)
  }
})
