import { test, expect } from '@playwright/test'
import { Run, idle } from '../src/game'
import { fresh, weapons } from '../src/data'
import type { Impact } from '../src/impact'

test('One contact drives sound and particles, including lethal head and chest hits', () => {
  const r = new Run(0, fresh())
  const visuals: Impact[] = [],
    sounds: Impact[] = []
  r.impact = (hit) => visuals.push(hit)
  r.impactSound = (hit) => sounds.push(hit)
  r.enemies = []
  const enemy = r.spawn({ x: 0, z: -4 }, 0, true, 0)
  r.pitch = Math.atan2(1.15 - r.eye, 4)
  r.shoot()
  r.shoot()
  expect(enemy.hp).toBe(33)
  expect(visuals).toHaveLength(1)
  expect(visuals[0]).toMatchObject({ kind: 'flesh', weapon: 0, lethal: false })
  r.cooldown = 0
  r.pitch = 0
  r.shoot()
  expect(visuals[1]).toMatchObject({ kind: 'head', lethal: true })
  expect(sounds).toHaveLength(2)
  for (const [i, hit] of visuals.entries()) {
    expect(sounds[i]).toBe(hit)
    expect(hit.nz).toBeGreaterThan(0.95)
    expect(Math.hypot(hit.nx, hit.ny, hit.nz)).toBeCloseTo(1)
  }
  r.cooldown = 0
  r.ammo[0] = 0
  r.shoot()
  expect(sounds).toHaveLength(2)
})

test('Recoil settles before the next shot without steering the crosshair or delaying fire', () => {
  const rises = new Set<number>()
  for (const [weapon, gun] of weapons.entries()) {
    const r = new Run(0, { ...fresh(), weapon })
    r.enemies = []
    r.yaw = 0.32
    r.pitch = -0.19
    r.shoot()
    const initial = r.recoilPitch
    rises.add(initial)
    expect(initial).toBeGreaterThan(0)
    expect(r.cooldown).toBe(gun.interval)
    r.aim = 1
    expect(r.recoilPitch).toBeLessThan(initial / 2)
    r.profile.reduced = true
    expect(r.recoilPitch).toBe(0)
    expect(r.recoilRoll).toBe(0)
    r.profile.reduced = false
    r.update(gun.interval, idle)
    expect(r.recoilPitch).toBe(0)
    expect(r.yaw).toBe(0.32)
    expect(r.pitch).toBe(-0.19)
    r.shoot()
    expect(r.shots).toBe(2)
  }
  expect(rises.size).toBe(weapons.length)
})

test('The visible shutter, glass, paving, timber and open pier use distinct impact surfaces', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const { street, pier, released } = await page.evaluate(() => {
    const qa = window.qa
    qa.freeze(true)
    qa.config.quality = 1
    qa.start(0)
    const first = qa.run.map
    const fire = (yaw: number, pitch = 0) => {
      const r = qa.run
      r.enemies = []
      r.cooldown = 0
      r.yaw = yaw
      r.pitch = pitch
      let contact: Impact | null = null
      r.impact = (hit) => {
        contact = hit
      }
      r.impactSound = () => {}
      r.shoot()
      return contact as Impact | null
    }
    const street = [fire(-Math.PI / 2), fire(Math.PI), fire(0, -0.65)]
    qa.start(8)
    const pier = [fire(Math.PI / 2), fire(0, -0.65), fire(Math.PI)]
    return { street, pier, released: !first.surfaceProbe }
  })
  expect(street.map((hit) => hit?.kind)).toEqual(['metal', 'glass', 'stone'])
  expect(street[0]!.x).toBeCloseTo(3.08, 1)
  expect(street[0]!.nx).toBeCloseTo(-1)
  expect(street[1]!.nz).toBeCloseTo(-1)
  expect(street[2]!.ny).toBeCloseTo(1)
  expect(pier[0]!.kind).toBe('metal')
  expect(pier[1]!.kind).toBe('wood')
  expect(pier[2]).toBeNull()
  expect(released).toBe(true)
})

test('The Karaköy cab blocks shots through its actual glazing but leaves exposed targets hittable', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const contacts = await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.config.quality = 1
    qa.start(0)
    const r = qa.run
    r.waves = []
    const impacts: Impact[] = []
    r.impact = (hit) => impacts.push(hit)
    const shoot = (x: number, aim?: number) => {
      r.enemies = []
      r.cooldown = 0
      const e = r.spawn({ x, z: -10.4 }, 0, true, 0)
      for (let i = 0; i < 16; i++) qa.view.infected.update(r, 1 / 60)
      const p = aim ? { x: e.x, y: aim, z: e.z } : e.head!
      r.yaw = Math.atan2(-p.x, -p.z)
      r.pitch = Math.atan2(p.y - r.eye, Math.hypot(p.x, p.z))
      r.shoot()
      return e.hp
    }
    return { hp: [shoot(-2.05), shoot(-1.1, 1.2), shoot(-2.45, 1.2)], impacts }
  })
  expect(contacts.hp).toEqual([0, 33, 66])
  expect(contacts.impacts.map((p) => p.kind)).toEqual(['head', 'flesh', 'glass'])
  expect(contacts.impacts[2].z).toBeCloseTo(-6.04, 1)
})

test('A real M4 miss clears a prior kill cue, while a blocked trigger leaves it intact', () => {
  const r = new Run(0, { ...fresh(), weapon: 4 })
  r.enemies = []
  r.waves = []
  r.spawn({ x: 0, z: -4 }, 0, true, 0)
  r.shoot()
  expect(r.kill && r.critical).toBe(true)
  r.yaw = -1.1
  r.shoot()
  expect(r.kill && r.critical).toBe(true)
  r.update(r.gun.interval, idle)
  r.shoot()
  expect(r.shots).toBe(2)
  expect(r.hits).toBe(1)
  expect(r.hit).toBe(0)
  expect(r.kill || r.critical).toBe(false)
})
