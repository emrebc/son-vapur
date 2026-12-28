import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { chapters } from '../src/campaign'
import { parseField } from '../src/indirect'

test('All ten chapters have a bounded linear probe field, floor layer and local atlas', () => {
  for (const c of chapters) {
    const bytes = readFileSync('public/indirect/' + c.key + '.bin')
    const grid = parseField(Uint8Array.from(bytes).buffer)
    expect(grid.h).toBe(5)
    expect(grid.data.some((x, i) => i % 4 < 3 && x > 15)).toBeTruthy()
    expect(readFileSync('public/indirect/' + c.key + '.webp').toString('ascii', 8, 12)).toBe('WEBP')
  }
  expect(() => parseField(new ArrayBuffer(44))).toThrow()
})

test('The .44 uses the attributed replacement and independent surface sets', () => {
  const bytes = readFileSync('public/equipment/pistol_desert_eagle_44.glb')
  const glb = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  expect(glb.asset.copyright).toContain('ELIZION')
  expect(glb.materials).toHaveLength(3)
  const meshes = new Map(
    glb.meshes.map((m: { name: string; primitives: { material: number }[] }) => [
      m.name,
      m.primitives[0].material,
    ])
  )
  expect(meshes.get('Body')).toBe(meshes.get('Slide'))
  expect(meshes.get('Receiver')).not.toBe(meshes.get('Slide'))
  expect(meshes.get('Magazine')).not.toBe(meshes.get('Receiver'))
  expect(glb.images).toHaveLength(9)
})

test.use({ viewport: { width: 916, height: 520 } })
test('Fixed view shows indirect light and a separate flashlight response. Reduced motion freezes exposure', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 270))
  })
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    Object.assign(qa.config, { quality: 2, reduced: true, music: false, weapon: 3 })
    qa.start(4)
    qa.run.time = 10
    qa.run.flash = false
  })
  await page.waitForFunction(
    () => window.qa.view.world.indirect?.ready && window.qa.view.world.indirect.localReady
  )
  await page.waitForLoadState('networkidle')
  async function frame(on: boolean) {
    await page.evaluate(async (enabled) => {
      window.qa.view.world.indirect!.enabled = enabled
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    }, on)
    return PNG.sync.read(await page.screenshot({ clip: { x: 20, y: 92, width: 500, height: 268 } }))
  }
  const a = await frame(false),
    b = await frame(true),
    c = await frame(true)
  const distance = (x: PNG, y: PNG) =>
    x.data.reduce((s, t, i) => s + Math.abs(t - y.data[i]), 0) / x.data.length
  expect(distance(a, b)).toBeGreaterThan(0.1)
  expect(distance(b, c)).toBeLessThan(0.04)
  const result = await page.evaluate(() => {
    const { run, view } = window.qa
    run.yaw = 0.96
    run.pitch = -0.37
    run.flash = true
    view.update(1 / 60)
    const bounce = view.world.indirect! as unknown as {
      u: { svReturn: { value: { toArray: () => number[] } } }
    }
    const values = bounce.u.svReturn.value.toArray()
    run.flash = false
    view.update(1 / 60)
    return {
      values,
      unlit: bounce.u.svReturn.value.toArray(),
      gl: view.display.renderer.getContext().getError(),
    }
  })
  expect(Math.max(...result.values)).toBeGreaterThan(0.001)
  expect(result.unlit).toEqual([0, 0, 0])
  expect(result.gl).toBe(0)
  expect(errors).toEqual([])
})

test('Missing lighting is optional and performance quality skips both local downloads', async ({ page }) => {
  const hits: string[] = []
  await page.route('**/indirect/*', async (r) => {
    hits.push(r.request().url())
    await r.fulfill({ status: 200, body: 'invalid' })
  })
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.config.quality = 0
    qa.start(5)
  })
  await page.waitForLoadState('networkidle')
  expect(hits).toHaveLength(0)
  await page.evaluate(() => {
    window.qa.config.quality = 2
    window.qa.start(4)
  })
  await page.waitForLoadState('networkidle')
  expect(hits).toHaveLength(2)
  expect(
    await page.evaluate(() => {
      const { view } = window.qa
      view.update(1 / 60)
      return [
        view.world.indirect!.ready,
        view.world.indirect!.localReady,
        view.display.renderer.getContext().getError(),
      ]
    })
  ).toEqual([false, false, 0])
})

test('Exposure adapts on consecutive frames, resets across time cuts and stays off in reduced motion', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const result = await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    Object.assign(qa.config, { quality: 2, reduced: false, music: false })
    qa.start(9)
    const { run, view } = qa
    const meter = view.film as unknown as { grade: { uniforms: { useMeter: { value: boolean } } } }
    function advance(time: number, reduced = false) {
      run.profile.reduced = reduced
      run.time = time
      view.update(1 / 60)
      return meter.grade.uniforms.useMeter.value
    }
    return {
      supported: view.display.renderer.extensions.has('EXT_color_buffer_float'),
      flags: [
        advance(18),
        advance(18.02),
        advance(18.02),
        advance(48),
        advance(48.02),
        advance(48.04, true),
        advance(48.06, true),
      ],
    }
  })
  if (result.supported) expect(result.flags).toEqual([false, true, true, false, true, false, false])
  else expect(result.flags.every((v) => !v)).toBeTruthy()
})
