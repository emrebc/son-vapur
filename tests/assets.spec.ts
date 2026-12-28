import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { type BufferGeometry, Mesh } from 'three'
import { auricle, relief } from '../src/faceSculpt'
import { createModelLoader } from '../src/modelLoader'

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
    const { scene } = await createModelLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
    // The armory indexes the scene's direct children. A matching descendant
    // below a new export root would silently drop all weapon details.
    const parts = scene.children.map((child) => child.name)
    for (const key of required) expect(parts).toContain(key)
    const finishes = new Set<string>()
    let count = 0
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return
      count++
      finishes.add(o.material.name)
      const g: BufferGeometry = o.geometry
      const p = g.getAttribute('position'),
        normal = g.getAttribute('normal')
      expect(p.count).toBeGreaterThan(2)
      expect(normal.count).toBe(p.count)
      expect((g.index?.count ?? p.count) % 3).toBe(0)
      if (g.index) expect(g.index.array.every((v: number) => v < p.count)).toBeTruthy()
      if (name === 'gloves') {
        expect(o.material.name).toBe('Gloves_' + o.name.split('_')[1])
        expect(g.getAttribute('uv')).toMatchObject({ count: p.count, itemSize: 2 })
        expect(g.getAttribute('color')).toMatchObject({ count: p.count, itemSize: 4, normalized: true })
      }
      for (const attr of Object.values(g.attributes)) expect(attr.array.every(Number.isFinite)).toBe(true)
      g.computeBoundingSphere()
      expect(g.boundingSphere!.radius).toBeGreaterThan(0)
    })
    expect(count).toBeGreaterThanOrEqual(required.length)
    if (name === 'armory') {
      expect(finishes).toEqual(
        new Set(['paint', 'edge', 'steel', 'dark', 'rubber', 'black', 'tritium', 'dot'])
      )
    }
  })
}

test('Slow optional glove textures do not keep the menu blank', async ({ page }) => {
  let release!: () => void
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  let pending = 0
  await page.route('**/textures/glove-*.png', async (route) => {
    pending++
    await wait
    await route.continue()
  })
  try {
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.locator('[data-act=start]')).toBeVisible({ timeout: 12000 })
    await expect.poll(() => pending).toBe(2)
  } finally {
    release()
    await page.waitForLoadState('load')
  }
})
