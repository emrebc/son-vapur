import * as T from 'three'
import type { District, Point } from './map'
import type { Kit } from './props'
import { createSeededRandom } from './random'

const pi = Math.PI

// One cut-out sheet per floor finish. Scuffed edges expose the original
// tile and its reflection, including under the flashlight.
function guidePaint(metro: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 1536
  const g = canvas.getContext('2d')!
  const random = createSeededRandom(metro ? 235 : 531)
  g.fillStyle = metro ? '#d29c42' : '#30938d'
  g.fillRect(0, 0, 96, 1536)
  for (const x of [4, 86]) {
    g.fillStyle = metro ? '#ebc275' : '#d4d7bd'
    g.fillRect(x, 0, 6, 1536)
  }
  for (let n = 0; n < 5400; n++) {
    const x = random() * 96,
      y = random() * 1536
    g.fillStyle = n % 3 ? '#1e282638' : '#ffefd848'
    g.fillRect(x, y, random() * 3.3, random() * 5.7)
  }
  for (let i = 0; i < 215; i++) {
    const w = 0.7 + random() ** 3 * 9
    g.clearRect(i % 4 === 0 ? random() * 96 : i % 2 ? 0 : 96 - w, random() * 1536, w, 1 + random() ** 3 * 31)
  }
  for (let j = 0; j < 10; j++) {
    g.fillStyle = '#332c286e'
    g.fillRect(0, j * 153.6, 96, 2.5)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const paint = new T.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: metro ? 0.77 : 0.48 })
  paint.name = metro ? 'Platform guidance tiles' : 'Ward floor inlay'
  return paint
}

function grating(k: Kit, x: number, z: number, wet = false) {
  const y = wet ? -0.008 : 0.005
  k.box(k.metal, wet ? 0x94673a : 0x98a9a4, x, y, z, 0.691, 0.012, 0.358)
  k.box(k.flat, 0x142027, x, y + 0.006, z, 0.636, 0.009, 0.309)
  for (let j = -6; j <= 6; j++)
    k.box(k.metal, wet ? 0x857044 : 0x77817d, x + j * 0.047, y + 0.012, z, 0.024, 0.012, 0.312)
  for (const side of [-1, 1]) k.box(k.metal, 0x657271, x, y + 0.011, z + side * 0.154, 0.651, 0.012, 0.019)
}

function turnTile(k: Kit, metro: boolean) {
  k.box(k.flat, metro ? 0xe5ae54 : 0x43867d, 0, 0.005, 0, 0.532, 0.009, 0.532)
  if (metro) {
    const n = k.quality === 0 ? 3 : 5
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        k.pipe(0xf3d586, ((i - (n - 1) / 2) * 0.47) / n, 0.013, ((j - (n - 1) / 2) * 0.47) / n, 0.045, 0.012)
  } else {
    for (const a of [0, pi / 2]) k.sheet(k.flat, 0xe0e0c8, 0, 0.012 + a * 0.0004, 0, 0.333, 0.119, -pi / 2, a)
    for (const edge of [-1, 1]) k.box(k.metal, 0x9baca7, edge * 0.236, 0.011, 0, 0.011, 0.008, 0.476)
  }
}

function guidance(k: Kit, map: District, metro: boolean) {
  const paint = guidePaint(metro)
  const route = map.route
  const offset = metro ? -0.61 : 0.51
  // Intersect the two offset lines at every change of direction. The
  // decision tile covers the joint and leaves the actual task marker clear.
  const right = (p: Point, q: Point) => ({
    x: Math.sign(p.z - q.z),
    z: Math.sign(q.x - p.x),
  })
  const points = route.map((p, i) => {
    const incoming = i ? right(route[i - 1], p) : right(p, route[1])
    const outgoing = i + 1 < route.length ? right(p, route[i + 1]) : incoming
    const corner = incoming.x !== outgoing.x || incoming.z !== outgoing.z
    return {
      x: p.x + offset * (incoming.x + (corner ? outgoing.x : 0)),
      z: p.z + offset * (incoming.z + (corner ? outgoing.z : 0)),
      tile: corner || i === 1 || map.stops.includes(p),
    }
  })
  for (let i = 0; i < points.length - 1; i++) {
    const p = points[i],
      q = points[i + 1]
    const yaw = Math.atan2(q.x - p.x, q.z - p.z)
    const inset = p.tile ? 0.265 : 0.002
    const span = Math.hypot(q.x - p.x, q.z - p.z) - inset - (q.tile ? 0.265 : 0.002)
    k.at(p, yaw)
    if (p.tile) turnTile(k, metro)
    const z = inset + span / 2
    k.sheet(paint, 0xffffff, 0, 0.003, z, metro ? 0.302 : 0.223, span, -pi / 2)
    if (metro) {
      // Directional ribs end at each field of attention studs.
      for (let rib = -1; rib <= 1; rib++)
        k.box(k.flat, 0xf5ce7a, rib * 0.071, 0.008, z, 0.034, 0.011, span - 0.048)
    }
    if (i === 0 || i % 7 === 4) grating(k, metro ? 0.82 : 1.53, z + 0.59)
  }
}

function platformCases(k: Kit, map: District) {
  const disc = new T.CylinderGeometry(0.292, 0.292, 0.125, 24).rotateX(pi / 2)
  const trim = new T.TorusGeometry(0.256, 0.016, 5, 24)
  for (const [i, p] of [...map.cells.values()].entries()) {
    if (i % 4 !== 1) continue
    k.at(p)
    for (const edge of [-1, 1]) {
      k.box(k.metal, 0xb1aaa0, 0, 2.835 + edge * 0.254, -1, 3.006, 0.026, 0.185)
      k.box(k.metal, 0x748992, edge * 1.484, 2.835, -1, 0.035, 0.517, 0.18)
      k.box(k.metal, 0x4b5552, edge, 3.166, -1, 0.115, 0.17, 0.136)
      k.pipe(0x9baaa7, edge, 3.945, -1, 0.154, 0.067)
      k.box(k.aged, 0x889095, edge, 3.858, -1, 0.092, 0.188, 0.085)
    }
    k.label(
      i % 8 === 1 ? 'M2   /   HALİÇ' : 'SERVİS  HATTI',
      '#092f34',
      '#dfdfba',
      0,
      2.834,
      -1.068,
      2.89,
      0.46,
      pi
    )
    if (i % 12 === 1) {
      const x = -1.789
      k.box(k.metal, 0x566d73, x + 0.218, 2.84, -1, 0.32, 0.163, 0.086)
      k.part(disc, k.flat, 0x087b69, x, 2.84, -1, 1, 1, 1)
      k.part(trim, k.light, 0xd5e8ce, x, 2.84, -0.932, 1, 1, 1)
      for (const sign of [-1, 1]) {
        k.box(k.light, 0xddebd6, x + sign * 0.128, 2.84, -0.916, 0.048, 0.271, 0.046)
        k.box(k.light, 0xddebd6, x + sign * 0.062, 2.899, -0.916, 0.046, 0.181, 0.047, 0, 0, -sign * 0.676)
      }
    }
  }
}

// A graduated enamel staff in a pair of bronze runners. Its lower end
// continues below the reflection plane so there is no floating baseline.
function waterGauge(k: Kit, station: number) {
  const x = -0.41
  k.box(k.aged, 0x875831, x, 1.058, 0.063, 0.284, 2.473, 0.132)
  k.box(k.flat, 0xe3d3a6, x, 1.063, 0.132, 0.203, 2.382, 0.025)
  for (const side of [-1, 1]) {
    k.box(k.metal, 0xc09154, x + side * 0.126, 1.064, 0.137, 0.026, 2.426, 0.044)
    for (const y of [0.28, 1.914]) {
      k.box(k.aged, 0x906445, x + side * 0.19, y, 0.061, 0.12, 0.096, 0.105)
      k.pipe(0xe2b268, x + side * 0.205, y, 0.13, 0.043, 0.058, pi / 2)
    }
  }
  for (let i = 1; i <= 22; i++) {
    const major = i % 5 === 0
    k.box(
      k.flat,
      major ? 0x8a2615 : 0x222929,
      x + (major ? 0 : -0.05),
      i * 0.1,
      0.149,
      major ? 0.201 : 0.101,
      major ? 0.043 : 0.022,
      0.012
    )
  }
  k.box(k.aged, 0xad824b, x, 2.427, 0.075, 1.377, 0.417, 0.149)
  k.box(k.metal, 0x31514a, x, 2.427, 0.152, 1.313, 0.339, 0.031)
  k.label(
    ['MİRA   01', 'MİRA   02', 'MİRA   03'][station],
    '#142923',
    '#ddc596',
    x,
    2.427,
    0.171,
    1.09,
    0.279
  )
  for (const side of [-1, 1]) k.pipe(0xdeb769, x + side * 0.594, 2.427, 0.177, 0.06, 0.026, pi / 2)
}

function cisternBanks(k: Kit, map: District) {
  const random = createSeededRandom(372)
  const stone = new T.CylinderGeometry(0.462, 0.5, 1, 7)
  const ring = new T.TorusGeometry(0.137, 0.023, 6, 18)
  const s = map.side
  const sections = new Set<number>()
  map.walls.forEach((wall, i) => {
    if (Math.hypot(wall.x - map.arena.x, wall.z - map.arena.z) < s * 1.96) return
    const entry = wall.dir === 3 && Math.abs(wall.x + s / 2) < 0.01 && Math.abs(wall.z + s) < 0.01
    const section = Math.min(2, Math.floor((Math.max(0, -wall.z) * 3) / Math.abs(map.arena.z)))
    const gauge = entry || (section > 0 && !sections.has(section) && i % 3 !== 0 && wall.dir % 2 === 1)
    if (!gauge && (i % 5 !== 0 || Math.abs(wall.z) < s)) return
    k.at(wall, (-wall.dir * pi) / 2)
    if (gauge) {
      sections.add(section)
      waterGauge(k, section)
    }
    // Broken edges trace the masonry, leaving the flooded nave clear.
    for (let j = -3; j <= 3; j++) {
      if (j === 0 || (!gauge && random() < 0.36)) continue
      k.part(
        stone,
        k.stone,
        random() < 0.43 ? 0x9b8969 : 0xc2ad85,
        j * 0.762,
        -0.041 + random() * 0.026,
        0.406 + random() * 0.124,
        0.79 + random() * 0.207,
        0.126,
        0.88 + random() * 0.294,
        0.035 * (random() - 0.5),
        random(),
        0.043 * (random() - 0.5)
      )
    }
    if (!gauge) return
    grating(k, 0, 0.818, true)
    for (const side of [-1, 1]) k.box(k.stone, 0xbca781, side * 0.372, -0.037, 0.821, 0.113, 0.131, 0.48)
    k.box(k.aged, 0x85603b, -1.509, 0.054, 0.766, 0.257, 0.047, 0.121)
    k.part(ring, k.alloy, 0xb89153, -1.509, 0.077, 0.886, 1, 1, 1, -pi / 2 + 0.192)
  })
}

export function interiorFloors(k: Kit, map: District, chapter: string) {
  if (chapter === 'sarnic') cisternBanks(k, map)
  if (chapter === 'hastane' || chapter === 'metro') {
    guidance(k, map, chapter === 'metro')
    if (chapter === 'metro') platformCases(k, map)
  }
}
