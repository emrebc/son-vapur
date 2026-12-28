import { expect, test } from '@playwright/test'
import { wallMesh } from '../src/wallMesh'
import { Vector3 } from 'three'

test('Wall slabs round the corners, keep a sealed back and stay in the original collision envelope', () => {
  for (const narrow of [false, true]) {
    let last = 12
    for (const quality of [0, 1, 2]) {
      const g = wallMesh(quality, narrow)
      const idx = g.index!,
        p = g.attributes.position
      expect(idx.count / 3).toBeGreaterThan(last)
      last = idx.count / 3
      const a = new Vector3(),
        b = new Vector3(),
        c = new Vector3()
      let back = 0,
        min = 1,
        max = -1
      for (let i = 0; i < idx.count; i += 3) {
        a.fromBufferAttribute(p, idx.getX(i))
        b.fromBufferAttribute(p, idx.getX(i + 1))
        c.fromBufferAttribute(p, idx.getX(i + 2))
        const normal = b.sub(a).cross(c.sub(a))
        if (!(normal.lengthSq() > 1e-16) || normal.dot(a) <= 0)
          throw new Error('Inverted or collapsed wall triangle')
        if (a.z === -0.5 && normal.z < 0) back++
        if (a.z > 0) {
          min = Math.min(min, a.z)
          max = Math.max(max, a.z)
        }
      }
      expect(back).toBe(2)
      expect(max - min).toBeGreaterThan(0.03)
      g.computeBoundingBox()
      const box = g.boundingBox!
      expect(box.min.toArray()).toEqual([-0.5, -0.5, -0.5])
      expect(box.max.z).toBeLessThanOrEqual(0.5)
      expect(box.max.z).toBeGreaterThan(0.49)
      g.dispose()
    }
  }
})
