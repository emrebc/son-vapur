import * as T from 'three'
import { chapters } from './campaign'
import type { District, Point } from './map'
import type { Kit } from './props'
import { createSeededRandom } from './random'

// Metres in the support plane, followed by height above it. On a window
// the second axis runs down the pane and the third points into the room.
type Vertex = [number, number, number]
type Random = () => number
const matte = 0,
  glass = 1,
  iron = 2,
  damp = 3

// One packed roughness / metalness lookup for the entire chapter. No
// transparent sorting, extra environment passes or per-frame uniforms.
function finish() {
  const orm = new T.DataTexture(
    new Uint8Array([255, 228, 0, 255, 255, 49, 0, 255, 255, 143, 156, 255, 255, 117, 0, 255]),
    4,
    1
  )
  orm.needsUpdate = true
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughnessMap: orm,
    metalnessMap: orm,
    roughness: 1,
    metalness: 1,
  })
  material.name = 'weathering'
  return material
}

class Batch {
  positions: number[] = []
  colors: number[] = []
  uvs: number[] = []
  private color = new T.Color()
  private origin = new T.Vector3()
  private cos = 1
  private sin = 0
  private vertical = false

  constructor(readonly z: number) {}

  at(p: Point, angle: number, height: number, vertical = false) {
    this.origin.set(p.x, height, p.z - this.z)
    this.cos = Math.cos(angle)
    this.sin = Math.sin(angle)
    this.vertical = vertical
  }

  face(a: Vertex, b: Vertex, c: Vertex, color: number, material: number, shade = 1) {
    const rgb = this.color.setHex(color).multiplyScalar(shade)
    for (const [u, v, h] of [a, b, c]) {
      const z = this.vertical ? h : v
      this.positions.push(
        this.origin.x + u * this.cos + z * this.sin,
        this.origin.y + (this.vertical ? -v : h),
        this.origin.z - u * this.sin + z * this.cos
      )
      this.colors.push(rgb.r, rgb.g, rgb.b)
      this.uvs.push((material + 0.5) / 4, 0.5)
    }
  }

  geometry() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2))
    geometry.computeVertexNormals()
    geometry.userData.detail = true
    return geometry
  }
}

// A tapered scar, with a blunt start and a fine exit. Negating the
// perpendicular keeps the winding facing out of the support plane.
function scar(b: Batch, a: Vertex, end: Vertex, width: number, color: number, finish: number) {
  const dx = end[0] - a[0],
    dz = end[1] - a[1]
  const s = width / Math.hypot(dx, dz)
  b.face(a, end, [a[0] + dz * s, a[1] - dx * s, a[2]], color, finish)
}

// Broken glass has a shallow, chipped glint along one edge. Masonry has
// a much higher crown so that adjacent facets catch different lighting.
function chips(
  b: Batch,
  r: Random,
  x: number,
  z: number,
  n: number,
  scale: number,
  colors: number[],
  kind: number
) {
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2,
      spread = Math.sqrt(r())
    const u = x + Math.cos(a) * spread * 0.46,
      v = z + Math.sin(a) * spread * 0.16
    const radius = scale * (0.38 + 0.62 * r()) * (1 - 0.44 * spread)
    const height = kind === glass ? 0.001 + r() * 0.003 : radius * (0.17 + r() * 0.36)
    const color = colors[Math.floor(r() * colors.length)]
    const count = kind === glass ? 3 : 4
    const edge: Vertex[] = []
    for (let j = 0; j < count; j++) {
      const angle = a + ((j + r() * 0.33) * Math.PI * 2) / count
      const size = radius * (0.76 + 0.43 * r())
      edge.push([u + Math.cos(angle) * size, v - Math.sin(angle) * size * 0.79, 0.0016])
    }
    const peak: Vertex = [u, v, height + 0.002]
    if (kind === glass) {
      peak[0] = u * 0.15 + (edge[0][0] + edge[1][0]) * 0.425
      peak[1] = v * 0.15 + (edge[0][1] + edge[1][1]) * 0.425
    }
    for (let j = 0; j < count; j++) {
      const light = kind === glass && j === 0 ? 0xb9dad6 : color
      b.face(peak, edge[j], edge[(j + 1) % count], light, kind, 0.63 + r() * 0.48)
    }
  }
}

// Two creases lift the end of a folded ticket or triage form. The stripe
// and faded print are embedded in the paper, so no coplanar text quads.
function paper(b: Batch, x: number, z: number, angle: number, size: number, stripe: number) {
  const c = Math.cos(angle) * size,
    s = Math.sin(angle) * size
  const point = (u: number, v: number, h: number): Vertex => [
    x + c * u - s * v,
    z + s * u + c * v,
    0.003 + size * h,
  ]
  const rows = [-0.5, -0.41, -0.32, -0.02, 0.035, 0.11, 0.138, 0.2, 0.225, 0.36, 0.5]
  const ink = 0x948f7c,
    stock = 0xd0c7ad
  const colors = [stock, stripe, stock, ink, stock, ink, stock, ink, stock, stock]
  let left = point(-0.31, rows[0], 0.009),
    right = point(0.31, rows[0], 0.075)
  for (const [i, color] of colors.entries()) {
    const v = rows[i + 1],
      tip = i === colors.length - 1
    const l = point(-0.31, v, tip ? 0.081 : 0)
    const h = Math.max(0, -v - 0.32) * 0.42
    const r = point(tip ? 0.23 : 0.31, v, h)
    b.face(left, l, right, color, matte)
    b.face(right, l, r, color, matte, tip ? 0.71 : 1)
    left = l
    right = r
  }
}

function fracture(b: Batch, r: Random, x: number, detail: boolean) {
  // Train doors in transit.platform carry a 55 mm pane centred at 160 mm.
  const z = 0.189
  const center: Vertex = [x, 0, z]
  let previous: Vertex | undefined
  for (let j = 0; j <= 8; j++) {
    const a = (j * Math.PI) / 4
    const ray = (length: number, twist: number): Vertex => [
      x + Math.cos(a + twist) * length,
      Math.sin(a + twist) * length * 1.21,
      z,
    ]
    const joint = ray(0.035 + 0.043 * r(), 0)
    if (previous) scar(b, previous, joint, 0.003, 0x69848a, glass)
    if (j < 8) {
      scar(b, center, joint, 0.009, 0xb2c8bd, glass)
      const end = ray(0.115 + r() * 0.145, r() * 0.33 - 0.165)
      scar(b, joint, end, 0.0038, 0x98aba9, glass)
      if (detail && j % 2) scar(b, joint, ray(0.138, 0.28), 0.0023, 0x829b9b, glass)
    }
    previous = joint
  }
}

function leaves(b: Batch, r: Random, x: number, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    const a = r() * 6.28,
      length = 0.045 + r() * 0.055
    const dx = Math.cos(a) * length,
      dz = Math.sin(a) * length
    const u = x + (r() - 0.5) * 0.77,
      v = z + (r() - 0.5) * 0.56
    const base: Vertex = [u - dx, v - dz, 0.003],
      tip: Vertex = [u + dx, v + dz, 0.01]
    const color = [0x9b7427, 0x828238, 0x654028][i % 3]
    b.face(base, tip, [u + dz * 0.46, v - dx * 0.46, 0.019], color, damp)
    b.face(tip, base, [u - dz * 0.38, v + dx * 0.38, 0.009], color, damp, 0.69)
  }
}

// Abrasion follows sliding metal and wheel tracks. The longest marks
// have thinner broken neighbours rather than evenly spaced parallel bars.
function drag(b: Batch, r: Random, x: number, z: number, color: number, kind: number) {
  const length = 0.54 + r() * 0.49
  for (let i = 0; i < 7; i++) {
    const u = x + (r() - 0.5) * 0.11,
      v = z + (r() - 0.5) * 0.41
    const d = length * (0.26 + 0.74 * r())
    scar(b, [u, v, 0.0018], [u + d, v + d * 0.08, 0.0018], 0.005 + r() * 0.016, color, kind)
  }
}

const shards = [0x57787d, 0x769591, 0x395157]
const mortar = [0x706456, 0x978773, 0x655040, 0x8c7860]

export function weathering(k: Kit, map: District): void {
  const key = chapters[map.chapter].key,
    side = map.side
  const zones = new Map<number, Batch>()
  const tier = k.quality
  const count = [5, 8, 12][tier]
  const floor = key === 'tersane' ? -0.0015 : key === 'iskele' ? -0.001 : 0
  const batch = (point: Point) => {
    const z = Math.floor((point.z + 6) / 15) * 15
    let b = zones.get(z)
    if (!b) {
      b = new Batch(z)
      zones.set(z, b)
    }
    return b
  }
  // Keep each vignette reproducible even if a neighbouring wall or the
  // quality tier changes. No calls to the layout and scenery random streams.
  const random = (point: Point, salt: number) =>
    createSeededRandom(
      0x395342 ^ (map.chapter << 24) ^ Math.round(point.x * 1327) ^ Math.round(point.z * 7057) ^ salt
    )

  for (const [i, p] of map.props.entries()) {
    const inward = Math.sign((map.at(p.x, p.z)?.x ?? 0) - p.x) || 1
    const b = batch(p),
      r = random(p, 517)
    b.at(p, 0, 0)
    if (key === 'hastane') {
      paper(b, inward * 0.83, -0.19, 0.47 + r(), 0.292, 0x257771)
      chips(b, r, inward * 0.97, 0.29, count, 0.053, shards, glass)
    } else if (key === 'balat' && i === 0) {
      leaves(b, r, inward * 1.22, 1.59, count)
      paper(b, inward * 1.31, 1.18, 0.92, 0.172, 0x68553b)
    } else {
      // Lenses break at the damaged corner, with red tail light fragments
      // beside the car facing away from the player in Galata.
      const tail = (key === 'galata' && i === 0) || (key !== 'kopru' && i === 1)
      chips(
        b,
        r,
        inward * 0.71,
        2.64,
        count,
        0.077,
        tail ? [0x902619, 0x641612, 0x763726] : [0xa27d48, ...shards],
        glass
      )
      b.at(p, -Math.PI / 2, 0)
      drag(b, r, 2.32, -inward * 0.72, 0x282424, damp)
    }
  }

  for (const wall of map.walls) {
    const { x, z, dir } = wall
    const r = random(wall, dir)
    const first = Math.abs(x) === side / 2 && z === -side
    if (!first && (z >= 0 || r() > [0.17, 0.29, 0.41][tier])) continue
    if (dir % 2 === 0 && ['tersane', 'iskele', 'vapur'].includes(key)) continue
    // Leave space for an entire cluster before adding it. A long east-west
    // street still submits at most one detail batch in this 15 m depth band.
    const b = batch(wall)
    if (!first && b.positions.length / 9 > [240, 480, 800][tier]) continue
    const yaw = (-dir * Math.PI) / 2
    const u = first ? (dir === 1 ? 1.28 : -1.28) : (r() - 0.5) * 2.72
    b.at(wall, yaw, floor)
    if (key === 'metro') {
      const train = dir === 1 || (dir === 3 && z < -11 * side)
      if (train) {
        // The broken pane and its fan of shards share the same door.
        // The two platform safety strips occupy depths 0.485–0.88 m.
        const door = r() < 0.5 ? 0.415 : -0.415
        b.at(wall, yaw, 1.76 + r() * 0.09, true)
        fracture(b, r, door, tier > 0)
        b.at(wall, yaw, 0)
        chips(b, r, door, 1.19, count, 0.088, shards, glass)
        paper(b, door + 0.56, 1.39, r() * Math.PI, 0.16, 0x107570)
      } else {
        chips(b, r, u, 0.53, count, 0.073, [0x838781, 0xa1a697, 0x2b6769], matte)
        drag(b, r, u, 1.02, 0x252526, matte)
      }
    } else if (key === 'sarnic') {
      // A fractured course at a column foot. Tops sit above the -12 mm
      // waterline while the bottom edge disappears beneath it.
      b.at(wall, yaw, -0.021)
      chips(b, r, side / 2 - 1.07, 0.71, count, 0.155, [0x70432e, 0x987144, 0x524d37], damp)
    } else if (key === 'tersane') {
      // Keep the shards inboard of the rail and painted safety line.
      drag(b, r, u, 1.77, 0x9e9586, iron)
      chips(b, r, u, 1.86, count, 0.064, [0x905033, 0xb7833a, 0x69503f], iron)
    } else if (key === 'iskele' || key === 'vapur') {
      const cabin = key === 'vapur' && z < -4 * side && z > -17 * side
      const edge = key === 'iskele' ? 1.36 : cabin ? 1.17 : 0.72
      chips(
        b,
        r,
        u,
        edge,
        count,
        0.058,
        cabin ? shards : [0x886348, 0xb69868, 0xdfd3b8],
        cabin ? glass : matte
      )
      paper(b, u - 0.54, edge + 0.23, r() * Math.PI, 0.165, 0x3a6672)
    } else if (key === 'kopru') {
      chips(b, r, u, 0.51, count, 0.07, [0x403830, 0x565551, 0x905526], matte)
      drag(b, r, u, 0.48, 0x272624, matte)
    } else if (key === 'hastane') {
      chips(b, r, u, 0.61, count, 0.061, [0x94a7a0, 0xadada0, 0x848373], matte)
      if (r() < 0.38) paper(b, u - 0.63, 0.83, r() * Math.PI, 0.232, 0x983e2e)
    } else {
      // A gutter at 1.10 m runs along the kerb. Keep the broken render
      // below the lip, and the occasional wet leaves just outboard of it.
      const rain = map.index === 0
      chips(b, r, u, 1.39, count, 0.079, mortar, rain ? damp : matte)
      if (key !== 'karakoy' && r() < 0.53) leaves(b, r, u - 0.62, 1.61, count)
    }
  }
  const material = finish()
  for (const b of zones.values()) {
    if (!b.positions.length) continue
    k.at({ x: 0, z: b.z })
    k.part(b.geometry(), material, 0xffffff, 0, 0, 0, 1, 1, 1)
  }
}
