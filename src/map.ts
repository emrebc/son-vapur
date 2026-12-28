import { chapters, type GridPoint } from './campaign'
import type { Obstruction, SurfaceProbe } from './impact'

export type Point = { x: number; z: number }
export type Block = {
  x: number
  z: number
  w: number
  d: number
  car?: boolean
  tree?: boolean
  seat?: boolean
  rail?: boolean
  boundary?: boolean
  height?: number
}
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (x: number, l: number, h: number) => Math.min(h, Math.max(l, x))
export const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
const key = (x: number, z: number) => x + ',' + z
export class District {
  surfaceProbe?: SurfaceProbe
  flagProbe?: (origin: Point, eye: number, dx: number, slope: number, dz: number) => boolean
  side: number
  cells = new Map<string, Point>()
  walls: { x: number; z: number; dir: number; rail: boolean }[] = []
  blocks: Block[] = []
  props: Block[] = []
  readonly trees: (Point & { size: number; rotation: number })[] = []
  caches: Point[] = []
  route: Point[] = []
  arena: Point
  exit: Point
  readonly index: number
  readonly stops: Point[] = []
  private adjacent = new Map<Point, Point[]>()
  private cost = new Map<Point, number>()
  private destination?: Point
  constructor(public chapter: number) {
    const spec = chapters[chapter],
      index = (this.index = spec.theme)
    const s = (this.side = [6.7, 6.7, 5.35, 6.25, 7][index])
    const cell = (x: number, z: number) => {
      const id = key(x, z)
      if (!this.cells.has(id)) this.cells.set(id, { x: x * s, z: z * s })
      return this.cells.get(id)!
    }
    const line = (points: GridPoint[]) => {
      let [x, z] = points[0]
      const path = [cell(x, z)]
      for (const [u, v] of points.slice(1)) {
        if (u !== x && v !== z) throw Error('Non-cardinal alley in ' + spec.key)
        while (x !== u || z !== v) {
          x += Math.sign(u - x)
          z += Math.sign(v - z)
          path.push(cell(x, z))
        }
      }
      return path
    }
    this.route = line([[0, 0], ...spec.route])
    this.arena = this.route.at(-1)!
    const [x, z] = spec.route.at(-1)!
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cell(x + i, z + j)
    this.exit = { x: this.arena.x, z: this.arena.z - s * 1.31 }
    for (const branch of spec.loops) {
      const path = line(branch)
      this.caches.push(path[Math.floor(path.length / 2)])
    }
    for (const i of spec.stops) this.stops.push(this.route[i])
    // Widen selected intersections into courts. The bypasses stay usable
    // from both directions and have no invisible guard rails.
    for (const i of spec.stops) {
      const c = this.route[i],
        u = Math.round(c.x / s),
        v = Math.round(c.z / s)
      if (['metro', 'vapur', 'kopru'].includes(spec.key)) continue
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cell(u + a, v + b)
    }
    for (const p of this.cells.values()) {
      const links: Point[] = []
      this.adjacent.set(p, links)
      directions.forEach(([dx, dz], dir) => {
        const cell = this.at(p.x + dx * s, p.z + dz * s)
        if (cell) links.push(cell)
        else {
          const x = p.x + (dx * s) / 2,
            z = p.z + (dz * s) / 2
          // Match transit.crossing: only the enclosed saloon has full-height walls.
          const cabin = spec.key === 'vapur' && z < -4 * s && z > -17 * s
          const dock = spec.key === 'tersane' || spec.key === 'iskele'
          const apron = dock && Math.hypot(x - this.arena.x, z - this.arena.z) < s * 1.96
          const cargo = !apron && ((dir === 3 && z <= 0) || (dir === 1 && this.walls.length % 5 === 0))
          const backed = apron && (dir === 0 || (dir % 2 === 1 && z <= this.arena.z))
          const rail = spec.key === 'kopru' || (spec.key === 'vapur' && !cabin) || (dock && !cargo && !backed)
          this.walls.push({ x, z, dir, rail })
          this.blocks.push({ x, z, w: dx ? 0.32 : s + 0.32, d: dz ? 0.32 : s + 0.32, rail, boundary: true })
          // Saloon benches project beyond the panelling, below the line of fire.
          if (cabin)
            this.blocks.push({
              x: x - dx * 0.34,
              z: z - dz * 0.34,
              w: dx ? 0.49 : 6.11,
              d: dz ? 0.49 : 6.11,
              seat: true,
            })
        }
      })
    }
    this.blocks.push({ x: this.exit.x, z: this.exit.z - 0.42, w: 2.87, d: 1.0 })
    if ((index < 3 && spec.key !== 'metro') || spec.key === 'kopru')
      for (const i of [1, 6, this.route.length - 5]) {
        const p = this.route[i]
        const leaving = chapter === 1 && i === 1
        const side = leaving || this.at(p.x - s, p.z) ? 1 : -1
        // The first cab is parked diagonally. Its rear quarter needs extra
        // clearance from the shop window, including the protruding handle.
        const clearance = leaving ? 1.46 : index === 0 && i === 1 ? 1.59 : 1.24
        const b = {
          car: index !== 2 && (index === 0 || this.props.length > 0),
          height: index === 2 ? (this.props.length === 1 ? 1.31 : 1.06) : undefined,
          x: p.x + side * (s / 2 - clearance),
          z: p.z - (leaving ? 1.02 : 0),
          w: index === 2 ? 0.85 : 1.74,
          d: index === 2 ? 2 : 4,
        }
        if (!this.at(p.x + side * s, p.z) && !this.props.find((q) => dist(q, b) < 5)) {
          this.props.push(b)
          this.blocks.push(b)
        }
      }
    if (index === 0 || index === 1) {
      // Keep the main lines of movement through both plazas unobstructed.
      const plant = (x: number, z: number, size: number, rotation: number) => {
        if (this.blocks.some((b) => Math.abs(b.x - x) < b.w / 2 + 0.75 && Math.abs(b.z - z) < b.d / 2 + 0.75))
          return
        this.trees.push({ x, z, size, rotation })
        this.blocks.push({ x, z, w: 0.42 * size, d: 0.42 * size, tree: true })
      }
      // Preserve the opening view of Galata Tower from Karaköy.
      if (chapter !== 0) plant(2.05, -11.35, 0.84, chapter * 1.3)
      for (const [n, i] of spec.stops.entries()) {
        const { x, z } = this.route[i]
        const prev = this.route[i - 1],
          dx = (x - prev.x) / s,
          dz = (z - prev.z) / s
        for (const sign of [-1, 1]) {
          const along = sign === 1 ? 2.65 : -1.78,
            side = sign * 4.68
          plant(
            x + dx * along - dz * side,
            z + dz * along + dx * side,
            sign > 0 ? 1 : 0.88,
            n * 1.5 + sign * 1.12
          )
        }
      }
    }
  }
  at(x: number, z: number) {
    return this.cells.get(key(Math.round(x / this.side), Math.round(z / this.side)))
  }
  move(p: Point, dx: number, dz: number, radius: number, wallRadius = radius) {
    // Keep even a long dash or a crowd shove on the entering side of a thin wall.
    const steps =
      radius > 0 && dx * dx + dz * dz > radius * radius ? Math.ceil(Math.hypot(dx, dz) / radius) : 1
    dx /= steps
    dz /= steps
    for (let i = 0; i < steps; i++) {
      const x = p.x,
        z = p.z
      p.x += dx
      p.z += dz
      // A prop can push a shoulder back through a wall we already checked.
      // If the gap is narrower than the body, keep the last legal position.
      for (let pass = 0; pass < 3; pass++) {
        if (!this.resolveContact(p, dx, dz, radius, wallRadius)) break
        if (pass === 2) {
          p.x = x
          p.z = z
        }
      }
    }
  }
  private resolveContact(p: Point, dx: number, dz: number, radius: number, wallRadius: number) {
    let contact = false
    for (const b of this.blocks) {
      const r = b.boundary ? wallRadius : radius
      if (Math.abs(p.x - b.x) >= b.w / 2 + r || Math.abs(p.z - b.z) >= b.d / 2 + r) continue
      const x = p.x - clamp(p.x, b.x - b.w / 2, b.x + b.w / 2),
        z = p.z - clamp(p.z, b.z - b.d / 2, b.z + b.d / 2)
      const d2 = x * x + z * z
      if (d2 >= r * r - 1e-10) continue
      contact = true
      if (!d2) {
        // A newly spawned body can start inside a prop. Eject on the nearest face.
        if (b.w / 2 - Math.abs(p.x - b.x) < b.d / 2 - Math.abs(p.z - b.z))
          p.x = b.x + Math.sign(p.x - b.x || -dx || 1) * (b.w / 2 + r)
        else p.z = b.z + Math.sign(p.z - b.z || -dz || 1) * (b.d / 2 + r)
      } else {
        const f = r / Math.sqrt(d2) - 1
        p.x += x * f
        p.z += z * f
      }
    }
    return contact
  }
  // Keep the solid navigation boundary even where the player can see and
  // shoot over a low guardrail. Shot impacts use its actual rendered bars.
  range(
    p: Point,
    dx: number,
    dz: number,
    max = 65,
    margin = 0,
    hit?: Obstruction,
    shot: boolean | 'sight' | { eye: number; slope: number } = false
  ) {
    const ix = 1 / (dx || 1e-10),
      iz = 1 / (dz || 1e-10)
    for (const b of this.blocks) {
      // Movement needs a safe clearance around the parked cars. Shots use
      // the sloping glass and body panels if the level has been built.
      if (
        shot &&
        (b.rail ||
          b.seat ||
          (b.car && (shot === 'sight' || this.surfaceProbe)) ||
          (b.height && shot === 'sight'))
      )
        continue
      const x = (b.x - p.x) * ix,
        z = (b.z - p.z) * iz
      const w = (b.w / 2 + margin) * Math.abs(ix),
        d = (b.d / 2 + margin) * Math.abs(iz)
      const a = Math.max(0, x - w, z - d)
      const end = Math.min(x + w, z + d)
      if (a < max && a <= end) {
        if (
          b.height &&
          typeof shot === 'object' &&
          shot.eye + shot.slope * (shot.slope < 0 ? Math.min(max, end) : a) > b.height
        )
          continue
        max = a
        if (hit) {
          hit.block = b
          const onX = x - w > z - d
          hit.nx = onX ? -Math.sign(dx) : 0
          hit.nz = onX ? 0 : -Math.sign(dz)
        }
      }
    }
    return max
  }
  clear(p: Point, q: Point, r = 0) {
    const d = dist(p, q) || 0.0001
    return this.range(p, (q.x - p.x) / d, (q.z - p.z) / d, d, r) >= d
  }
  canSee(p: Point, q: Point, margin = 0) {
    const d = dist(p, q) || 0.0001
    return this.range(p, (q.x - p.x) / d, (q.z - p.z) / d, d, margin, undefined, 'sight') >= d
  }
  // A moving horde shares one flood through the district per player cell.
  // Pick ties in street order, the same as path(). Check local blockers
  // every step, since people on opposite sides of a car need different turns.
  nextStep(p: Point, q: Point) {
    const from = this.at(p.x, p.z),
      end = this.at(q.x, q.z)
    if (!from || !end || from === end) return q
    if (end !== this.destination) {
      this.destination = end
      this.cost.clear()
      this.cost.set(end, 0)
      const queue = [end]
      for (const cell of queue) {
        const n = this.cost.get(cell)! + 1
        for (const link of this.adjacent.get(cell)!) {
          if (this.cost.has(link)) continue
          this.cost.set(link, n)
          queue.push(link)
        }
      }
    }
    const distance = this.cost.get(from)!
    for (const link of this.adjacent.get(from)!)
      if (this.cost.get(link) === distance - 1) return this.clear(p, link, 0.28) ? link : from
    return from
  }
  path(p: Point, q: Point) {
    const start = this.at(p.x, p.z),
      end = this.at(q.x, q.z)
    if (!start || !end || start === end) return [q]
    const queue = [start],
      prev = new Map<Point, Point>([[start, start]])
    for (const a of queue) {
      if (a === end) break
      for (const b of this.adjacent.get(a)!) {
        if (!prev.has(b)) {
          queue.push(b)
          prev.set(b, a)
        }
      }
    }
    const path: Point[] = []
    for (let b = end; b !== start; b = prev.get(b)!) path.unshift(b)
    if (!this.clear(p, path[0], 0.28)) path.unshift(start)
    return path
  }
}
