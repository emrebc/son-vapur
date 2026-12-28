import { chapters } from './campaign'
import type { Block, District, Point } from './map'

export type Impact = {
  x: number
  y: number
  z: number
  nx: number
  ny: number
  nz: number
  kind: 'metal' | 'stone' | 'wood' | 'flesh' | 'head' | 'glass'
  clearance?: number
  lethal: boolean
  weapon: number
}

export type Obstruction = { block?: Block; nx: number; nz: number }
export type SurfaceProbe = (
  origin: Point,
  eye: number,
  dx: number,
  dy: number,
  dz: number,
  limit: number,
  weapon: number
) => Impact | undefined

// Keep horizontal range in metres, just like the hitscan and navigation queries.
// A missed shot can reach the floor, a visible building, or empty space above it.
export function sceneryImpact(
  map: District,
  wall: Obstruction,
  origin: Point,
  eye: number,
  dx: number,
  slope: number,
  dz: number,
  range: number,
  weapon: number
): Impact | undefined {
  const floor = slope < 0 ? -eye / slope : Infinity
  const y = eye + slope * range
  const b = wall.block
  const prop = b ? map.props.indexOf(b) : -1
  const gate = b?.z === map.exit.z - 0.42 && b.x === map.exit.x
  const coarse = gate || prop !== -1 || b?.tree
  // Most colliders are inset from the visible plane by 16 cm. Allow shallow
  // grazing hits to find the actual wall, not the air in front of it.
  const limit = Math.min(
    floor,
    coarse ? range : range + 0.45 / Math.max(0.1, Math.abs(dx * wall.nx + dz * wall.nz))
  )
  const surface = map.surfaceProbe?.(origin, eye, dx, slope, dz, limit, weapon)
  if (surface) return surface
  if (floor <= range) {
    const x = origin.x + dx * floor
    const z = origin.z + dz * floor
    const cell = map.at(x, z)
    return {
      x,
      y: 0,
      z,
      clearance:
        cell && map.index < 3
          ? map.side / 2 - Math.max(Math.abs(x - cell.x), Math.abs(z - cell.z))
          : undefined,
      nx: 0,
      ny: 1,
      nz: 0,
      kind: map.index === 4 && chapters[map.chapter].key !== 'kopru' ? 'wood' : 'stone',
      lethal: false,
      weapon,
    }
  }
  if (!b || (!coarse && (map.surfaceProbe || map.index === 4 || y > 8))) return
  const market = prop === 0 && map.index === 1
  const cab = prop >= 0 && !market && map.index !== 2
  // The taxi hull is a custom curved mesh. Its navigation block also covers
  // the air above the hood, where an impact should never hang in mid-air.
  if (coarse && y > (b.tree ? 3.8 : gate ? 2.9 : market ? 2.3 : cab ? 1.53 : 1.06)) return
  const kind = market || b.tree ? 'wood' : cab && y > 0.94 && y < 1.4 ? 'glass' : coarse ? 'metal' : 'stone'
  return {
    x: origin.x + dx * range,
    y,
    z: origin.z + dz * range,
    nx: wall.nx,
    ny: 0,
    nz: wall.nz,
    kind,
    lethal: false,
    weapon,
  }
}
