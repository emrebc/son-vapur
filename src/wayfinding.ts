import type { Run } from './game'
import type { Kit } from './props'

// Paint both ends of each bypass. Chevrons point into the side street
// regardless of which way the player entered the junction.
export function wayfinding(k: Kit, r: Run) {
  const s = r.map.side
  for (const loop of r.spec.loops) {
    for (const path of [loop, [...loop].reverse()]) {
      const [[x, z], [u, v]] = path
      const dx = Math.sign(u - x),
        dz = Math.sign(v - z)
      k.at({ x: (x + 0.52 * dx) * s, z: (z + 0.52 * dz) * s }, Math.atan2(dx, dz))
      k.box(k.aged, 0x166657, 0, 0.026, 0, 0.94, 0.015, 0.94)
      for (const a of [0, Math.PI / 2]) k.box(k.flat, 0xc9f3d5, 0, 0.036, 0, 0.64, 0.009, 0.19, 0, a)
      for (const a of [-1, 1]) k.box(k.flat, 0x63e5b4, 0.23 * a, 0.033, 0.91, 0.62, 0.012, 0.115, 0, a * 0.58)
    }
  }
}
