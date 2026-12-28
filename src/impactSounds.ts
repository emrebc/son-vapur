import type { Impact } from './impact'
import type { Point } from './map'

// Four separately mixed takes per material. Leave the last 40 ms of each
// cell silent so decoder padding and resampling never bleed into the next hit.
const material = {
  metal: { first: 0, gain: 0.56, wet: 0.32 },
  stone: { first: 4, gain: 0.64, wet: 0.24 },
  wood: { first: 8, gain: 0.69, wet: 0.23 },
  flesh: { first: 12, gain: 0.8, wet: 0.15 },
  head: { first: 16, gain: 0.86, wet: 0.19 },
  glass: { first: 20, gain: 0.49, wet: 0.28 },
} satisfies Record<Impact['kind'], { first: number; gain: number; wet: number }>

export class ImpactSounds {
  private last = new Map<Impact['kind'], number>()
  private previousTime = -Infinity
  constructor(private random: () => number = Math.random) {}

  next(hit: Impact, listener: Point, yaw: number, time: number) {
    const surface = material[hit.kind]
    const previous = this.last.get(hit.kind)
    let take = Math.floor(this.random() * (previous === undefined ? 4 : 3))
    if (previous !== undefined && take >= previous) take++
    this.last.set(hit.kind, take)

    const dx = hit.x - listener.x,
      dz = hit.z - listener.z,
      distance = Math.hypot(dx, dz)
    const right = (x: number, z: number) => x * Math.cos(yaw) - z * Math.sin(yaw)
    // Hits under the crosshair are centred. Give glancing reflections a
    // small lateral component while keeping enemy hits on their target.
    const body = hit.kind === 'head' || hit.kind === 'flesh'
    const reflection = body ? 0 : 0.18 * right(hit.nx, hit.nz)
    const pan = right(dx, dz) / (distance || 1) + reflection
    const attenuation = 1 / (1 + distance * (body ? 0.042 : 0.085))
    const burst = hit.weapon >= 4 && time - this.previousTime < 0.17
    this.previousTime = time
    const strength = hit.lethal ? 1.08 : burst ? 0.73 : 1
    return {
      offset: (surface.first + take) * 0.48,
      duration: 0.44,
      volume: surface.gain * strength * attenuation * (0.94 + 0.12 * this.random()),
      rate: (hit.lethal ? 0.94 : 1) * (0.954 + 0.092 * this.random()),
      pan: Math.min(1, Math.max(-1, pan)),
      send: surface.wet * (burst ? 0.55 : 1),
      // Clear the muzzle transient, then add travel time. Including the
      // bank’s 18 ms lead-in, the hit still arrives before the next M4 shot.
      delay: Math.min(0.027 + distance / 343, 0.058),
    }
  }
}
