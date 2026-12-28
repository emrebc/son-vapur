import { test, expect } from '@playwright/test'
import { chapters, fresh } from '../src/data'
import { Exploration, inView } from '../src/exploration'
import { Run } from '../src/game'
import { District } from '../src/map'
import { trades } from '../src/streets'

test('Only the objective court advertises a pharmacy in Karaköy', () => {
  const map = new District(0)
  const ids = trades(map, 10)
  const signs = map.walls.filter((_, i) => ids[i] === 0)
  expect(signs).toHaveLength(1)
  expect(signs[0].z).toBe(map.stops[0].z)
  expect(signs[0].x).toBeGreaterThan(map.stops[0].x)
})

test('A blocked line of sight, distance and looking away all conceal the pharmacy', () => {
  const map = new District(0),
    s = map.side
  const goal = map.stops[0],
    corner = { x: 2 * s, z: -3 * s }
  // The pharmacy plaza itself is open. Place a divider across the
  // diagonal, leaving the direct view from the northbound road open.
  const side = { x: s, z: -3 * s }
  expect(inView(map, side, -0.52, goal, 16)).toBe(true)
  map.blocks.push({ x: 1.5 * s, z: -4 * s, w: 2, d: 0.5 })
  expect(inView(map, side, -0.52, goal, 16)).toBe(false)
  expect(inView(map, { x: 2 * s, z: -2.5 * s }, 0, goal, 16)).toBe(false)
  expect(inView(map, corner, Math.PI, goal, 16)).toBe(false)
  expect(inView(map, corner, 0, goal, 16)).toBe(true)
  const e = new Exploration()
  e.update(map, corner, Math.PI, 0, goal)
  expect(e.survey.has(goal)).toBe(false)
  e.update(map, corner, 0, 0, goal)
  e.update(map, corner, Math.PI, 0, goal)
  expect(e.survey.has(goal)).toBe(true)
  expect(e.survey.scans).toHaveLength(1)
})

test('A radio bearing expires and is reset by route progress, without identifying the next objective', () => {
  const map = new District(0),
    e = new Exploration(),
    p = map.route[0],
    q = map.stops[0]
  for (const time of [0, 20, 74.5]) e.update(map, p, 0, time, q)
  expect(e.hint).toBe('')
  e.update(map, p, 0, 75, q)
  expect(e.hint).toContain('Kuzey')
  expect(e.survey.has(q)).toBe(false)
  e.update(map, p, 0, 85, q)
  expect(e.hint).toBe('')
  e.update(map, map.route[1], 0, 148, q)
  e.update(map, map.route[1], 0, 151, q)
  expect(e.hint).toBe('')
  e.update(map, map.route[1], 0, 224, q)
  expect(e.hint).toContain('Telsiz')
  e.update(map, q, 0, 225, q)
  expect(e.hint).toBe('')
})

test('All districts start uncharted and retries keep only discovered landmarks', () => {
  for (const index of chapters.keys()) {
    const run = new Run(index, fresh()),
      { map } = run,
      [a, b] = map.stops
    run.observe()
    const survey = run.exploration.survey
    expect(survey.has(a), run.spec.name).toBe(false)
    expect(survey.has(b)).toBe(false)
    expect(survey.has(map.exit)).toBe(false)
    Object.assign(run.player, map.caches[0])
    run.observe()
    expect(survey.has(map.caches[0])).toBe(true)
    const retry = new Run(index, run.profile)
    retry.resumeCheckpoint(0, survey)
    retry.observe()
    expect(retry.exploration.survey.has(retry.map.caches[0])).toBe(true)
    expect(retry.exploration.survey.has(retry.map.stops[0])).toBe(true)
    expect(retry.exploration.survey.has(retry.map.stops[1])).toBe(false)
    expect(new Run(index, run.profile).exploration.survey.scans).toHaveLength(0)
  }
})
