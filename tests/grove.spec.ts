import { expect, test } from '@playwright/test'
import { fresh } from '../src/data'
import { Run } from '../src/game'
import type { Impact } from '../src/impact'
import type { InstancedMesh, BufferGeometry, MeshStandardMaterial } from 'three'

test('Only outdoor squares and selected streets get trees, and trunks stop shots as wood', () => {
  const counts = []
  for (let chapter = 0; chapter < 10; chapter++) {
    const run = new Run(chapter, fresh())
    const hits: Impact[] = []
    run.enemies = []
    run.impact = (hit) => hits.push(hit)
    counts.push(run.map.trees.length)
    for (const tree of run.map.trees) {
      Object.assign(run.player, { x: tree.x, z: tree.z + 1.4 })
      run.yaw = run.pitch = run.cooldown = 0
      run.shoot()
      expect(hits.at(-1)?.kind).toBe('wood')
      expect(Math.abs(hits.at(-1)!.z - tree.z)).toBeLessThan(0.23)
    }
    expect(hits).toHaveLength(run.map.trees.length)
  }
  expect(counts).toEqual([4, 5, 0, 5, 0, 0, 0, 0, 0, 0])
})
test('The square uses two instanced meshes, loads bark by quality and clears both at the pier', async ({
  page,
}) => {
  const files: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/trees/')) files.push(req.url().split('/').at(-1)!)
  })
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  for (const quality of [0, 2] as const) {
    await page.evaluate((q) => {
      const { qa } = window
      qa.freeze(true)
      qa.config.quality = q
      qa.start(3)
    }, quality)
    await page.waitForFunction(() => {
      const b = window.qa.view.scene.getObjectByName('Çınar gövdeleri') as InstancedMesh<
        BufferGeometry,
        MeshStandardMaterial
      >
      return b?.visible && !!b.material.map?.image && (!b.material.normalMap || !!b.material.normalMap.image)
    })
    const sample = await page.evaluate(() => {
      const get = (name: string) =>
        window.qa.view.scene.getObjectByName(name) as InstancedMesh<BufferGeometry, MeshStandardMaterial>
      const bark = get('Çınar gövdeleri'),
        leaves = get('Çınar yaprakları'),
        mat = bark.material
      return {
        counts: [bark.count, leaves.count],
        triangles: (bark.geometry.index!.count + leaves.geometry.index!.count) / 3,
        roughness: mat.roughness,
        normal: mat.normalScale.x,
        detail: !!mat.normalMap && !!mat.roughnessMap,
      }
    })
    expect(sample).toEqual({
      counts: [5, 5],
      triangles: quality ? 6888 : 3212,
      roughness: 0.91,
      normal: 0.76,
      detail: quality === 2,
    })
    if (!quality) expect(files.sort()).toEqual(['bark_platanus_diff_1k.jpg', 'plane-low.glb'])
  }
  expect(files).toEqual(
    expect.arrayContaining(['bark_platanus_nor_gl_1k.jpg', 'bark_platanus_arm_1k.jpg', 'plane.glb'])
  )
  expect(
    await page.evaluate(() => {
      window.qa.start(8)
      return window.qa.view.scene.children.some((node) => node.name.startsWith('Çınar'))
    })
  ).toBe(false)
})
