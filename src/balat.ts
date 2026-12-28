import * as T from 'three'
import type { District } from './map'
import type { Kit } from './props'
import { createSeededRandom } from './random'

const bronze = 0xb88649
const iron = 0x38352a
const pi = Math.PI

// A folded blade, green on the branch and desiccated on the street.
const leaf = new T.BufferGeometry()
leaf.setAttribute(
  'position',
  new T.Float32BufferAttribute(
    [0, 0, 0, -0.52, 0.055, 0.44, 0, 0.228, 0.5, 0.42, 0.012, 0.53, 0.1, -0.17, 1],
    3
  )
)
leaf.setAttribute('uv', new T.Float32BufferAttribute([0.5, 0, 0, 0.44, 0.5, 0.5, 1, 0.53, 0.6, 1], 2))
leaf.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3])
leaf.computeVertexNormals()
leaf.userData.detail = true

const pepper = new T.LatheGeometry(
  [
    new T.Vector2(0.025, -0.52),
    new T.Vector2(0.3, -0.21),
    new T.Vector2(0.51, 0.27),
    new T.Vector2(0.37, 0.45),
    new T.Vector2(0, 0.49),
  ],
  7
)
pepper.userData.detail = true

function bunch(k: Kit, x: number, y: number, z: number, seed: number) {
  const rng = createSeededRandom(seed)
  const count = 8 + Math.floor(rng() * 5)
  const len = 0.192 + count * 0.039
  k.pipe(0x825431, x, y - len / 2, z, 0.008, len)
  for (let i = 0; i < count; i++) {
    const angle = i * 2.3
    const dx = Math.sin(angle),
      dz = Math.cos(angle)
    const c = [0x942111, 0xbb3918, 0x791c12, 0xbd501f][Math.floor(rng() * 4)]
    k.part(
      pepper,
      k.flat,
      c,
      x + dx * 0.042,
      y - 0.19 - i * 0.039,
      z + dz * 0.042,
      0.063,
      0.134 + rng() * 0.045,
      0.059,
      -0.48 - rng() * 0.33,
      angle
    )
  }
}

function pearSign(k: Kit) {
  // A hanging carved pear can be read from either end of the alley. Keep
  // the emblem above the shop name rather than overlapping the letters.
  const x = -2.205,
    z = 1.19
  const form = new T.LatheGeometry(
    [
      new T.Vector2(0, -0.302),
      new T.Vector2(0.109, -0.321),
      new T.Vector2(0.213, -0.278),
      new T.Vector2(0.268, -0.184),
      new T.Vector2(0.275, -0.097),
      new T.Vector2(0.238, 0.008),
      new T.Vector2(0.148, 0.151),
      new T.Vector2(0.116, 0.26),
      new T.Vector2(0.073, 0.314),
      new T.Vector2(0, 0.31),
    ],
    24
  )
  k.part(form, k.flat, 0xe0a032, x, 3.729, z, 1, 1, 1, 0.167)
  k.box(k.metal, iron, x, 4.211, 0.222, 0.154, 0.402, 0.212)
  k.pipe(bronze, x, 4.345, 0.861, 0.045, 1.331, pi / 2)
  k.pipe(iron, x, 4.185, 0.58, 0.034, 0.742, 1.14)
  k.pipe(iron, x, 4.158, z, 0.035, 0.398)
  k.pipe(0x74401d, x, 4.065, z + 0.024, 0.056, 0.16, -0.36)
  k.part(leaf, k.flat, 0x53702f, x, 4.111, z, 0.245, 0.156, 0.349, 0.137, -0.506)
  k.part(leaf, k.flat, 0x718c37, x, 4.096, z, 0.175, 0.113, 0.281, -0.212, pi + 0.341)
}

// A beam balance occupies the clear centre bay. The produce shelves in
// relief.ts remain behind the two outer panes.
export function produceWindow(k: Kit) {
  pearSign(k)
  const x = -0.546
  for (let j = 0; j < 3; j++) {
    const h = 0.384 + 0.21 * j
    for (const side of [-1, 1]) k.box(k.wood, 0x7a4729, x + side * 0.418, h, 0.014, 0.054, 0.19, 0.443)
    for (const d of [-0.051, 0.051])
      k.box(k.wood, j % 2 ? 0xa66d3e : 0x936037, x, h + d, 0.233, 0.862, 0.08, 0.027)
  }
  k.box(k.wood, 0xbb8356, x, 0.932, 0.019, 1.042, 0.064, 0.581)
  k.box(k.metal, 0x41574c, x, 1.01, 0.079, 0.769, 0.083, 0.312)
  k.pipe(bronze, x, 1.252, 0.045, 0.053, 0.426)
  k.box(k.metal, 0x925e35, x, 1.324, 0.046, 0.79, 0.044, 0.051, 0, 0, -0.06)
  for (const side of [-1, 1]) {
    const bx = x + side * 0.326
    const h = 1.172 - side * 0.019
    for (const a of [-1, 1]) k.pipe(bronze, bx + a * 0.051, h + 0.079, 0.061, 0.01, 0.187, 0, a * 0.561)
    k.part(k.wheel, k.metal, bronze, bx, h, 0.061, 0.285, 0.034, 0.285)
  }
  k.part(k.wheel, k.metal, bronze, x, 1.329, 0.087, 0.126, 0.054, 0.126, pi / 2)
  k.pipe(iron, x, 2.216, 0.154, 0.024, 1.245, 0, pi / 2)
  for (let j = -2; j <= 2; j++) bunch(k, x + j * 0.223, 2.214, 0.156, j + 36)
}

export function flowerBox(k: Kit, key: number) {
  const x = 1.941,
    y = 1.087
  const rng = createSeededRandom(301 + key)
  k.box(k.wood, 0x805335, x, y, 0.37, 1.24, 0.169, 0.158)
  k.box(k.aged, 0x3a271d, x, y + 0.084, 0.371, 1.151, 0.034, 0.113)
  for (const a of [-1, 1]) {
    k.box(k.metal, iron, x + a * 0.44, y - 0.083, 0.356, 0.047, 0.038, 0.208)
    k.box(k.metal, iron, x + a * 0.44, y - 0.163, 0.352, 0.033, 0.209, 0.03, 0.88)
  }
  for (let i = 0; i < 8; i++) {
    const px = x - 0.521 + 0.149 * i
    const height = 0.112 + rng() * 0.233
    for (let m = 0; m < 6; m++) {
      const yaw = rng() * 3.45 - 1.725
      k.part(
        leaf,
        k.flat,
        m % 2 ? 0x4c6427 : 0x729443,
        px,
        y + 0.096,
        0.373,
        0.088,
        0.121,
        0.155 + rng() * 0.095,
        rng() * 0.8 - 0.89,
        yaw
      )
    }
    if (i === 1 || i === 6) continue
    k.pipe(0x426830, px, y + 0.081 + height / 2, 0.39, 0.009, height)
    for (let j = 0; j < 5; j++)
      k.part(
        pepper,
        k.flat,
        j % 2 ? 0xc64532 : 0xe6755f,
        px + 0.033 * Math.cos(j * 1.257),
        y + height + 0.092,
        0.39 + 0.032 * Math.sin(j * 1.257),
        0.051,
        0.079,
        0.042,
        0.81,
        j * 1.257
      )
  }
  // Petals and leaves settle on the raised walk in front of each planter.
  // Match the slab height rather than the asphalt below the curb.
  for (let i = 0; i < 9; i++) {
    const px = x - 0.831 + rng() * 1.582,
      pz = 0.395 + rng() * 0.402
    k.part(
      leaf,
      k.flat,
      i % 3 ? 0x928645 : 0xac422b,
      px,
      0.072,
      pz,
      0.039,
      0.023,
      0.045 + 0.07 * rng(),
      0,
      rng() * pi * 2
    )
    k.contact(px, 0.066, pz, 0.127, 0.086)
  }
}

// Match the first trolley's local axes in passage(). Keep everything on
// the existing supports and inside its navigation footprint.
export function marketDetails(k: Kit, map: District) {
  const cart = map.props[0]
  if (!cart) return
  k.at(cart, -0.047)
  const x = 0.523,
    z = 0.439
  k.pipe(iron, 0, 2.63, z, 0.029, 1.54, 0, -1.783)
  k.pipe(bronze, x, 2.349, z, 0.017, 0.358)
  k.part(k.wheel, k.metal, 0xb48142, x, 2.035, z, 0.338, 0.106, 0.338, pi / 2)
  k.part(k.wheel, k.metal, 0x263d39, x, 2.035, z + 0.058, 0.308, 0.025, 0.308, pi / 2)
  k.label('kantar', '', '', x, 2.035, z + 0.074, 0.289, 0.289)
  for (const side of [-1, 1]) k.pipe(bronze, x + side * 0.089, 1.669, z, 0.009, 0.455, 0, side * 0.403)
  k.part(k.wheel, k.metal, 0xa96e38, x, 1.468, z, 0.396, 0.046, 0.396)
  k.part(k.wheel, k.metal, 0xe0ac65, x, 1.493, z, 0.425, 0.013, 0.425)
  // Each price belongs to the same crate as the produce beneath it.
  for (const [j, name] of ['ELMA', 'PORTAKAL', 'ARMUT'].entries()) {
    const pz = (j - 1) * 1.073 + 0.28
    const tilt = (j - 1) * 0.073
    k.box(k.wood, 0x936436, 0.736, 1.18, pz, 0.022, 0.304, 0.032)
    k.box(k.wood, 0xb58a5a, 0.752, 1.332, pz, 0.348, 0.204, 0.022, 0, pi / 2, tilt)
    k.label('tezgah|' + name, '', '', 0.767, 1.332, pz, 0.315, 0.173, pi / 2, tilt)
  }
  k.box(k.wood, 0xb99057, -0.284, 1.226, 1.603, 0.027, 0.348, 0.028)
  k.box(k.wood, 0x9f723e, -0.284, 1.348, 1.621, 0.418, 0.227, 0.026, 0, 0, 0.074)
  k.label('tezgah|ARMUT', '', '', -0.284, 1.348, 1.639, 0.389, 0.199, 0, 0.074)
  for (const side of [-1, 1]) {
    k.box(k.metal, bronze, side * 0.673, 1.916 - side * 0.073, 1.819, 0.016, 0.221, 0.012, 0, 0, -0.108)
    k.box(k.metal, bronze, 0, 1.917 + side * 0.137, 1.817, 1.507, 0.015, 0.011, 0, 0, -0.108)
  }
  // Wind-blown leaves follow the spill, away from the raised curb.
  const rng = createSeededRandom(728)
  for (let j = 0; j < 31; j++) {
    const px = 0.92 + rng() ** 2 * 1.01,
      pz = rng() * 3.91 - 1.872
    const length = 0.056 + rng() * 0.094
    const yaw = rng() * pi * 2
    k.part(
      leaf,
      k.flat,
      [0x877036, 0x816524, 0x6b783c][j % 3],
      px,
      0.009,
      pz,
      length * 0.53,
      0.033,
      length,
      0,
      yaw
    )
    k.contact(
      px + Math.sin(yaw) * length * 0.55,
      0,
      pz + Math.cos(yaw) * length * 0.55,
      length * 0.97,
      length * 1.81,
      yaw
    )
  }
}
