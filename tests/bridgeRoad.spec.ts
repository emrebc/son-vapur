import { expect, test } from '@playwright/test'
import { PNG } from 'pngjs'
import type { BufferGeometry, Mesh, MeshStandardMaterial } from 'three'
import { chapters } from '../src/campaign'

// Compare neighbouring samples on a patch to the left of the reticle.
// Broad gradients from the shadow of the car should not pass this check.
function grain(png: PNG) {
  const { width, height, data } = png
  const contrast: number[] = []
  const left = Math.floor(width / 2 - height * 0.29)
  for (let y = Math.floor(height * 0.43); y < height * 0.6; y++) {
    for (let x = left; x < width / 2 - height * 0.06; x++) {
      const green = (y * width + x) * 4 + 1
      contrast.push(Math.abs(data[green] - data[green + 12]))
    }
  }
  contrast.sort((a, b) => a - b)
  return contrast[Math.floor(contrast.length * 0.75)]
}

for (const phone of [false, true]) {
  const label = phone ? 'mobile' : 'desktop'
  test('Unkapanı bridge keeps aggregate detail on ' + label, async ({ browser, baseURL }, info) => {
    const page = await browser.newPage({
      baseURL,
      viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      isMobile: phone,
      hasTouch: phone,
      deviceScaleFactor: 1,
    })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error' && /shader|webgl/i.test(e.text())) errors.push(e.text())
    })
    try {
      await page.goto('/?qa')
      await page.waitForFunction(() => !!window.qa)
      await page.evaluate(
        ({ chapter, phone }) => {
          const { qa } = window
          Object.assign(qa.config, { quality: phone ? 0 : 2, reduced: true, volume: 0 })
          qa.freeze(true)
          qa.start(chapter)
          Object.assign(qa.run, { time: 18, yaw: 0, pitch: 0, flash: false })
          qa.run.profile.weapon = 0
        },
        { chapter: chapters.findIndex((c) => c.key === 'kopru'), phone }
      )
      await page.waitForFunction((phone) => {
        const { scene } = window.qa.view
        const road = scene.getObjectByName('Unkapanı Köprüsü • asfalt') as Mesh<
          BufferGeometry,
          MeshStandardMaterial
        >
        const m = road?.material
        const size = (image: unknown) =>
          image && typeof image === 'object' && 'width' in image ? Number(image.width) : 0
        const resolution = phone ? 1024 : 2048
        return (
          size(m?.map?.image) === resolution &&
          size(m.normalMap?.image) === resolution &&
          size(m.roughnessMap?.image) === 1024
        )
      }, phone)
      await page.waitForLoadState('networkidle')
      const deck = await page.evaluate(() => {
        const { run, view } = window.qa
        const road = view.scene.getObjectByName('Unkapanı Köprüsü • asfalt') as Mesh<BufferGeometry>
        const { attributes, index } = road.geometry
        return {
          cells: run.map.cells.size,
          faces: index!.count / 3,
          wearCoordinates: attributes.bridgeUv.count,
          upright: attributes.normal.array.every((x, i) => i % 3 !== 1 || x > 0.999),
        }
      })
      expect(deck.faces).toBe(deck.cells * 2)
      expect(deck.wearCoordinates).toBe(deck.cells * 4)
      expect(deck.upright).toBe(true)
      const capture = async (pose: string) => {
        await page.evaluate(async () => {
          for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
        })
        const body = await page.screenshot()
        await info.attach('bridge-' + label + '-' + pose, { body, contentType: 'image/png' })
        return body
      }
      await capture('entry')
      await page.evaluate(() => {
        const { run } = window.qa
        Object.assign(run.player, { x: 0.51, z: 0 })
        Object.assign(run, { pitch: -0.77, enemies: [] })
      })
      const close = await capture('aggregate')
      await page.evaluate(() => {
        const { run } = window.qa
        Object.assign(run.player, run.map.route[6])
        Object.assign(run, { pitch: -0.44, yaw: -0.18 })
      })
      await capture('turn')
      expect(errors).toEqual([])
      expect(grain(PNG.sync.read(close))).toBeGreaterThan(2)
    } finally {
      await page.close()
    }
  })
}
