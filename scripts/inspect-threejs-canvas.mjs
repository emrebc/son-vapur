// Run while the development build is serving on localhost.
// QA hooks are deliberately compiled out of production.
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
const port = process.env.PORT ?? 5188
const quality = Number(process.env.QUALITY ?? 2)
const name = [
  'karakoy',
  'galata',
  'kopru',
  'balat',
  'hastane',
  'metro',
  'sarnic',
  'tersane',
  'iskele',
  'vapur',
]
const width = Number(process.env.WIDTH ?? 1280),
  height = Number(process.env.HEIGHT ?? 720)
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : 'chromium',
})
const errors = []
const frames = []
const folder = 'artifacts/quality-' + quality
await mkdir(folder, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 250))
  })
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url())
  })
  await page.goto(`http://127.0.0.1:${port}/?qa`)
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(async (quality) => {
    await document.fonts.ready
    window.qa.config.quality = quality
    window.qa.freeze(true)
  }, quality)
  const snap = async (filename) => page.screenshot({ path: folder + '/' + filename + '.jpg', quality: 94 })
  await snap('menu')
  for (let i = 0; i < name.length; i++) {
    await page.evaluate((i) => window.qa.start(i), i)
    await page.waitForTimeout(1700)
    await page.evaluate(() => {
      window.qa.run.time = 8
    })
    await snap(name[i])
    const metrics = await page.evaluate(async () => {
      const timestamps = []
      for (let j = 0; j < 72; j++) timestamps.push(await new Promise(requestAnimationFrame))
      const steps = timestamps
        .slice(1)
        .map((t, i) => t - timestamps[i])
        .sort((a, b) => a - b)
      const { renderer } = window.__THREE_GAME_DIAGNOSTICS__
      const { triangles, calls, textures, geometries } = renderer
      return {
        triangles,
        calls,
        textures,
        geometries,
        fps: +(71000 / (timestamps.at(-1) - timestamps[0])).toFixed(1),
        p95ms: +steps[67].toFixed(2),
      }
    })
    frames.push({ chapter: name[i], ...metrics })
    console.log(name[i], metrics)
    await page.evaluate(() => {
      const { run: r } = window.qa
      r.player = { ...r.map.arena }
      r.pitch = 0.06
    })
    await page.waitForTimeout(210)
    await snap(name[i] + '-exit')
  }
  const result = { browser: browser.version(), width, height, quality, frames, errors }
  await writeFile(folder + '/report.json', JSON.stringify(result, null, 2) + '\n')
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
