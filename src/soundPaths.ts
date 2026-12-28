import { chapters } from './campaign'
import { clamp, dist, type District, type Point } from './map'
import type { VoicePosition } from './game'

type Route = { opening?: Point; turns: number; length: number }
const diagonal = Math.SQRT1_2
const probes = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [diagonal, diagonal],
  [diagonal, -diagonal],
  [-diagonal, diagonal],
  [-diagonal, -diagonal],
]

// The ferry roof covers cells 5 through 16. Crossfade over a few steps
// either side of the actual thresholds at the ends of the passenger saloon.
function cabin(map: District, p: Point) {
  const row = -p.z / map.side
  return clamp(0.5 + 2 * Math.min(row - 4.5, 16.5 - row), 0, 1)
}

// Navigation barriers on the bridge and open deck are handrails, not walls.
export function roomResponse(map: District, listener: Point) {
  const key = chapters[map.chapter].key
  const roof = key === 'vapur' ? cabin(map, listener) : 0
  const rails = key === 'kopru' || key === 'iskele' || key === 'vapur'
  const reach = map.side * 1.7
  let enclosure = 0
  for (const [dx, dz] of probes) enclosure += 1 - map.range(listener, dx, dz, reach) / reach
  enclosure /= probes.length
  if (rails) {
    return {
      reflection: 0.63 + 0.28 * enclosure + roof * (0.52 + 0.24 * enclosure),
      cutoff: 11300 - 5800 * roof,
    }
  }
  return {
    reflection: 0.71 + 0.74 * enclosure,
    cutoff: 6600 + 6900 * enclosure,
  }
}

// Only hidden voices need a route. Share the first opening and detour length
// across all voices in a cell, invalidating when the listener changes cells.
export class SoundPaths {
  private origin?: Point
  private routes = new Map<Point, Route>()
  constructor(readonly map: District) {}

  private route(start: Point, end: Point) {
    if (this.origin !== start) {
      this.routes.clear()
      this.origin = start
    }
    const known = this.routes.get(end)
    if (known) return known
    const result: Route = { turns: 0, length: 0 }
    let previous = start,
      dx = 0,
      dz = 0
    const ferry = chapters[this.map.chapter].key === 'vapur'
    for (const next of this.map.path(start, end)) {
      if (next === previous) continue
      const x = next.x - previous.x,
        z = next.z - previous.z
      if (dx * z !== dz * x) {
        // Aim just inside the near edge of the opening, clear of the corner.
        result.opening ??= { x: previous.x + (x - dx) * 0.34, z: previous.z + (z - dz) * 0.34 }
        result.turns++
      }
      if (ferry && cabin(this.map, previous) !== cabin(this.map, next))
        result.opening ??= { x: previous.x + x / 2, z: previous.z + z / 2 }
      result.length += Math.hypot(x, z)
      dx = x
      dz = z
      previous = next
    }
    this.routes.set(end, result)
    return result
  }

  project(listener: Point, yaw: number, voice: ReturnType<VoicePosition>) {
    const { source, blocked, pan, level } = voice
    if (!blocked) return { pan, level, cutoff: 18300 }
    const fallback = { pan, level, cutoff: 940 }
    if (!source) return fallback
    const start = this.map.at(listener.x, listener.z),
      end = this.map.at(source.x, source.z)
    if (!start || !end) return fallback
    const key = chapters[this.map.chapter].key
    const sameDeck =
      key === 'vapur' &&
      (Math.min(listener.z, source.z) > -4.5 * this.map.side ||
        Math.max(listener.z, source.z) < -16.5 * this.map.side)
    if (key === 'kopru' || key === 'iskele' || sameDeck) return { pan, level: level * 1.85, cutoff: 4600 }

    const { opening, turns, length } = this.route(start, end)
    // A car or small prop on the same straight corridor should soften
    // the direct voice without steering it towards an unrelated junction.
    if (!opening) return { pan, level: level * 1.42, cutoff: 2450 }
    const x = opening.x - listener.x,
      z = opening.z - listener.z
    const distance = Math.hypot(x, z)
    const bearing = (x * Math.cos(yaw) - z * Math.sin(yaw)) / Math.max(distance, 0.01)
    const weight = 0.91 * clamp(distance / 1.4, 0, 1)
    const detour = Math.max(0, length - dist(start, end))
    const loss = 1 + 0.055 * detour + 0.46 * Math.max(0, turns - 1)
    return {
      pan: clamp(pan + weight * (bearing - pan), -1, 1),
      level: level / loss,
      cutoff: Math.max(520, 1750 / loss),
    }
  }
}
