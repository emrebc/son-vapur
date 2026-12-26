export type Point = { x: number; z: number }
export type Block = { x: number; z: number; w: number; d: number }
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
  side: number
  cells = new Map<string, Point>()
  walls: { x: number; z: number; dir: number }[] = []
  blocks: Block[] = []
  props: Block[] = []
  caches: Point[] = []
  route: Point[] = []
  arena: Point
  exit: Point
  constructor(public index: number) {
    this.side = [6.7, 6.7, 5.35, 6.25, 7][index]
    const s = this.side,
      sign = index === 1 ? -1 : 1
    const turns = [
      [
        [0, -3],
        [2, -3],
        [2, -6],
        [0, -6],
        [0, -9],
      ],
      [
        [0, -4],
        [3, -4],
        [3, -7],
        [1, -7],
        [1, -10],
      ],
      [
        [0, -3],
        [3, -3],
        [3, -5],
        [0, -5],
        [0, -8],
        [2, -8],
        [2, -11],
      ],
      [
        [0, -3],
        [-2, -3],
        [-2, -6],
        [1, -6],
        [1, -9],
        [-1, -9],
        [-1, -12],
      ],
      [
        [0, -4],
        [3, -4],
        [3, -7],
        [0, -7],
        [0, -11],
      ],
    ][index]
    const cell = (x: number, z: number) => {
      const p = { x: x * s * sign, z: z * s }
      this.cells.set(key(x * sign, z), p)
      return p
    }
    let x = 0,
      z = 0
    this.route.push(cell(0, 0))
    for (const [u, v] of turns) {
      while (x !== u || z !== v) {
        x += Math.sign(u - x)
        z += Math.sign(v - z)
        this.route.push(cell(x, z))
      }
    }
    this.arena = cell(x, z)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cell(x + i, z + j)
    this.exit = { x: this.arena.x, z: this.arena.z - s * 1.31 }
    const branches = [
      [
        [0, -2, -1, 0],
        [2, -5, 1, 0],
      ],
      [
        [0, -2, -1, 0],
        [3, -6, 1, 0],
        [1, -7, -1, 0],
      ],
      [
        [0, -1, -1, 0],
        [3, -4, 1, 0],
        [0, -6, -1, 0],
      ],
      [
        [0, -2, 1, 0],
        [-2, -5, -1, 0],
        [1, -8, 1, 0],
      ],
      [
        [0, -2, -1, 0],
        [3, -6, 1, 0],
        // Keep the pier's last supply detour before the captain's sightline.
        [0, -7, -1, 0],
      ],
    ][index]
    for (const [u, v, dx, dz] of branches) {
      cell(u + dx, v + dz)
      this.caches.push(cell(u + 2 * dx, v + 2 * dz))
    }
    for (const p of this.cells.values()) {
      directions.forEach(([dx, dz], dir) => {
        if (!this.at(p.x + dx * s, p.z + dz * s)) {
          const x = p.x + (dx * s) / 2,
            z = p.z + (dz * s) / 2
          this.walls.push({ x, z, dir })
          this.blocks.push({ x, z, w: dx ? 0.32 : s + 0.32, d: dz ? 0.32 : s + 0.32 })
        }
      })
    }
    this.blocks.push({ x: this.exit.x, z: this.exit.z - 0.42, w: 2.87, d: 1.0 })
    if (index < 3)
      for (const i of [1, 6, this.route.length - 5]) {
        const p = this.route[i]
        const side = this.at(p.x - s, p.z) ? 1 : -1
        // The first cab is parked diagonally. Its rear quarter needs extra
        // clearance from the shop window, including the protruding handle.
        const clearance = index === 0 && i === 1 ? 1.59 : 1.24
        const b = {
          x: p.x + side * (s / 2 - clearance),
          z: p.z,
          w: index === 2 ? 0.85 : 1.74,
          d: index === 2 ? 2 : 4,
        }
        if (!this.at(p.x + side * s, p.z) && !this.props.find((q) => dist(q, b) < 5)) {
          this.props.push(b)
          this.blocks.push(b)
        }
      }
  }
  at(x: number, z: number) {
    return this.cells.get(key(Math.round(x / this.side), Math.round(z / this.side)))
  }
  move(p: Point, dx: number, dz: number, r: number) {
    p.x += dx
    p.z += dz
    for (const b of this.blocks) {
      const x = p.x - clamp(p.x, b.x - b.w / 2, b.x + b.w / 2),
        z = p.z - clamp(p.z, b.z - b.d / 2, b.z + b.d / 2)
      const d2 = x * x + z * z
      if (d2 < r * r && d2 > 0) {
        const f = r / Math.sqrt(d2) - 1
        p.x += x * f
        p.z += z * f
      }
    }
  }
  // Slab intersection. A single occlusion rule for navigation and hitscan.
  range(p: Point, dx: number, dz: number, max = 65, margin = 0) {
    const ix = 1 / (dx || 1e-10),
      iz = 1 / (dz || 1e-10)
    for (const b of this.blocks) {
      const x = (b.x - p.x) * ix,
        z = (b.z - p.z) * iz
      const w = (b.w / 2 + margin) * Math.abs(ix),
        d = (b.d / 2 + margin) * Math.abs(iz)
      const a = Math.max(0, x - w, z - d)
      if (a < max && a <= Math.min(x + w, z + d)) max = a
    }
    return max
  }
  clear(p: Point, q: Point, r = 0) {
    const d = dist(p, q) || 0.0001
    return this.range(p, (q.x - p.x) / d, (q.z - p.z) / d, d, r) >= d
  }
  path(p: Point, q: Point) {
    const start = this.at(p.x, p.z),
      end = this.at(q.x, q.z)
    if (!start || !end || start === end) return [q]
    const queue = [start],
      prev = new Map<Point, Point>([[start, start]])
    for (const a of queue) {
      if (a === end) break
      for (const [x, z] of directions) {
        const b = this.at(a.x + x * this.side, a.z + z * this.side)
        if (b && !prev.has(b)) {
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
