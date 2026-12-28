import { expect, test } from '@playwright/test'
import * as T from 'three'
import { fresh, weapons } from '../src/data'
import { idle, Run } from '../src/game'
import { flagProtection } from '../src/impactSurfaces'

test('Flag protection precedes shot effects, reload and held fire for every weapon', () => {
  const scene = new T.Scene()
  const cloth = new T.PlaneGeometry(1, 2, 4, 4)
  cloth.userData.turkishFlag = true
  const flags = new T.InstancedMesh(cloth, new T.MeshBasicMaterial(), 1)
  flags.setMatrixAt(0, new T.Matrix4().makeTranslation(0, 4, -6))
  scene.add(flags)
  for (const weapon of weapons.keys()) {
    const r = new Run(0, { ...fresh(), weapon })
    r.map.flagProbe = flagProtection(scene, r.map)
    r.enemies = []
    r.waves = []
    r.pitch = Math.atan2(4 - r.eye, 6)
    const effects: string[] = []
    r.sound = (name) => effects.push(name)
    r.impact = () => effects.push('impact')
    const ammo = r.rounds
    r.shoot()
    for (let i = 0; i < 30; i++) r.update(1 / 90, { ...idle, fire: true })
    expect([r.shots, r.rounds, r.kick, r.cooldown > 0, effects]).toEqual([0, ammo, 0, false, []])
    r.ammo[weapon] = 0
    r.shoot()
    expect(r.reload).toBe(0)
    r.ammo[weapon] = ammo
    r.yaw = 0.15
    r.update(1 / 90, { ...idle, fire: true })
    expect([r.shots, r.rounds]).toEqual([1, ammo - 1])
    r.yaw = 0
    // Recoil lifts the reticle onto the lower hem, then off the top edge.
    r.pitch = Math.atan2(3 - r.eye, 6) - r.recoilPitch / 2
    expect(r.fireBlocked).toBe(true)
    r.pitch = Math.atan2(5 - r.eye, 6) - r.recoilPitch / 2
    expect(r.fireBlocked).toBe(true)
    r.map.blocks.push({ x: 0, z: -3, w: 2, d: 0.2 })
    expect(r.fireBlocked).toBe(false)
  }
})

for (const mobile of [false, true]) {
  test.describe(mobile ? 'Touch' : 'Mouse', () => {
    if (mobile) test.use({ isMobile: true, hasTouch: true, viewport: { width: 812, height: 375 } })
    test('The entire Turkish flag replaces the reticle and suppresses the trigger', async ({
      page,
    }, info) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.goto('/?qa')
      await page.waitForFunction(() => !!window.qa)
      const result = await page.evaluate((mobile) => {
        const { qa } = window
        qa.freeze(true)
        Object.assign(qa.config, { music: false, volume: 0, quality: mobile ? 0 : 2 })
        qa.start(0)
        const r = qa.run
        r.enemies = []
        r.time = 12
        const mesh = qa.view.scene.children.find(
          (o) => (o as T.Mesh).geometry?.userData.turkishFlag
        ) as T.InstancedMesh<T.PlaneGeometry>
        const matrix = mesh.matrixWorld.clone()
        mesh.getMatrixAt(0, matrix)
        const { widthSegments: w, heightSegments: h } = mesh.geometry.parameters
        const aim = (x: number, y: number) => {
          const p = mesh.position
            .clone()
            .fromBufferAttribute(mesh.geometry.attributes.position, y * (w + 1) + x)
            .applyMatrix4(matrix)
          const dx = p.x - r.player.x,
            dz = p.z - r.player.z
          r.yaw = Math.atan2(-dx, -dz)
          r.pitch = Math.atan2(p.y - r.eye, Math.hypot(dx, dz))
        }
        let missed = 0
        // From the side, internal folds also form visible edges.
        for (const z of [0, -r.map.side, -2 * r.map.side]) {
          r.player.z = z
          for (let y = 0; y <= h; y++) {
            for (let x = 0; x <= w; x++) {
              aim(x, y)
              if (!r.fireBlocked) missed++
            }
          }
        }
        r.player.z = -2
        r.aim = mobile ? 1 : 0
        aim(Math.floor(w / 2), h / 2)
        return { missed, ammo: r.rounds }
      }, mobile)
      expect(result.missed).toBe(0)
      await expect(page.locator('#no-fire')).toBeVisible()
      await expect(page.locator('#reticle')).toBeHidden()
      const shoot = () => (mobile ? page.tap('[data-pad=fire]') : page.mouse.click(683, 384))
      await shoot()
      expect(await page.evaluate(() => [window.qa.run.shots, window.qa.run.rounds])).toEqual([0, result.ammo])
      await page.screenshot({ path: info.outputPath('bayrak.jpg'), quality: 96 })
      await page.evaluate(() => {
        window.qa.run.yaw += 0.38
      })
      await expect(page.locator('#no-fire')).toBeHidden()
      await shoot()
      expect(await page.evaluate(() => window.qa.run.shots)).toBe(1)
      await page.evaluate(() => window.qa.run.load())
      await expect(page.locator('#loading')).toBeVisible()
      await expect(page.locator('#reload')).toBeEmpty()
      await page.evaluate(() => {
        const r = window.qa.run
        r.reload = r.gun.reload * 0.2
      })
      await expect(page.locator('#loading i')).toHaveAttribute('style', /width: 80%/)
      await expect(page.locator('#reload')).toBeEmpty()
      expect(errors).toEqual([])
    })
  })
}
