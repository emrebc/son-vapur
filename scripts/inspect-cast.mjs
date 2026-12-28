// Portrait sheets use the actual animated rigs from Balat. Render each
// in a separate viewport so the camera, focal length and light stay fixed.
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'

const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : 'chromium',
})
const output = process.env.OUTPUT || 'artifacts/models'
try {
  await mkdir(output, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://127.0.0.1:' + (process.env.PORT || 5188) + '/?qa')
  await page.waitForFunction(() => window.qa)
  await page.evaluate(() => {
    qa.freeze(true)
    qa.config.quality = 2
    qa.config.volume = 0
    qa.start(3)
  })
  await page.waitForTimeout(1200)
  const sheets = await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').find((r) => r.name.includes('/three.js?'))?.name
    const T = await import(url)
    const { run: r, view: v } = qa
    r.enemies = []
    r.time = 6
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
    const actors = casts.map(([type, id]) => {
      const enemy = r.spawn({ x: 0, z: -1.12 }, type, true, 0)
      enemy.id = id
      enemy.yaw = 0.1
      enemy.walk = 0.3
      return enemy
    })
    for (let i = 0; i < 18; i++) v.infected.update(r, 1 / 60)
    const s = new T.Scene(),
      camera = new T.PerspectiveCamera(22.65, 1.2, 0.02, 10)
    camera.position.set(0, 0.008, 0.835)
    const w = 648,
      h = 540
    const engine = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    engine.setSize(3 * w, 3 * h)
    engine.toneMapping = T.ACESFilmicToneMapping
    engine.autoClear = false
    const key = new T.DirectionalLight(0xffe0bd, 3.65)
    key.position.set(2, 1.2, 1.5)
    const edge = new T.DirectionalLight(0x92cfff, 4.5)
    edge.position.set(-1.3, 0.4, -1.2)
    s.add(key, edge, new T.HemisphereLight(0xd9f0ff, 0xaa8899, 1.43))
    s.environment = v.scene.environment
    s.environmentIntensity = 0.37
    const shots = []
    for (let pose = 0; pose < 2; pose++) {
      engine.setScissorTest(false)
      engine.setClearColor(0x0a1013)
      engine.clear()
      engine.setScissorTest(true)
      for (let i = 0; i < 9; i++) {
        const actor = v.infected.actors.get(actors[i])
        if (!actor?.near) throw new Error('Expected a close-up for actor ' + i)
        for (const limb of actor.limbs) limb.shoulder.visible = false
        const root = actor.spine
        const x = (i % 3) * w,
          y = (2 - Math.floor(i / 3)) * h
        engine.setViewport(x, y, w, h)
        engine.setScissor(x + 2, y + 2, w - 4, h - 4)
        engine.setClearColor(0x1c292e)
        engine.clear()
        const group = new T.Group()
        group.add(root)
        root.rotation.set(0, 0, 0)
        root.position.copy(actor.head.position).multiplyScalar(-1)
        actor.head.rotation.set(0.017, 0, 0)
        actor.face.morphTargetInfluences[0] = pose ? 0.91 : 0.14
        actor.jaw.position.set(0, pose ? -0.012 : -0.002, pose ? -0.005 : -0.001)
        group.rotation.set(0.005, pose ? (i % 2 ? -0.78 : 0.78) : ((i % 3) - 1) * -0.12, 0)
        group.position.set(0, i === 2 ? -0.046 : -0.03, 0)
        s.add(group)
        engine.render(s, camera)
        s.remove(group)
      }
      shots.push(engine.domElement.toDataURL('image/jpeg', 0.96).split(',')[1])
    }
    engine.dispose()
    return shots
  })
  for (const [i, jpg] of sheets.entries())
    await writeFile(output + '/' + (i ? 'castangle' : 'cast') + '.jpg', Buffer.from(jpg, 'base64'))
  if (errors.length) throw Error(errors.join('\n'))
  console.log('Rendered two 1944 × 1620 portrait sheets')
} finally {
  await browser.close()
}
