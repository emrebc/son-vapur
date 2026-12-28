import { test, expect, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import type { Mesh, MeshStandardMaterial } from 'three'
import type { Run } from '../src/game'
import type { AudioBus } from '../src/audio'
import type { LevelView } from '../src/view'
import type { Save } from '../src/data'
import { storageKey, chapters, skins, weapons } from '../src/data'

declare global {
  interface Window {
    qa: {
      run: Run
      view: LevelView
      config: Save
      freeze: (b: boolean) => void
      start: (i: number) => void
      audio: AudioBus
    }
  }
}
const button = (page: Page, act: string) => page.locator('[data-act="' + act + '"]')
const play = (page: Page) => page.locator('body[data-page="play"]')
const ready = async (page: Page) => {
  const failures: string[] = []
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') failures.push(e.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.url())
  })
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => document.fonts.ready)
  return failures
}
test('Real browser controls, theme, focus, hit feedback, reload, pause, purchase, persistence and retry', async ({
  page,
}, info) => {
  const errors = await ready(page)
  await button(page, 'chapters').click()
  await expect(button(page, 'level-1')).toBeDisabled()
  await expect.poll(() => page.evaluate(() => window.qa.audio.soundtrack)).toBeTruthy()
  await button(page, 'back').click()
  await button(page, 'start').click()
  await expect(play(page)).toBeVisible({ timeout: 25000 })
  await page.waitForFunction(() => window.qa.audio.loaded.length === 33)
  expect(await page.evaluate(() => window.qa.audio.loaded)).toContain('impacts')
  await expect.poll(() => page.evaluate(() => window.qa.audio.soundtrack)).toBeFalsy()
  await page.keyboard.press('KeyM')
  await expect(page.locator('#routeMap')).toBeVisible()
  await page.keyboard.press('KeyM')
  await expect(page.locator('#routeMap')).toBeHidden()
  await page.keyboard.down('KeyW')
  await page.waitForFunction(() => window.qa.run.player.z < -0.21)
  await page.keyboard.up('KeyW')
  await page.mouse.move(600, 370)
  await page.mouse.down({ button: 'right' })
  await page.waitForFunction(() => window.qa.view.camera.fov < 47)
  await page.mouse.up({ button: 'right' })
  await page.keyboard.press('KeyF')
  expect(await page.evaluate(() => window.qa.run.flash)).toBe(false)
  await page.evaluate(() => {
    const r = window.qa.run,
      e = r.enemies[0],
      h = e.head!
    r.yaw = Math.atan2(r.player.x - h.x, r.player.z - h.z)
    r.pitch = Math.atan2(h.y - r.eye, Math.hypot(h.x - r.player.x, h.z - r.player.z))
  })
  await page.mouse.down()
  await page.mouse.up()
  await expect.poll(() => page.evaluate(() => window.qa.run.kills)).toBe(1)
  expect(await page.evaluate(() => window.qa.run.rounds)).toBe(14)
  await page.keyboard.press('KeyR')
  await page.waitForFunction(() => window.qa.run.rounds === 15)
  await page.keyboard.press('KeyP')
  await expect(button(page, 'resume')).toBeVisible()
  await page.evaluate(() => window.qa.run.reward(450))
  await button(page, 'shop').click()
  await button(page, 'select-1').click()
  await button(page, 'buy').click()
  await button(page, 'confirm-buy').click()
  await button(page, 'back').click()
  await button(page, 'resume').click()
  await expect(page.locator('#ammo small')).toHaveText('COLT PYTHON')
  await page.evaluate(() => window.qa.run.damage(100))
  await button(page, 'retry').click()
  await expect(play(page)).toBeVisible({ timeout: 25000 })
  expect(await page.evaluate(() => window.qa.run.hp)).toBe(100)
  await page.reload()
  await page.waitForFunction(() => !!window.qa)
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), storageKey)
  expect(saved.weapon).toBe(1)
  expect(saved.points).toBe(11)
  await info.attach('menu', { body: await page.screenshot(), contentType: 'image/png' })
  expect(errors).toEqual([])
})
test('Ten environments render non-blank and boss lock, summary, next and home work', async ({
  page,
}, info) => {
  test.setTimeout(240000)
  const errors = await ready(page)
  await button(page, 'start').click()
  for (let index = 0; index < chapters.length; index++) {
    await expect(play(page)).toBeVisible({ timeout: 25000 })
    await page.waitForFunction((i) => window.qa.run.index === i, index)
    await page.waitForTimeout(780)
    await page.evaluate(() => window.qa.freeze(true))
    const bytes = await page.screenshot()
    await info.attach('chapter-' + index, { body: bytes, contentType: 'image/png' })
    const { data } = PNG.sync.read(bytes)
    const colors = new Set<number>()
    for (let i = 0; i < data.length; i += 148)
      colors.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4))
    expect(colors.size).toBeGreaterThan(40)
    await page.evaluate(() => {
      const { run: r } = window.qa
      r.stage = r.map.stops.length
      // Stand in front of the locked gate, outside the actual collider.
      Object.assign(r.player, { x: r.map.exit.x, z: r.map.exit.z + 1 })
      window.qa.freeze(false)
    })
    await expect(page.locator('#boss')).toBeVisible()
    await expect(play(page)).toBeVisible({ timeout: 25000 })
    await page.evaluate(() => {
      const r = window.qa.run
      r.boss!.hp = 0
    })
    await expect(page.locator('.results')).toBeVisible()
    if (index < chapters.length - 1) await button(page, 'next').click()
    else await button(page, 'home').click()
  }
  await button(page, 'chapters').click()
  await expect(button(page, 'level-9')).toBeEnabled()
  expect(errors).toEqual([])
})

test('Animated targets, boss warnings and reticle stay aligned in a compact viewport', async ({ page }) => {
  test.setTimeout(240000)
  const errors = await ready(page)
  await page.setViewportSize({ width: 800, height: 600 })
  await page.evaluate(() => window.qa.freeze(true))
  for (let index = 0; index < chapters.length; index++) {
    const hits = await page.evaluate((index) => {
      const { qa } = window
      qa.start(index)
      const { run: r, view: v } = qa
      const input = { forward: 0, side: 0, sprint: false, aim: false, fire: false }
      const results: boolean[] = []
      for (const boss of [false, true]) {
        r.enemies = []
        // The original boss sightline intersects the protected flag over Karaköy.
        // Aim down the other half of the street for a clear headshot.
        const e = r.spawn({ x: index === 0 && boss ? -0.62 : 0.62, z: -3.42 }, 1, true, 0, boss)
        if (boss) r.boss = e
        for (let j = 0; j < 16; j++) {
          r.update(1 / 90, input)
          v.infected.update(r, 1 / 90)
        }
        const h = e.head!
        r.yaw = Math.atan2(r.player.x - h.x, r.player.z - h.z)
        r.pitch = Math.atan2(h.y - r.eye, Math.hypot(h.x - r.player.x, h.z - r.player.z))
        if (r.fireBlocked) throw Error('Protected flag in test sightline for chapter ' + index)
        const previous = r.hits
        r.cooldown = 0
        r.shoot()
        results.push(r.hits === previous + 1 && r.critical)
        if (boss) e.wind = 0.95
      }
      return results
    }, index)
    expect(hits).toEqual([true, true])
    await expect(page.locator('#message.warning')).toBeVisible()
    await expect(page.locator('#boss b')).toHaveText(chapters[index].boss.toLocaleUpperCase('tr'))
    const bounds = await page.evaluate(() => {
      const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect()
      const c = rect('#cross')
      return [
        rect('#boss').bottom < rect('#message').top,
        Math.abs(c.x + c.width / 2 - 400) < 1,
        Math.abs(c.y + c.height / 2 - 300) < 1,
      ]
    })
    expect(bounds).toEqual([true, true, true])
  }
  expect(errors).toEqual([])
})

test('All weapon finishes keep the Blender hands and complete the reload cycle', async ({ page }) => {
  const errors = await ready(page)
  const checked = await page.evaluate(
    (counts) => {
      const { qa } = window
      qa.freeze(true)
      qa.start(0)
      const { run, view } = qa
      const results = []
      for (let id = 0; id < counts.weapons; id++)
        for (let skin = 0; skin < counts.skins; skin++) {
          run.profile.weapon = id
          run.profile.skin[id] = skin
          run.aim = 0
          const hand = id < 4 ? 'Support' : 'SupportLong'
          let travel = 0
          run.ammo[id] = skin % 2 === 0 ? 0 : 3
          run.cocked = false
          let drawn = 0
          for (const phase of [0, 0.21, 0.33, 0.44, 0.56, 0.65, 0.7, 0.8, 0.88, 0.94, 1]) {
            run.reload = (1 - phase) * run.gun.reload
            if (phase === 1) {
              run.ammo[id] = run.gun.mag
              run.cocked = id === 1
            }
            view.weapon.update(run, 1 / 60)
            view.hands.updateMatrixWorld(true)
            for (const name of ['Trigger_guard', hand + '_guard', 'frame', 'supportHand', 'triggerHand']) {
              const obj = view.hands.getObjectByName(name)
              if (!obj?.visible || !obj.matrixWorld.elements.every(Number.isFinite))
                throw Error('Invalid pose ' + name)
            }
            const model = view.hands.getObjectByName('frame')?.parent
            if (model?.userData.source !== counts.models[id]) throw Error('Unexpected model for slot ' + id)
            if (id === 3 && phase === 0) {
              const material = (part: string) =>
                (model!.getObjectByName(part) as Mesh).material as MeshStandardMaterial
              for (const part of ['FrontSight', 'RearHardware']) {
                const sight = material(part)
                if (sight === material('Slide') || sight.color.r > 0.12 || sight.envMapIntensity > 0.6)
                  throw Error('Eagle sights lost their dark finish on skin ' + skin)
              }
              if (
                model!.getObjectByName('RearHardware')?.parent?.name !== 'slide' ||
                model!.getObjectByName('FrontSight')?.parent?.name !== 'frame'
              )
                throw Error('Unexpected sight motion')
            }
            const group = view.hands.getObjectByName(id === 1 ? 'cylinder' : 'magazine')!
            const offset = Math.abs(id === 1 ? group.position.x : group.position.y)
            const part = view.hands.getObjectByName(
              id === 1 ? 'hammer' : id >= 4 ? 'chargingHandle' : 'slide'
            )!
            const stroke = id === 1 ? part.rotation.x : part.position.z
            if (phase === 0.7) drawn = stroke
            if (phase === 0.8 && (offset > 0.001 || stroke - drawn < (id === 1 ? 0.25 : 15)))
              throw Error('Missing charging stroke ' + id)
            if (phase >= 0.88 && Math.abs(stroke - (id === 1 ? 0.6 : 0)) > 0.001)
              throw Error('Action did not latch ' + id)
            if (id >= 4 && Math.abs(stroke - view.hands.getObjectByName('slide')!.position.z) > 0.01)
              throw Error('Detached handle')
            if (phase === 1 && offset > 1e-4) throw Error('Incomplete reseat')
            travel = Math.max(travel, offset)
          }
          if (travel > 0) results.push([id, skin])
        }
      return results
    },
    {
      weapons: weapons.length,
      skins: skins.length,
      models: [
        'pistol_sig_p226',
        'rev_colt_python_357',
        'pistol_glock_17',
        'pistol_desert_eagle_44',
        'rifle_m4a1_sopmod',
        'rifle_ak47_akm',
      ],
    }
  )
  expect(checked).toHaveLength(weapons.length * skins.length)
  expect(errors).toEqual([])
})

test('Rotating a locked rifle and sampling a finish leave the save intact', async ({ page }) => {
  const errors = await ready(page)
  await page.evaluate(() => {
    window.qa.config.reduced = true
  })
  await button(page, 'shop').click()
  await button(page, 'select-5').click()
  const inventory = () => page.evaluate(() => JSON.stringify(window.qa.config))
  const before = await inventory()
  const preview = page.locator('#preview')
  const capture = async () => {
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    )
    return await preview.screenshot()
  }
  const original = await capture()
  const area = (await preview.boundingBox())!
  const x = area.x + area.width / 2,
    y = area.y + area.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 25, y + 21, { steps: 5 })
  await page.mouse.up()
  const rotated = await capture()
  expect(rotated.equals(original)).toBeFalsy()
  await expect(button(page, 'skin-3')).toBeEnabled()
  await button(page, 'skin-3').click()
  await page.mouse.move(x, y)
  expect((await capture()).equals(rotated)).toBeFalsy()
  await page.mouse.dblclick(x, y)
  expect(await inventory()).toBe(before)
  await expect(button(page, 'buy')).toBeDisabled()
  expect(errors).toEqual([])
})

test('Pickup tags show only available health and points, then disappear', async ({ page }) => {
  const errors = await ready(page)
  await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.start(0)
    const r = qa.run
    r.enemies = []
    const t = r.map.caches[0]
    r.player.x = t.x
    r.player.z = t.z + 3.6
    r.yaw = 0
    r.pitch = -Math.atan2(1.27, 3.6)
    r.hp = 94
  })
  const kit = page.locator('.find.medical.detail:not([hidden])').filter({ hasText: 'İlk yardım' }).first()
  await expect(kit.locator('small')).toBeVisible()
  await expect(kit.locator('small')).toHaveText('+6 CAN · +35 P')
  await page.evaluate(() => {
    const r = window.qa.run
    const t = r.map.caches[0]
    r.profile.paid[r.spec.key + '/kit' + t.x + ',' + t.z] = 35
    r.hp = 100
  })
  await expect(kit.locator('small')).toHaveText('CAN TAM')
  await page.evaluate(() => window.qa.run.map.caches.splice(0, 1))
  await expect(kit).toHaveCount(0)
  expect(errors).toEqual([])
})
