// Synthetic crowd and shooting load. It is separate from campaign tests,
// which require natural spawns, economy and progression.
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'

const port = process.env.PORT ?? 5188
const b = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : 'chromium',
})
const errors = [],
  measures = []
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 400))
  })
  await p.goto('http://127.0.0.1:' + port + '/?qa')
  await p.waitForFunction(() => window.qa)
  await p.evaluate(() => document.fonts.ready)
  await p.locator('[data-act="chapters"]').click()
  for (const [i, q] of [
    [0, 2],
    [1, 2],
    [2, 2],
    [3, 2],
    [4, 2],
    [5, 2],
    [6, 2],
    [7, 2],
    [8, 2],
    [9, 2],
    [0, 1],
    [0, 0],
  ]) {
    await p.evaluate(
      ([i, q]) => {
        qa.freeze(true)
        qa.config.quality = q
        qa.start(i)
        window.dispatchEvent(new Event('resize'))
      },
      [i, q]
    )
    await p.waitForTimeout(1700)
    const result = await p.evaluate(async () => {
      const r = qa.run,
        a = r.map.arena
      r.player = { x: a.x, z: a.z + 6 }
      r.enemies = [r.boss, ...r.escorts]
      // Simulate a large second wave reaching the prepared gate squad.
      for (let i = 0; i < 12; i++) {
        r.spawn(
          { x: a.x + ((i % 4) - 1.5) * 1.63, z: a.z + 2.1 - Math.floor(i / 4) * 1.75 },
          i % 4,
          true,
          0.22
        )
      }
      r.profile.weapon = 4
      qa.freeze(false)
      const t = [],
        calls = [],
        tri = []
      for (let i = 0; i < 92; i++) {
        const now = await new Promise(requestAnimationFrame)
        if (i < 15) continue
        t.push(now)
        const m = window.__THREE_GAME_DIAGNOSTICS__.renderer
        calls.push(m.calls)
        tri.push(m.triangles)
        r.yaw = 0.11 * Math.sin(r.time * 2.2)
        if (i % 9 === 1) r.shoot()
      }
      qa.freeze(true)
      const steps = t
        .slice(1)
        .map((x, i) => x - t[i])
        .sort((a, b) => a - b)
      return {
        q: r.profile.quality,
        index: r.index,
        shots: r.shots,
        hits: r.hits,
        hp: r.hp,
        peakTriangles: Math.max(...tri),
        peakDrawCalls: Math.max(...calls),
        frames: t.length,
        fps: Math.round((1000 * (t.length - 1)) / (t.at(-1) - t[0])),
        p95: +steps[Math.floor(steps.length * 0.95)].toFixed(1),
      }
    })
    console.log(result)
    measures.push(result)
  }
  await mkdir('artifacts', { recursive: true })
  await writeFile(
    'artifacts/stress.json',
    JSON.stringify({ browser: b.version(), measures, errors }, null, 2) + '\n'
  )
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await b.close()
}
