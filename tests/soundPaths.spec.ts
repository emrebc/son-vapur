import { expect, test } from '@playwright/test'
import { makeRoom } from '../src/acoustics'
import { fresh } from '../src/data'
import { idle, Run, type VoicePosition } from '../src/game'
import { District, dist, type Point } from '../src/map'
import { roomResponse, SoundPaths } from '../src/soundPaths'

function hidden(listener: Point, source: Point) {
  return {
    source,
    blocked: true,
    level: 0.22,
    pan: (source.x - listener.x) / dist(listener, source),
  }
}

test('A tracked infected voice turns towards the first alley rather than the wall', () => {
  const r = new Run(0, fresh())
  r.enemies = []
  r.waves = []
  const target = r.spawn({ x: 0.4, z: -2 }, 0, true, 0)
  let follow: VoicePosition | undefined
  r.sound = (_name, _pan, _level, track) => {
    if (track) follow = track
  }
  r.update(1 / 90, idle)
  const paths = new SoundPaths(r.map)
  const direct = follow!()
  expect(direct.source).toBe(target)
  expect(direct.blocked).toBe(false)
  expect(paths.project(r.player, 0, direct)).toMatchObject({ pan: direct.pan, level: direct.level })

  let searches = 0
  const path = r.map.path.bind(r.map)
  r.map.path = (a, b) => {
    searches++
    return path(a, b)
  }
  Object.assign(target, r.map.route[5])
  const voice = follow!()
  expect(voice.blocked).toBe(true)
  const around = paths.project(r.player, 0, voice)
  expect(around.pan).toBeGreaterThan(0)
  expect(around.pan).toBeLessThan(voice.pan * 0.5)
  expect(around.level).toBeLessThan(voice.level)
  expect(around.cutoff).toBeLessThan(2000)
  r.yaw = Math.PI
  expect(paths.project(r.player, r.yaw, follow!()).pan).toBeCloseTo(-around.pan)
  target.x -= 0.25
  for (let n = 0; n < 25; n++) paths.project(r.player, r.yaw, follow!())
  expect(searches).toBe(1)
  Object.assign(r.player, r.map.route[1])
  paths.project(r.player, r.yaw, follow!())
  expect(searches).toBe(2)
})

test('Ferry voices reach the open deck through the saloon threshold, while rails retain bearing', () => {
  const map = new District(9)
  const listener = map.route[3]
  const inside = map.route[8]
  expect(map.clear(listener, inside)).toBe(false)
  const voice = hidden(listener, inside)
  const door = new SoundPaths(map).project(listener, 0, voice)
  expect(Math.abs(door.pan)).toBeLessThan(0.12)
  const open = roomResponse(map, listener)
  const threshold = roomResponse(map, { x: 0, z: -4.5 * map.side })
  const roof = roomResponse(map, inside)
  expect(open.reflection).toBeLessThan(roof.reflection)
  expect(open.cutoff).toBeGreaterThan(threshold.cutoff)
  expect(threshold.cutoff).toBeGreaterThan(roof.cutoff)
  const bridge = new District(2)
  const behindRail = hidden(bridge.route[0], bridge.route[8])
  const rail = new SoundPaths(bridge).project(bridge.route[0], 0, behindRail)
  expect(rail.pan).toBe(behindRail.pan)
  expect(rail.cutoff).toBeGreaterThan(door.cutoff)
})

test('A shared room probes nearby geometry at most six times a second and rests when stationary', () => {
  const map = new District(4)
  let probes = 0,
    convolvers = 0
  const range = map.range.bind(map)
  map.range = (...args) => {
    probes++
    return range(...args)
  }
  const levels: number[] = []
  const node = {
    connect(next: unknown) {
      return next
    },
    disconnect() {},
  }
  const context = {
    sampleRate: 8000,
    createBuffer: (_channels: number, size: number) => ({ getChannelData: () => new Float32Array(size) }),
    createConvolver() {
      convolvers++
      return { ...node }
    },
    createBiquadFilter: () => ({ ...node, Q: {}, frequency: { setTargetAtTime() {} } }),
    createGain: () => ({
      ...node,
      gain: {
        setTargetAtTime(value: number) {
          levels.push(value)
        },
      },
    }),
  } as unknown as AudioContext
  const room = makeRoom(context, 4, node as unknown as AudioNode)
  room.follow(map, map.route[0], 0)
  for (let n = 1; n < 15; n++) room.follow(map, map.route[1], n / 100)
  room.follow(map, map.route[0], 1)
  expect(probes).toBe(8)
  room.follow(map, map.arena, 2)
  expect(probes).toBe(16)
  expect(levels).toHaveLength(2)
  expect(levels[0]).toBeGreaterThan(levels[1])
  expect(convolvers).toBe(1)
  room.disconnect()
})
