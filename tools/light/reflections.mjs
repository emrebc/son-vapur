// Capture three reflection environments per chapter from the running scene.
// The atlases contain radiance, not tonemapped screenshots or UI.
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import sharp from '../sky/node_modules/sharp/lib/index.js'
const dir = process.argv[2] ?? 'artifacts/afterlight/probes'
await mkdir(dir, { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 720, height: 405 } })
  p.on('pageerror', (e) => console.error(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 240))
  })
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 5188) + '/?qa&captureReflections')
  await p.waitForFunction(() => !!window.qa)
  await p.evaluate(() => {
    qa.freeze(true)
    Object.assign(qa.config, { quality: 2, volume: 0, reduced: true, music: false })
  })
  for (const i of [4, 5, 6, 0, 1, 2, 3, 7, 8, 9]) {
    const key = await p.evaluate((i) => {
      qa.start(i)
      qa.run.time = 12
      qa.run.flash = false
      qa.run.enemies = []
      qa.run.waves = []
      return qa.run.spec.key
    }, i)
    await p.waitForFunction(() => qa.view.world.indirect.ready, null, { timeout: 16000 })
    await p.waitForLoadState('networkidle', { timeout: 5200 }).catch(() => {})
    const src = await p.evaluate(() => {
      const v = qa.view,
        r = qa.run,
        renderer = v.display.renderer
      const camera = v.camera.clone(false)
      const n = 192,
        w = 512,
        h = 256
      const target = v.film.main.clone()
      target.samples = 0
      target.setSize(n, n)
      camera.fov = 90
      camera.aspect = 1
      camera.updateProjectionMatrix()
      const faces = [
        [0, 0, 0],
        [0, -Math.PI / 2, 0],
        [0, Math.PI, 0],
        [0, Math.PI / 2, 0],
        [Math.PI / 2, 0, 0],
        [-Math.PI / 2, 0, 0],
      ]
      const out = new Uint8Array(w * h * 3 * 3)
      const colors = Array.from({ length: 6 }, () => new Uint16Array(n * n * 4))
      const floats = colors.map((c) => new Float16Array(c.buffer))
      for (const [a, pt] of [r.map.route[1], r.map.stops[0], r.map.arena].entries()) {
        Object.assign(r.player, pt)
        v.update(0)
        v.exit.visible = false
        if (v.world.mirror) v.world.mirror.visible = false
        // Do not feed last bake's local specular term back into this one.
        const uniform = v.world.indirect.u.svLocalMix
        if (uniform) uniform.value = 0
        camera.position.set(pt.x, 1.55, pt.z)
        for (let f = 0; f < 6; f++) {
          camera.rotation.set(...faces[f], 'YXZ')
          renderer.setRenderTarget(target)
          renderer.clear()
          renderer.render(v.scene, camera)
          renderer.readRenderTargetPixels(target, 0, 0, n, n, colors[f])
        }
        renderer.setRenderTarget(null)
        for (let j = 0; j < h; j++) {
          const pitch = (0.5 - (j + 0.5) / h) * Math.PI
          for (let i = 0; i < w; i++) {
            const yaw = ((i + 0.5) / w - 0.5) * 2 * Math.PI
            const x = Math.cos(pitch) * Math.sin(yaw),
              y = Math.sin(pitch),
              z = -Math.cos(pitch) * Math.cos(yaw)
            const s = Math.max(Math.abs(x), Math.abs(y), Math.abs(z))
            const f =
              Math.abs(y) === s ? (y > 0 ? 4 : 5) : Math.abs(x) === s ? (x > 0 ? 1 : 3) : z < 0 ? 0 : 2
            const u = [x, z, -x, -z, x, x][f] / s,
              v = [y, y, y, y, z, -z][f] / s
            const uv =
              Math.min(n - 1, Math.floor(((u + 1) * n) / 2)) +
              n * Math.min(n - 1, Math.floor(((v + 1) * n) / 2))
            for (let c = 0; c < 3; c++)
              out[3 * ((a * h + j) * w + i) + c] = Math.round(
                Math.min(255, Math.log2(1 + Math.max(0, floats[f][4 * uv + c]) * 32) * 31.875)
              )
          }
        }
      }
      target.dispose()
      const gl = renderer.getContext().getError()
      if (gl) throw Error('GL ' + gl)
      return btoa(
        Array.from({ length: Math.ceil(out.length / 8192) }, (_, i) =>
          String.fromCharCode(...out.subarray(i * 8192, (i + 1) * 8192))
        ).join('')
      )
    })
    const res = await sharp(Buffer.from(src, 'base64'), { raw: { width: 512, height: 768, channels: 3 } })
      .webp({ quality: 90 })
      .toFile(dir + '/' + key + '.webp')
    console.log(key, res.size)
  }
} finally {
  await b.close()
}
