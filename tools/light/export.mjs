// Export proxy surfaces from the very same instanced geometry and light list
// as the playable scene. Run against a local development server with ?qa.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
const dir = process.argv[2] ?? 'artifacts/afterlight/export'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 940, height: 530 } })
  p.on('pageerror', (err) => console.error(err))
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text().slice(0, 350))
  })
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 5188) + '/?qa')
  await p.waitForFunction(() => !!window.qa)
  await p.evaluate(() => {
    qa.freeze(true)
    Object.assign(qa.config, { quality: 2, reduced: true, volume: 0, music: false, weapon: 3 })
  })
  for (let i = 0; i < 10; i++) {
    const [key, input, n] = await p.evaluate((index) => {
      qa.start(index)
      const { map, spec, theme } = qa.run
      const world = qa.view.world,
        scene = world.kit.scene
      const cells = Array.from(map.cells.values(), ({ x, z }) => [x, z])
      const boxes = []
      scene.updateMatrixWorld(true)
      const c = scene.background.clone()
      scene.traverse((m) => {
        if (
          !m.isInstancedMesh ||
          !m.material.isMeshStandardMaterial ||
          m.material.transparent ||
          !m.instanceColor ||
          !m.geometry.attributes.position.count
        )
          return
        m.geometry.computeBoundingBox()
        const box = m.geometry.boundingBox.clone(),
          matrix = m.matrix.clone()
        for (let j = 0; j < m.count; j++) {
          m.getMatrixAt(j, matrix)
          box.copy(m.geometry.boundingBox).applyMatrix4(matrix.premultiply(m.matrixWorld))
          const { min: a, max: b } = box
          const w = b.x - a.x,
            h = b.y - a.y,
            d = b.z - a.z
          if (
            b.y <= 0.05 ||
            a.y > 21 ||
            Math.min(w, d, h) < 0.04 ||
            w * d * h < 0.11 ||
            Math.max(w, d) > 30 ||
            w * d > 190
          )
            continue
          if (
            w > 4 &&
            d > 4 &&
            h > 1 &&
            w < 9 &&
            d < 9 &&
            Math.abs(w - d) < 0.001 &&
            m.geometry.type !== 'BoxGeometry'
          )
            continue
          m.getColorAt(j, c)
          const scale = m.material.metalness > 0.5 ? 0.34 : 0.72
          boxes.push([
            ...a.toArray(),
            ...b.toArray(),
            ...c.multiply(m.material.color).multiplyScalar(scale).toArray(),
          ])
        }
      })
      const lamps = world.kit.lamps.map(({ p, color, power, range }) => [
        ...p.toArray(),
        ...c.setHex(color).multiplyScalar(power).toArray(),
        range,
      ])
      const sun = world.sun
      const lines = [
        [map.side, theme, cells.length, boxes.length, lamps.length],
        [
          ...world.lightDirection.clone().normalize().toArray(),
          ...sun.color.clone().multiplyScalar(sun.intensity).toArray(),
        ],
        ...cells,
        ...boxes,
        ...lamps,
      ]
      return [
        spec.key,
        lines.map((row) => row.map((x) => Number(x.toFixed(5))).join(' ')).join('\n'),
        [cells.length, boxes.length, lamps.length],
      ]
    }, i)
    await writeFile(dir + '/' + key + '.txt', input)
    console.log(key, n)
  }
} finally {
  await browser.close()
}
