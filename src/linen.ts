import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createSeededRandom } from './random'
import type { Kit } from './props'

const tau = Math.PI * 2
type Textile = 'mattress' | 'pillow' | 'towel'

// Draw into cloth UV space. A stain wets the fibres and changes the highlight
// without adding another layer of geometry or lifting the stain off the fabric.
function fabric(kind: Textile) {
  const bed = kind === 'mattress',
    towel = kind === 'towel'
  const rand = createSeededRandom(bed ? 203 : towel ? 934 : 84)
  const canvas = document.createElement('canvas')
  const width = (canvas.width = 512),
    height = (canvas.height = bed ? 1024 : towel ? 768 : 384)
  const c = canvas.getContext('2d')!
  c.fillStyle = bed ? '#678182' : towel ? '#c1bfaa' : '#c3bfa7'
  c.fillRect(0, 0, width, height)
  function spot(x: number, y: number, rx: number, ry: number, color: string, angle = 0) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, rx, ry, angle, 0, tau)
    c.fill()
  }
  for (let i = 0; i < 850; i++)
    spot(
      rand() * width,
      rand() * height,
      rand() * 66,
      rand() * 28,
      rand() > 0.4 ? '#43392e07' : '#f6dbba09',
      rand() * tau
    )
  if (bed) {
    // Contact under the pillow and the over-rail towel.
    for (let i = 0; i < 32; i++) {
      spot(252, 165, 225 - i, 145 - i, '#0b141707', 0.014)
      spot(407, 649, 167 - i, 151 - i, '#14131805', -0.26)
    }
  }
  c.lineWidth = 1.5
  c.setLineDash([4, 3])
  for (const inset of [13, 17]) {
    c.strokeStyle = '#20222677'
    c.strokeRect(inset, inset, width - 2 * inset, height - 2 * inset)
    c.strokeStyle = '#f2eee877'
    c.strokeRect(inset + 1, inset + 1, width - 2 * inset - 2, height - 2 * inset - 2)
  }
  if (towel) {
    c.fillStyle = '#416365'
    for (const y of [23, height - 52]) {
      c.fillRect(0, y, width, 6)
      c.fillRect(0, y + 12, width, 16)
    }
  }
  if (bed || towel) {
    const cx = bed ? 315 : 276,
      cy = bed ? 646 : 157
    // Uneven pools, soaked edge, dragged streaks and isolated pin drops.
    for (let i = 0; i < 2200; i++) {
      const angle = rand() * tau,
        fall = rand() ** 2
      const radius =
        (0.62 + 0.12 * Math.sin(5 * angle) + 0.29 * Math.sin(angle * 3) + 0.08 * Math.sin(angle * 17)) * fall
      const x = cx + radius * (bed ? 168 : 278) * Math.cos(angle)
      const y = cy + radius * (bed ? 119 : 183) * Math.sin(angle) + (x - cx) * 0.39
      const size = 0.6 + rand() ** 2 * (1 - fall) * 29
      spot(x, y, size * 1.27, size, 0.6 < rand() ? '#430d0e65' : '#6e20167b', angle)
    }
    for (let i = 0; i < 250; i++) {
      const x = cx + (rand() - 0.58) * 363,
        y = cy + (rand() - 0.48) * 287
      const d = 0.44 + rand() ** 6 * 6
      spot(x, y, d * 1.63, d, '#531512b6', 0.44 + rand() * 0.4)
    }
    for (let i = 0; i < 280; i++) {
      const m = rand() * 94
      spot(
        cx - 14 - m * 1.48,
        cy - m * 0.84 + rand() * 60,
        rand() * 23,
        0.3 + rand() * 1.4,
        '#5613105f',
        0.48
      )
    }
  }
  const pixels = c.getImageData(0, 0, width, height)
  const rough = document.createElement('canvas')
  rough.width = width
  rough.height = height
  const r = rough.getContext('2d')!,
    surface = r.createImageData(width, height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const damp = pixels.data[i] - pixels.data[i + 1] > 26
      const weave = bed ? 0 : ((((x >> 1) + (y >> 1)) % 2) - 0.5) * 16
      const noise = (rand() - 0.5) * 28 + weave
      for (let j = 0; j < 3; j++) pixels.data[i + j] += noise * (damp ? 0.57 : 1)
      surface.data[i] = 124 + noise * 2.1
      surface.data[i + 1] = (bed ? (damp ? 103 : 174) : damp ? 164 : 234) + noise
      surface.data[i + 3] = 255
    }
  c.putImageData(pixels, 0, 0)
  r.putImageData(surface, 0, 0)
  const colour = new T.CanvasTexture(canvas),
    pattern = new T.CanvasTexture(rough)
  colour.colorSpace = T.SRGBColorSpace
  colour.anisotropy = pattern.anisotropy = 6
  return new T.MeshStandardMaterial({
    map: colour,
    bumpMap: pattern,
    bumpScale: bed ? 0.0012 : 0.002,
    roughnessMap: pattern,
    side: towel ? T.DoubleSide : T.FrontSide,
  })
}

// The full-size mattress has a 35 mm edge radius in every axis. Reproject the
// top wrap with reserve UV space for the sidewalls rather than scaling a cube.
function pad() {
  const g = new RoundedBoxGeometry(0.822, 0.123, 1.966, 4, 0.035)
  const { position: p, uv } = g.attributes
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i)
    const drop = 0.0615 - y
    uv.setXY(
      i,
      0.5 + (x + Math.sign(x) * drop * Math.abs(x / 0.411) ** 18) / 1.085,
      0.5 - (z + Math.sign(z) * drop * Math.abs(z / 0.983) ** 39) / 2.23
    )
  }
  return g
}
function cushion() {
  const g = new T.SphereGeometry(1, 96, 40)
  const p = g.attributes.position
  const flatten = (a: number) => Math.sign(a) * Math.abs(a) ** 0.42
  for (let i = 0; i < p.count; i++) {
    const u = flatten(p.getX(i)),
      v = flatten(p.getZ(i)),
      h = p.getY(i)
    const crease =
      Math.cos(31 * u - 6 * v) * Math.sin(22 * v + 4 * u) * Math.max(Math.abs(u), Math.abs(v)) ** 6
    const rim = Math.exp(-Math.abs(h) * 13)
    // Sewn edges follow the pillowcase perimeter without pinching at the top pole.
    g.attributes.uv.setXY(i, 0.5 + u * (0.46 + 0.034 * rim), 0.5 - v * (0.449 + 0.046 * rim))
    const depression = Math.exp(-((u + 0.12) ** 2 * 4 + (v - 0.15) ** 2 * 3)) * Math.max(h, 0)

    p.setXYZ(
      i,
      u * (0.294 + rim * 0.014 + crease * 0.006),
      0.062 * flatten(h) - 0.016 * depression + 0.01 * crease + 0.005 * Math.sin(v * 8 + u * 3),
      v * (0.201 + rim * 0.012 + 0.007 * crease)
    )
  }
  g.computeVertexNormals()
  return g
}
function drape() {
  const g = new T.PlaneGeometry(1, 1, 52, 82)
  const { position: p, uv } = g.attributes
  const profile = new T.CatmullRomCurve3(
    [
      [0.082, 0.899],
      [0.164, 0.9],
      [0.254, 0.92],
      [0.32, 0.969],
      [0.368, 1.052],
      [0.393, 1.063],
      [0.421, 1.042],
      [0.443, 0.954],
      [0.45, 0.812],
      [0.469, 0.672],
      [0.48, 0.593],
    ].map(([x, y]) => new T.Vector3(x, y, 0))
  )
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i) - 0.5,
      t = 1 - uv.getY(i),
      q = profile.getPointAt(t)
    const end = Math.max(0, (t - 0.49) * 2)
    const wave = Math.sin(21 * u + 2 * t) + 0.34 * Math.cos(48 * u - 1.6 * t) + 0.21 * Math.sin(62 * u + 0.4)
    const hem = Math.abs(u) > 0.47 || t < 0.017 || t > 0.98 ? 0.002 : 0
    const x = q.x + end * (wave * 0.029 + hem) + Math.max(0, 0.29 - t) * (0.09 * Math.cos(7 * u) + u * 0.22)
    const y =
      q.y +
      Math.max(0, 0.46 - t) * (0.011 * wave + 0.014) * (1 - Math.exp(-45 * (u + 0.15) ** 2)) +
      end * end * (0.034 * Math.sin(u * 7) - 0.021 * wave) +
      hem
    p.setXYZ(i, x, y, 0.314 - u * (0.445 - 0.083 * Math.sin(t * 3.58)) + 0.048 * Math.sin(6 * t))
  }
  g.computeVertexNormals()
  return g
}
function makeLinen() {
  return {
    pad: pad(),
    vinyl: fabric('mattress'),
    cushion: cushion(),
    cover: fabric('pillow'),
    drape: drape(),
    towel: fabric('towel'),
    count: 0,
  }
}
const resources = new WeakMap<Kit, ReturnType<typeof makeLinen>>()
export function bedding(k: Kit) {
  let set = resources.get(k)
  if (!set) {
    set = makeLinen()
    resources.set(k, set)
  }
  const alternate = set.count++ % 2 !== 0
  k.part(set.pad, set.vinyl, 0xffffff, 0, 0.836, 0, 1, 1, 1)
  k.part(
    set.cushion,
    set.cover,
    0xffffff,
    alternate ? 0.029 : 0,
    0.936,
    -0.666,
    1,
    1,
    1,
    -0.025,
    alternate ? -0.153 : 0.071,
    0.027
  )
  if (!alternate) k.part(set.drape, set.towel, 0xffffff, 0, 0, 0, 1, 1, 1)
}
