import { expect, test } from '@playwright/test'
import { MeshStandardMaterial } from 'three'
import { Wardrobe } from '../src/wardrobe'

function measurements(style: number, density: number) {
  const outfit = new Wardrobe(style, Math.max(-1, style - 9), density)
  const parts = [outfit.torso()]
  for (const side of [-1, 1]) {
    const { upper, lower } = outfit.arm(side)
    const { thigh, calf, foot } = outfit.leg(side)
    parts.push(upper, lower, thigh, calf, foot)
  }
  const material = new MeshStandardMaterial()
  const result = parts.map((part, i) => {
    const g = part.mesh('test', material).geometry
    const label = 'outfit ' + style + ', part ' + i + ', density ' + density
    const count = g.attributes.position.count
    const valid = Object.values(g.attributes).every(
      (a) => a.count === count && a.array.every(Number.isFinite)
    )
    expect(valid && g.index!.array.every((n) => n < count), label).toBe(true)
    g.computeBoundingBox()
    const box = g.boundingBox!
    g.dispose()
    return { box, triangles: g.index!.count / 3 }
  })
  material.dispose()
  return result
}

test('All nine infected outfits and five boss outfits gain detail without shifting their silhouette', () => {
  for (let style = 0; style < 14; style++) {
    const base = measurements(style, 0)
    let previous = base
    for (const density of [0.52, 0.76, 1]) {
      const next = measurements(style, density)
      next.forEach(({ box, triangles }, i) => {
        const label = 'outfit ' + style + ', part ' + i + ', density ' + density
        expect(triangles, label).toBeGreaterThan(previous[i].triangles)
        for (const bound of ['min', 'max'] as const) {
          expect(box[bound].distanceTo(base[i].box[bound]), label).toBeLessThan(0.025)
        }
      })
      previous = next
    }
  }
})
