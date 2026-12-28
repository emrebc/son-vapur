// Use the same controlled encounters on a reference and on a candidate server.
// Example: PORT=5188 OUTPUT=artifacts/after npm run inspect:impacts
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'

const folder = process.env.OUTPUT ?? 'artifacts/impacts'
const port = process.env.PORT ?? 5188
const quality = Number(process.env.QUALITY ?? 2)
const fps = 30
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : 'chromium',
})
try {
  await mkdir(folder, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /yüklenemedi/i.test(m.text())))
      errors.push(m.text().slice(0, 300))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto('http://127.0.0.1:' + port + '/?qa')
  await page.waitForFunction(() => window.qa)
  await page.evaluate(async (q) => {
    await document.fonts.ready
    qa.config.music = false
    qa.config.volume = 0
    qa.config.quality = q
    qa.config.weapon = 0
    qa.freeze(true)
  }, quality)
  const results = []
  for (const [scene, chapter, frames] of [
    ['street', 0, 45],
    ['infected', 3, 84],
    ['crowd', 8, 72],
  ]) {
    await page.evaluate((i) => qa.start(i), chapter)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(750)
    await page.evaluate((name) => {
      const { run: r, view: v } = qa
      r.enemies = []
      r.waves = []
      r.time = 6.6
      if (name === 'street') {
        r.yaw = -1.1
        r.pitch = -0.035
      } else if (name === 'infected') {
        r.spawn({ x: 0.05, z: -3.8 }, 0, true, 0)
        r.pitch = -0.14
      } else {
        for (let row = 0; row < 3; row++)
          for (let col = 0; col < 3; col++) {
            r.spawn({ x: (col - 1) * 0.8, z: -6.6 - row * 1.05 }, (row + col) % 4, true, 0)
          }
        r.pitch = -0.12
      }
      const original = r.impact
      window.contacts = []
      r.impact = (...args) => {
        window.contacts.push(args)
        original(...args)
      }
      for (let i = 0; i < 14; i++) v.infected.update(r, 1 / 60)
      v.update(0)
    }, scene)
    const track = []
    for (let i = 0; i < frames; i++) {
      const { jpg, ...state } = await page.evaluate(
        ([name, i, fps]) => {
          const { run: r, view: v } = qa
          const input = { forward: 0, side: 0, sprint: false, fire: false, aim: false }
          if (name === 'infected' && i === 32) {
            const h = r.enemies[0].head
            r.pitch = Math.atan2(h.y - r.eye, Math.hypot(h.x - r.player.x, h.z - r.player.z))
            r.yaw = Math.atan2(r.player.x - h.x, r.player.z - h.z)
          }
          if (
            (name === 'infected' && (i === 16 || i === 32)) ||
            (name === 'street' && (i === 10 || i === 27))
          )
            r.shoot()
          for (let sub = 0; sub < 3; sub++) r.update(1 / (3 * fps), input)
          v.update(1 / fps)
          const renderer = v.display.renderer
          const xs = r.enemies.map((e) => e.x)
          return {
            frame: i,
            time: (i + 1) / fps,
            span: xs.length ? Math.max(...xs) - Math.min(...xs) : undefined,
            hp: r.hp,
            x: r.enemies[0]?.head?.x,
            y: r.enemies[0]?.head?.y,
            z: r.enemies[0]?.head?.z,
            hits: r.hits,
            kills: r.kills,
            shots: r.shots,
            critical: r.critical,
            calls: renderer.info.render.calls,
            jpg: renderer.domElement.toDataURL('image/jpeg', 0.95).split(',')[1],
          }
        },
        [scene, i, fps]
      )
      track.push(state)
      await writeFile(
        folder + '/' + scene + '-' + String(i).padStart(3, '0') + '.jpg',
        Buffer.from(jpg, 'base64')
      )
    }
    const contacts = await page.evaluate(() => window.contacts)
    results.push({ scene, contacts, track })
    console.log(scene, contacts, track.at(-1))
  }
  await writeFile(folder + '/report.json', JSON.stringify({ quality, fps, results, errors }, null, 2) + '\n')
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
