import { createServer } from 'vite'
import fs from 'node:fs'
const v = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
})
try {
  const { District } = await v.ssrLoadModule('/src/map.ts'),
    { chapters } = await v.ssrLoadModule('/src/campaign.ts'),
    { trades } = await v.ssrLoadModule('/src/streets.ts')
  const data = chapters.map((spec, i) => {
    const m = new District(i),
      s = m.side
    const shops = m.index < 2 ? trades(m, 10) : []
    const links = spec.loops.map((b) =>
      [b[0], b.at(-1)].every(([x, z]) => m.route.includes(m.at(x * s, z * s)))
    )
    const [a, b] = m.stops,
      [u, v, w] = m.caches
    if (!links.every(Boolean)) throw Error('Disconnected bypass in ' + spec.key)
    console.log(spec.key, 'connected branches', links.length, 'facade choices', shops.length)
    const plans = [
      [a, b, m.arena],
      [u, a, v, b, w, m.arena],
    ].map((way) => {
      const result = [m.route[0]]
      for (const p of way) result.push(...m.path(result.at(-1), p))
      return result
    })
    return { ...m, spec, plans, cells: [...m.cells.values()] }
  })
  fs.mkdirSync('artifacts/ikinci-tur', { recursive: true })
  fs.writeFileSync('artifacts/ikinci-tur/map.json', JSON.stringify(data))
} finally {
  await v.close()
}
