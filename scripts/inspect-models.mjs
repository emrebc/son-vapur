// Capture live meshes on identical camera marks. For comparisons set OUTPUT
// and PORT to the reference/dev directories and ports, one at a time.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const port = Number(process.env.PORT || 5188)
const folder = process.env.OUTPUT || 'artifacts/models'
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : 'chromium',
})
const failures = [],
  captures = []
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
  await mkdir(folder, { recursive: true })
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.status() + ' ' + r.url())
  })
  page.on('console', (e) => {
    if (e.type() === 'error' || e.type() === 'warning') failures.push(e.text().slice(0, 540))
  })
  await page.goto('http://127.0.0.1:' + port + '/?qa')
  await page.waitForFunction(() => window.qa)
  await page.evaluate(async () => {
    await document.fonts.ready
    qa.freeze(true)
    qa.config.quality = 2
    qa.config.volume = 0
  })
  const capture = async (name) => {
    await page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    })
    const result = await page.evaluate(() => {
      const v = qa.view
      let triangles = 0,
        meshes = 0,
        broken = 0
      for (const scene of [v.hands, v.scene]) {
        scene?.traverseVisible((obj) => {
          if (!obj.isMesh) return
          meshes++
          const g = obj.geometry
          const count = g.index?.count ?? g.attributes.position?.count
          if (!Number.isFinite(count) || obj.matrixWorld.elements.some((x) => !Number.isFinite(x))) broken++
          triangles += (count / 3) * (obj.count || 1)
        })
      }
      return { triangles, meshes, broken, rendered: window.__THREE_GAME_DIAGNOSTICS__.renderer }
    })
    if (result.broken || !result.triangles) failures.push(name + ' invalid geometry')
    captures.push({ name, ...result })
    await page.screenshot({ path: folder + '/' + name + '.jpg', quality: 96 })
  }
  for (const index of [1, 0, 2, 3, 4]) {
    await page.evaluate((i) => {
      qa.config.weapon = i === 1 ? 0 : i === 0 ? 2 : i === 2 ? 3 : 4
      qa.start([0, 3, 4, 6, 8][i])
      qa.run.time = 6.6
      qa.run.enemies = []
    }, index)
    await page.waitForTimeout(1700)
    if (index === 1) {
      for (let weapon = 0; weapon < 6; weapon++) {
        for (const mode of ['hip', 'focus', 'reload']) {
          await page.evaluate(
            ([weapon, mode]) => {
              const { run: r, view: v } = qa
              r.profile.weapon = weapon
              r.aim = +(mode === 'focus')
              r.reload = mode === 'reload' ? r.gun.reload * 0.59 : 0
              for (let i = 0; i < 24; i++) v.weapon.update(r, 1 / 60)
            },
            [weapon, mode]
          )
          await capture('gun-' + weapon + '-' + mode)
        }
      }
      // Snapshot the grip, the lowered magazine and its return. Capturing only
      // the midpoint would miss the contact between the palm and magazine.
      for (const id of [4, 5]) {
        for (const phase of [0.2, 0.34, 0.59, 0.78]) {
          await page.evaluate(
            ([id, fraction]) => {
              const { run: r, view: v } = qa
              r.profile.weapon = id
              r.reload = r.gun.reload * (1 - fraction)
              r.aim = 0
              for (let i = 0; i < 24; i++) v.weapon.update(r, 1 / 60)
            },
            [id, phase]
          )
          await capture('transfer-' + id + '-' + Math.round(phase * 100))
        }
      }
    }
    const marks = [
      ['face', -0.14, -0.97, 0.15, false],
      ['profile', -0.13, -0.92, 1.04, false],
      ['boss', -0.23, -2.4, 0.19, true],
    ]
    // The actor's appearance is chosen by type, chapter and spawn ordinal.
    // In Balat these nine type / ordinal pairs cover every common profile.
    if (index === 1) {
      const casts = [
        [0, 9],
        [1, 6],
        [2, 3],
        [0, 0],
        [1, 0],
        [1, 3],
        [0, 6],
        [2, 0],
        [0, 3],
      ]
      for (const [style, [type, id]] of casts.entries())
        marks.push(['cast-' + style, -0.14, -0.94, 0.38, false, type, id])
    }
    for (const [mode, x, z, angle, boss, type = index % 4, id = index === 4 && !boss ? 3 : 6] of marks) {
      await page.evaluate(
        ({ x, z, angle, boss, type, id }) => {
          const { run: r, view: v } = qa
          r.enemies = []
          r.reload = 0
          r.aim = 1
          r.pitch = 0
          r.profile.weapon = 0
          const e = r.spawn({ x, z }, type, true, 0, boss)
          e.yaw = angle
          e.id = id
          e.walk = 0.32
          for (let j = 0; j < 24; j++) {
            v.infected.update(r, 1 / 60)
            v.weapon.update(r, 1 / 60)
          }
          const h = e.head
          if (h) r.pitch = Math.atan2(h.y - r.eye, Math.hypot(h.x, h.z)) - 0.085
        },
        { x, z, angle, boss, type, id }
      )
      await capture(mode.startsWith('cast-') ? mode : mode + '-' + index)
    }
    console.log('Finished chapter', index + 1, 'captures', captures.length)
  }
  await writeFile(
    folder + '/report.json',
    JSON.stringify({ browser: browser.version(), captures, failures }, null, 2) + '\n'
  )
  if (failures.length) throw Error([...new Set(failures)].join('\n'))
} finally {
  await browser.close()
}
