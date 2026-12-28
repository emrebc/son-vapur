import { expect, test } from '@playwright/test'
import type { Mesh } from 'three'

for (const [quality, range] of [
  [0, 3.25],
  [1, 4.35],
  [2, 5.4],
]) {
  test(
    'Infected reuse near clothing across actors and keep it steady at the boundary, quality ' + quality,
    async ({ page }) => {
      await page.goto('/?qa')
      await page.waitForFunction(() => !!window.qa)
      const samples = await page.evaluate(
        ([quality, range]) => {
          const { qa } = window
          qa.freeze(true)
          qa.config.quality = quality
          qa.start(0)
          const { run, view } = qa
          run.enemies = []
          const pair = [36, 48].map((id) => {
            const e = run.spawn({ x: run.player.x, z: run.player.z - 2 }, 0, true, 0)
            e.id = id
            e.gaunt = false
            return e
          })
          function sample(distance: number, aim = 0) {
            run.aim = aim
            pair[0].z = run.player.z - distance * pair[0].scale
            view.infected.update(run, 0)
            const [a, b] = pair.map((e) => view.scene.getObjectByName('Enfekte ' + e.id)!)
            const coat = a.getObjectByName('coat') as Mesh
            return {
              object: coat.id,
              count: coat.geometry.index!.count,
              geometry: coat.geometry.uuid,
              shared: coat.geometry === (b.getObjectByName('coat') as Mesh).geometry,
              hand: (a.getObjectByName('hand') as Mesh).geometry.uuid,
            }
          }
          return [
            sample(10),
            sample(range + 0.3),
            sample(range - 0.1),
            sample(range + 0.3),
            sample(range * 1.2),
            sample(range + 1, 1),
            sample(10),
          ]
        },
        [quality, range]
      )
      expect(samples.map((s) => s.shared)).toEqual([false, false, true, true, false, true, false])
      expect(samples[2].count).toBeGreaterThan(samples[0].count)
      expect(new Set(samples.map((s) => s.object)).size).toBe(1)
      expect(new Set(samples.map((s) => s.hand)).size).toBe(1)
      expect(new Set(samples.map((s) => s.geometry)).size).toBe(2)
    }
  )
}
