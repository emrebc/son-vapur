import { init, NavMeshQuery } from 'recast-navigation'
import { generateSoloNavMesh } from 'recast-navigation/generators'
import fs from 'node:fs'
await init()
const maps = JSON.parse(fs.readFileSync('artifacts/ikinci-tur/map.json'))
for (const m of maps) {
  const p = [],
    t = []
  function quad(x, z, w, d, y) {
    const n = p.length / 3
    p.push(x - w, y, z - d, x - w, y, z + d, x + w, y, z + d, x + w, y, z - d)
    t.push(n, n + 1, n + 2, n + 2, n + 3, n)
  }
  for (const c of m.cells) quad(c.x, c.z, m.side / 2, m.side / 2, 0)
  for (const b of m.blocks) quad(b.x, b.z, b.w / 2, b.d / 2, 1.5)
  const result = generateSoloNavMesh(new Float32Array(p), new Uint32Array(t), {
    cs: 0.18,
    ch: 0.1,
    walkableRadius: 2,
    walkableHeight: 18,
    walkableClimb: 2,
    maxSimplificationError: 0.8,
  })
  if (!result.success) throw Error(m.spec.key + ' navmesh failed')
  const q = new NavMeshQuery(result.navMesh, { maxNodes: 8192 })
  let from = { x: 0, z: 0, y: 0 },
    total = 0
  for (const dest of [
    m.caches[0],
    m.stops[0],
    m.caches[1],
    m.stops[1],
    m.caches[2],
    m.arena,
    { ...m.exit, z: m.exit.z + 1 },
  ]) {
    const res = q.computePath(from, { ...dest, y: 0 })
    const end = res.path?.at(-1)
    if (!res.success || !end || Math.hypot(end.x - dest.x, end.z - dest.z) > 0.6)
      throw Error(JSON.stringify({ key: m.spec.key, dest, end }))
    for (const point of res.path) {
      total += Math.hypot(from.x - point.x, from.z - point.z)
      from = point
    }
  }
  console.log(m.spec.key, 7, Math.round(total))
  q.destroy()
  result.navMesh.destroy()
}
