import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Mesh } from 'three'
import { auricle, relief } from '../src/faceSculpt'

test('Both ear resolutions and the sampled facial relief are complete', () => {
  const near = auricle(false),
    far = auricle(true)
  expect(near.indices.length).toBeGreaterThan(far.indices.length)
  for (const { points, indices } of [near, far]) {
    expect(points.length % 4).toBe(0)
    expect(indices.length % 3).toBe(0)
    expect(indices.length).toBeGreaterThan(0)
    expect(indices.every((i) => 4 * i + 3 < points.length)).toBe(true)
    expect(points.every(Number.isFinite)).toBe(true)
  }
  const offsets = Array.from({ length: 41 }, (_, i) => relief(0.001 * (i - 20), 0))
  expect(offsets.every(Number.isFinite)).toBe(true)
  expect(new Set(offsets).size).toBeGreaterThan(2)
})

for (const [name, required] of [
  [
    'gloves',
    ['Trigger', 'Support', 'SupportLong'].flatMap((p) =>
      ['fabric', 'grain', 'guard'].map((s) => p + '_' + s)
    ),
  ],
  [
    'armory',
    [
      'Cap',
      'Spur',
      'Crown',
      'Post',
      'Window',
      'Dial',
      'Bridge',
      'Collar',
      'Heel',
      'Vane',
      'Vernier',
      'Bracket',
      'Bastion',
      'BastionSlide',
      'Ferry',
      'FerrySlide',
      'Beacon',
      'Arc',
      'Oriole',
      'Slate',
      'SlateGrip',
      'Talon',
      'Plume',
    ],
  ],
] as const) {
  test('Three.js loads every required Blender part in ' + name, async () => {
    const bytes = readFileSync('public/models/' + name + '.glb')
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
    for (const key of required) expect(scene.getObjectByName(key), key).toBeDefined()
    let count = 0
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return
      count++
      const g = o.geometry
      const p = g.getAttribute('position'),
        normal = g.getAttribute('normal')
      expect(p.count).toBeGreaterThan(2)
      expect(normal.count).toBe(p.count)
      expect((g.index?.count ?? p.count) % 3).toBe(0)
      if (g.index) expect(g.index.array.every((v: number) => v < p.count)).toBeTruthy()
      if (name === 'gloves') {
        expect(g.getAttribute('uv').count).toBe(p.count)
        expect(g.getAttribute('color').count).toBe(p.count)
      }
      for (const a of [p, normal]) expect(a.array.every(Number.isFinite)).toBe(true)
      g.computeBoundingSphere()
      expect(g.boundingSphere!.radius).toBeGreaterThan(0)
    })
    expect(count).toBeGreaterThanOrEqual(required.length)
  })
}
