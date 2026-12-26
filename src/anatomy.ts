import * as T from 'three'
import { createSeededRandom } from './random'

type Vec = [number, number, number]
type Ring = [height: number, width: number, depth: number, front?: number, center?: number]
const tau = 2 * Math.PI

// Collapse each rigid segment into one indexed surface. Keep a common weave
// and grime layer, with vertex tints controlling seams, panels and bruises.
export class Part {
  private pos: number[] = []
  private uv: number[] = []
  private tint: number[] = []
  private idx: number[] = []
  private color = new T.Color()
  private random = createSeededRandom(393)
  private vertex(x: number, y: number, z: number, u: number, v: number, value = 1) {
    const { r, g, b } = this.color
    this.tint.push(r * value, g * value, b * value)
    this.pos.push(x, y, z)
    this.uv.push(u, v)
  }
  private bridge(start: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = start + i,
        b = start + ((i + 1) % n)
      this.idx.push(a, b, a + n, b, b + n, a + n)
    }
  }
  // Profiles specified from bottom to top. Optional ripple is measured in metres.
  loft(c: number, rows: Ring[], ripple = 0, n = 20) {
    this.color.setHex(c)
    for (let i = 0; i < rows.length; i++) {
      const [y, w, d, z = 0, x = 0] = rows[i]
      const start = this.pos.length / 3
      const offset = this.random() * 0.9
      for (let j = 0; j < n; j++) {
        const a = (j * tau) / n,
          h = Math.sin(a * 5 + offset + i * 0.41)
        const f = ripple * (h + 0.51 * Math.cos(a * 9 - i * 0.78))
        const vx = x + (w + f) * Math.sin(a),
          vz = z + (d + f) * Math.cos(a)
        this.vertex(
          vx,
          y + f * 0.71,
          vz,
          0.45 + vx * 1.3 + vz * 0.38,
          0.6 + y * 1.32 + vz * 0.13,
          1 + (0.5 - this.random()) * 0.27 + h * 0.07
        )
      }
      if (i) this.bridge(start - n, n)
    }
    return this
  }
  oval(c: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0, n = 10) {
    this.color.setHex(c)
    const ca = Math.cos(tilt),
      sa = Math.sin(tilt),
      m = Math.ceil(n * 0.6)
    for (let i = 0; i <= m; i++) {
      const b = Math.PI * (i / m - 0.5),
        r = Math.cos(b),
        l = Math.sin(b) * h
      const start = this.pos.length / 3
      for (let j = 0; j < n; j++) {
        const a = (j * tau) / n,
          k = Math.sin(a) * r * w
        const vx = x + ca * k - sa * l,
          vy = y + sa * k + ca * l,
          vz = z + Math.cos(a) * d * r
        this.vertex(
          vx,
          vy,
          vz,
          0.3 + vx * 2 + vz * 0.42,
          0.25 + vy * 2 + vz * 0.19,
          0.97 + this.random() * 0.06
        )
      }
      if (i) this.bridge(start - n, n)
    }
    return this
  }
  cord(c: number, r: number, points: Vec[], end = 1, n = 6, stableX = false) {
    this.color.setHex(c)
    const tangent = new T.Vector3(),
      cross = new T.Vector3(),
      up = new T.Vector3(0, 1, 0)
    // Morph poses need the same angular origin on each cross section.
    // Finger flexion is in YZ. A fixed X reference avoids half-turns during interpolation.
    if (stableX) up.set(1, 0, 0)
    for (let i = 0; i < points.length; i++) {
      const [x, y, z] = points[i],
        a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)]
      tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
      if (Math.abs(up.dot(tangent)) > 0.98) up.set(0, 0, 1)
      cross.crossVectors(up, tangent).normalize()
      up.crossVectors(tangent, cross).normalize()
      const start = this.pos.length / 3,
        rad = r * (1 + ((end - 1) * i) / (points.length - 1))
      for (let j = 0; j < n; j++) {
        const u = rad * Math.cos((tau * j) / n),
          v = rad * Math.sin((tau * j) / n)
        this.vertex(
          x + u * cross.x + v * up.x,
          y + u * cross.y + v * up.y,
          z + u * cross.z + v * up.z,
          0.5 + x + u,
          0.5 + y + v
        )
      }
      if (i) this.bridge(start - n, n)
    }
    return this
  }
  surface(
    rows: number,
    cols: number,
    point: (u: number, v: number) => [number, number, number, T.Color, number?],
    alongUV = 0
  ) {
    for (let j = 0; j <= rows; j++) {
      const start = this.pos.length / 3
      for (let i = 0; i < cols; i++) {
        const [x, y, z, c, skinU] = point(i / cols, j / rows)
        this.color.copy(c)
        if (alongUV) this.vertex(x, y, z, (i / cols) * alongUV, j / rows)
        else this.vertex(x, y, z, skinU ?? 0.3 + x * 2 + 0.13 * z, 0.31 + y * 2 + 0.17 * z)
      }
      if (j) this.bridge(start - cols, cols)
    }
  }
  get vertexCount() {
    return this.pos.length / 3
  }
  get populated() {
    return this.idx.length > 0
  }
  mesh(name: string, material: T.Material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3))
    geo.setIndex(this.idx)
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, material)
    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }
}

export function wornFabric() {
  const rng = createSeededRandom(9876)
  const size = 512,
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const data = ctx.createImageData(size, size)
  for (let i = 0; i < size * size; i++) {
    const noise = 192 + 61 * rng() + Math.sin(((i % size) + Math.floor(i / size)) * 1.8) * 10
    data.data.set([noise, noise, noise, 255], i * 4)
  }
  ctx.putImageData(data, 0, 0)
  for (let i = 0; i < 260; i++) {
    const x = rng() * size,
      y = rng() * size,
      radius = 1 + rng() ** 3 * 23
    ctx.fillStyle = i % 2 ? 'rgba(32,17,16,.23)' : 'rgba(83,15,20,.51)'
    for (let j = 0; j < 30; j++) {
      const r = radius * rng() * 0.3
      ctx.beginPath()
      ctx.ellipse(
        x + (rng() - 0.5) * radius * 2,
        y + (rng() - 0.5) * radius * 2,
        r * 0.6,
        r * 1.34,
        0.32,
        0,
        tau
      )
      ctx.fill()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  const normalMap = new T.TextureLoader().load('./textures/denim_fabric_nor_gl_1k.jpg')
  normalMap.wrapS = normalMap.wrapT = T.RepeatWrapping
  return new T.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new T.Vector2(0.32, 0.32),
    roughness: 0.74,
    vertexColors: true,
  })
}

// A different BRDF and pore field for skin. Avoid the woven cloth normals
// across nose and cheek, and retain fine veins under a moving torch.
export function infectedSkin() {
  const rng = createSeededRandom(7644)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')!,
    pixels = c.createImageData(512, 512)
  for (let i = 0; i < 512 * 512; i++) {
    const x = i % 512,
      y = i >> 9
    const patch = Math.sin(x * 0.059 + Math.cos(y * 0.074)) * Math.cos(y * 0.09 - Math.sin(x * 0.165))
    const spot = Math.max(
      0,
      Math.sin(x * 0.113 + y * 0.125 + Math.cos(0.24 * y)) * Math.cos(0.085 * x - 0.14 * y) - 0.64
    )
    const v = 221 + 8 * patch + 46 * (rng() - 0.5) - spot * 72
    pixels.data.set([v + spot * 24, v - spot * 36, v - 8 * patch - spot * 26, 255], i * 4)
  }
  c.putImageData(pixels, 0, 0)
  for (let i = 0; i < 130; i++) {
    let x = rng() * 512,
      y = rng() * 512
    const j = 0.024 - 0.048 * rng(),
      a = rng() * Math.PI * 2
    c.beginPath()
    c.moveTo(x, y)
    for (let k = 0; k < 12; k++) {
      const theta = a + j * k + 0.72 * (rng() - 0.5)
      x += Math.cos(theta) * (3 + rng() * 5)
      y += Math.sin(theta) * (2 + rng() * 6)
      c.lineTo(x, y)
      if (k === 5) {
        c.lineTo(x + 8 * Math.cos(theta + 1), y + 8 * Math.sin(theta + 1))
        c.moveTo(x, y)
      }
    }
    c.strokeStyle = i % 2 ? 'rgba(52,29,48,.28)' : 'rgba(85,29,29,.32)'
    c.lineWidth = 0.36 + rng() * 0.83
    c.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.00045,
    color: 0xecdcd3,
    roughness: 0.67,
    vertexColors: true,
  })
}

// Strands run along the growth direction of the locks. Use the same
// texture as the bump field so the streaks respond to passing lights.
export function infectedHair() {
  const rng = createSeededRandom(2245)
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(canvas.width, canvas.height)
  const fibers = Array.from({ length: 128 }, () => rng())
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 128; x++) {
      const theta = (y * tau) / 256
      const u = x + 1.8 * Math.sin(theta + x * 0.13) + 0.64 * Math.cos(2 * theta + x * 0.07)
      const i = Math.floor(u)
      const band = T.MathUtils.lerp(fibers[(i + 128) % 128], fibers[(i + 129) % 128], u - i)
      const shade =
        58 + 191 * band + 21 * Math.sin(1.71 * u) + 22 * rng() + 12 * Math.sin(2 * theta + u * 0.182)
      pixels.data.set([shade + 4, shade, shade - 3, 255], 4 * (x + y * 128))
    }
  ctx.putImageData(pixels, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.00056,
    color: new T.Color().setScalar(1.86),
    vertexColors: true,
    roughness: 0.61,
    envMapIntensity: 0.54,
  })
}

const blood = 0x652127
function bell(x: number, w: number) {
  return Math.exp(-(x * x) / (w * w))
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const blend = (v: number) => {
  const t = clamp01(v)
  return t * t * (3 - 2 * t)
}
// A skull profile is sampled in horizontal sections. Negative heights are
// below the cheekbones. Concentrate vertices around the mouth and brow.
const profile = [
  [-0.105, 0.001, 0.058, 0.056],
  [-0.102, 0.021, 0.078, 0.029],
  [-0.094, 0.035, 0.088, 0.003],
  [-0.081, 0.051, 0.091, -0.023],
  [-0.066, 0.062, 0.09, -0.046],
  [-0.044, 0.068, 0.094, -0.067],
  [-0.026, 0.071, 0.096, -0.086],
  [-0.009, 0.074, 0.094, -0.1],
  [0.004, 0.077, 0.094, -0.104],
  [0.018, 0.075, 0.094, -0.107],
  [0.033, 0.074, 0.096, -0.11],
  [0.047, 0.076, 0.096, -0.111],
  [0.071, 0.078, 0.093, -0.109],
  [0.093, 0.074, 0.084, -0.102],
  [0.11, 0.067, 0.071, -0.089],
  [0.124, 0.054, 0.051, -0.072],
  [0.134, 0.036, 0.029, -0.055],
  [0.141, 0.001, -0.012, -0.014],
]
function shape(y: number) {
  let j = 1
  while (j < profile.length - 1 && y > profile[j][0]) j++
  const a = profile[j - 1],
    b = profile[j],
    A = profile[Math.max(0, j - 2)],
    B = profile[Math.min(profile.length - 1, j + 1)]
  const t = clamp01((y - a[0]) / (b[0] - a[0]))
  const interp = (k: number) =>
    a[k] +
    0.5 *
      t *
      (b[k] - A[k] + t * (2 * A[k] - 5 * a[k] + 4 * b[k] - B[k] + t * (3 * (a[k] - b[k]) + B[k] - A[k])))
  return { rx: interp(1), front: interp(2), back: interp(3) }
}

export function skull(style: number, skin: number, boss: number, far = false) {
  const locks = new Part(),
    hat = new Part(),
    metal = new Part()
  const f = new Part(),
    eyes = new Part(),
    jaw = new Part()
  const rng = createSeededRandom(style * 29 + 173)
  const hair = [0x282220, 0x463126, 0x1d1618, 0x433f39, 0x654736, 0x191b1e][style % 6]
  const hasHair = style % 5 !== 2 && (boss < 0 || boss === 1)
  const roots = new T.Color(hair),
    pale = new T.Color(skin)
  const bruise = new T.Color(0x502e36),
    clot = new T.Color(0x691e20)
  const socket = new T.Color(0x211418),
    ridge = new T.Color(0xe3c1a4)
  const inside = new T.Color(0x170b0c),
    lipTint = new T.Color(0x7d4541)
  const shade = new T.Color()
  const [breadth, jawWidth, eyesApart, noseSize, mouthWidth, gap, slant] = [
    [0.97, 0.94, 0.032, 1.06, 0.032, 0.009, 0.003],
    [0.91, 0.78, 0.03, 0.8, 0.027, 0.005, -0.002],
    [1.1, 1.08, 0.034, 1.22, 0.034, 0.009, 0.002],
    [0.99, 1.07, 0.031, 1.08, 0.03, 0.004, -0.004],
    [0.94, 0.88, 0.033, 0.84, 0.031, 0.01, -0.003],
    [0.92, 0.91, 0.028, 0.96, 0.028, 0.014, 0.003],
    [0.96, 0.89, 0.033, 0.88, 0.029, 0.006, 0.003],
    [1.06, 0.99, 0.034, 1.1, 0.034, 0.006, -0.002],
    [1, 0.92, 0.031, 1.04, 0.029, 0.015, 0.002],
  ][style % 9]
  // The bridge, tip and nasal wings move as a unit, including each nostril.
  const [bridge, tip, tipY, twist, canthus, eyelid, pupil] = [
    [1.1, 1.09, -0.013, 0.002, 0.11, 0.83, 0.0031],
    [0.67, 0.76, -0.006, -0.0015, 0.2, 1.04, 0.0044],
    [0.91, 0.85, -0.012, 0.0005, -0.08, 1.08, 0.0037],
    [1.23, 1.14, -0.016, -0.003, -0.12, 0.64, 0.0027],
    [0.79, 0.86, -0.007, 0.0015, 0.15, 1.23, 0.002],
    [0.7, 0.72, -0.009, 0.0033, -0.05, 0.79, 0.0035],
    [0.94, 0.85, -0.008, 0.001, 0.045, 1, 0.0019],
    [1.21, 1.04, -0.014, 0.0024, -0.1, 0.81, 0.0037],
    [0.83, 1.05, -0.011, -0.002, 0.21, 1.14, 0.0029],
  ][style % 9]
  const noseCenter = (y: number) => twist * bell(y - tipY, 0.022) - 0.0017 * Math.sin(style + 78 * y)
  const stubble = style === 0 || style === 3 || style === 8 || style === 9 || boss === 4
  const woundSide = style % 2 ? -1 : 1
  const socketY = (x: number) => 0.014 + (slant * x) / 0.084 + 0.081 * Math.abs(x)
  const mouthY = (x: number) =>
    -0.044 -
    0.002 * Math.sin(x * 91 + style) +
    (slant * x) / mouthWidth -
    0.0053 * (x / mouthWidth) ** 2 +
    0.0009 * Math.cos(style * 1.35 + 118 * x)
  const opening = (x: number) =>
    gap * (1 - 0.23 * Math.sin(84 * x + style)) * Math.sqrt(clamp01(1 - (Math.abs(x) / mouthWidth) ** 2.23))
  const width = (y: number) => breadth + (jawWidth - breadth) * blend((-0.013 - y) / 0.068)
  const scarX = ((style * 3) % 5) * 0.006 + 0.031
  const scarY = [-0.014, 0.042, -0.046, -0.001, 0.015, -0.023][style % 6]
  const lesion = (x: number, y: number) =>
    bell(x * woundSide - scarX + Math.sin(169 * y) * 0.003, 0.008 + 0.004 * (style % 3)) *
    bell(y - scarY, 0.026)
  // Sculpt sockets, maxilla, hooked bridge, mouth and scars on one continuous
  // skin. This keeps teeth behind the lips as the mandible descends.
  function contour(x: number, y: number) {
    const a = Math.abs(x),
      ey = socketY(x),
      orb = bell(a - eyesApart, 0.021) * bell(y - ey, 0.015)
    const noseX = x - noseCenter(y)
    const nose = bell(noseX, 0.011 * noseSize) * bell(y - 0.007, 0.031)
    const arch = bell(y - 0.031 - a * 0.18, 0.009) * bell(a - eyesApart, 0.024)
    const temple = bell(a - 0.068, 0.014) * bell(y - 0.019, 0.024)
    const malar = bell(a - 0.046, 0.019) * bell(y + 0.004, 0.014)
    const hollow = bell(a - 0.049, 0.015) * bell(y + 0.033, 0.022)
    const alar = bell(Math.abs(noseX) - 0.012 * noseSize, 0.0065) * bell(y - tipY + 0.003, 0.007)
    const fold = bell(a - 0.016 + 0.51 * (y + 0.014), 0.003) * bell(y + 0.031, 0.019)
    const lids = bell(y - ey + 0.011 + (a - eyesApart) * 0.1, 0.003) * bell(a - eyesApart, 0.018)
    const cheek = bell(a - 0.032, 0.024) * bell(y + 0.018, 0.017)
    const chin = bell(x, 0.029) * bell(y + 0.082, 0.011)
    const browFold = bell(y - 0.054, 0.015) * Math.sin(481 * y + 0.52 * Math.sin(x * 127)) * 0.00062
    const m = y - mouthY(x),
      g = opening(x)
    const corner = blend((mouthWidth + 0.005 - a) / 0.011)
    const cupid = bell(a - 0.0062, 0.004) - bell(x, 0.003)
    const vermilion = m > 0 ? 0.0027 + 0.0011 * cupid : 0.0026 + 0.002 * bell(x, 0.017)
    const lip = corner * bell(Math.abs(m) - g - vermilion, m > 0 ? 0.0038 : 0.0048)
    const cornerFold = bell(a - mouthWidth - 0.001 + 0.38 * m, 0.0034) * bell(m + 0.002, 0.007)
    const lowerFold = bell(m + g + 0.011, 0.0029) * bell(x, 0.021)
    const mouth = corner * blend((g + 0.0026 - Math.abs(m)) / 0.0045)
    const philtrum = bell(a - 0.004, 0.003) * bell(y + 0.026, 0.006)
    const scar = lesion(x, y)
    const dz =
      browFold -
      0.0027 * scar -
      0.015 * orb +
      0.017 * bridge * nose +
      0.007 * arch -
      0.004 * temple +
      0.01 * malar -
      0.009 * hollow +
      0.004 * lip -
      0.005 * cornerFold -
      0.0021 * lowerFold -
      0.026 * mouth +
      0.012 * alar -
      0.003 * fold +
      0.003 * lids +
      0.002 * cheek +
      0.006 * chin +
      0.002 * philtrum +
      0.019 * tip * bell(noseX, 0.01 * noseSize) * bell(y - tipY, 0.011) -
      0.004 * bell(y - tipY + 0.01, 0.0035) * bell(x, 0.017) -
      0.002 * bell(a - 0.007, 0.0026) * bell(y - 0.042, 0.011) -
      0.003 * bell(y + 0.065, 0.005) * bell(x, 0.023)
    return {
      dz,
      orb,
      scar,
      arch,
      temple,
      malar,
      hollow,
      lip,
      mouth,
      fold,
      lids,
      cheek,
      cornerFold,
      lowerFold,
    }
  }
  const zAt = (x: number, y: number) => {
    const { rx, front, back } = shape(y),
      t = Math.sqrt(clamp01(1 - (x / (rx * width(y))) ** 2))
    return (front + back + (front - back) * t) / 2 + contour(x, y).dz
  }
  const hairline = (a: number) => {
    const front = blend((Math.cos(a) - 0.26) / 0.64)
    return (
      -0.008 +
      0.012 * Math.cos(a) +
      front *
        (0.085 +
          0.009 * Math.sin(style) +
          (0.011 + 0.007 * Math.cos(style * 4)) * bell(Math.abs(a) - 0.64, 0.215) -
          0.003 * Math.cos(6 * a + style) +
          0.002 * Math.sin(28 * a + style)) -
      0.013 * bell(Math.abs(a) - 1.24, 0.12)
    )
  }
  const rows = far ? 35 : 108
  f.surface(rows, far ? 46 : 112, (u, v) => {
    const a = (u - 0.5) * tau - 0.53 * Math.sin((u - 0.5) * tau)
    const t = Math.cos(a),
      y = v * 0.246 - 0.105
    const sh = shape(y),
      w = sh.rx * width(y)
    const x = w * Math.sin(a)
    let z = (sh.front + sh.back + (sh.front - sh.back) * t) / 2
    const { dz, orb, scar, arch, temple, hollow, lip, mouth, fold, lids, cheek, cornerFold, lowerFold } =
      contour(x, y)
    const front = blend(t * 2.3)
    const grain = (rng() - 0.5) * 0.57 + 0.15 * Math.cos(385 * x + 2 * Math.sin(87 * y)) * Math.sin(287 * y)
    const pit = scar * blend(0.38 + grain * 1.9)
    const mottling = bell(x + 0.051 * woundSide, 0.016) * bell(y + 0.036, 0.024)
    z += front * (dz - 0.0036 * pit)
    shade
      .copy(pale)
      .lerp(ridge, front * arch * 0.18)
      .lerp(
        bruise,
        front * clamp01(0.49 * hollow + 0.21 * temple + 0.28 * fold + 0.34 * lids + 0.15 * cheek + 0.86 * orb)
      )
      .lerp(socket, front * clamp01(orb * 1.15))
      .lerp(clot, front * clamp01(mottling * (0.18 + grain) + 0.7 * scar + 0.69 * pit))
      .lerp(inside, front * clamp01(pit * 0.91))
    if (stubble && y < -0.01) {
      const beard = blend((-0.033 - y + 0.027 * blend((Math.abs(x) - 0.034) / 0.039)) / 0.026)
      shade.lerp(roots, beard * front * (0.58 + grain * 1.04))
    }
    shade
      .lerp(lipTint, front * lip * (0.8 + 0.27 * grain))
      .lerp(socket, front * clamp01(0.76 * cornerFold + 0.44 * lowerFold))
      .lerp(inside, front * mouth)
      .multiplyScalar(1 + grain * (0.44 + scar * 0.59))
    if (hasHair) shade.lerp(roots, blend((y - hairline(a) + 0.007 + grain * 0.018) / 0.017))
    return [x + grain * 0.00031, y, z + grain * 0.0009, shade, 0.312 + 0.151 * a]
  })
  // Clouded corneas retain an offset specular fleck. Most of the eye is
  // opaque skin-shaded geometry, so it receives the player's torch.
  const sclera = new T.Color(0xc3bca9),
    iris = new T.Color(style % 3 === 1 ? 0x889591 : 0x988c75)
  for (const s of [-1, 1]) {
    const earX = 0.076 * breadth * s
    f.oval(skin, earX, 0.002, -0.006, 0.012, 0.027, 0.018, s * -0.21, far ? 7 : 14)
    f.oval(0x735149, earX + 0.008 * s, 0.002, 0.003, 0.005, 0.017, 0.009)
    if (!far) {
      // A folded helix surrounds the concha. The antihelix forks near
      // the top and blends into the softer lobe at its lower end.
      const fold: Vec[] = []
      for (let i = 0; i <= 19; i++) {
        const a = -1.31 + (4.95 * i) / 19
        const y = 0.003 + 0.0204 * Math.sin(a)
        fold.push([
          earX + s * (0.008 + 0.055 * y - 0.0015 * Math.sin(a) ** 2),
          y,
          -0.0052 + 0.0121 * Math.cos(a),
        ])
      }
      f.cord(skin, 0.0025, fold, 0.61, 7)
      f.oval(0x402324, earX + s * 0.012, -0.0007, -0.0014, 0.0011, 0.006, 0.005, 0, 9)
      f.cord(
        0xa47966,
        0.0019,
        [
          [earX + 0.008 * s, -0.012, 0],
          [earX + 0.011 * s, -0.006, -0.007],
          [earX + 0.012 * s, 0.003, -0.008],
          [earX + 0.012 * s, 0.011, -0.005],
          [earX + 0.011 * s, 0.016, 0.001],
        ],
        0.46
      )
      f.oval(skin, earX + 0.009 * s, -0.005, 0.0047, 0.0036, 0.0042, 0.0037)
    }
    const ex = eyesApart * s,
      ey = socketY(ex),
      ez = zAt(ex, ey) + 0.008
    const wide = 0.0121 + (style % 3) * 0.0013 + 0.0012 * Math.sin(style * 3 + s)
    const open =
      s === woundSide && style % 4 === 1 ? 0.0014 : eyelid * (0.0049 + 0.0017 * Math.cos(style * 11 + s))
    const tilt = canthus * s
    const edgeY = (dx: number, vertical: number) =>
      dx * tilt + open * vertical * (1 - (0.22 * s * dx) / wide) - 0.0012 * (dx / wide) ** 2
    const infectedSide = s === woundSide && style % 3 === 1
    const offset = 0.0016 * Math.sin(style * 11 + s)
    f.surface(far ? 4 : 10, far ? 12 : 32, (u, v) => {
      const a = u * tau
      const dx = Math.sin(a) * wide * v
      const dy = edgeY(dx, Math.cos(a) * v)
      const r = Math.hypot(dx - offset, dy + 0.0004)
      shade
        .copy(sclera)
        .lerp(iris, blend((0.007 - r) / 0.002))
        .lerp(socket, (style % 3 === 0 ? 0.87 : 0.49) * blend((pupil - r) / 0.0016))
        .lerp(clot, infectedSide ? 0.69 : 0.05)
        .lerp(clot, 0.52 * blend((v - 0.58) / 0.42))
        .multiplyScalar(1 - 0.45 * blend((dy + 0.001) / 0.005))
      return [ex + dx, ey + dy, ez + 0.003 * (1 - v * v) - dx * ex * 10, shade]
    })
    // Bridge the cornea to the recessed eye socket with a swollen lid.
    // Reuse the canthus curve to keep lateral views free of an open edge.
    if (!far)
      f.surface(6, 32, (u, v) => {
        const a = u * tau,
          lateral = Math.sin(a),
          vertical = Math.cos(a)
        const ox = lateral * wide
        const x = ex + ox * (0.96 + 0.45 * v)
        const y = ey + edgeY(ox, vertical * 0.9) + vertical * v * (0.008 + 0.003 * Number(infectedSide))
        const ridge = Math.sin(Math.PI * v)
        const z =
          (ez - ox * ex * 10 + 0.0007) * (1 - v) +
          (zAt(x, y) - 0.0012) * v +
          ridge * (vertical > 0 ? 0.0025 : 0.001)
        shade
          .copy(vertical > 0.1 ? socket : lipTint)
          .lerp(bruise, v)
          .lerp(pale, 0.19 * ridge)
        if (infectedSide) shade.lerp(clot, 0.28)
        return [x, y, z, shade]
      })
    const glint = boss === 3 ? 0x54ded0 : boss >= 0 ? 0xedb768 : 0x9dada4
    eyes.oval(
      glint,
      ex + offset - 0.0013,
      ey + Math.min(0.0011, open * 0.42),
      ez + 0.0031,
      far ? 0.0028 : 0.00087,
      far ? 0.0018 : 0.00085,
      0.00068,
      0,
      7
    )
    if (!far) {
      for (const k of [-1, 1]) {
        const lid: Vec[] = [],
          crease: Vec[] = []
        for (let i = 0; i <= 10; i++) {
          const angle = (i / 10 - 0.5) * Math.PI
          const dx = wide * Math.sin(angle),
            dy = edgeY(dx, k * Math.cos(angle))
          const x = ex + dx,
            y = ey + dy
          lid.push([x, y, ez - dx * ex * 10])
          crease.push([x, y + k * 0.0037, zAt(x, y + k * 0.0037) + 0.0006])
        }
        f.cord(k > 0 ? 0x492826 : 0x88524c, 0.0015, lid, 0.78, 5)
        f.cord(k > 0 ? 0x432e2c : 0x765349, 0.00067, crease, 0.7, 4)
      }
      for (let i = 0; i < 39; i++) {
        const x = s * (0.012 + 0.042 * rng()),
          y = 0.031 + 0.007 * Math.sin((Math.abs(x) - 0.015) * 65) + rng() * 0.005
        const dx = s * (0.002 + rng() * 0.005),
          dy = 0.0017 + Math.cos(Math.abs(x) * 75) * 0.002
        f.cord(
          i % 4 ? hair : 0x523e36,
          0.00083,
          [
            [x, y, zAt(x, y) + 0.0004],
            [x + dx, y + dy, zAt(x + dx, y + dy) + 0.0006],
            [x + dx * 1.7, y + dy * 0.7, zAt(x + dx * 1.7, y + dy * 0.7) + 0.0004],
          ],
          0.08,
          4
        )
      }
      for (let i = 0; i < (s === woundSide ? 7 : 2); i++) {
        let x = ex + 0.019 * (rng() - 0.5),
          y = ey - 0.004
        const path: Vec[] = []
        for (let j = 0; j < 9; j++) {
          x += s * 0.00036 + 0.0027 * (rng() - 0.5)
          y -= rng() * 0.004
          path.push([x, y, zAt(x, y) + 0.00047])
        }
        f.cord(i % 2 ? 0x704e49 : blood, 0.00048, path, 0.12, 4)
      }
    }
    const ny = tipY - 0.0062,
      nx = 0.009 * noseSize * s + noseCenter(ny)
    f.oval(0x2e1d19, nx, ny, zAt(nx, ny), 0.0033 * noseSize, 0.00155, 0.0017, 0.32 * s, 10)
  }
  if (stubble && !far) {
    const beardRng = createSeededRandom(style * 51 + 27)
    for (let i = 0; i < 451; i++) {
      const x = (beardRng() - 0.5) * 0.122,
        y = -0.016 - beardRng() * 0.081
      const moustache = y < -0.022 && y > -0.034 && Math.abs(x) < 0.024
      if (Math.abs(x) > shape(y).rx * width(y) * 0.93) continue
      if (!moustache && y > -0.066 + 0.05 * blend((Math.abs(x) - 0.019) / 0.039)) continue
      const z = zAt(x, y)
      const length = (style === 3 ? 0.009 : 0.004) * beardRng()
      f.cord(
        hair,
        0.00052,
        [
          [x, y, z - 0.00042],
          [x - 0.00074, y - length * 0.56, z + 0.00126],
          [x - 0.0017, y - length, z + 0.00194],
        ],
        0.07,
        3
      )
    }
  }
  if (!far) {
    for (let i = 0; i < 84; i++) {
      const x = (scarX + (rng() - 0.5) * 0.036) * woundSide,
        y = scarY + (rng() - 0.5) * 0.063
      if (Math.abs(x) > 0.058 || Math.abs(y - 0.017) < 0.008 || y < -0.071) continue
      const size = 0.00039 + 0.00183 * rng() ** 3
      f.oval(
        i % 4 ? blood : 0x37171b,
        x,
        y,
        zAt(x, y),
        size,
        size * (0.7 + rng()),
        size * 0.58,
        0.57 - rng(),
        6
      )
    }
  }
  // A recessed arcade leaves room between the two chipped dental arches.
  // Lower teeth travel with the chin. Incisors are broader than the canines.
  const upperStart = f.vertexCount
  const enamel = [0xc0ad86, 0xa28b63, 0xb8a174, 0xb09979, 0x806453]
  const gum = new T.Color(0x6b302a),
    decay = new T.Color(0x341b12),
    ivory = new T.Color()
  const recess = (x: number, k: number) =>
    0.0884 - 11.5 * x * x - 0.0049 * blend((Math.abs(x) / mouthWidth - 0.6) / 0.36) - (k < 0 ? 0.0043 : 0)
  const gumY = (x: number, k: number) =>
    0.58 * (-0.044 + (0.38 * slant * x) / mouthWidth + k * (0.0074 + 0.16 * gap + 0.55 * x * x)) +
    0.42 * (mouthY(x) + k * (opening(x) - 0.0007))

  for (const k of [1, -1]) {
    const arch = k > 0 ? f : jaw
    if (!far) {
      // The gum line follows the inside of the lip, continuing past gaps
      // in the dentition. A scalloped margin wraps the neck of each crown.
      arch.surface(34, 10, (u, v) => {
        const x = (v - 0.5) * mouthWidth * 1.85,
          angle = tau * u
        const s = 0.0011 * Math.cos(x * (k > 0 ? 700 : 842))
        const edge = 0.0058 * Math.cos(angle)
        shade.copy(gum).lerp(inside, blend((k * edge + 0.0016) / 0.004))
        return [
          x,
          gumY(x, k) + edge + k * (0.0035 + s),
          recess(x, k) - 0.0019 + 0.003 * Math.sin(angle),
          shade,
        ]
      })
    }
    for (const side of [-1, 1]) {
      let edge = 0.00015
      for (let i = 0; i < (far ? 3 : 5); i++) {
        const w = (k > 0 ? 0.00436 : 0.00348) * (1 - 0.065 * i)
        const x = side * (edge + w)
        edge += 2 * w + 0.00014
        if (Math.abs(x) > mouthWidth - 0.002 || rng() < (i === 2 ? 0.24 : i === 1 ? 0.1 : 0.017)) continue
        const line = gumY(x, k) + k * 0.00072
        const fracture = k < 0 && (style * 9 + i + side) % 5 === 0 ? 0.43 : 1
        const h =
          fracture *
          Math.min(
            (k > 0 ? 0.0109 : 0.0075) * (0.69 + 0.4 * rng()) * (i === 2 ? 1.19 : 1),
            (k > 0 ? 0.011 : 0.0078) + 0.002 * Math.sin(i * 7 + style)
          )
        const z = recess(x, k) + 0.00074 * (rng() - 0.5)
        const tilt = 0.0027 * (rng() - 0.5)
        ivory.setHex(enamel[Math.floor(rng() * enamel.length)])
        const chip = rng() ** 3,
          offset = rng() * 1.7 - 0.85,
          rot = (rng() - 0.5) * 0.39 - 19 * x
        const stain = rng() ** 2
        // Flattened incisor edges, narrower canines and worn, asymmetrical
        // cusps. Colour varies across the plaque, damaged edge and root.
        arch.surface(far ? 4 : 9, far ? 6 : 12, (u, v) => {
          const a = u * tau,
            dx = Math.sin(a),
            dz = Math.cos(a),
            e = k > 0 ? 1 - v : v
          const end = blend((e - 0.78) / 0.22)
          const crown = 0.64 + 0.39 * blend(e / 0.45) - end * (i === 2 ? 0.79 : 0.18)
          const cusp = (i === 2 ? 0.28 : 0.073) * Math.abs(dx) ** 2
          const cut = 0.32 * chip * bell(dx - offset, 0.28)
          const vx = w * crown * dx
          const d = (0.0017 + 0.0006 * Math.sin(Math.PI * e) - 0.0013 * end) * dz
          const y = line - k * h * (e - end * (cusp + cut + dx * tilt * 43))
          shade
            .copy(ivory)
            .lerp(
              decay,
              clamp01(
                0.85 * blend((0.5 - e) / 0.56) +
                  stain * bell(dx - offset, 0.36) * (0.45 + 0.17 * Math.sin(e * 18)) +
                  cut
              )
            )
          shade.multiplyScalar((k > 0 ? 0.88 : 0.61) + 0.14 * dz + 0.085 * Math.cos(dx * 9))
          return [x + vx + tilt * e - d * rot, y, z + d + vx * rot + e * 0.0006, shade]
        })
      }
    }
  }
  jaw.oval(0x47191c, 0, -0.053, 0.071, 0.018, 0.005, 0.01)
  const jawWeight = (x: number, y: number) => {
    const g = Math.max(0.0039, opening(x))
    const local = blend((mouthY(x) + g - y) / (g * 2))
    const broad = blend((-0.037 - y) / 0.023)
    return local + (broad - local) * blend((Math.abs(x) - mouthWidth + 0.003) / 0.017)
  }
  if (hasHair) {
    const long = style === 1 || style === 4,
      short = style === 3 || style === 6
    const side = style % 2 ? 1 : -1
    const point = (a: number, t: number, puff: number): Vec => {
      const base = hairline(a)
      const y = 0.142 - (0.142 - base) * t * t
      const { rx, front, back } = shape(Math.min(0.141, y))
      const lift = (short ? 0.0034 : long ? 0.0097 : 0.008) + 0.0018 * Math.sin(3 * a + style)
      const vol = lift + puff
      const z = (front + back) / 2 + (front - back) * Math.cos(a) * 0.5
      return [(rx * width(y) + vol) * Math.sin(a), y + vol * (1 - t * t), z + vol * Math.cos(a)]
    }
    const hairColor = new T.Color()
    locks.surface(
      far ? 8 : 22,
      far ? 32 : 89,
      (u, v) => {
        const a = (u - 0.5) * tau,
          t = 1 - v
        const [x, y, z] = point(a, t, 0.0019 * Math.sin(a * 17 + t * 7) - 0.013 * blend((t - 0.84) / 0.16))
        hairColor.copy(roots).multiplyScalar(0.58 + 0.61 * rng())
        return [x, y, z, hairColor]
      },
      3.9
    )
    if (long) {
      // A closed volume behind the loose strands prevents see-through
      // hair at oblique views and retains the silhouette in the far model.
      locks.surface(
        far ? 5 : 11,
        far ? 20 : 66,
        (u, v) => {
          const a = u * tau,
            front = blend((Math.cos(a) - 0.045) / 0.52),
            b = Math.sin(a)
          const base = hairline(Math.atan2(b, Math.cos(a)))
          const t = 1 - v
          const cut =
            (style === 1 ? 0.129 : 0.097) + 0.014 * Math.sin(11 * a) + 0.012 * Math.cos(7 * a + style)
          const [x, y, z] = point(a, 1, 0.003)
          const tx = x * (1 + 0.055 * Math.sin(t * 4)) + 0.0036 * Math.sin(49 * a + t * 4)
          hairColor.copy(roots).multiplyScalar(0.46 + 0.37 * Math.sin(a * 37) + rng() * 0.22)
          return [
            tx,
            front * base + (1 - front) * (y - t * cut),
            z - 0.011 * t * t - 0.016 * front,
            hairColor,
          ]
        },
        3.9
      )
    }
    if (!far) {
      // Asymmetric side part. The clumps are thin and curved, with loose
      // wisps extending past the hairline rather than a solid straight fringe.
      // A soft, flattened bundle follows the tangent of the scalp. Each
      // includes several longitudinal pigment bands, a shadowed root
      // and a narrowing tip. The thinner fibres below break its outline.
      const count = short ? 92 : long ? 149 : 121
      const groups = short ? 31 : long ? 53 : 43
      for (let i = 0; i < groups; i++) {
        const a = tau * ((i + 0.68 * rng()) / groups - 0.5)
        const front = blend((Math.cos(a) - 0.33) / 0.56)
        const part = style === 4 ? 1 : style === 1 ? Math.sign(a + 0.14) : side * Math.sign(side * a - 0.53)
        const curl = part * (0.22 + front * 0.51 + rng() * 0.22)
        const span = short ? 0.003 + 0.002 * rng() : 0.0051 + 0.0039 * rng()
        const randomLength = rng()
        const fringe = long ? Math.max(0, Math.cos(a)) ** 4 : 0
        const weight = 0.53 + 0.83 * rng()
        const lift = (short ? 0.002 : 0.003) + 0.0031 * rng()
        const cut = short
          ? 0.006 * rng()
          : front > 0.4
            ? (0.003 + 0.038 * rng() ** 2) * (1 - 0.68 * fringe) + (style === 5 ? 0.017 : 0)
            : long
              ? (style === 4 ? 0.067 : 0.103) + 0.064 * rng()
              : rng() * 0.028
        const extend = long && front <= 0.4 ? 8 : 4
        const path: T.Vector3[] = []
        for (let j = 0; j <= 11; j++) {
          const u = j / 11,
            t = 0.16 + (0.83 + (randomLength - 0.5) * 0.091 - (short ? 0.041 : 0.028 * fringe)) * u
          const b = a - curl * (1 - u) ** 1.3 + 0.068 * Math.sin(6 * u + a) + u ** 2 * part * fringe * 0.38
          path.push(new T.Vector3(...point(b, t, lift * Math.sin(t * 2.68) - 0.008 * (1 - u) ** 3)))
        }
        const root = path[11]
        for (let j = 1; j <= extend; j++) {
          const t = j / extend
          path.push(
            new T.Vector3(
              root.x +
                t * cut * part * (0.069 + front * 0.56) +
                t * 0.006 * Math.sin(a * 6 + 4 * t) +
                t * fringe * part * 0.009,
              root.y - cut * t,
              root.z - 0.015 * t * t * (1 - front) + front * 0.003 * Math.sin(t * 3)
            )
          )
        }
        // Relax the transition where the lock lifts clear of the temple.
        const smooth = path.map((p) => p.clone())
        for (let j = 1; j < path.length - 1; j++)
          path[j]
            .multiplyScalar(0.54)
            .addScaledVector(smooth[j - 1], 0.23)
            .addScaledVector(smooth[j + 1], 0.23)
        const outward = new T.Vector3(),
          across = new T.Vector3(),
          along = new T.Vector3()
        locks.surface(
          path.length - 1,
          12,
          (u, v) => {
            const j = Math.round(v * (path.length - 1)),
              p = path[j]
            if (!u) {
              along.subVectors(path[Math.min(path.length - 1, j + 1)], path[Math.max(0, j - 1)]).normalize()
              outward.set(p.x, Math.max(0, p.y - 0.061), p.z + 0.011).normalize()
              across.crossVectors(along, outward).normalize()
              outward.crossVectors(across, along).normalize()
            }
            const start = long && front < 0.4 ? 0.76 : 0.43
            const end = blend((v - start) / (1 - start))
            const w = span * (0.63 + 0.37 * blend(v / 0.21) - 0.97 * end)
            const phase = u * tau + Math.PI
            const stripes = Math.cos(phase * 5 + i) + 0.65 * Math.sin(phase * 3 - 0.9 * v)
            const dx = w * Math.sin(phase),
              dz = 0.31 * w * Math.cos(phase) * (1 + 0.14 * stripes)
            hairColor.copy(roots).multiplyScalar(weight * (0.83 + 0.21 * stripes + 0.18 * v))
            return [
              p.x + across.x * dx + outward.x * dz,
              p.y + across.y * dx + outward.y * dz,
              p.z + across.z * dx + outward.z * dz,
              hairColor,
            ]
          },
          0.44 + 0.13 * Math.cos(a * 7)
        )
      }
      for (let i = 0; i < count; i++) {
        const a = tau * (rng() - 0.5),
          front = blend((Math.cos(a) - 0.4) / 0.52)
        const strand: Vec[] = []
        const curl = 0.22 + front * 0.54 + rng() * 0.16
        const part = side * Math.sign(a * side - 0.42)
        const wave = 0.08 * rng(),
          puff = 0.003 + rng() * (short ? 0.004 : 0.007)
        for (let j = 0; j <= 9; j++) {
          const u = j / 9,
            t = 0.36 + 0.64 * u
          const b = a - curl * part * (1 - u) ** 2 + wave * Math.sin(7 * u + a)
          strand.push(point(b, t, puff * Math.sin(2.4 * t)))
        }
        const [x, y, z] = strand[9]
        const len = short
          ? 0.018 * rng()
          : front > 0.55
            ? 0.006 + rng() ** 2 * 0.068
            : long
              ? (style === 4 ? 0.064 : 0.103) + rng() * 0.065
              : rng() * 0.032
        const sweep = part * (0.012 + front * 0.52) * len
        for (let j = 1; j <= 4; j++) {
          const t = j / 4
          strand.push([
            x + sweep * t * 0.65 + 0.007 * Math.sin(a * 5 + t * 4) * t,
            y - len * t,
            z + front * 0.005 * Math.sin(t * 3) - t * t * 0.014 * (1 - front),
          ])
        }
        const hue = roots.clone().multiplyScalar(0.43 + rng() * 1.01)
        locks.cord(
          hue.getHex(),
          (i % 3 ? 0.00088 : 0.00159) * (short ? 0.61 : 1) * (0.5 + rng() * 0.68),
          strand,
          0.023,
          4
        )
      }
    }
  }
  function badge(y: number, z: number, radius: number) {
    const rim: Vec[] = []
    const steps = far ? 10 : 32
    for (let i = 0; i <= steps; i++)
      rim.push([radius * Math.cos((i * tau) / steps), y + radius * Math.sin((i * tau) / steps), z])
    metal.cord(0xc99e58, 0.0021, rim, 1, far ? 4 : 7)
    metal.oval(0x17292d, 0, y, z - 0.004, radius, radius, 0.005, 0, far ? 10 : 24)
    if (far) return
    // A raised anchor and worn brass rope trim on dark enamel.
    const p = (x: number, b: number): Vec => [radius * x, y + radius * b, z + 0.002]
    metal.cord(0xe5ba6b, 0.00185, [p(0, 0.43), p(0, -0.52)], 1, 7)
    metal.cord(0xe5ba6b, 0.00132, [p(-0.37, 0.19), p(0.37, 0.19)], 1, 7)
    metal.cord(
      0xdbb264,
      0.00183,
      [p(-0.6, -0.15), p(-0.41, -0.4), p(0, -0.55), p(0.41, -0.4), p(0.6, -0.15)],
      1,
      7
    )
    metal.cord(
      0xdbb264,
      0.0015,
      rim.map(([x, b]) => p((x / radius) * 0.155, ((b - y) / radius) * 0.155 + 0.54)),
      1,
      5
    )
  }
  if ((style % 5 === 2 && boss !== 3 && style !== 7) || boss === 0) {
    const cap = boss === 0 ? 0xe69c34 : 0x493f38
    hat.loft(
      cap,
      [
        [0.06, 0.101, 0.115, -0.009],
        [0.083, 0.114, 0.124, -0.009],
        [0.108, 0.111, 0.122, -0.011],
        [0.136, 0.099, 0.115, -0.015],
        [0.168, 0.072, 0.08, -0.015],
        [0.181, 0.039, 0.046, -0.015],
        [0.185, 0.005, 0.005, -0.015],
      ],
      0.00057,
      far ? 16 : 40
    )
    hat.oval(cap, 0, 0.075, 0.092, 0.105, 0.007, 0.086, 0, far ? 12 : 30)
    if (!far) {
      for (const a of [-0.96, 0, 0.96, 2.2, -2.2]) {
        hat.cord(0x595049, 0.0011, [
          [0.115 * Math.sin(a), 0.083, 0.125 * Math.cos(a) - 0.009],
          [0.112 * Math.sin(a), 0.108, 0.123 * Math.cos(a) - 0.011],
          [0.1 * Math.sin(a), 0.136, 0.116 * Math.cos(a) - 0.015],
          [0.073 * Math.sin(a), 0.168, 0.082 * Math.cos(a) - 0.015],
          [0.04 * Math.sin(a), 0.181, 0.047 * Math.cos(a) - 0.015],
          [0, 0.185, -0.015],
        ])
      }
      for (let i = -14; i <= 14; i++) {
        const a = i * 0.095
        const top = (t: number): Vec => [0.101 * Math.sin(t), 0.074, 0.092 + 0.084 * Math.cos(t)]
        hat.cord(0xb59773, 0.00044, [top(a - 0.03), top(a + 0.03)], 1, 4)
      }
      hat.oval(0x493f38, 0, 0.185, -0.015, 0.009, 0.003, 0.009)
      hat.loft(
        0x302826,
        [
          [0.064, 0.106, 0.118, -0.009],
          [0.072, 0.112, 0.122, -0.009],
        ],
        0.00056,
        32
      )
    }
    hat.oval(0x302f2b, 0, 0.115, 0.108, 0.031, 0.031, 0.012, 0, far ? 10 : 24)
    badge(0.115, 0.122, 0.024)
  }
  if (boss === 3) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const y = 0.074 - i * 0.024
        eyes.cord(
          0x49d6c4,
          0.0024,
          [
            [s * 0.017, y, 0.091],
            [s * 0.033, y + 0.007, 0.082],
            [s * 0.055, y - 0.007, 0.072],
            [s * 0.074, y, 0.04],
          ],
          0.25
        )
        f.cord(
          0x426f6d,
          0.018,
          [
            [s * 0.078, y, 0.025],
            [s * 0.11, y - 0.01, -0.028],
            [s * 0.148, y + 0.033, -0.114],
          ],
          0.03
        )
      }
    }
    f.loft(
      0x456867,
      [
        [0.059, 0.088, 0.091],
        [0.092, 0.097, 0.109],
        [0.118, 0.082, 0.106],
        [0.146, 0.051, 0.071],
        [0.157, 0.004, 0.004],
      ],
      0.004
    )
  }
  if (boss === 4) {
    hat.loft(
      0x232939,
      [
        [0.069, 0.094, 0.115],
        [0.098, 0.101, 0.119],
        [0.143, 0.126, 0.144],
        [0.152, 0.126, 0.145],
        [0.161, 0.001, 0.001],
      ],
      0.001,
      32
    )
    hat.oval(0x111820, 0, 0.078, 0.093, 0.105, 0.009, 0.095)
    metal.loft(
      0xd2ab59,
      [
        [0.083, 0.099, 0.12],
        [0.091, 0.103, 0.123],
      ],
      0.0004,
      32
    )
    hat.oval(0x14191f, 0, 0.126, 0.135, 0.029, 0.03, 0.013)
    badge(0.124, 0.151, 0.019)
    for (const s of [-1, 1])
      metal.cord(
        0xc9a747,
        0.003,
        [
          [0, 0.127, 0.147],
          [s * 0.043, 0.128, 0.136],
          [s * 0.074, 0.134, 0.113],
        ],
        0.35
      )
  }
  if (boss === 2) {
    hat.loft(
      0x598e84,
      [
        [0.055, 0.097, 0.107],
        [0.077, 0.109, 0.123],
        [0.138, 0.095, 0.113],
        [0.167, 0.061, 0.071],
        [0.171, 0.002, 0.002],
      ],
      0.004
    )
    hat.oval(0x34454b, 0, 0.108, 0.117, 0.044, 0.044, 0.012)
    metal.oval(0xa9bab6, 0, 0.108, 0.124, 0.035, 0.035, 0.011)
    metal.oval(0x151e20, 0, 0.108, 0.134, 0.012, 0.012, 0.006)
  }
  return { f, eyes, jaw, locks, hat, metal, upperStart, jawWeight }
}
