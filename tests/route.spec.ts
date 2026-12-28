import { expect, test } from '@playwright/test'
import { chapters, fresh, purchase, weapons, type Save } from '../src/data'
import { idle, Run } from '../src/game'
import { clamp, dist, type Point } from '../src/map'

// Drive only the same input interface as the browser. No teleports, forced
// unlocks, damage overrides, inventory injections, or calls to spawn().
const tick = 1 / 90
function traverse(index: number, save: Save, explorer: boolean) {
  const r = new Run(index, save),
    { map, player: p } = r
  const initial = save.points,
    cacheCount = map.caches.length
  const waypoints: Point[] = []
  let from = p
  const [a, b] = map.stops,
    [u, v, w] = map.caches
  for (const point of explorer ? [u, a, v, b, w] : [a, b]) {
    waypoints.push(...map.path(from, point))
    from = point
  }
  waypoints.push(...map.path(from, map.arena), map.exit)
  const radius = 0.94 * map.side
  const corners = [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ].map(([u, v]) => ({
    x: map.arena.x + radius * u,
    z: map.arena.z + radius * v,
  }))
  let corner = 0,
    lockSeen = false,
    firstShot = -1,
    firstKill = -1,
    spawn = -1,
    bossTime = -1
  let approach = false
  let lastTarget = -1,
    ready = 0,
    travel = 0,
    lowestHP = 100,
    damaged = 0,
    shotsAtGate = 0
  let lastProgress = 0,
    progress = { x: 0, z: 0, kills: 0, hits: 0 }
  while (r.state === 'live' && r.time < 420) {
    if (r.fighting && spawn === -1) spawn = r.time
    if (r.open && bossTime === -1) bossTime = r.time - spawn
    // Seeing the boss no longer guarantees we have rounded the last bend.
    // Keep following the streets until the arena really is accessible.
    if (
      !r.objective &&
      (dist(p, map.arena) < map.side * 1.21 ||
        (Math.abs(p.x - map.arena.x) < 0.38 && map.clear(p, map.arena, 0.33)))
    )
      approach = true
    const fighting = r.fighting && approach
    if (fighting && !lockSeen && dist(p, map.exit) < 1.65) {
      lockSeen = true
      shotsAtGate = r.shots
      expect(r.state).toBe('live')
      expect(r.open).toBe(false)
    }
    while (waypoints.length && dist(p, waypoints[0]) < 0.42) waypoints.shift()
    if (dist(p, corners[corner]) < 0.72) corner = (corner + 1) % 4
    const circling = fighting && (explorer || lockSeen)
    // A runner cannot pass through a boss. Flank around its collision
    // radius and rejoin the centerline immediately before the locked gate.
    const flank = { x: map.arena.x - map.side * 0.64, z: map.exit.z + map.side * 0.49 }
    const rushing = fighting && !circling
    const waypoint =
      r.open && approach
        ? map.exit
        : circling
          ? corners[corner]
          : rushing
            ? p.z > flank.z + 0.48
              ? flank
              : map.exit
            : (waypoints[0] ?? map.exit)
    // An aim line over a rope or a bed is valid even where walking would
    // require a detour. Keep the same range, reaction time and accuracy.
    const height = explorer ? 1.18 : 1.63
    const visible = r.enemies
      .filter((e) => {
        const d = dist(p, e)
        if (e.hp <= 0 || d >= 22 || !d) return false
        const shot = { eye: r.eye, slope: (height * e.scale - r.eye) / d }
        return map.range(p, (e.x - p.x) / d, (e.z - p.z) / d, d, 0, undefined, shot) >= d
      })
      .sort((a, b) => dist(p, a) - dist(p, b))
    // Approach the arena before provoking the escorts. A shot from the
    // side alley would start combat while the final turn is still blocked.
    // The speedrunner ignores the boss until they hit the locked gate.
    const target = visible.find((e) => (e.boss ? circling : e.active || !r.escorts.includes(e)))
    if ((target?.id ?? -1) !== lastTarget) {
      lastTarget = target?.id ?? -1
      ready = r.time + (explorer ? 0.25 : 0.08)
    }
    let fire = false
    if (target) {
      const distance = Math.max(0.01, dist(p, target))
      const miss = explorer && r.shots % 6 === 5
      r.yaw = Math.atan2(p.x - target.x, p.z - target.z) + (miss ? 0.38 : 0)
      r.pitch = clamp(Math.atan2(height * target.scale - r.eye, distance), -1.32, 1.29)
      fire = r.time >= ready
    } else {
      r.yaw = Math.atan2(p.x - waypoint.x, p.z - waypoint.z)
      r.pitch = 0
      if (r.rounds < r.gun.mag * 0.7) r.load()
    }
    const angle = Math.atan2(waypoint.x - p.x, p.z - waypoint.z) + r.yaw
    const moving = (!target || r.fighting) && (!r.objective || dist(p, r.objective) > 1.2)
    const keys = {
      forward: moving ? Math.round(Math.cos(angle)) : 0,
      side: moving ? Math.round(Math.sin(angle)) : 0,
      sprint: r.fighting,
      fire,
      aim: !moving,
    }
    const { x, z } = p,
      before = r.hp
    r.update(tick, keys)
    travel += Math.hypot(p.x - x, p.z - z)
    lowestHP = Math.min(lowestHP, r.hp)
    if (r.hp < before) damaged += before - r.hp
    if (r.shots && firstShot === -1) firstShot = r.time
    if (r.kills && firstKill === -1) firstKill = r.time
    if (dist(progress, p) > 0.5 || r.hits !== progress.hits || r.kills !== progress.kills) {
      progress = { ...p, kills: r.kills, hits: r.hits }
      lastProgress = r.time
    }
    if (r.time - lastProgress > 6)
      throw new Error(
        'No progress for 6 s ' +
          JSON.stringify({
            index,
            p,
            waypoint,
            stage: r.stage,
            next: r.objective,
            fighting: r.fighting,
            shots: r.shots,
          })
      )
  }
  const report = {
    name: chapters[index].name,
    mode: explorer ? 'explore' : 'rush',
    weapon: r.gun.name,
    state: r.state,
    seconds: +r.time.toFixed(2),
    metres: Math.round(travel),
    firstShot: +firstShot.toFixed(2),
    firstKill: +firstKill.toFixed(2),
    bossSeconds: +bossTime.toFixed(2),
    minHP: lowestHP,
    damageTaken: damaged,
    kills: r.kills,
    shots: r.shots,
    hits: r.hits,
    headshots: r.headshots,
    caches: cacheCount - map.caches.length,
    lockSeen,
    earned: r.earned,
  }
  console.info(JSON.stringify(report))
  expect(r.state, JSON.stringify(report)).toBe('won')
  expect(r.boss?.hp).toBe(0)
  expect(r.open).toBe(true)
  expect(dist(p, map.exit)).toBeLessThan(1.75)
  expect(r.waves).toHaveLength(0)
  expect(r.earned).toBe(save.points - initial)
  expect(save.completed).toBe(index + 1)
  expect(save.unlocked).toBe(Math.min(index + 1, chapters.length - 1))
  expect(firstKill).toBeGreaterThan(0)
  expect(bossTime).toBeGreaterThan(0)
  if (explorer) expect(map.caches).toHaveLength(0)
  else {
    expect(lockSeen).toBe(true)
    expect(r.shots).toBeGreaterThan(shotsAtGate)
    expect(r.profile.weapon).toBe(0)
  }
  return report
}
for (const explorer of [false, true]) {
  test(
    explorer
      ? 'Collect every cache, buy upgrades and defeat all bosses using body shots'
      : 'Rush every locked exit, then defeat every boss with the starter P226',
    async ({}, info) => {
      const save = fresh(),
        reports = []
      for (let i = 0; i < chapters.length; i++) {
        expect(save.unlocked).toBe(i)
        if (explorer && i) {
          const id = save.owned.length
          if (weapons[id]?.cost <= save.points) expect(purchase(save, id)).toBe(true)
        }
        reports.push(traverse(i, save, explorer))
      }
      await info.attach('campaign.json', {
        body: JSON.stringify(reports, null, 2),
        contentType: 'application/json',
      })
    }
  )
}
test('An unprotected player can die and retry each chapter', () => {
  for (const [i, level] of chapters.entries()) {
    const save = fresh(),
      r = new Run(i, save)
    while (r.state === 'live' && r.time < 90) r.update(tick, idle)
    expect(r.state, level.name).toBe('dead')
    expect(r.hp).toBe(0)
    const retry = new Run(i, save)
    expect(retry.state).toBe('live')
    expect(retry.hp).toBe(100)
    expect(retry.player).toEqual({ x: 0, z: 0 })
    console.info(level.name + ' idle death ' + r.time.toFixed(2) + ' s')
  }
})
