import { expect, test } from '@playwright/test'
import { falls, hits, stride } from '../src/infectedMotion'

test('Baked motion clips close their stride loops and finish at the game rest pose', () => {
  expect(stride).toHaveLength(4)
  for (const walk of stride)
    for (const keys of Object.values(walk)) {
      expect(keys.at(-1)).toBe(keys[0])
      expect(Math.max(...keys) - Math.min(...keys)).toBeGreaterThan(0)
    }
  expect(hits.map((h) => h.duration)).toEqual([375, 500])
  for (const { pitch, neck, arm } of hits) for (const keys of [pitch, neck, arm]) expect(keys.at(-1)).toBe(0)
  for (const { drop, tip } of falls)
    for (const keys of [drop, tip]) {
      expect(keys[0]).toBe(0)
      expect(keys.at(-1)).toBe(1000)
    }
})

test('Head and body hits differ, track the skull and settle with boots above the pavement', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const { chest, head, falls } = await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.start(0)
    const { run, view } = qa
    function spawn(id: number, runner = false) {
      run.enemies = []
      run.time = 2
      const e = run.spawn({ x: 0, z: -3 }, runner ? 1 : 0, true, 0)
      e.id = id
      e.yaw = 0
      view.infected.update(run, 0)
      const root = view.scene.getObjectByName('Enfekte ' + e.id)!
      return { e, root }
    }
    function hit(skull: boolean) {
      const { e, root } = spawn(42)
      const head = root.getObjectByName('face')!.parent!
      const spine = root.getObjectByName('coat')!.parent!
      const start = [head.rotation.x, spine.rotation.x]
      e.pain = 0.13
      e.headHit = skull
      e.wound = 0.3
      view.infected.update(run, 0)
      run.time += 0.05
      e.pain -= 0.05
      view.infected.update(run, 0.05)
      root.updateMatrixWorld(true)
      const p = head.matrixWorld.elements
      const offset = Math.hypot(p[12] - e.head!.x, p[13] - e.head!.y, p[14] - e.head!.z)
      return { head: start[0] - head.rotation.x, body: start[1] - spine.rotation.x, offset }
    }
    function fall(skull: boolean, runner: boolean) {
      const { e, root } = spawn(42, runner)
      const boots = root.getObjectsByProperty('name', 'boot')
      const hands = root.getObjectsByProperty('name', 'hand') as import('three').Mesh[]
      e.hp = 0
      e.pain = 0.13
      e.headHit = skull
      e.wound = -0.5
      let low = Infinity,
        mid = 0,
        last = e.head!.z,
        peakSpeed = 0,
        handLow = Infinity
      for (let j = 0; j <= 75; j++) {
        e.dead = j / 60
        run.time = 2 + e.dead
        view.infected.update(run, 1 / 60)
        root.updateMatrixWorld(true)
        for (const boot of boots) low = Math.min(low, boot.matrixWorld.elements[13] / e.scale)
        peakSpeed = Math.max(peakSpeed, (Math.abs(e.head!.z - last) * 60) / e.scale)
        last = e.head!.z
        for (const hand of hands) {
          const m = hand.matrixWorld.elements
          const p = hand.geometry.attributes.position
          for (let i = 0; i < p.count; i++) {
            const y = m[1] * p.getX(i) + m[5] * p.getY(i) + m[9] * p.getZ(i) + m[13]
            handLow = Math.min(handLow, y / e.scale)
          }
        }
        if (j === 30) mid = e.head!.y / e.scale
      }
      return { mid, low, peakSpeed, handLow, rest: e.head!.y / e.scale, boots: boots.length }
    }
    return {
      chest: hit(false),
      head: hit(true),
      falls: [fall(true, false), fall(false, false), fall(false, true)],
    }
  })
  expect(chest.body).toBeGreaterThan(head.body + 0.14)
  expect(head.head).toBeGreaterThan(chest.head + 0.36)
  expect(Math.max(chest.offset, head.offset)).toBeLessThan(0.001)
  expect(falls[1].mid - falls[0].mid).toBeGreaterThan(0.2)
  expect(falls[2].mid - falls[1].mid).toBeGreaterThan(0.2)
  for (const f of falls) {
    expect(f.peakSpeed).toBeLessThan(9)
    expect(f.handLow).toBeGreaterThan(-0.005)
    expect(f.boots).toBe(2)
    expect(f.low).toBeGreaterThan(0.085)
    expect(f.rest).toBeGreaterThan(0.09)
    expect(f.rest).toBeLessThan(0.18)
  }
})

test('The weight-bearing foot holds its world position as the upper body lurches', async ({ page }) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const gait = await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.start(0)
    const { run, view } = qa
    return [0, 0, 0, 1].map((type, index) => {
      run.enemies = []
      run.time = 1
      const e = run.spawn({ x: 0, z: -5 }, type, true, 0)
      e.id = 42 + index
      e.yaw = 0
      view.infected.update(run, 0)
      const root = view.scene.getObjectByName('Enfekte ' + e.id)!
      const boots = root.getObjectsByProperty('name', 'boot')
      const spine = root.getObjectByName('coat')!.parent!
      const prev = [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 0 },
      ]
      let support = 0,
        sliding = 0,
        min = Infinity,
        max = -Infinity
      for (let frame = 0; frame < 72; frame++) {
        const dt = 1 / 60
        run.time += dt
        e.z += dt * e.speed
        view.infected.update(run, dt)
        root.updateMatrixWorld(true)
        min = Math.min(min, spine.rotation.x)
        max = Math.max(max, spine.rotation.x)
        boots.forEach((boot, i) => {
          const m = boot.matrixWorld.elements
          const x = m[12],
            y = m[13] / e.scale,
            z = m[14]
          const last = prev[i]
          if (frame > 10 && Math.abs(y - 0.114) < 0.0001 && Math.abs(last.y - 0.114) < 0.0001) {
            support++
            if (Math.hypot(last.x - x, last.z - z) > 0.001) sliding++
          }
          prev[i] = { x, y, z }
        })
      }
      return { support, sliding, pitch: max - min }
    })
  })
  for (const phase of gait) {
    expect(phase.support).toBeGreaterThan(35)
    expect(phase.sliding).toBeLessThan(phase.support * 0.1)
    expect(phase.pitch).toBeGreaterThan(0.04)
  }
})

test('Wind-ups read differently and both hands follow the FK samples on the actual damage frame', async ({
  page,
}) => {
  await page.goto('/?qa')
  await page.waitForFunction(() => !!window.qa)
  const results = await page.evaluate(() => {
    const { qa } = window
    qa.freeze(true)
    qa.config.volume = 0
    qa.start(3)
    const { run, view } = qa
    const results = []
    for (const type of [0, 1, 2]) {
      for (const side of [-1, 1]) {
        run.enemies = []
        run.hp = 100
        run.hurt = 0
        const e = run.spawn({ x: 0, z: -1.12 }, type, true, 0)
        e.id = side < 0 ? 3 : 2
        e.yaw = 0
        view.infected.update(run, 0)
        const root = view.scene.getObjectByName('Enfekte ' + e.id)!
        const hand = root.getObjectsByProperty('name', 'hand')[side < 0 ? 0 : 1]
        const pose = () => {
          root.updateMatrixWorld(true)
          const elbow = hand.parent!,
            shoulder = elbow.parent!
          const axis = (joint: typeof hand) => {
            const m = joint.matrixWorld.elements
            return [(-side * m[4]) / e.scale, -m[5] / e.scale, -m[6] / e.scale]
          }
          return [...axis(shoulder), ...axis(elbow)]
        }
        let ready: number[] = []
        for (let frame = 0; frame < 27; frame++) {
          run.time += 1 / 60
          run.updateEnemy(e, 1 / 60)
          view.infected.update(run, 1 / 60)
          if (frame === 13) ready = pose()
          if (run.hp < 100) {
            results.push({ type, frame, ready, contact: pose(), loss: 100 - run.hp })
            break
          }
        }
      }
    }
    return results
  })
  const { strikeAxes, strikeMs } = await import('../src/rigSamples')
  expect(results).toHaveLength(6)
  for (const { type, frame, ready, contact, loss } of results) {
    expect(frame).toBe(22)
    expect(loss).toBe(type === 2 ? 16 : 11)
    const expected = strikeAxes[type][strikeMs.indexOf(0)]
    for (const [i, x] of contact.entries()) expect(x).toBeCloseTo(expected[i], 3)
    if (type === 0) expect(ready[0]).toBeGreaterThan(0.8)
    if (type === 1) expect(ready[1]).toBeLessThan(-0.6)
    if (type === 2) expect(ready[1]).toBeGreaterThan(0.7)
  }
})
