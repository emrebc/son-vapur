import { dist, type Point, type District } from './map'
import { createSeededRandom } from './random'

export const accents = ['howl', 'glass', 'gate', 'cart', 'chains', 'gulls', 'phone', 'foghorn'] as const
export type Accent = (typeof accents)[number]
const palettes: Accent[][] = [
  ['howl', 'glass', 'gate', 'foghorn'],
  ['glass', 'chains', 'howl'],
  ['gate', 'gulls', 'foghorn', 'glass'],
  ['gate', 'howl', 'glass', 'gulls'],
  ['cart', 'phone', 'glass'],
  ['chains', 'glass', 'phone'],
  ['chains', 'gate'],
  ['chains', 'gate', 'gulls'],
  ['gulls', 'foghorn', 'gate'],
  ['foghorn', 'chains', 'glass', 'gulls'],
]
type Zone = { center: Point; source: Point; clip: Accent; delay: number; played: boolean }
type Pending = { zone: Zone; at: number }

// Only entry arms an event. Delay and cooldown use simulation time, so
// pausing or changing chapter can never leave a wall-clock timer behind.
export class Accents {
  readonly zones: Zone[] = []
  private pending?: Pending
  private until = 0
  private radius: number
  constructor(map: District, seed: number) {
    const rng = createSeededRandom(seed),
      pool = palettes[map.chapter].slice()
    this.radius = map.side * 0.69
    // Pick one bend near the start and another much later. Optional third
    // event in a side alley. Without replacement, even on a full backtrack.
    const route = map.route
    const centers = [
      route[1 + Math.floor(rng() * 2)],
      route[Math.floor(route.length * (0.57 + rng() * 0.16))],
    ]
    if (pool.length > 2 && rng() < 0.45) centers.push(map.caches[Math.floor(rng() * map.caches.length)])
    for (const center of centers) {
      const clip = pool.splice(Math.floor(rng() * pool.length), 1)[0]
      const source = { x: center.x + (rng() > 0.5 ? -1 : 1) * (6 + rng() * 7), z: center.z + 6 * rng() - 3 }
      this.zones.push({ center, source, clip, delay: 0.25 + rng() * 0.95, played: false })
    }
  }
  tick(p: Point, yaw: number, t: number, emit: (name: Accent, pan: number, gain: number) => void) {
    for (const zone of this.zones) {
      if (zone.played || dist(p, zone.center) > this.radius) continue
      zone.played = true
      if (t >= this.until && !this.pending) this.pending = { zone, at: t + zone.delay }
    }
    if (this.pending && t >= this.pending.at) {
      const { clip, source } = this.pending.zone
      const d = Math.max(1, dist(source, p))
      const pan = ((source.x - p.x) * Math.cos(yaw) - (source.z - p.z) * Math.sin(yaw)) / d
      emit(clip, 0.86 * pan, Math.min(1, 9 / d))
      this.pending = undefined
      this.until = t + 11
    }
  }
}
