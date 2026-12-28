import { expect, test } from '@playwright/test'
import { PNG } from 'pngjs'
import type { DirectionalLight, Mesh, ShaderMaterial, Texture } from 'three'

function difference(a: PNG, b: PNG) {
  let sum = 0
  for (let i = 0; i < a.data.length; i += 4) {
    for (let c = 0; c < 3; c++) sum += Math.abs(a.data[i + c] - b.data[i + c])
  }
  return sum / (3 * a.width * a.height)
}

for (const quality of [0, 2] as const) {
  test(
    'Ferry clouds follow the light, drift and respect reduced motion at quality ' + quality,
    async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (e) => {
        if (e.type() === 'error') errors.push(e.text())
      })
      await page.setViewportSize({ width: 960, height: 540 })
      await page.goto('/?qa')
      await page.waitForFunction(() => !!window.qa)
      await page.evaluate((q) => {
        const qa = window.qa
        qa.freeze(true)
        Object.assign(qa.config, { quality: q, reduced: false, music: false, volume: 0 })
        qa.start(9)
        Object.assign(qa.run, { time: 18, pitch: 0.46, yaw: 0.14 })
      }, quality)
      await page.waitForFunction(() => {
        const mesh = window.qa.view.scene.getObjectByName('Haliç göğü') as Mesh
        return (mesh.material as ShaderMaterial).uniforms.transport.value.image?.width
      })
      const sky = await page.evaluate(() => {
        const scene = window.qa.view.scene
        const light = scene.children.find((o) => o.type === 'DirectionalLight') as DirectionalLight
        const dir = light.position.clone().sub(light.target.position).normalize()
        const mesh = scene.getObjectByName('Haliç göğü') as Mesh
        const u = (mesh.material as ShaderMaterial).uniforms
        return [dir.dot(u.source.value), u.transport.value.image.width]
      })
      expect(sky[0]).toBeCloseTo(1, 5)
      expect(sky[1]).toBe(quality ? 3072 : 1536)
      // Above the rooftops, below the compass, away from weapon and crosshair.
      const sample = async (time: number, reduced = false) => {
        const tick = await page.evaluate(
          async ({ time, reduced }) => {
            const { run, view } = window.qa
            run.profile.reduced = reduced
            run.time = time
            for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
            const mesh = view.scene.getObjectByName('Haliç göğü') as Mesh
            return (mesh.material as ShaderMaterial).uniforms.time.value
          },
          { time, reduced }
        )
        const image = PNG.sync.read(
          await page.screenshot({ clip: { x: 220, y: 88, width: 500, height: 138 } })
        )
        return { tick, image }
      }
      const first = await sample(18)
      const moved = await sample(48)
      expect(difference(first.image, moved.image)).toBeGreaterThan(2)
      const still = await sample(78, true)
      expect(still.tick).toBe(48)
      expect(difference(still.image, moved.image)).toBeLessThan(1)
      expect(difference(first.image, (await sample(18)).image)).toBeLessThan(1)
      const disposal = await page.evaluate(() => {
        const qa = window.qa
        const mesh = qa.view.scene.getObjectByName('Haliç göğü') as Mesh
        const u = (mesh.material as ShaderMaterial).uniforms
        let disposed = 0
        for (const key of ['transport', 'wisps']) {
          const texture = u[key].value as Texture
          texture.addEventListener('dispose', () => disposed++)
        }
        qa.start(6)
        return [
          disposed,
          !!qa.view.scene.getObjectByName('Haliç göğü'),
          qa.view.display.renderer.getContext().getError(),
        ]
      })
      expect(disposal).toEqual([2, false, 0])
      expect(errors).toEqual([])
    }
  )
}

for (const loseBoth of [false, true]) {
  test(
    'A missing cloud map falls back to ' + (loseBoth ? 'the upper sky' : 'the compact map'),
    async ({ page }) => {
      await page.setViewportSize({ width: 800, height: 450 })
      const attempts: string[] = []
      await page.route('**/sky/*.webp', (route) => {
        const name = new URL(route.request().url()).pathname.split('/').pop()!
        attempts.push(name)
        if (!loseBoth && name.endsWith('-lite.webp')) return route.continue()
        return route.fulfill({ contentType: 'image/webp', body: 'not a WebP' })
      })
      await page.goto('/?qa')
      await page.waitForFunction(() => !!window.qa)
      await page.evaluate(() => {
        window.qa.freeze(true)
        window.qa.config.quality = 2
      })
      await page.locator('[data-act=start]').click()
      await expect(page.locator('body[data-page=play]')).toBeVisible({ timeout: 25000 })
      expect(attempts).toEqual(['field-2.webp', 'field-2-lite.webp'])
      const result = await page.evaluate(() => {
        const { scene, display } = window.qa.view
        const mesh = scene.getObjectByName('Haliç göğü') as Mesh
        const u = (mesh.material as ShaderMaterial).uniforms
        return [
          u.transport.value.image?.width ?? 0,
          u.wisps.value.image.width,
          display.renderer.getContext().getError(),
        ]
      })
      expect(result).toEqual([loseBoth ? 0 : 1536, 128, 0])
    }
  )
}
