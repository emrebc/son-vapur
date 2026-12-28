// Deterministic QA reel. Run once per build, use the same timing and lens for both.
// Each model is driven by its in-game pose code. Only the presentation is staged.
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : 'chromium',
})
const out = process.env.OUTPUT || 'artifacts/strikes'
try {
  await mkdir(out, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 960, height: 480 } })
  const issues = []
  page.on('pageerror', (e) => issues.push(e.message))
  await page.goto('http://127.0.0.1:' + (process.env.PORT || 5188) + '/?qa')
  await page.waitForFunction(() => !!window.qa)
  await page.evaluate(() => {
    qa.freeze(true)
    qa.config.volume = 0
    qa.config.quality = 1
    qa.start(3)
  })
  await page.waitForTimeout(1350)
  await page.evaluate(async (label) => {
    const url = performance.getEntriesByType('resource').find((r) => r.name.includes('/three.js?')).name
    const T = await import(url)
    const { view: v, run: r } = qa
    v.update = () => {}
    r.enemies = []
    r.waves = []
    r.time = 8
    const enemies = [0, 1, 2].map((i) => {
      const e = r.spawn({ x: 0, z: -2.3 }, i, true, 0)
      e.id = i + 2
      e.yaw = 0
      return e
    })
    v.infected.update(r, 0)
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(26, 2, 0.02, 23)
    camera.position.set(0, 1.39, 4.55)
    camera.lookAt(0, 1.07, -1.12)
    const engine = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    engine.setSize(960, 480)
    engine.toneMapping = T.ACESFilmicToneMapping
    engine.shadowMap.enabled = true
    engine.shadowMap.type = T.PCFShadowMap
    const canvas = document.createElement('canvas')
    canvas.width = 960
    canvas.height = 480
    const ctx = canvas.getContext('2d')
    scene.background = new T.Color(0x16232b)
    scene.fog = new T.Fog(0x16232b, 6.5, 13)
    const key = new T.DirectionalLight(0xffe0bd, 3.65)
    key.position.set(2, 3, 2)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.normalBias = 0.011
    const rim = new T.DirectionalLight(0x92cfff, 4.5)
    rim.position.set(-2, 2, -4)
    scene.add(key, rim, new T.HemisphereLight(0xd9f0ff, 0xa98184, 1.36))
    const floor = new T.Mesh(
      new T.PlaneGeometry(32, 32),
      new T.MeshStandardMaterial({ color: 0x283138, roughness: 0.92 })
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.012
    floor.receiveShadow = true
    const grid = new T.GridHelper(16, 32, 0x465964, 0x37444b)
    grid.position.y = -0.009
    scene.add(floor, grid)
    for (const [i, e] of enemies.entries()) {
      const actor = v.infected.actors.get(e)
      const group = new T.Group()
      group.add(actor.root)
      group.position.x = (i - 1) * 1.56
      scene.add(group)
    }
    window.capture = (frame) => {
      const dt = 1 / 24
      r.time = 8 + frame * dt
      const t = (frame - (frame < 70 ? 43 : 86)) * dt
      for (const e of enemies) {
        e.z = -2.3 + 1.18 * Math.min(1, frame / 34)
        e.yaw = frame < 57 ? 0.32 : -0.48
        e.strike = t < 0 && t >= -0.36 ? -t : 0
        e.attack = t >= 0 ? Math.max(0, 1.34 - t) : 0
      }
      v.infected.update(r, dt)
      engine.render(scene, camera)
      ctx.drawImage(engine.domElement, 0, 0)
      ctx.fillStyle = '#0b151dec'
      ctx.fillRect(0, 0, 960, 35)
      ctx.fillStyle = label === 'ÖNCE' ? '#c6c3bc' : '#67ebc2'
      ctx.textAlign = 'left'
      ctx.font = 'bold 16px Arial'
      ctx.fillText(label, 18, 24)
      ctx.textAlign = 'center'
      ctx.font = 'bold 13px Arial'
      ctx.fillStyle = '#e5ebee'
      for (const [i, name] of ['NORMAL', 'KOŞUCU', 'AĞIR'].entries()) ctx.fillText(name, 174 + i * 306, 23)
      ctx.textAlign = 'right'
      ctx.fillStyle = t === 0 ? '#ff784a' : '#ccd4da'
      ctx.fillText(t === 0 ? 'TEMAS' : Math.abs(t) < 0.56 ? Math.round(t * 1000) + ' ms' : '', 940, 23)
      return canvas.toDataURL('image/jpeg', 0.95).split(',')[1]
    }
  }, process.env.LABEL || 'YENİ')
  for (let i = 0; i < 110; i += 5) {
    const batch = await page.evaluate((i) => Array.from({ length: 5 }, (_, k) => window.capture(i + k)), i)
    for (const [j, b] of batch.entries())
      await writeFile(out + '/' + String(i + j).padStart(3, '0') + '.jpg', Buffer.from(b, 'base64'))
  }
  if (issues.length) throw Error(issues.join('\n'))
} finally {
  await browser.close()
}
