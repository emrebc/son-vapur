import { sizes, tradeArt } from './signage'
import * as T from 'three'
import type { Kit } from './props'
import { createSeededRandom } from './random'
const PI = Math.PI

function detail<TGeometry extends T.BufferGeometry>(g: TGeometry) {
  g.userData.detail = true
  return g
}

// Carved strips run along local X. Each point is a moulding profile (height,
// projection). A separate face per facet keeps sharp arrises and continuous UVs.
function moulding(profile: number[][]) {
  const vertices: number[] = [],
    indices: number[] = [],
    uv: number[] = []
  for (let j = 1; j < profile.length; j++) {
    const [y0, z0] = profile[j - 1],
      [y1, z1] = profile[j]
    const n = vertices.length / 3
    vertices.push(-0.5, y0, z0, 0.5, y0, z0, -0.5, y1, z1, 0.5, y1, z1)
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
    uv.push(0, y0 + 0.5, 1, y0 + 0.5, 0, y1 + 0.5, 1, y1 + 0.5)
  }
  const g = new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return detail(g)
}

const crown = moulding([
  [-0.5, 0],
  [-0.5, 0.344],
  [-0.422, 0.543],
  [-0.224, 0.551],
  [-0.208, 0.433],
  [-0.09, 0.433],
  [-0.046, 0.589],
  [0.174, 0.645],
  [0.259, 0.737],
  [0.293, 0.91],
  [0.39, 1],
  [0.475, 1],
  [0.5, 0.961],
  [0.5, 0],
])
const bead = moulding([
  [-0.5, 0],
  [-0.5, 0.42],
  [-0.388, 0.75],
  [-0.272, 0.958],
  [0.272, 0.958],
  [0.37, 0.775],
  [0.5, 0.46],
  [0.5, 0],
])
const rib = moulding([
  [-0.5, 0],
  [-0.368, 0.032],
  [-0.317, 0.329],
  [-0.271, 0.357],
  [-0.191, 0.972],
  [-0.126, 1],
  [0.074, 1],
  [0.235, 0.743],
  [0.5, 0.021],
])
const cornice = moulding([
  [-0.5, 0],
  [-0.44, 0.513],
  [-0.372, 0.566],
  [-0.086, 0.553],
  [0.014, 0.461],
  [0.14, 0.449],
  [0.27, 0.582],
  [0.386, 0.763],
  [0.462, 0.997],
  [0.5, 0],
])
const slab = moulding([
  [-0.5, 0],
  [-0.5, 0.89],
  [-0.394, 0.989],
  [0.306, 0.995],
  [0.451, 0.943],
  [0.5, 0.798],
  [0.5, 0],
])
const nail = detail(new T.CylinderGeometry(0.5, 0.5, 1, 6))
const curbShape = new T.Shape()
curbShape.moveTo(-0.483, -0.496)
curbShape.lineTo(0.474, -0.503)
curbShape.lineTo(0.494, -0.329)
curbShape.lineTo(0.485, 0.375)
curbShape.lineTo(0.457, 0.491)
curbShape.lineTo(-0.461, 0.499)
curbShape.lineTo(-0.497, 0.337)
curbShape.lineTo(-0.493, -0.274)
curbShape.lineTo(-0.483, -0.496)
const curbStone = new T.ExtrudeGeometry(curbShape, {
  depth: 0.791,
  bevelEnabled: true,
  bevelSegments: 2,
  bevelThickness: 0.094,
  bevelSize: 0.008,
})
curbStone.translate(0, 0, -0.395)
const rim = detail(new T.TorusGeometry(0.5, 0.056, 4, 12))
const tile = detail(new T.BoxGeometry())
const shade = detail(new T.CylinderGeometry(0.089, 0.283, 0.245, 20))
const bulb = detail(new T.SphereGeometry(0.5, 12, 7))
const strut = detail(new T.CylinderGeometry(0.5, 0.5, 1, 9))
const body = detail(
  new T.LatheGeometry(
    [
      new T.Vector2(0.146, 0.079),
      new T.Vector2(0.168, 0.121),
      new T.Vector2(0.169, 0.177),
      new T.Vector2(0.138, 0.227),
      new T.Vector2(0.12, 0.254),
      new T.Vector2(0.112, 0.436),
      new T.Vector2(0.096, 0.814),
      new T.Vector2(0.108, 0.841),
      new T.Vector2(0.109, 0.917),
      new T.Vector2(0.088, 0.935),
      new T.Vector2(0.074, 1.051),
      new T.Vector2(0.063, 1.114),
    ],
    16
  )
)
const metal = 0x323437,
  brass = 0x9a8057
const jagged = new T.Shape()
const random = createSeededRandom(18)
for (let i = 0; i < 25; i++) {
  const a = (i / 24) * PI * 2,
    t = 0.286 + random() * 0.217
  if (i === 0) jagged.moveTo(t, 0)
  else jagged.lineTo(Math.cos(a) * t, Math.sin(a) * t)
}
jagged.closePath()
const hole = detail(
  new T.ExtrudeGeometry(jagged, { bevelSize: 0.009, bevelThickness: 0.024, bevelSegments: 1, depth: 0.2 })
)
const facadePanes = new WeakMap<Kit, T.MeshStandardMaterial>()
function pane(k: Kit) {
  let m = facadePanes.get(k)
  if (!m) {
    m = k.glass.clone()
    m.onBeforeCompile = k.glass.onBeforeCompile
    m.customProgramCacheKey = k.glass.customProgramCacheKey
    m.transparent = true
    m.opacity = 0.263
    m.depthWrite = false
    m.roughness = 0.135
    m.envMapIntensity = 1.6
    facadePanes.set(k, m)
  }
  return m
}

export function sill(k: Kit, x: number, y: number, z: number, color: number, lit: boolean, bay: boolean) {
  // Weatherboards, recessed curtains in relief and a projecting stone sill.
  const wood = lit ? 0x6f4e36 : 0x524d43
  for (const sign of [-1, 1]) {
    k.part(bead, k.wood, wood, x + sign * 0.635, y, z + 0.092, 2.032, 0.103, 0.076, 0, 0, PI / 2)
    k.part(slab, k.stone, color, x + sign * 0.742, y, z + 0.067, 2.067, 0.114, 0.132, 0, 0, PI / 2)
    if (lit || bay) {
      for (let j = 0; j < 4; j++)
        k.part(
          tile,
          k.aged,
          lit ? 0xbda686 : 0x46392f,
          x + sign * (0.581 - j * 0.055),
          y + 0.014,
          z + 0.101 + (j % 2) * 0.013,
          0.061,
          1.896,
          0.019,
          0,
          sign * 0.214
        )
    }
  }
  k.sheet(pane(k), lit ? 0x918461 : 0x214464, x, y, z + 0.138, 1.237, 1.925)
  k.part(crown, k.stone, color, x, y + 1.098, z + 0.083, 1.694, 0.225, 0.219)
  k.part(bead, k.stone, color, x, y - 1.003, z + 0.116, 1.628, 0.097, 0.171)
  const upper = bay ? 1.27 : 1.24
  for (const sign of [-1, 1]) {
    k.part(cornice, k.aged, color, x + sign * 0.63, y - 0.1 - 1.015, z + 0.119, 0.101, 0.203, 0.136)
    k.part(bead, k.wood, wood, x + sign * 0.302, y + 0.309, z + 0.134, 0.596, 0.054, 0.032)
    if (bay) {
      k.part(
        bead,
        k.stone,
        color,
        x + sign * 0.394,
        y + upper - 0.015,
        z + 0.086,
        0.854,
        0.068,
        0.088,
        0,
        0,
        -sign * 0.211
      )
    }
  }
  if (lit) {
    k.part(strut, k.metal, 0x53442f, x + 0.151, y + 0.751, z + 0.108, 0.018, 0.471, 0.018)
    k.part(shade, k.aged, 0xba7939, x + 0.151, y + 0.481, z + 0.106, 0.655, 0.573, 0.413)
  }
}
export function exterior(k: Kit, s: number, roof: number, n: number, color: number) {
  k.part(crown, k.stone, color, 0, 3.484, 0.136, s, 0.237, 0.328)
  k.part(crown, k.stone, color, 0, roof - 0.064, 0.14, s, 0.227, 0.314)
  for (const a of [-1, 1]) {
    const x = a * (s * 0.5 - 0.166)
    for (let j = 0; j < 9; j++) {
      const w = j % 2 ? 0.221 : 0.294
      k.part(slab, k.stone, j % 3 ? color : 0x8d7b68, x, 0.285 + j * 0.373, 0.194, w, 0.361, 0.082)
    }
    for (const h of [0.313, 2.193, 3.328]) {
      k.part(strut, k.metal, metal, x - a * 0.076, h, 0.302, 0.118, 0.068, 0.118)
      k.part(tile, k.alloy, metal, x - a * 0.076, h, 0.237, 0.154, 0.041, 0.194)
    }
    k.part(cornice, k.stone, color, x, 3.193, 0.183, 0.298, 0.29, 0.151)
    k.part(bead, k.stone, color, x, 0.136, 0.186, 0.299, 0.19, 0.18)
  }
  for (let j = 0; j < 20; j++) {
    k.part(tile, k.stone, color, (j - 9.5) * 0.319, 3.342, 0.32, 0.129, 0.096, 0.093)
  }
  // Irregular exposed brick fragments and hairline patch seams between windows.
  for (let i = 0; i < 3; i++) {
    const x = (i % 2 === 0 ? -1 : 1) * (i % 3 === 0 ? 2.845 : 1.044)
    const y = 3.89 + ((i * 1.771 + n * 0.293) % (roof - 3.87))
    const w = i % 3 === 0 ? 0.305 : 0.434
    k.part(hole, k.stone, 0x72654a, x, y, 0.14, w + 0.087, 0.962, 0.036)
    k.part(hole, k.brick, 0xaf7d61, x, y, 0.151, w, 0.873, 0.035)
  }
}
export function balcony(k: Kit, y: number, z: number, trim: number) {
  const front = z + 0.664
  k.part(crown, k.stone, trim, 0, y - 1.207, z + 0.46, 4.738, 0.19, 0.204)
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.382
    k.part(rim, k.metal, 0x3d3831, x, y - 0.727, front, 0.327, 0.417, 0.436)
    if (i % 2 === 0) k.part(nail, k.metal, brass, x, y - 0.731, front + 0.018, 0.079, 0.033, 0.079, PI / 2)
  }
  for (const a of [-1, 1]) {
    for (const h of [-0.31, -0.409, -1.044])
      k.part(strut, k.metal, metal, 2.284 * a, y + h, z + 0.337, 0.043, 0.636, 0.043, PI / 2)
    k.part(cornice, k.stone, trim, a * 1.831, y - 1.473, z + 0.119, 0.185, 0.369, 0.402)
  }
}
// The lower shutter panels collect damp and tracks of oxidised metal. The
// opaque rolled steel stays under a sparse layer of chipped varnish.
const drips = new WeakMap<Kit, T.MeshBasicMaterial>()
function runOff(k: Kit) {
  const existing = drips.get(k)
  if (existing) return existing
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!,
    r = createSeededRandom(412)
  const grime = g.createLinearGradient(0, 0, 0, 512)
  grime.addColorStop(0, '#191915b7')
  grime.addColorStop(0.1, '#140c0800')
  grime.addColorStop(0.71, '#23110700')
  grime.addColorStop(1, '#251b15c7')
  g.fillStyle = grime
  g.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 250; i++) {
    const x = r() * 1024,
      y = r() > 0.43 ? 512 - 118 * r() ** 3 : r() * 472
    const grad = g.createLinearGradient(x, y - 91, x, y + 149)
    grad.addColorStop(0, '#18100400')
    grad.addColorStop(0.36, 'rgba(48,25,11,' + r() * 0.48 + ')')
    grad.addColorStop(1, '#18100400')
    g.fillStyle = grad
    g.fillRect(x, y - 92, 0.5 + r() ** 3 * 21, 241)
  }
  for (let i = 0; i < 1900; i++) {
    const x = r() * 1024,
      y = 512 - r() ** 2 * 512
    for (let j = 0; j < 8; j++) {
      g.fillStyle = j > 1 ? '#210c064f' : '#dbcea946'
      g.fillRect(x + r() * 6, y + r() * 9, r() ** 3 * 6 + 0.5, r() * 1.4)
    }
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.9 })
  drips.set(k, mat)
  return mat
}

// A security grille belongs to the shop behind it, not to the random
// poster generator. Keep the older glass and solid impact backings.
function books(k: Kit, w: number, id: number) {
  const r = createSeededRandom(id + 184)
  const trim = id === 3 ? 0x774133 : id === 1 ? 0x9b8657 : 0x2c3831
  k.box(k.wood, 0x492d1b, 0, 1.35, 0.26, w, 2.36, 0.053)
  for (const side of [-1, 1]) {
    const cx = side * w * 0.249
    k.box(k.glass, 0x1b2725, cx, 1.416, 0.293, w * 0.473, 1.94, 0.014)
    for (let j = 0; j < 4; j++) {
      const y = 0.529 + j * 0.439
      k.part(tile, k.wood, 0x955832, cx, y, 0.307, w * 0.458, 0.046, 0.061)
      for (let b = 0; b < 14; b++) {
        if (r() < 0.18) continue
        const x = cx + (b - 6.5) * w * 0.0317,
          h = 0.173 + 0.199 * r()
        const ink = [0xb68946, 0x8d4931, 0x4f6c56, 0x8b3522, 0xb5a582, 0x5f8498][Math.floor(r() * 6)]
        k.part(tile, k.flat, ink, x, y + 0.021 + h / 2, 0.309, w * 0.029, h, 0.038)
        if (r() > 0.5) k.part(tile, k.flat, 0xeacb8a, x, y + h - 0.024, 0.332, w * 0.026, 0.019, 0.011)
      }
    }
    k.box(k.aged, trim, cx, 0.313, 0.328, w * 0.49, 0.291, 0.066)
  }
  // The deep windows in Galata have paneled oak shutters folded
  // against one side. Balat's narrow shop uses a fixed iron screen.
  if (id === 3 || id === 1) {
    const bay = w / (id === 3 ? 6 : 8)
    for (let i = 0; i < Math.round(w / bay); i++) {
      const x = (i + 0.5) * bay - w / 2
      if ((id === 3 && (i <= 1 || i === 5)) || (id === 1 && i >= 5)) {
        k.box(k.wood, trim, x, 1.4, 0.385, bay - 0.018, 2.28, 0.08)
        for (const y of [0.857, 1.956]) {
          k.box(k.wood, id === 3 ? 0x53271a : 0x736036, x, y, 0.438, bay - 0.156, 0.93, 0.048)
          for (let b = -4; b <= 4; b++)
            k.part(tile, k.wood, trim, x, y + b * 0.094, 0.467, bay - 0.185, 0.076, 0.048, -0.29)
        }
        for (const y of [0.42, 2.33]) k.box(k.metal, metal, x, y, 0.451, bay, 0.066, 0.034)
      } else {
        for (let j = -1; j <= 1; j++) k.box(k.metal, trim, x + (j * bay) / 3, 1.38, 0.391, 0.023, 2.25, 0.032)
        for (const y of [0.54, 1.49, 2.34]) k.box(k.metal, trim, x, y, 0.399, bay, 0.044, 0.04)
      }
    }
    return
  }
  // Scissor grille. Clip every diagonal to its own bay.
  const count = id === 7 ? 10 : 7
  const step = w / count
  for (let j = 0; j < count; j++) {
    const x = -w / 2 + step * (j + 0.5)
    for (const s of [-1, 1])
      for (const h of [0.902, 1.952]) {
        k.part(
          tile,
          k.metal,
          0x565a52,
          x,
          h,
          0.351 + s * 0.009,
          Math.hypot(step, 1.06),
          0.041,
          0.021,
          0,
          0,
          s * Math.atan2(1.06, step)
        )
        if (s === 1) k.part(nail, k.alloy, 0xd8c086, x, h, 0.372, 0.051, 0.036, 0.051, PI / 2)
      }
    k.box(k.metal, trim, x + step / 2, 1.421, 0.369, 0.035, 2.177, 0.033)
  }
  k.box(k.metal, 0x2d3631, 0, 1.347, 0.38, 0.094, 2.422, 0.049)
}

export function shutter(k: Kit, s: number, id: number, design: number) {
  const w = s - 0.819
  const paint = [0xcbcac4, 0x70998e, 0x8f4843, 0x8a734c, 0x567580, 0xc4bda2, 0x536058, 0x828899][design]
  const lockX =
    design === 3
      ? 0.244 * w
      : design === 4
        ? 0.075 * w
        : design === 1
          ? -0.218 * w
          : design === 6
            ? (id === 0 ? -0.146 : 0.16) * w
            : 0
  const gap = design === 2 ? 0.33 : design === 5 ? 0.19 : 0
  if (id === 8) books(k, w, design)
  else {
    const rollH = 2.52 - gap
    k.box(k.shutter, paint, 0, 1.37 + gap * 0.5, 0.242, w + 0.019, rollH, 0.055)
    k.sheet(runOff(k), 0xdab679, 0, 1.355 + gap * 0.5, 0.299, w - 0.047, rollH - 0.183)
    if (gap) {
      // Inside shadow, low crates and the bent lower edge.
      k.box(k.flat, 0x0a100f, 0, 0.14 + 0.5 * gap, 0.231, w, gap, 0.025)
      for (const a of [-1, 1])
        k.box(
          k.wood,
          a > 0 ? 0x864c2e : 0x52433b,
          a * 1.65,
          0.123 + gap * 0.24,
          0.262,
          0.724,
          gap * 0.54,
          0.041
        )
    }
    const count = [23, 17, 18, 25, 16, 21, 15, 23][design]
    const bend = [0.31, -0.26, 0.13, 0.27, -0.31, -0.09, 0.18, -0.24][design] * w * 0.71
    for (let i = 0; i < count; i++) {
      const color = (design === 1 || design === 6) && i === count - 3 ? 0xd4ac60 : i % 5 ? paint : 0x59554e
      const y = 0.155 + gap + ((i + 0.5) * (rollH - 0.078)) / count
      if ((design === 0 || design === 2 || design === 5) && i >= 1 && i < 5) {
        const buckle = Math.sin((i * PI) / 5) * 0.108
        for (const side of [-1, 1]) {
          const span = w * 0.5 - side * bend
          k.part(
            rib,
            k.alloy,
            color,
            bend + side * span * 0.5,
            y,
            0.265 + buckle * 0.5,
            Math.hypot(span, buckle),
            0.048,
            0.032,
            0,
            side * Math.atan2(buckle, span)
          )
        }
      } else k.part(rib, k.metal, color, 0, y, 0.265, w, 0.046, 0.032)
    }
    if (design === 3 || design === 1) {
      // Inset personnel door with a kick plate, louvres and a wired pane.
      const x = lockX
      k.box(k.aged, design === 3 ? 0x714732 : 0x21493e, x, 1.185, 0.329, 1.128, 2.179, 0.069)
      k.box(k.glass, 0x203238, x, 1.67, 0.372, 0.834, 0.82, 0.029)
      for (const a of [-1, 1]) {
        k.box(k.metal, 0x292c2b, x + a * 0.572, 1.208, 0.357, 0.079, 2.246, 0.119)
        k.box(k.metal, 0xa29376, x, 1.67 + a * 0.421, 0.398, 0.919, 0.047, 0.044)
      }
      for (let j = -2; j <= 2; j++)
        k.part(tile, k.metal, 0x534e42, x + j * 0.16, 1.67, 0.411, 0.023, 0.816, 0.039)
      for (let j = 0; j < 3; j++)
        k.part(tile, k.metal, 0x222723, x, 0.541 + j * 0.069, 0.383, 0.595, 0.036, 0.054)
      k.box(k.alloy, 0x9f907e, x, 0.268, 0.385, 0.961, 0.215, 0.036)
      k.box(k.metal, 0xd6b170, x + 0.348, 1.055, 0.414, 0.186, 0.045, 0.087)
    }
    if (design === 4 || design === 6 || design === 5) {
      const rail = design === 5 ? 0.31 * w : lockX
      k.box(k.aged, 0x283336, rail, 1.344 + gap / 2, 0.332, 0.156, rollH, 0.112)
      for (const s of [-1, 1]) {
        const x = rail + s * 0.173
        k.part(tile, k.metal, 0x726f60, x, 1.071, 0.343, 0.111, 0.242, 0.064)
        k.part(tile, k.alloy, 0xceb691, x, 1.044, 0.394, 0.049, 0.17, 0.043)
        if (id !== 0 && (design === 4 || design === 6))
          for (let j = 0; j < (design === 6 ? 3 : 5); j++) {
            const cx = rail + s * (0.346 + 0.354 * j)
            k.part(tile, k.alloy, 0x9b9b83, cx, 2.246, 0.305, 0.299, 0.151, 0.054)
            k.part(tile, k.glass, 0x142627, cx, 2.246, 0.338, 0.235, 0.106, 0.017)
          }
      }
    }
    if (id === 0 && design === 6) {
      const x = w * 0.242
      k.box(k.metal, 0xc19878, x, 1.363, 0.34, 1.46, 0.701, 0.14)
      k.box(k.glass, 0x172329, x, 1.367, 0.415, 1.29, 0.572, 0.049)
      for (const a of [-1, 1]) {
        k.box(k.aged, 0x5a3222, x + a * 0.784, 1.357, 0.407, 0.195, 0.759, 0.121)
        for (let j = -1; j <= 1; j++)
          k.part(tile, k.alloy, 0xaf9673, x + j * 0.392, 1.36, 0.458, 0.037, 0.689, 0.04, 0, 0, a * 0.58)
      }
      k.box(k.aged, 0x8c2321, x, 1.761, 0.553, 1.576, 0.066, 0.543, 0.204)
      k.box(k.alloy, 0x847967, x, 1.016, 0.49, 1.503, 0.078, 0.278)
      k.box(k.light, 0xf4b250, x, 1.683, 0.516, 0.666, 0.021, 0.032)
    } else if (id === 0) {
      // A night pharmacy can dispense medicine through a small protected
      // hatch without raising the shutter. Keep the counter off the walkway.
      const x = -w * 0.214
      k.box(k.aged, 0x8a846e, x, 1.41, 0.339, 1.14, 0.96, 0.13)
      k.box(k.glass, 0x172833, x, 1.48, 0.415, 0.978, 0.655, 0.042)
      k.box(k.aged, 0x382f2d, x, 1.075, 0.435, 0.788, 0.124, 0.095)
      k.box(k.alloy, 0xb8ad90, x, 0.946, 0.498, 1.16, 0.063, 0.395)
      for (let b = -2; b <= 2; b++)
        k.part(tile, k.alloy, 0x938d7b, x + b * 0.153, 1.487, 0.461, 0.027, 0.701, 0.028)
      for (const sign of [-1, 1]) k.box(k.aged, 0x91332d, x + sign * 0.482, 1.41, 0.424, 0.087, 0.872, 0.06)
      k.box(k.metal, 0x791c1c, x, 1.953, 0.429, 1.221, 0.134, 0.329, -0.17)
      k.box(k.light, 0xf4e4aa, x, 1.872, 0.501, 0.836, 0.021, 0.045)
    }
    if (id === 9 || id === 6) {
      // Reinforced delivery flap with a folded rain lip.
      const x = design === 5 || design === 6 ? -0.27 * w : 0.274 * w
      k.part(tile, k.aged, 0x80735c, x, 0.821, 0.32, 0.566, 0.294, 0.075)
      k.part(tile, k.flat, 0x191919, x, 0.846, 0.363, 0.472, 0.076, 0.017)
      k.part(tile, k.metal, 0xbdad8d, x, 0.893, 0.397, 0.486, 0.039, 0.092, 0.23)
    }
  }
  for (const a of [-1, 1]) {
    k.part(bead, k.alloy, metal, a * (w * 0.5 - 0.009), 1.419, 0.263, 2.464, 0.083, 0.061, 0, 0, PI / 2)
    k.part(slab, k.alloy, 0x4e5454, a * (w * 0.5 + 0.063), 1.42, 0.27, 2.536, 0.067, 0.056, 0, 0, PI / 2)
    for (let i = 0; i < 5; i++)
      k.part(
        nail,
        k.metal,
        0x999578,
        a * (w * 0.5 + 0.064),
        0.329 + i * 0.507,
        0.33,
        0.028,
        0.011,
        0.028,
        PI / 2
      )
    if (design === 0 || design === 2 || design === 7) {
      k.part(tile, k.metal, metal, a * 1.74, 0.324 + gap, 0.307, 0.119, 0.152, 0.035)
      k.part(tile, k.metal, 0x696159, a * 1.74, 0.312 + gap, 0.363, 0.177, 0.044, 0.089)
    }
  }
  const highLock = id === 8 || design === 4 || design === 6
  const y = highLock ? 1.106 : 0.267 + gap
  const x = id === 8 ? (design === 3 ? -w / 6 : design === 1 ? w / 8 : 0) : lockX
  k.box(k.metal, 0x2c3031, 0, 0.162 + gap, 0.305, s - 0.7, 0.097, 0.094)
  k.box(k.metal, 0x6b655d, x, y - 0.015, 0.387, 0.252, 0.109, 0.055)
  k.part(rim, k.metal, 0x9e8463, x, y, 0.428, 0.109, 0.151, 0.182)
  k.part(tile, k.alloy, 0xa38859, x, y - 0.091, 0.428, 0.137, 0.115, 0.079)
}
// Revolved shoulders, necks and screw collars are shared by all storefronts.
// Diameters and heights vary by stock; the barley-coloured paper wraps are separate.
function vessel(profile: number[][]) {
  return detail(
    new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      14
    )
  )
}
const jar = vessel([
  [0, 0],
  [0.395, 0],
  [0.47, 0.026],
  [0.5, 0.091],
  [0.5, 0.74],
  [0.472, 0.805],
  [0.386, 0.866],
  [0.386, 0.89],
  [0.42, 0.914],
  [0.42, 0.95],
  [0.356, 0.97],
  [0, 0.97],
])
const bottle = vessel([
  [0, 0],
  [0.43, 0],
  [0.485, 0.018],
  [0.5, 0.048],
  [0.5, 0.581],
  [0.479, 0.644],
  [0.427, 0.685],
  [0.23, 0.754],
  [0.19, 0.801],
  [0.18, 0.924],
  [0.216, 0.93],
  [0.216, 0.952],
  [0.15, 0.982],
  [0, 0.982],
])
const screw = vessel([
  [0.48, 0],
  [0.5, 0.12],
  [0.487, 0.27],
  [0.48, 0.88],
  [0.438, 0.99],
  [0, 1],
])
const wrap = detail(new T.CylinderGeometry(0.508, 0.508, 1, 14, 1, true))
// Paper bands are shared by the shelves. Rotate the cylinder seam to the rear.
const printedLabels = new WeakMap<Kit, T.MeshStandardMaterial[]>()
function packagePrint(k: Kit) {
  const cached = printedLabels.get(k)
  if (cached) return cached
  const rand = createSeededRandom(470)
  const bands = ['SİRKE', 'REÇEL', 'ÇAY'].map((title, i) => {
    const page = document.createElement('canvas')
    page.width = i === 2 ? 256 : 512
    page.height = 128
    const w = page.width
    const c = page.getContext('2d')!
    c.fillStyle = '#f3deb0'
    c.fillRect(0, 0, w, 128)
    c.fillStyle = ['#712c1d', '#37513b', '#4e2020'][i]
    for (const y of [6, 116]) c.fillRect(0, y, w, 6)
    c.fillRect(0, 16, w, 2)
    c.fillRect(0, 110, w, 2)
    c.textAlign = 'center'
    c.font = 'bold 37px serif'
    c.fillText(title, w / 2, 81)
    c.font = 'bold 16px sans-serif'
    c.fillText('B A L A T', w / 2, 41)
    c.fillRect(w / 2 - 39, 92, 78, 3)
    for (const d of [-1, 1]) {
      c.beginPath()
      c.arc(w / 2 + d * 99, 66, 10, 0, PI * 2)
      c.fill()
      c.fillRect(w / 2 + d * 99, 48, 3, 12)
    }
    for (let j = 0; j < 1800; j++) {
      c.fillStyle = j % 2 ? '#2e100d28' : '#bba2934c'
      c.fillRect(rand() * w, rand() * 128, 1 + rand() ** 5 * 8, 0.5 + rand() * 2)
    }
    const map = new T.CanvasTexture(page)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return new T.MeshStandardMaterial({ map, roughness: 0.89 })
  })
  printedLabels.set(k, bands)
  return bands
}
const produce = detail(new T.SphereGeometry(0.5, 9, 6))
export function storefront(k: Kit, s: number, id: number, alternate = false) {
  const rng = createSeededRandom(id * 6 + k.index)
  const bands = packagePrint(k)
  for (const x of [-2.81, -1.198, 0.11, 1.592, 2.848])
    k.part(slab, k.alloy, 0x31454d, x, 1.328, 0.317, 2.433, 0.081, 0.062, 0, 0, PI / 2)
  for (const y of [0.293, 1.996, 2.395]) k.part(bead, k.alloy, 0x465458, 0, y, 0.315, s - 0.901, 0.07, 0.052)
  k.part(strut, k.metal, brass, 1.29, 1.127, 0.409, 0.024, 0.413, 0.024)
  for (const y of [0.934, 1.31]) k.part(strut, k.metal, brass, 1.29, y, 0.371, 0.026, 0.081, 0.026, PI / 2)
  for (const sign of [-1, 1]) {
    for (const h of [0.638, 1.11, 1.533]) {
      k.part(tile, k.wood, 0x856840, sign * 2.048, h, 0.302, 1.216, 0.039, 0.088)
      if (id === 7) {
        for (let j = -2; j <= 2; j++) {
          if (rng() < 0.22) continue
          const x = sign * 2.048 + j * 0.231
          k.part(
            produce,
            k.flat,
            j % 2 ? 0xe3a757 : 0xc98641,
            x,
            h + 0.155,
            0.303,
            0.154,
            0.344,
            0.084,
            0,
            0,
            0.416
          )
          for (let cut = 0; cut < 3; cut++)
            k.part(
              tile,
              k.flat,
              0xffdd88,
              x + 0.024 - cut * 0.024,
              h + 0.098 + cut * 0.058,
              0.347,
              0.099,
              0.014,
              0.012,
              0,
              0,
              -0.201
            )
        }
        continue
      }
      if (id === 4 && (k.index === 1 || alternate)) {
        const colour = h < 1 ? 0xa1a451 : h < 1.4 ? 0xe47021 : 0xca3022
        for (let j = -4; j <= 4; j++) {
          const x = sign * 2.048 + j * 0.123
          k.part(produce, k.flat, colour, x, h + 0.078, 0.3, 0.12, 0.132, 0.112)
          if (j < 4 && rng() > 0.36)
            k.part(produce, k.flat, colour, x + 0.061, h + 0.177, 0.3, 0.122, 0.125, 0.112)
        }
        k.part(tile, k.wood, 0xae804a, sign * 2.048, h + 0.034, 0.364, 1.216, 0.074, 0.018)
        continue
      }
      // Shelves holding old tea tins, cloudy bottles, short stacks of paper
      // and conspicuous gaps where food and supplies have been taken.
      for (let j = 0; j < 8; j++) {
        if (rng() < 0.27) continue
        const x = sign * 2.048 + j * 0.141 - 0.455,
          y = h + 0.016
        const c = [0x728269, 0x8e5637, 0x566954, 0x42505b, 0x83483a][Math.floor(rng() * 5)]
        if (j % 3 === 0) {
          k.part(tile, k.aged, c, x, y + 0.079, 0.299, 0.097, 0.158, 0.055)
          k.part(tile, bands[2], 0xfadbaf, x, y + 0.082, 0.329, 0.097, 0.051, 0.007)
          k.part(tile, k.metal, 0xad8567, x, y + 0.155, 0.305, 0.102, 0.013, 0.064)
        } else {
          const hh = 0.082 + rng() * 0.095
          const tall = hh > 0.123
          const width = tall ? 0.064 : 0.071,
            height = tall ? hh + 0.084 : hh + 0.018
          const cap = tall ? 0.031 : 0.067
          const lacquer = [0xac6640, 0xb89853, 0xb4a478, 0xb1482e][(j + id) % 4]
          const label = [0xcdba7c, 0xd2b597, 0xb7b38e, 0xd6cec2][(j + id) % 4]
          const zh = 0.316,
            base = h + 0.0195
          k.part(tall ? bottle : jar, k.glass, c, x, base, zh, width, height, width)
          k.part(screw, k.metal, lacquer, x, base + height * (tall ? 0.944 : 0.909), zh, cap, 0.014, cap)
          k.part(
            wrap,
            bands[tall ? 0 : 1],
            label,
            x,
            base + height * (tall ? 0.305 : 0.405),
            zh,
            width,
            height * (tall ? 0.325 : 0.444),
            width,
            0,
            PI + 0.092 * Math.sin(x * 19)
          )
          k.part(
            wrap,
            k.aged,
            lacquer,
            x,
            base + height * (tall ? 0.172 : 0.225),
            zh,
            width + 0.002,
            0.005,
            width + 0.002
          )
        }
      }
    }
  }
  k.sheet(pane(k), 0x507a7c, 0, 1.3, 0.354, s - 0.971, 2.239)
}
export function fascia(k: Kit, s: number, tilt: number, tint: number) {
  for (const a of [-1, 1]) {
    k.part(bead, k.alloy, 0x56534e, 0, 2.99 + a * 0.349, 0.388, s - 0.659, 0.039, 0.053, 0, 0, tilt)
    for (let j = -2; j <= 2; j++) {
      const x = j * 1.363
      k.part(nail, k.metal, 0x9b9384, x, 2.99 + a * 0.349 + tilt * x, 0.444, 0.03, 0.013, 0.03, PI / 2)
    }
  }
  for (let i = -12; i <= 12; i++) {
    const x = i * 0.219
    k.part(tile, k.light, tint, x, 2.605 + tilt * x, 0.439, 0.068, 0.041, 0.051)
  }
}
export function sidewalk(k: Kit, s: number, exit: boolean) {
  k.box(k.stone, 0x4b4b46, 0, 0.033, 0.573, s, 0.066, 0.851)
  for (let j = -3; j <= 3; j++) {
    const drop = exit && Math.abs(j) <= 1
    const x = (j * s) / 7,
      y = drop ? 0.044 : 0.095
    k.part(
      curbStone,
      k.stone,
      j % 2 === 0 ? 0x9d998d : 0xa4a093,
      x,
      y * 0.5,
      1.014,
      s / 7,
      y,
      0.172,
      0,
      Math.sin(j) * 0.009
    )
    for (let i = 0; i < 2; i++) {
      k.part(tile, k.stone, 0x939086, x, 0.078, 0.418 + i * 0.358, s / 7 - 0.017, 0.039, 0.341)
      k.part(bead, k.stone, 0x8a8676, x, 0.089, 0.583 + i * 0.354, s / 7 - 0.027, 0.019, 0.02)
    }
  }
}
export function lampDetails(k: Kit, x: number, broken: boolean) {
  const z = 1.572
  k.part(body, k.alloy, metal, x, 0, 0.511, 1, 1, 1)
  for (const y of [1.129, 3.67, 4.349]) {
    k.part(strut, k.metal, brass, x, y, 0.511, 0.166, 0.064, 0.166)
  }
  k.part(shade, k.alloy, metal, x, 4.299, z, 1, 1, 1)
  k.part(bulb, broken ? k.flicker : k.light, 0xffefbd, x, 4.094, z, 0.344, 0.358, 0.344)
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    k.part(
      strut,
      k.metal,
      metal,
      x + 0.181 * Math.cos(a),
      4.064,
      z + 0.181 * Math.sin(a),
      0.019,
      0.287,
      0.019
    )
  }
  for (const y of [3.915, 4.018, 4.171]) {
    k.part(rim, k.metal, metal, x, y, z, 0.398, 0.398, 0.372, PI / 2)
  }
  k.part(rim, k.metal, 0x483e35, x, 4.102, 0.872, 0.426, 0.411, 0.433, 0, PI / 2)
  k.part(nail, k.metal, brass, x, 4.101, 0.869, 0.114, 0.084, 0.114, 0, 0, PI / 2)
}

// Twisted nails, splitting on the exposed ends and contact marks keep the
// plywood in the same physical space as the frames behind it.
export function barricade(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  tilt: number,
  color: number
) {
  const cos = Math.cos(tilt),
    sin = Math.sin(tilt)
  k.box(k.wood, color, x, y, z, w, h, 0.052, 0, 0, tilt)
  for (const side of [-1, 1]) {
    const u = side * (w * 0.5 - 0.103)
    for (const t of [-1, 1]) {
      const v = t * h * 0.241,
        xx = x + u * cos - v * sin,
        yy = y + u * sin + v * cos
      k.part(nail, k.metal, 0x211a15, xx, yy, z + 0.026, 0.033, 0.005, 0.034, PI / 2)
      k.part(nail, k.metal, 0xb2a391, xx + 0.001, yy + 0.002, z + 0.029, 0.021, 0.009, 0.021, PI / 2)
    }
    k.part(
      tile,
      k.wood,
      0x362622,
      x + (u - side * 0.017) * cos,
      y + (u - side * 0.017) * sin,
      z + 0.027,
      0.237,
      0.003,
      0.002,
      0,
      0,
      tilt + side * 0.018
    )
    k.part(
      tile,
      k.wood,
      0x9f7950,
      x + (u + side * 0.067) * cos - 0.038 * sin,
      y + (u + side * 0.067) * sin + 0.038 * cos,
      z + 0.028,
      0.119,
      0.009,
      0.006,
      0,
      0,
      tilt - side * 0.051
    )
  }
}

type Graphics = CanvasRenderingContext2D
type Sign = readonly [string, string, string, number]
type Wall = { x: number; z: number; dir: number }

function patina(g: Graphics, w: number, h: number, random: () => number) {
  // Dust on the diffuser, corrosion following the direction of runoff,
  // sporadic chromatic defects and grime under the top sheet metal lip.
  for (let i = 0; i < 64; i++) {
    const x = random() * w
    const line = g.createLinearGradient(0, 0, 0, h)
    line.addColorStop(0, 'rgba(21,15,10,' + random() * 0.72 + ')')
    line.addColorStop(0.1 + random() * 0.83, 'rgba(22,13,10,0)')
    g.fillStyle = line
    g.fillRect(x, 0, 0.6 + random() ** 3 * 10, h)
  }
  for (let i = 0; i < 2800; i++) {
    const x = random() * w,
      y = random() * h
    g.fillStyle = i % 5 ? '#100e0e4c' : '#e2d4bb64'
    g.fillRect(x, y, random() * 3.6 + 0.4, random() * 1.62 + 0.23)
  }
  const edge = g.createLinearGradient(0, 0, 0, h)
  edge.addColorStop(0, '#070405d7')
  edge.addColorStop(0.096, '#11080817')
  edge.addColorStop(0.89, '#0710121d')
  edge.addColorStop(1, '#02010070')
  g.fillStyle = edge
  g.fillRect(0, 0, w, h)
}

function marquee(g: Graphics, id: number, district: number, rng: () => number) {
  tradeArt(g, id, district === 1)
  const cold = id === 0 || id === 1
  const defect = id === 0 ? 714 : id === 1 ? 421 : 160 + Math.floor(rng() * 676)
  g.fillStyle = cold ? '#080a0b30' : '#080a0b52'
  g.fillRect(defect, 0, 68 + rng() * 26, 156)
  g.fillStyle = '#00000077'
  for (let x = 223; x < 951; x += 308) g.fillRect(x, 0, 1.7, 156)
  patina(g, 1024, 156, rng)
  for (const x of [18, 1004])
    for (const y of [14, 140]) {
      g.fillStyle = '#171410'
      g.beginPath()
      g.arc(x, y, 5.2, 0, 2 * PI)
      g.fill()
      g.fillStyle = '#aa9280'
      g.beginPath()
      g.arc(x - 1, y - 1, 2.5, 0, 2 * PI)
      g.fill()
    }
}

function interior(g: Graphics, n: number, rng: () => number) {
  const lit = n < 4
  const x = 32 + rng() * 193,
    y = 71 + rng() * 90
  const glow = g.createRadialGradient(x, y, 4, x, y, 251)
  glow.addColorStop(0, lit ? '#fff4c9' : '#657e8a')
  glow.addColorStop(0.35, lit ? '#d6a46d' : '#304759')
  glow.addColorStop(1, lit ? '#33211b' : '#08121f')
  g.fillStyle = glow
  g.fillRect(0, 0, 256, 352)
  g.fillStyle = lit ? '#3d2920b8' : '#09171fad'
  g.fillRect(0, 0, 256, 37)
  g.fillRect(0, 275, 256, 87)
  const shelf = n % 2 ? 25 : 148
  g.fillRect(shelf, 95, 87, 225)
  for (let j = 0; j < 5; j++) g.fillRect(shelf - 6, 102 + j * 42, 99, 8)
  for (let side = 0; side < 2; side++) {
    const w = rng() * 63 + 20
    for (let i = 0; i <= w; i++) {
      const shade = 0.26 + 0.19 * Math.sin(i * 0.33) + (0.3 * i) / w
      g.fillStyle = 'rgba(30,23,23,' + shade + ')'
      g.fillRect(side ? 255 - i : i, 0, 1.5, 352)
    }
  }
  if (n === 2 || n === 6 || n === 4) {
    g.fillStyle = '#10141899'
    for (let i = 0; i < 13 + n; i++) g.fillRect(0, i * 11, 256, 6.45)
    for (const x of [63, 197]) g.fillRect(x, 0, 1.75, 185)
  }
  const rim = g.createRadialGradient(128, 175, 84, 128, 175, 193)
  rim.addColorStop(0, '#0c050400')
  rim.addColorStop(1, '#070500de')
  g.fillStyle = rim
  g.fillRect(0, 0, 256, 352)
  patina(g, 256, 352, rng)
}

// Storefronts and apartment interiors share one persistent draw call. The
// atlas is local to a chapter and released when the scene is disposed.
export function districtPrint(k: Kit, signs: readonly Sign[]) {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 2048
  const c = sheet.getContext('2d')!,
    rng = createSeededRandom(423 + k.index)
  signs.forEach((_, i) => {
    c.save()
    c.translate((i % 2) * 1024, Math.floor(i / 2) * 156)
    c.beginPath()
    c.rect(0, 0, 1024, 156)
    c.clip()
    marquee(c, i, k.index, rng)
    c.restore()
  })
  for (let i = 0; i < 8; i++) {
    c.save()
    c.translate(i * 256, 1024)
    c.beginPath()
    c.rect(0, 0, 256, 352)
    c.clip()
    interior(c, i, rng)
    c.restore()
  }
  const points: number[] = [],
    uvs: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  const transform = new T.Matrix4()
  function draw(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle: number,
    u: number,
    v: number,
    du: number,
    dv: number,
    shade: number
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      start = points.length / 3
    for (const j of [-1, 1])
      for (const i of [-1, 1]) {
        const p = new T.Vector3(
          x + i * w * 0.5 * c - j * h * 0.5 * s,
          y + i * w * 0.5 * s + j * h * 0.5 * c,
          z
        ).applyMatrix4(transform)
        points.push(p.x, p.y, p.z)
        uvs.push((u + (i > 0 ? du - 2 : 2)) / 2048, 1 - (v + (j < 0 ? dv - 2 : 2)) / 2048)
        colors.push(shade, shade, shade)
      }
    indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
  }
  return {
    at(wall: Wall) {
      transform.makeRotationY((-wall.dir * PI) / 2).setPosition(wall.x, 0, wall.z)
    },
    sign(n: number, angle: number) {
      const [w, h, x, y] = sizes[n]
      draw(
        x,
        y,
        0.405,
        w,
        h,
        angle,
        (n % 2) * 1024,
        Math.floor(n / 2) * 156,
        1024,
        156,
        k.index === 1 ? 0.68 : n < 2 || n === 5 ? 1.6 : 0.78
      )
    },
    window(x: number, y: number, z: number, lit: boolean) {
      const n = Math.floor(rng() * 4) + (lit ? 0 : 4)
      draw(
        x,
        y,
        z + 0.09,
        1.296,
        1.978,
        0,
        n * 256,
        1024,
        256,
        352,
        lit ? 0.59 + rng() * 0.96 : 0.15 + rng() * 0.42
      )
    },
    finish() {
      const map = new T.CanvasTexture(sheet)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 8
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      geo.setIndex(indices)
      k.scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({ map, vertexColors: true })))
    },
  }
}

// Closed quarantine lanes follow the perimeter, leaving the combat floor clear.
export function cordon(k: Kit, side: number, balat: boolean) {
  const x = side < 0 ? -0.766 : 0.301,
    offset = 0.824
  const paint = balat ? 0x962d26 : 0xd48c29
  for (const a of [-1, 1]) {
    const u = x + a * 1.619
    k.part(tile, k.aged, 0x382b22, u, 0.163, offset, 0.39, 0.135, 0.394)
    k.part(strut, k.metal, 0x665b50, u, 0.782, offset, 0.087, 1.249, 0.087)
    k.part(strut, k.light, 0xff512c, u, 1.461, offset, 0.132, 0.145, 0.132)
    k.part(strut, k.metal, metal, u, 1.398, offset, 0.164, 0.058, 0.164)
    k.sheet(k.bloom, 0xff290c, u, 1.48, offset + 0.08, 0.77, 0.79)
    k.sheet(k.shadow, 0xffffff, u, 0.103, offset, 0.84, 0.6, -PI / 2)
  }
  for (const h of [0.369, 1.259])
    k.part(strut, k.metal, 0x747773, x, h, offset, 0.055, 3.283, 0.055, 0, PI / 2)
  for (let i = -9; i <= 9; i++)
    k.part(strut, k.metal, 0x7b807f, x + i * 0.16, 0.803, offset, 0.025, 0.89, 0.025, 0, i === -5 ? -0.16 : 0)
  k.part(tile, k.aged, paint, x, 1.079, offset + 0.044, 3.362, 0.254, 0.046)
  for (let j = -6; j <= 6; j++)
    k.part(tile, k.flat, 0x1f1c15, x + j * 0.249, 1.079, offset + 0.071, 0.121, 0.251, 0.013, 0, 0, -0.52)
  k.part(tile, k.aged, 0x5d5650, x, 0.852, offset + 0.1, 1.597, 0.497, 0.036, 0, 0, 0.039)
  k.label(
    balat ? (side < 0 ? 'SAĞLIK TARAMASI' : 'TRİYAJ  •  02') : side < 0 ? 'GİRİŞ YASAK' : 'KONTROL NOKTASI',
    '#552222',
    '#fecf8d',
    x,
    0.852,
    offset + 0.123,
    1.51,
    0.409,
    0,
    0.039
  )
  k.lamp(x + side * 1.619, 1.636, offset + 0.347, 0xff3620, 9.8, 5.6, true)
}

// A viewing gallery, surgical lamps and a resuscitation trolley give the
// hospital perimeter a clinical silhouette, without placing cover on the route.
export function gallery(k: Kit, sign: number, s: number, name: string) {
  const dark = 0x1a353c,
    trim = 0x729298
  k.box(k.metal, dark, 0, 1.766, 0.188, s - 0.059, 3.433, 0.081)
  k.box(k.road, 0x74938e, 0, 0.522, 0.235, s - 0.109, 1.023, 0.088)
  k.box(k.glass, 0x103632, 0, 1.872, 0.236, s - 0.37, 1.696, 0.047)
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.777
    k.part(tile, k.metal, trim, x, 1.857, 0.366, 0.062, 1.742, 0.058)
    if (sign === 1)
      for (let i = 0; i < 6; i++)
        k.part(tile, k.aged, trim, x, 2.6 - i * 0.092, 0.395, 0.772, 0.058, 0.015, 0.323)
  }
  for (const y of [1.025, 2.699]) k.part(slab, k.metal, trim, 0, y, 0.32, s - 0.13, 0.116, 0.148)
  k.part(bead, k.metal, 0xd0d8cc, 0, 1.02, 0.392, s - 0.25, 0.04, 0.059)
  for (const a of [-1, 1]) {
    const x = a * 1.212
    k.part(strut, k.metal, 0x8c9b90, x, 2.371, 0.293, 0.036, 0.619, 0.036, 0, -a * 0.317)
    k.part(strut, k.metal, trim, x + a * 0.111, 2.003, 0.303, 0.526, 0.052, 0.526, PI / 2)
    for (let i = 0; i < 6; i++) {
      const angle = (PI * i) / 3
      k.part(
        bulb,
        k.light,
        sign < 0 ? 0xa2ffe4 : 0x98cfd1,
        x + a * 0.111 + 0.158 * Math.cos(angle),
        2.003 + 0.158 * Math.sin(angle),
        0.336,
        0.086,
        0.086,
        0.043
      )
    }
    k.sheet(k.bloom, 0x9afbe6, x, 2.017, 0.352, 1.775, 1.771)
  }
  k.label('clinic|' + name, '', '', 0, 2.779, 0.289, 1.056, 0.206)
  k.lamp(0.44, 2.17, 0.905, 0x5ae9e3, 12.8, 6)
  k.lamp(sign * 0.82, 1.21, 1.734, 0x91e7dd, 9.5, 5)
  const x = sign * 0.775
  k.sheet(k.shadow, 0xffffff, x, 0.009, 0.532, 1.98, 0.944, -PI / 2)
  k.box(k.aged, 0x942821, x, 0.556, 0.529, 0.799, 0.824, 0.402)
  for (const a of [-1, 1]) {
    k.part(strut, k.metal, metal, x + a * 0.304, 0.094, 0.594, 0.173, 0.081, 0.173, PI / 2)
    k.part(strut, k.metal, trim, x + a * 0.304, 0.094, 0.644, 0.087, 0.014, 0.087, PI / 2)
  }
  for (let i = 0; i < 4; i++) {
    k.part(tile, k.aged, 0xa33931, x, 0.29 + i * 0.184, 0.75, 0.738, 0.166, 0.041)
    k.part(tile, k.metal, 0xadb5a7, x, 0.329 + i * 0.184, 0.79, 0.371, 0.025, 0.054)
  }
  k.part(tile, k.metal, trim, x, 1.005, 0.517, 0.898, 0.081, 0.531)
  k.part(tile, k.flat, 0x526865, x, 1.269, 0.52, 0.628, 0.468, 0.252)
  k.part(tile, k.glass, 0x071c19, x, 1.269, 0.657, 0.56, 0.381, 0.027)
  k.label('ECG  —  00', '#0c211b', '#6bea9b', x, 1.266, 0.674, 0.464, 0.159)
  k.part(strut, k.metal, trim, x + 0.375, 1.572, 0.49, 0.026, 1.472, 0.026)
  k.part(strut, k.metal, trim, x + 0.363, 2.296, 0.49, 0.021, 0.354, 0.021, 0, PI / 2)
  k.part(tile, k.aged, 0xc4d2c9, x + 0.493, 2.102, 0.49, 0.168, 0.324, 0.056)
  k.part(tile, k.flat, 0x8c2927, x + 0.493, 2.021, 0.522, 0.138, 0.105, 0.006)
}

// Each end-of-street trade has its own damaged front. Keep details within
// the paved edge and give these shops their own RNG, independent of the map.
export function lastShop(k: Kit, fish: boolean) {
  const rng = createSeededRandom(900 + k.index)
  const timber = 0x835131,
    edge = fish ? 0x286276 : 0x553728
  k.box(k.glass, 0x091316, 0, 1.35, 0.254, 5.89, 2.58, 0.042)
  for (const x of [-2.884, -0.148, 2.884]) {
    k.box(k.aged, edge, x, 1.38, 0.324, 0.114, 2.51, 0.148)
    k.part(bead, k.metal, brass, x, 1.38, 0.395, 2.48, 0.029, 0.023, 0, 0, PI / 2)
  }
  k.box(k.wood, edge, 0, 0.312, 0.361, 5.811, 0.432, 0.184)
  k.box(k.wood, timber, 0, 0.554, 0.404, 5.861, 0.056, 0.279)
  if (fish) {
    // A stripped Haliç fish counter. Stacked crates, net floats and a
    // dangling scale, underneath an awning with a failed left support.
    k.box(k.aged, 0xadc9c5, 0, 0.528, 0.446, 5.702, 0.862, 0.339)
    k.box(k.metal, 0x738284, 0, 0.956, 0.494, 5.821, 0.078, 0.445)
    k.box(k.metal, 0x495b67, 0, 1.03, 0.317, 5.827, 0.198, 0.067)
    k.box(k.metal, 0x234b57, 0.261, 2.3, 0.421, 5.144, 0.047, 0.06)
    for (const [cx, y, w] of [
      [-2.19, 0.997, 0.952],
      [-1.06, 0.997, 1.12],
      [-1.46, 1.269, 1.035],
      [1.878, 0.997, 0.861],
      [2.13, 1.269, 0.936],
      [2.09, 1.541, 0.88],
    ]) {
      k.part(tile, k.wood, 0x453f2e, cx, y + 0.112, 0.422, w, 0.196, 0.128)
      for (let j = 0; j < 3; j++)
        k.part(tile, k.wood, j === 0 ? 0xbd9c72 : 0xbc8953, cx, y + 0.048 + j * 0.089, 0.644, w, 0.072, 0.021)
      for (const side of [-1, 1]) {
        k.part(tile, k.wood, 0xd8b786, cx + side * (w * 0.5 - 0.047), y + 0.135, 0.67, 0.064, 0.271, 0.042)
        k.part(tile, k.wood, timber, cx + side * (w * 0.5 - 0.023), y + 0.135, 0.506, 0.043, 0.242, 0.273)
      }
    }
    for (let i = 0; i < 19; i++) {
      const u = i / 18,
        x = -2.247 + u * 2.39,
        y = 2.288 - 0.408 * Math.sin(u * PI)
      k.part(tile, k.aged, timber, x, y, 0.427, 0.156, 0.018, 0.02, 0, 0, -0.54 * Math.cos(u * PI))
      if (i % 2 === 1)
        k.part(
          bulb,
          k.flat,
          i % 4 === 1 ? 0xe8dcd0 : 0xd54c25,
          x,
          y - 0.039,
          0.428,
          0.095,
          0.153,
          0.095,
          0,
          0,
          0.19
        )
      if (i < 18)
        for (let j = 0; j < 3; j++) {
          k.part(
            tile,
            k.metal,
            0x697868,
            x + 0.066,
            y - 0.093 - j * 0.136,
            0.416,
            0.014,
            0.21,
            0.012,
            0,
            0,
            0.67
          )
          k.part(
            tile,
            k.metal,
            0x798678,
            x + 0.065,
            y - 0.073 - j * 0.136,
            0.417,
            0.014,
            0.21,
            0.012,
            0,
            0,
            -0.67
          )
        }
    }
    for (const a of [-1, 1])
      k.part(strut, k.metal, 0xadb2a6, 0.64 + a * 0.15, 1.51, 0.59, 0.01, 0.533, 0.01, 0, a * 0.405)
    k.part(strut, k.aged, 0xab9c75, 0.64, 1.268, 0.59, 0.495, 0.045, 0.375)
    k.part(k.wheel, k.metal, metal, 0.64, 1.985, 0.59, 0.458, 0.132, 0.458, PI / 2)
    k.part(k.wheel, k.flat, 0xdfd4be, 0.64, 1.985, 0.662, 0.395, 0.026, 0.395, PI / 2)
    for (let i = -14; i <= 14; i++) {
      const a = (i * PI) / 17
      k.part(
        tile,
        k.flat,
        i > 10 ? 0xa72a1e : metal,
        0.64 - 0.162 * Math.sin(a),
        1.985 + 0.162 * Math.cos(a),
        0.68,
        0.009,
        i % 3 ? 0.023 : 0.038,
        0.006,
        0,
        0,
        a
      )
    }
    k.part(tile, k.flat, 0x962918, 0.583, 2.02, 0.683, 0.013, 0.163, 0.009, 0, 0, 1.026)
    k.part(strut, k.metal, metal, 0.64, 1.985, 0.693, 0.039, 0.023, 0.039, PI / 2)
    k.part(tile, k.flat, metal, 0.64, 1.903, 0.681, 0.115, 0.042, 0.008)
    for (let j = 0; j < 4; j++)
      k.part(tile, k.flat, 0xdad0be, 0.604 + j * 0.025, 1.903, 0.687, 0.012, 0.025, 0.004)
    k.box(k.metal, 0x334246, 0, 0.178, 0.635, 5.696, 0.155, 0.033)
    for (let j = -8; j <= 8; j++)
      k.part(tile, k.metal, 0x9a9d8c, j * 0.327, 0.578, 0.619, 0.009, 0.643, 0.012)
    for (const y of [0.257, 0.472, 0.687, 0.897])
      k.part(tile, k.metal, 0x9ea18b, 0, y, 0.621, 5.637, 0.01, 0.012)
    for (const x of [-2.501, -2.333, -1.512, 1.423, 1.921, 2.612])
      k.part(tile, k.aged, x < 0 ? 0x604836 : 0x9b5d30, x, 0.236, 0.644, 0.054, 0.18, 0.009, 0, 0, 0.011 * x)
    k.part(strut, k.metal, brass, 0.64, 2.265, 0.54, 0.024, 0.159, 0.021)
    // Cloth falls farther on the broken side. The valance and the main
    // canopy share the exact same leading seam, even around the torn edge.
    const cloth = new T.PlaneGeometry(5.912, 1, 104, 14),
      p = cloth.attributes.position
    const rgb = []
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        v = 0.5 - p.getY(j),
        t = Math.min(1, (v * 14) / 11)
      const drop = Math.max(0, (v - 11 / 14) * 1.06)
      const fold = Math.sin(11 * x) * 0.017 + Math.sin(16 * x) * 0.011
      const loose = x < -1.1 ? 0.318 * (1.1 + x) : 0
      const color = new T.Color(Math.floor((x + 2.956) / 0.455) % 2 ? 0xb6c3aa : 0x1e5b70)
      color.multiplyScalar(0.78 + rng() * 0.173 - 0.09 * t + fold * 3)
      rgb.push(color.r, color.g, color.b)
      p.setXYZ(
        j,
        x * 0.962,
        2.606 +
          t * (-0.251 + loose) +
          fold -
          0.133 * Math.sin(t * PI) -
          drop * (1 + 0.14 * Math.cos(x * 13.813) + 0.111 * rng()),
        0.33 + t * (1.056 + loose * 0.339) + drop * fold * 4
      )
    }
    cloth.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    cloth.computeVertexNormals()
    const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.93 })
    k.part(cloth, mat, 0xffffff, 0, 0, 0, 1, 1, 1)
    for (const x of [-1.04, 2.811]) k.box(k.metal, 0x575448, x, 2.072, 0.88, 0.044, 0.044, 1.221, -0.505)
  } else {
    // The bookseller's security shutter is stranded halfway down.
    const volumes = [0x7e3425, 0x9e7144, 0x406361, 0x6c7547, 0xc99f74, 0x3b2d29, 0x934f32]
    for (const [center, length] of [
      [-2.212, 1.181],
      [-0.87, 1.222],
      [1.38, 2.748],
    ]) {
      for (let i = 0; i < 4; i++) {
        const h = 0.568 + i * 0.406
        k.part(tile, k.wood, timber, center, h, 0.406, length, 0.049, 0.241)
        let x = center - length * 0.5 + 0.017
        while (x < center + length * 0.5 - 0.09) {
          const w = 0.04 + rng() * 0.067,
            height = 0.197 + rng() * 0.141
          if (rng() < 0.116) {
            x += rng() * 0.287
            continue
          }
          const c = volumes[Math.floor(rng() * volumes.length)]
          const depth = 0.157 + rng() * 0.036
          k.part(tile, k.aged, c, x + w * 0.5, h + 0.027 + height * 0.5, 0.375, w, height, depth)
          if (rng() < 0.66)
            k.part(
              tile,
              k.flat,
              0xd5b477,
              x + w * 0.5,
              h + 0.076,
              0.375 + depth * 0.5,
              w * 0.897,
              0.016,
              0.006
            )
          x += w + 0.005
        }
      }
      for (const sign of [-1, 1])
        k.box(k.wood, edge, center + sign * (length * 0.5 + 0.01), 1.371, 0.395, 0.068, 1.678, 0.241)
    }
    k.sheet(pane(k), 0x996f41, 0, 1.451, 0.517, 5.69, 1.71)
    for (let j = 0; j < 7; j++)
      k.part(rib, k.alloy, 0x665f51, 1.375, 2.514 - j * 0.1, 0.584, 2.958, 0.102, 0.073, 0, 0, -0.062)
    k.box(k.metal, 0x514e49, 1.375, 1.852, 0.624, 2.95, 0.087, 0.086, 0, 0, -0.062)
    for (const x of [-1.867, 0.673]) {
      k.part(strut, k.metal, brass, x, 2.36, 0.708, 0.019, 0.481, 0.019)
      k.part(shade, k.metal, 0x6a3d26, x, 2.123, 0.708, 0.784, 0.768, 0.784)
      k.part(bulb, k.light, 0xffb24f, x, 2.009, 0.708, 0.127, 0.111, 0.127)
      k.sheet(k.bloom, 0xffa131, x, 2.036, 0.824, 1.6, 1.38)
      k.sheet(k.bloom, 0xffad55, x, 1.479, 0.545, 1.93, 1.427)
      k.lamp(x, 1.91, 0.858, 0xffaf48, 3.9, 3)
    }
    for (let j = 0; j < 3; j++) {
      const x = 1.195 + j * 0.45,
        y = 0.1
      k.contact(x, y, 0.699, 0.781, 0.733)
      const count = 4 + Math.floor(rng() * 7)
      for (let i = 0; i < count; i++) {
        const a = rng() * 0.55 - 0.28
        k.part(tile, k.wood, volumes[i % 7], x, y + i * 0.059 + 0.029, 0.703, 0.362, 0.059, 0.284, 0, a)
        k.part(tile, k.flat, 0xcbb493, x, y + i * 0.059 + 0.029, 0.703, 0.365, 0.043, 0.29, 0, a)
      }
    }
  }
}

// Wall oxygen and emergency supply station, with paired cylinder regulators.
export function isolation(k: Kit, shift: number) {
  const x = shift
  const tube = new T.LatheGeometry(
    [
      new T.Vector2(0.089, 0.021),
      new T.Vector2(0.14, 0.049),
      new T.Vector2(0.15, 0.095),
      new T.Vector2(0.151, 1.121),
      new T.Vector2(0.143, 1.194),
      new T.Vector2(0.119, 1.234),
      new T.Vector2(0.037, 1.266),
    ],
    19
  )
  for (const a of [-1, 1]) {
    const dx = x + a * 0.172
    k.contact(dx, 0, 0.461, 0.78, 0.679)
    k.part(tube, k.aged, a === 1 ? 0x257585 : 0x87aaae, dx, 0, 0.462, 1, 1, 1)
    k.part(strut, k.metal, 0x222e33, dx, 0.052, 0.462, 0.308, 0.088, 0.308)
    k.part(k.wheel, k.flat, 0xd3cdaa, dx, 1.05, 0.462, 0.313, 0.156, 0.313)
    k.part(strut, k.metal, brass, dx, 1.333, 0.462, 0.054, 0.156, 0.054)
    k.part(rim, k.metal, 0xb84428, dx, 1.4, 0.462, 0.152, 0.152, 0.152, PI / 2)
    k.part(strut, k.metal, 0x607278, dx, 1.29, 0.533, 0.113, 0.084, 0.113, PI / 2)
    k.part(k.wheel, k.light, 0x9aab98, dx, 1.29, 0.577, 0.094, 0.009, 0.094, PI / 2)
    k.part(tile, k.flat, 0x21241d, dx + a * 0.011, 1.298, 0.583, 0.006, 0.044, 0.003, 0, 0, -a * 0.966)
    k.part(strut, k.aged, metal, dx, 1.293, 0.591, 0.016, 0.009, 0.016, PI / 2)
    for (const y of [0.457, 0.867])
      k.part(tile, k.metal, 0x58787d, x + a * 0.341, y, 0.433, 0.022, 0.056, 0.389)
  }
  for (const y of [0.457, 0.867]) k.box(k.metal, 0x829296, x, y, 0.628, 0.69, 0.056, 0.026)
  k.box(k.metal, 0x6d838c, x, 1.968, 0.235, 0.621, 0.866, 0.098)
  k.box(k.aged, 0x942725, x, 1.991, 0.308, 0.549, 0.761, 0.102)
  for (const j of [0, 1])
    k.box(k.light, 0xffd6bf, x, 2.125, 0.368, j ? 0.223 : 0.074, j ? 0.074 : 0.223, 0.009)
  k.box(k.metal, 0xcbc0b1, x, 1.788, 0.371, 0.302, 0.054, 0.051)
  k.box(k.flicker, 0xe74322, x, 2.448, 0.324, 0.365, 0.065, 0.119)
  k.sheet(k.bloom, 0xfe3216, x, 2.452, 0.416, 1.744, 1.175)
  k.lamp(x, 2.154, 0.816, 0xff3d17, 7, 4.45, true)
}
