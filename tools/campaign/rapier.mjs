import R from '@dimforge/rapier3d-compat'
import fs from 'node:fs'
await R.init()
for (const map of JSON.parse(fs.readFileSync('artifacts/ikinci-tur/map.json'))) {
  const world = new R.World({ x: 0, y: 0, z: 0 })
  for (const b of map.blocks)
    world.createCollider(R.ColliderDesc.cuboid(b.w / 2, 1.5, b.d / 2).setTranslation(b.x, 1.5, b.z))
  world.step()
  const body = new R.Capsule(0.53, 0.34)
  let n = 0
  for (const path of map.plans) {
    let a = path[0]
    for (const b of [...path, { ...map.exit, z: map.exit.z + 1 }]) {
      const steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.1)
      for (let j = 0; j < steps; j++) {
        const x = a.x + ((b.x - a.x) * j) / steps,
          z = a.z + ((b.z - a.z) * j) / steps
        const c = world.intersectionWithShape({ x, y: 0.87, z }, { x: 0, y: 0, z: 0, w: 1 }, body)
        if (c) throw Error(JSON.stringify({ name: map.spec.key, x, z, collision: c.translation() }))
        n++
      }
      a = b
    }
  }
  console.log(map.spec.key, n)
  world.free()
}
