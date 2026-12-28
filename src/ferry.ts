import { coastGlass } from './coast'
import * as T from 'three'
import type { Kit } from './props'
import type { District } from './map'
import rim from './ferryRim'
import samples from './materialSamples.json'

const navy = 0x14343c,
  enamel = 0xeee3c3,
  teak = 0x89502e,
  gold = 0xd6a356,
  rust = 0xb53316
const horizontal = Math.PI / 2

// One closed mesh shared by the windows on both decks. The six bores and
// rounded inner and outer profiles are cut offline, in millimetres.
export function windows(k: Kit) {
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(rim.position, 3))
  mesh.setIndex(rim.index)
  const frame = mesh.scale(0.001, 0.001, 0.001).toNonIndexed()
  mesh.dispose()
  frame.computeVertexNormals()
  const brass = new T.MeshStandardMaterial({
    color: new T.Color().fromArray(samples.brass.f0),
    roughness: samples.brass.roughness + 0.13,
    metalness: 0.77,
  })
  const panes = coastGlass()
  return (x: number, y: number, i: number, w = 1, dz = 0) => {
    k.box(k.aged, navy, x, y, dz + 0.16, 1.76 * w, 1.27, 0.08)
    k.box(
      k.interior ? panes : k.glass,
      [0x61888d, 0x385762, 0x50798a, 0x29434b][i % 4],
      x,
      y,
      dz + 0.205,
      1.56 * w,
      1.09,
      0.035
    )
    k.part(frame, brass, 0xffe2a7, x, y, dz + 0.247, w, 1, 1)
    k.box(k.metal, navy, x, y + 0.18, dz + 0.239, 1.52 * w, 0.041, 0.03)
    k.box(k.wood, teak, x, y - 0.659, dz + 0.19, 1.85 * w, 0.077, 0.33)
    if (i % 4 === 1 || i % 4 === 2) {
      const side = i % 4 === 1 ? 1 : -1
      for (let j = 0; j < 5; j++)
        k.box(
          k.flat,
          j % 2 ? 0xc4ad7f : 0xe9d6a2,
          x + side * (0.7 - j * 0.063) * w,
          y + 0.04,
          dz + 0.258,
          0.075 * w,
          1.03,
          0.035,
          0,
          0,
          side * (0.04 + j * 0.017)
        )
      k.box(k.aged, gold, x + side * 0.582 * w, y - 0.13, dz + 0.283, 0.36 * w, 0.048, 0.026)
    }
  }
}
type WindowPanel = ReturnType<typeof windows>

function overheadRail(k: Kit, span: number, y: number, z: number) {
  const intervals = Math.ceil(span / 1.8)
  for (let j = 0; j <= intervals; j++) k.pipe(enamel, (j / intervals - 0.5) * span, y + 0.41, z, 0.058, 0.86)
  for (const h of [0.36, 0.81]) k.pipe(h > 0.4 ? teak : enamel, 0, y + h, z, 0.075, span, 0, horizontal)
}

export function handStraps(k: Kit) {
  const grip = new T.TorusGeometry(0.103, 0.016, 5, 16)
  grip.userData.detail = true
  return () => {
    k.interior = true
    for (const side of [-1, 1]) {
      const x = 2.13 * side
      for (const z of [-0.87, 0.87]) {
        k.pipe(0xb79d71, x, 3.27, z, 0.084, 0.089, horizontal)
        k.box(k.aged, 0x603b26, x, 2.967, z, 0.051, 0.562, 0.021)
        k.box(k.metal, gold, x, 2.702, z, 0.067, 0.063, 0.051)
        k.part(grip, k.flat, enamel, x, 2.574, z, 1, 1.12, 1, 0, side * 0.417)
      }
    }
    k.interior = false
  }
}

// A low, dogged access hatch set flush into the walking deck. Keep the
// centre aisle open. The peripheral gasket separates wood and steel.
export function hatch(k: Kit, x: number, z: number) {
  k.box(k.aged, navy, x, 0.003, z, 1.193, 0.012, 0.884)
  k.box(k.alloy, 0x867b68, x, 0.009, z, 1.154, 0.012, 0.845)
  k.box(k.metal, 0x486061, x, 0.014, z, 1.072, 0.012, 0.763)
  for (const side of [-1, 1]) {
    k.pipe(0x967c4d, x + 0.34 * side, 0.024, z - 0.381, 0.038, 0.172, 0, horizontal)
    k.box(k.aged, navy, x + 0.293 * side, 0.02, z + 0.239, 0.227, 0.006, 0.113)
    k.pipe(0xccaf78, x + 0.293 * side, 0.027, z + 0.239, 0.021, 0.192, 0, horizontal)
    for (const edge of [-1, 1]) k.pipe(0xb9a675, x + 0.507 * side, 0.021, z + 0.347 * edge, 0.031, 0.008)
  }
}

export function saloon(k: Kit, m: District, x: number, z: number, idx: number, window: WindowPanel) {
  const s = m.side
  k.box(k.metal, 0x485354, 0, 3.48, 0, s, 0.23, s)
  for (const dx of [-2, 0, 2]) {
    k.box(k.aged, navy, dx, 3.27, 0, 0.11, 0.2, s)
    if (dx) k.pipe(gold, dx + Math.sign(dx) * 0.13, 3.27, 0, 0.052, s, horizontal)
  }
  for (const j of [-1, 1]) {
    k.box(k.metal, 0x978e73, 0, 3.29, j * 1.9, s, 0.15, 0.095)
    k.box(k.aged, navy, 0, 3.145, j * 1.9, 1.54, 0.14, 0.38)
    k.box(k.light, 0xffd19e, 0, 3.067, j * 1.9, 1.36, 0.038, 0.236)
  }
  k.lamp(0, 2.89, 0, 0xffc481, 16, 8, idx % 6 === 4)
  if (z !== -5 * s && z !== -16 * s) return
  const side = z === -5 * s ? 1 : -1
  k.at({ x, z: z + (side * s) / 2 }, side === 1 ? 0 : Math.PI)
  k.box(k.aged, navy, 0, 3.46, 0, s, 0.33, 0.72)
  k.box(k.metal, gold, 0, 3.32, 0.357, s, 0.058, 0.06)
  overheadRail(k, s - 0.09, 3.61, 0)
  if (!m.at(x, z + side * s)) {
    // This is the exterior face of the saloon wall, looking out to sea.
    k.box(k.aged, navy, 0, 0.5, 0.141, s, 1, 0.078)
    k.box(k.metal, rust, 0, 0.95, 0.186, s, 0.105, 0.03)
    for (let j = -1; j <= 1; j++) window(j * 2.12, 1.96, 4 + Math.round(Math.abs(x / s)) * 3 + j)
    for (const a of [-1, 1]) k.box(k.aged, enamel, a * 3.37, 1.66, 0.16, 0.16, 3.3, 0.16)
    return
  }
  k.box(k.aged, navy, 0, 3.04, 0, s, 0.57, 0.34)
  for (const a of [-1, 1]) {
    k.box(k.aged, enamel, 3.17 * a, 2.87, 0, 0.87, 0.19, 0.37, 0, 0, a * 0.78)
    k.box(k.aged, navy, 2.88 * a, 3.14, 0.54, 0.12, 0.25, 1.4)
    k.box(k.light, 0xffca82, 2.88 * a, 3.01, 0.96, 0.085, 0.042, 0.4)
  }
  k.box(k.metal, enamel, 0, 3.36, 0.82, s, 0.14, 1.4)
  k.box(k.aged, navy, 0, 3.32, 1.51, s, 0.24, 0.15)
  k.box(k.metal, gold, 0, 3.01, 0.202, 3.68, 0.56, 0.09)
  const entrance = side === 1 && x !== 0 ? 'YAN GİRİŞ' : 'YOLCU SALONU'
  k.label(entrance, '#103a40', '#ffebb6', 0, 3.01, 0.254, 3.59, 0.48)
  k.label(
    side === 1 ? 'KIÇ GÜVERTE' : 'BAŞ GÜVERTE',
    '#124437',
    '#f8ebc5',
    0,
    3.01,
    -0.18,
    3.46,
    0.44,
    Math.PI
  )
  k.box(k.metal, gold, 0, 0.009, 0, s, 0.018, 0.14)
}

function bench(k: Kit, x: number, bag: boolean) {
  for (const a of [-1, 1]) {
    k.box(k.aged, navy, x + a * 0.72, 0.214, 0.394, 0.069, 0.42, 0.318)
    k.box(k.aged, navy, x + a * 0.72, 0.507, 0.258, 0.062, 0.899, 0.064, -0.102)
    k.box(k.aged, navy, x + a * 0.854, 0.559, 0.475, 0.04, 0.23, 0.055)
    k.box(k.wood, teak, x + a * 0.854, 0.692, 0.383, 0.064, 0.055, 0.32)
  }
  for (let j = 0; j < 4; j++) {
    k.box(k.wood, teak, x, 0.431, 0.274 + 0.094 * j, 1.76, 0.061, 0.083)
    k.box(k.wood, teak, x, 0.596 + 0.103 * j, 0.322 - 0.012 * j, 1.76, 0.086, 0.055, -0.107)
  }
  if (bag) {
    k.round(k.flat, 0x9e5d32, x, 0.63, 0.44, 0.57, 0.337, 0.242)
    for (const a of [-1, 1]) k.box(k.aged, 0x4a311d, x + a * 0.181, 0.63, 0.44, 0.04, 0.348, 0.259)
    k.box(k.metal, gold, x, 0.706, 0.569, 0.077, 0.063, 0.022)
    k.round(k.aged, 0x4a311d, x, 0.815, 0.44, 0.19, 0.051, 0.055)
  }
}

export function cabinWall(k: Kit, i: number, s: number, window: WindowPanel, buoy: T.TorusGeometry) {
  k.wall(k.metal, enamel, 0, 1.65, 0, s, 3.43, 0.25)
  k.interior = true
  k.box(k.wood, 0x72422d, 0, 0.57, 0.15, s, 1.14, 0.1)
  for (const h of [0.12, 1.14, 3.19]) k.box(k.aged, navy, 0, h, 0.174, s, 0.088, 0.123)
  for (const x of [-3.24, -1.06, 1.06, 3.24]) k.box(k.aged, navy, x, 1.68, 0.142, 0.069, 3.29, 0.15)
  for (const j of [-1, 0, 1]) {
    const x = j * 2.13
    if (j === 0 && i % 3 === 1) {
      k.box(k.aged, navy, x, 1.76, 0.248, 1.46, 1.24, 0.277)
      for (const a of [-1, 1]) {
        k.box(k.aged, 0xcc4618, x + a * 0.336, 1.76, 0.409, 0.646, 1.12, 0.067)
        for (let j = 0; j < 4; j++)
          k.box(k.flat, 0x5a2918, x + a * 0.336, 1.34 + j * 0.051, 0.446, 0.404, 0.026, 0.022)
        k.box(k.metal, enamel, x + a * 0.107, 1.8, 0.468, 0.066, 0.17, 0.05)
      }
      k.label('CAN YELEĞİ', '#9c381e', '#fff4cf', 0, 2.151, 0.449, 1.22, 0.232)
    } else if (j === 0 && i % 5 === 2) {
      k.part(buoy, k.flat, 0xff591e, 0, 1.92, 0.26, 1.38, 1.38, 1.38)
      for (let a = 0; a < 4; a++)
        k.box(
          k.flat,
          enamel,
          0.421 * Math.sin(a * horizontal),
          1.92 + 0.421 * Math.cos(a * horizontal),
          0.26,
          0.126,
          0.205,
          0.202,
          0,
          0,
          -a * horizontal
        )
      k.box(k.aged, navy, 0, 2.385, 0.204, 0.121, 0.19, 0.21)
    } else if (j === 0 && i % 7 === 0) {
      // Recessed fire hose reel in a red enamel locker. The open bay
      // replaces a bench, keeping the equipment behind the seat line.
      k.box(k.aged, rust, 0, 1.52, 0.224, 1.29, 1.58, 0.21)
      k.box(k.metal, navy, 0, 1.479, 0.336, 1.158, 1.165, 0.06)
      for (let j = 0; j < 4; j++) {
        const d = 1.22 - j * 0.272
        k.part(buoy, k.flat, j % 2 ? 0xbfb195 : 0xd9cbae, -0.057, 1.487, 0.397, d, d, 0.58)
      }
      k.pipe(rust, -0.057, 1.487, 0.435, 0.199, 0.161, horizontal)
      k.pipe(gold, 0.448, 1.392, 0.405, 0.057, 0.655)
      k.pipe(rust, 0.448, 1.281, 0.405, 0.094, 0.243)
      k.label('YANGIN', '#962c19', '#fff1d3', 0, 2.188, 0.335, 1.105, 0.194)
    } else {
      window(x, 1.951, i * 3 + j + 1)
      bench(k, x, (3 * i + j + 1) % 11 === 2)
    }
  }
  k.box(k.aged, navy, 0, 2.893, 0.194, 0.722, 0.206, 0.184)
  k.box(k.light, 0xffce8e, 0, 2.887, 0.29, 0.557, 0.118, 0.059)
  k.interior = false
}

// A stayed foremast, twin exhausts and a signal yard break the low
// rectangular saloon line. All stays terminate on the roof, clear of play.
function signalMast(k: Kit, m: District) {
  k.at({ x: -2.4, z: -5 * m.side })
  k.part(k.wheel, k.aged, navy, 0, 3.82, 0, 1.02, 0.46, 1.02)
  k.pipe(enamel, 0, 7.76, 0, 0.196, 7.58)
  k.pipe(gold, 0, 5.05, 0, 0.285, 2.62)
  for (const side of [-1, 1]) {
    k.pipe(navy, side * 2.96, 6.79, 0, 0.036, Math.hypot(5.92, 6.4), 0, side * 0.747)
    k.pipe(enamel, side * 0.91, 5.41, 0, 0.11, 3.92, 0, side * 0.48)
    k.pipe(navy, side * 1.43, 8.909, 0, 0.046, Math.hypot(2.86, 3.23), 0, side * 0.725)
    const x = side * 2.85
    k.pipe(navy, x, 7.51, 0, 0.109, 0.48)
    k.part(k.wheel, k.light, side > 0 ? 0xf75734 : 0x75ffba, x, 7.85, 0, 0.229, 0.266, 0.229)
    k.pipe(navy, x, 8.026, 0, 0.263, 0.083)
    k.pipe(enamel, side * 1.23, 8.0, 0, 0.052, 1.464)
  }
  k.pipe(enamel, 0, 7.29, 0, 0.141, 6.48, 0, horizontal)
  k.pipe(enamel, 0, 9.927, 0, 0.103, 3.17, 0, horizontal)
  k.box(k.aged, navy, 0, 8.08, 0.08, 1.06, 0.1, 0.96)
  k.part(k.wheel, k.aged, enamel, 0, 8.34, 0.06, 0.44, 0.45, 0.44)
  k.round(k.aged, enamel, 0, 8.71, 0.1, 2.68, 0.214, 0.335)
  k.pipe(navy, 0, 11.45, 0, 0.309, 0.21)
  k.part(k.wheel, k.light, 0xffcf8c, 0, 11.715, 0, 0.249, 0.339, 0.249)
  k.pipe(enamel, 0, 12.56, 0, 0.037, 1.34)
  k.at({ x: 0, z: -8 * m.side })
  for (const side of [-1, 1]) {
    k.pipe(navy, side * 1.82, 5.88, 0.28, 0.128, 4.56)
    for (const h of [4.38, 6.74, 7.96]) k.pipe(gold, side * 1.82, h, 0.28, 0.208, 0.115)
    k.pipe(0x333333, side * 0.654, 9.23, 0, 1.123, 0.721)
    k.pipe(navy, side * 0.654, 9.61, 0, 1.224, 0.123)
  }
  // An iron ladder bolted to the ochre stack.
  for (const x of [-0.31, 0.31]) k.pipe(navy, x, 6.33, 1.794, 0.054, 5.44)
  for (let i = 0; i < 15; i++) k.pipe(navy, 0, 4.04 + 0.348 * i, 1.786, 0.046, 0.625, 0, horizontal)
}

export function upperDeck(k: Kit, m: District, window: WindowPanel) {
  signalMast(k, m)
  // The funnel sits on top of the roof (y=3.595), clear of the lights below.
  k.at({ x: 0, z: -8 * m.side })
  for (const [color, h, d, y] of [
    [navy, 0.18, 3.86, 3.68],
    [0xe2b249, 3.82, 3.44, 5.68],
    [rust, 0.46, 3.47, 7.36],
    [navy, 1.31, 3.46, 8.245],
    [0x343433, 0.172, 3.64, 8.88],
  ])
    k.part(k.wheel, k.aged, color, 0, y, 0, d, h, d)
  k.at({ x: m.exit.x, z: m.exit.z - 2.34 })
  // Recess the pilot house behind the existing 3.0 m gate.
  k.box(k.metal, navy, 0, 1.97, -1.78, 13.9, 3.94, 0.34)
  k.box(k.aged, navy, 0, 3.97, 0, 14.4, 0.28, 4.44)
  k.box(k.aged, enamel, 0, 3.491, 1.62, 3.21, 0.721, 0.69)
  k.box(k.aged, navy, 0, 3.737, 2.17, 14.22, 0.19, 0.63)
  k.box(k.metal, gold, 0, 3.638, 2.423, 14.18, 0.04, 0.067)
  k.box(k.light, 0xffce87, 0, 3.095, 1.64, 2.43, 0.086, 0.18)
  k.lamp(0, 2.5, 0.4, 0xffba64, 14, 5)
  k.box(k.wood, teak, 0, 0.574, -0.94, 2.81, 1.148, 0.56)
  k.box(k.aged, navy, 0, 1.263, -0.86, 2.89, 0.239, 0.72, 0.18)
  for (let j = -3; j <= 3; j++)
    k.box(k.light, j % 3 ? 0x5dc2b5 : 0xf6ac57, j * 0.343, 1.31, -0.478, 0.263, 0.127, 0.03, 0.18)
  k.label('KÖPRÜÜSTÜ', '#173638', '#ffedbe', 0, 3.378, 1.982, 2.25, 0.344)
  // Brass steering pedestal on the instrument console, with turned
  // wooden grips extending beyond the outer ring.
  const helm = new T.TorusGeometry(0.397, 0.034, 6, 36)
  k.pipe(gold, 0.69, 1.601, -0.846, 0.099, 0.644)
  k.pipe(gold, 0.69, 1.903, -0.635, 0.142, 0.505, horizontal)
  k.part(helm, k.wood, teak, 0.69, 1.903, -0.41, 1, 1, 1)
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4
    const dx = Math.cos(a),
      dy = Math.sin(a)
    k.pipe(gold, 0.69 + dx * 0.222, 1.903 + dy * 0.222, -0.41, 0.031, 0.361, 0, a - horizontal)
    k.part(
      k.rod,
      k.wood,
      teak,
      0.69 + dx * 0.474,
      1.903 + dy * 0.474,
      -0.41,
      0.049,
      0.152,
      0.049,
      0,
      0,
      a - horizontal
    )
  }
  for (const a of [-1, 1]) {
    k.box(k.metal, enamel, a * 4.27, 1.933, 0, 5.36, 3.866, 3.9)
    k.box(k.aged, navy, a * 4.27, 0.672, 1.966, 5.36, 1.34, 0.109)
    for (const h of [0.25, 1.316]) k.box(k.metal, gold, a * 4.27, h, 2.025, 5.36, 0.058, 0.06)
    for (let j = 0; j < 3; j++) window(a * (2.513 + 1.73 * j), 2.436, 4 * j, 0.879, 1.825)
    for (const x of [1.69, 6.84]) k.pipe(enamel, x * a, 1.875, 2.01, 0.186, 3.75)
    for (let j = 0; j < 6; j++)
      k.box(k.metal, enamel, 4.27 * a, 0.544 + j * 0.086, 2.05, 1.33, 0.042, 0.105, 0.3)
    k.pipe(navy, a * 6.59, 4.438, 0, 0.25, 0.696)
    k.part(k.wheel, k.light, a > 0 ? 0xff4422 : 0x55ffaa, a * 6.59, 4.89, 0, 0.302, 0.31, 0.302)
    k.pipe(enamel, a * 2.68, 5.04, 0, 0.046, 2.05)
    k.pipe(enamel, a * 0.668, 5.44, 0, 0.08, 3, 0, a * 0.464)
  }
  overheadRail(k, 13.43, 4.102, 1.78)
  k.pipe(enamel, 0, 6.69, 0, 0.147, 5.4)
  k.pipe(navy, 0, 7.73, 0, 0.093, 3.48, 0, horizontal)
  k.part(k.wheel, k.metal, enamel, 0, 6.87, 0, 0.39, 0.53, 0.39)
  k.round(k.aged, enamel, 0, 7.18, 0, 2.22, 0.173, 0.341)
  k.part(k.wheel, k.light, 0xff6b41, 0, 9.41, 0, 0.097, 0.16, 0.097)
}
