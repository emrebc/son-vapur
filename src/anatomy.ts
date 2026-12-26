import * as T from 'three'
import { auricle, relief } from './faceSculpt'
import { groom } from './faceHair'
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
  private seams: [number, number][] = []
  private softEdges: [number, number][] = []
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
    // Open the UV chart along the back seam. Measure the vertical
    // coordinate over the rounded cap, not just along the arm axis.
    const radius = Math.max(...rows.map(([, w, d]) => (w + d) * 0.5))
    const span = radius * tau * 1.62
    const stride = n + 1
    let v = 0.6 + rows[0][0] * 1.55
    for (let i = 0; i < rows.length; i++) {
      const [y, w, d, z = 0, x = 0] = rows[i]
      if (i) {
        const [py, pw, pd, pz = 0, px = 0] = rows[i - 1]
        v += Math.hypot(y - py, x - px, z - pz, (w - pw) * 0.707, (d - pd) * 0.707) * 1.55
      }
      const start = this.pos.length / 3
      const offset = this.random() * 0.9
      const seed = this.random()
      for (let j = 0; j <= n; j++) {
        const a = (j * tau) / n - Math.PI,
          h = Math.sin(a * 5 + offset + i * 0.41)
        const f = ripple * (h + 0.51 * Math.cos(a * 9 - i * 0.78))
        const vx = x + (w + f) * Math.sin(a),
          vz = z + (d + f) * Math.cos(a)
        this.vertex(
          vx,
          y + f * 0.71,
          vz,
          0.45 + (j / n - 0.5) * span,
          v,
          1 + (0.5 - (j === 0 || j === n ? seed : this.random())) * 0.15 + h * 0.065
        )
        if (i && j) {
          const a = start + j - stride - 1
          this.idx.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
        }
      }
      this.seams.push([start, start + n])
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
    point: (u: number, v: number) => [number, number, number, T.Color, number?, number?],
    alongUV = 0,
    span = alongUV
  ) {
    for (let j = 0; j <= rows; j++) {
      const start = this.pos.length / 3
      for (let i = 0; i < cols; i++) {
        const [x, y, z, c, skinU, skinV] = point(i / cols, j / rows)
        this.color.copy(c)
        if (alongUV)
          this.vertex(x, y, z, (i / cols) * alongUV, 0.005 + (j / rows) * (alongUV < 1 ? 0.987 : 0.645))
        else this.vertex(x, y, z, skinU ?? 0.3 + x * 2 + 0.13 * z, skinV ?? 0.31 + y * 2 + 0.17 * z)
      }
      if (span) {
        // Split the UV seam while preserving identical normals. The
        // positions and colours remain exact even with per-point noise.
        this.pos.push(...this.pos.slice(start * 3, start * 3 + 3))
        this.tint.push(...this.tint.slice(start * 3, start * 3 + 3))
        this.uv.push(this.uv[2 * start] + span, this.uv[2 * start + 1])
        this.seams.push([start, start + cols])
        if (j)
          for (let k = 0; k < cols; k++) {
            const b = start + k,
              a = b - cols - 1
            this.idx.push(a, a + 1, b, a + 1, b + 1, b)
          }
      } else if (j) this.bridge(start - cols, cols)
    }
  }
  strip(
    rows: number,
    cols: number,
    point: (u: number, v: number) => [number, number, number, T.Color, number, number]
  ) {
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, tint, u, v] = point(i / cols, j / rows)
        this.color.copy(tint)
        const b = this.vertexCount - 1,
          a = b - cols - 1
        this.vertex(x, y, z, u, v)
        if (i && j) this.idx.push(a, a + 1, b, a + 1, b + 1, b)
      }
  }
  ear(pale: T.Color, s: number, style: number, breadth: number, far: boolean) {
    const { points, indices } = auricle(far)
    const root = this.vertexCount
    const size = 0.88 + 0.133 * Math.sin(style * 4.39 + s * 0.13) + 0.073 * breadth
    const spin = 0.084 * Math.sin(style * 2.47 + s * 0.7)
    const flush = new T.Color(0x82403b),
      pit = new T.Color(0x240f12)
    for (let j = 0; j < points.length; j += 4) {
      const x = points[j],
        y = points[j + 1],
        z = points[j + 2],
        occlusion = points[j + 3]
      const px = s * (0.074 * breadth + (x - 0.074) * size - 0.0028 + y * spin * 0.63)
      const py = (y - z * spin) * size + 0.001
      const pz = (z + y * spin) * size - 0.0014
      this.color
        .copy(pale)
        .lerp(flush, 0.13 + 0.15 * bell(y + 0.019, 0.012))
        .lerp(pit, occlusion * 0.79)
      this.vertex(px, py, pz, 0.47 + s * 0.32 + z * 2 + px * 0.28, 0.33 + py * 2, 1 - 0.31 * occlusion)
    }
    for (let j = 0; j < indices.length; j += 3) {
      this.idx.push(
        root + indices[j],
        root + indices[j + (s < 0 ? 2 : 1)],
        root + indices[j + (s < 0 ? 1 : 2)]
      )
    }
  }
  // Wrap light gently over very thin cartilage instead of a hard
  // shadow boundary that joins both nostrils at oblique angles.
  wrapNormal(amount: number) {
    if (amount > 0.003) this.softEdges.push([this.vertexCount, amount])
  }
  occlude(weight: (x: number, y: number, z: number) => number) {
    for (let i = 0; i < this.pos.length; i += 3) {
      const scale = weight(this.pos[i], this.pos[i + 1], this.pos[i + 2])
      for (let j = 0; j < 3; j++) this.tint[i + j] *= scale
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
    const normal = geo.attributes.normal,
      shared = new T.Vector3(),
      other = new T.Vector3()
    for (const [a, b] of this.seams) {
      shared.fromBufferAttribute(normal, a).add(other.fromBufferAttribute(normal, b)).normalize()
      normal.setXYZ(a, shared.x, shared.y, shared.z)
      normal.setXYZ(b, shared.x, shared.y, shared.z)
    }
    for (const [i, amount] of this.softEdges) {
      shared.fromBufferAttribute(normal, i)
      shared.z += amount
      shared.normalize()
      normal.setXYZ(i, shared.x, shared.y, shared.z)
    }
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
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(canvas.width, canvas.height)
  const fibers = Array.from({ length: 256 }, () => rng())
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const theta = (y * tau) / 256
      const u = x + 2.23 * Math.sin(theta + x * 0.112) + 0.94 * Math.cos(2 * theta + x * 0.055)
      const i = Math.floor(u)
      const band = T.MathUtils.lerp(fibers[(i + 256) % 256], fibers[(i + 257) % 256], u - i)
      const shade =
        69 + 177 * band + 14 * Math.sin(1.71 * u) + 24 * rng() + 12 * Math.sin(2 * theta + u * 0.182)
      const loose = Math.max(blend((109 - y) / 108), blend((y - 221) / 34))
      const alpha = blend((band + 0.157 - loose * 1.031) * 3.95)
      pixels.data.set([shade + 4, shade, shade - 3, 255 * alpha], 4 * (x + y * 256))
    }
  ctx.putImageData(pixels, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.wrapS = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({
    map,
    alphaTest: 0.45,
    alphaToCoverage: true,
    bumpMap: map,
    bumpScale: 0.00022,
    color: new T.Color().setScalar(1.79),
    vertexColors: true,
    roughness: 0.67,
    envMapIntensity: 0.47,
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
  [-0.105, 0.001, 0.044, 0.042],
  [-0.102, 0.021, 0.073, 0.022],
  [-0.094, 0.038, 0.088, -0.005],
  [-0.081, 0.053, 0.091, -0.037],
  [-0.066, 0.0624, 0.09, -0.056],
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
    wisps = new Part(),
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
  const tipTint = new T.Color(0xc28972)
  const inside = new T.Color(0x170b0c),
    lipTint = new T.Color(0x7d4541)
  const shade = new T.Color()
  const [breadth, jawWidth, eyesApart, noseSize, mouthWidth, gap, slant] = [
    [0.97, 0.94, 0.032, 1.06, 0.032, 0.009, 0.003],
    [0.91, 0.78, 0.03, 0.917, 0.027, 0.005, -0.002],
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
    [0.77, 0.93, -0.008, -0.0015, 0.2, 1.04, 0.0044],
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
    const height = y - tipY
    const plane = height > 0 ? (height * 0.044) / (0.033 - tipY) : height
    const nasal = relief(noseX / noseSize, plane)
    const nasalWeight = blend((plane - 0.003) / 0.032)
    const prominence = 0.56 + 0.53 * (tip + (bridge - tip) * nasalWeight)
    const crest = bell(noseX / noseSize, 0.0077) * bell(plane - 0.019, 0.016)
    const bulb = bell(noseX / noseSize, 0.0074) * bell(height, 0.0045)
    const wing = bell(Math.abs(noseX) / noseSize - 0.0149, 0.0036) * bell(height + 0.002, 0.0046)
    const groove = bell(Math.abs(noseX) / noseSize - 0.0121, 0.0027) * bell(height - 0.004, 0.0049)
    const ala = bell(Math.abs(noseX) / noseSize - 0.018, 0.0035) * bell(height + 0.0005, 0.007)
    const nostril = bell(Math.abs(noseX) / noseSize - 0.0083, 0.0035) * bell(height + 0.0067, 0.0015)
    const arch = bell(y - 0.031 - a * 0.18, 0.009) * bell(a - eyesApart, 0.024)
    const temple = bell(a - 0.068, 0.014) * bell(y - 0.019, 0.024)
    const malar = bell(a - 0.046, 0.019) * bell(y + 0.004, 0.014)
    const hollow = bell(a - 0.049, 0.015) * bell(y + 0.033, 0.022)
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
      prominence * nasal +
      0.0047 * crest +
      0.0017 * bulb +
      0.0024 * wing -
      0.0021 * groove +
      0.007 * arch -
      0.004 * temple +
      0.01 * malar -
      0.009 * hollow +
      0.004 * lip -
      0.005 * cornerFold -
      0.0021 * lowerFold -
      0.026 * mouth +
      0.0003 * ala -
      0.003 * fold +
      0.003 * lids +
      0.002 * cheek +
      0.006 * chin +
      0.002 * philtrum +
      0.0024 * bell(noseX, 0.0036) * bell(height + 0.008, 0.0039) -
      0.002 * bell(a - 0.007, 0.0026) * bell(y - 0.042, 0.011) -
      0.003 * bell(y + 0.065, 0.005) * bell(x, 0.023)
    return {
      dz,
      ala,
      nostril,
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
  const compress = 0.171 + 0.051 * Math.sin(style * 11.4)
  // The denser nasal band samples the lower rim without raising the
  // tessellation of the entire skull. Preserve the two poles at v=0,1.
  const rows = far ? 37 : 121
  f.surface(
    rows,
    far ? 46 : 120,
    (u, v) => {
      const a = (u - 0.5) * tau - 0.61 * Math.sin((u - 0.5) * tau)
      const t = Math.cos(a),
        y = (v - 0.059 * Math.sin(tau * (v - 0.365)) - 0.059 * Math.sin(tau * 0.365)) * 0.246 - 0.105
      const sh = shape(y),
        w = sh.rx * width(y)
      const x = w * Math.sin(a)
      let z = (sh.front + sh.back + (sh.front - sh.back) * t) / 2
      const {
        dz,
        ala,
        nostril,
        orb,
        scar,
        arch,
        temple,
        hollow,
        lip,
        mouth,
        fold,
        lids,
        cheek,
        cornerFold,
        lowerFold,
      } = contour(x, y)
      const front = blend(t * 2.3)
      const grain = (rng() - 0.5) * 0.57 + 0.15 * Math.cos(385 * x + 2 * Math.sin(87 * y)) * Math.sin(287 * y)
      const pit =
        scar *
        blend(0.46 + grain * 0.92 + 0.35 * Math.sin(883 * x + Math.cos(251 * y)) * Math.cos(503 * y + style))
      const mottling = bell(x + 0.051 * woundSide, 0.016) * bell(y + 0.036, 0.024)
      z += front * (dz - 0.0025 * pit)
      shade
        .copy(pale)
        .lerp(ridge, front * arch * 0.18)
        .lerp(
          bruise,
          front *
            clamp01(0.49 * hollow + 0.21 * temple + 0.28 * fold + 0.34 * lids + 0.15 * cheek + 0.86 * orb)
        )
        .lerp(socket, front * clamp01(orb * 1.15))
        .lerp(clot, front * clamp01(mottling * (0.18 + grain) + 0.7 * scar + 0.69 * pit))
        .lerp(inside, front * clamp01(pit * 0.91))
      const brow =
        0.0325 + 0.0067 * Math.sin((Math.abs(x) - 0.015) * 67) + slant * x * 12 + Math.sin(style * 27) * 0.001
      const taper = bell(Math.abs(x) - 0.033, 0.019)
      shade.lerp(roots, front * bell(y - brow, 0.0033) * taper * (0.63 + grain * 0.52))
      if (stubble && y < -0.01) {
        const beard = blend((-0.033 - y + 0.027 * blend((Math.abs(x) - 0.034) / 0.039)) / 0.026)
        shade.lerp(roots, beard * front * (0.58 + grain * 1.04))
      }
      const nasalX = Math.abs(x - noseCenter(y)) / noseSize
      const height = y - tipY
      const plane = height > 0 ? (height * 0.044) / (0.033 - tipY) : height
      const cartilage = front * bell(height + 0.006, 0.007) * blend((0.021 - nasalX) / 0.005)
      const column = bell(nasalX, 0.0044)
      const bridgeShadow = front * bell(nasalX - 0.0106, 0.0047) * bell(plane - 0.019, 0.017)
      const bridgeHighlight = front * bell(nasalX, 0.0047) * bell(plane - 0.012, 0.021)
      const rim = front * bell(nasalX - 0.016, 0.0032) * bell(height + 0.002, 0.0055)
      const recess = front * bell(nasalX - 0.0118, 0.0027) * bell(height - 0.004, 0.0048)
      const underWing = front * bell(nasalX - 0.0138, 0.0058) * bell(height + 0.008, 0.0039)
      const sidewall = front * bell(nasalX - 0.0182, 0.0028) * bell(height + 0.0013, 0.006)
      const tipWarmth = front * bell(nasalX, 0.008) * bell(height, 0.0047)
      f.wrapNormal(cartilage * (0.21 + 0.34 * column + 0.16 * rim))
      shade
        .lerp(bruise, 0.46 * bridgeShadow + 0.5 * recess + 0.28 * sidewall)
        .lerp(socket, 0.33 * underWing)
        .lerp(tipTint, 0.23 * tipWarmth)
        .lerp(ridge, 0.27 * bridgeHighlight + 0.29 * cartilage * column + 0.15 * rim)
        .lerp(lipTint, front * lip * (0.8 + 0.27 * grain))
        .lerp(socket, front * clamp01(0.76 * cornerFold + 0.44 * lowerFold))
        .lerp(bruise, front * ala * 0.38)
        .lerp(
          ridge,
          front *
            0.154 *
            bell(Math.abs(x - noseCenter(y)) / noseSize - 0.0134, 0.0027) *
            bell(y - tipY + 0.003, 0.0055)
        )
        .lerp(inside, front * clamp01(0.57 * nostril))
        .lerp(inside, front * mouth)
        .multiplyScalar(
          (1 + grain * (0.44 + scar * 0.59)) *
            (1 + 0.15 * bridgeHighlight + 0.16 * rim + 0.12 * column * cartilage)
        )
      shade.multiplyScalar(1 - (0.34 + 0.32 * (1 - front)) * blend((-y - 0.061) / 0.036))
      if (hasHair) shade.lerp(roots, blend((y - hairline(a) + 0.012 + grain * 0.021) / 0.025))
      return [
        x + grain * 0.00031,
        y + Math.max(0, -0.066 - y) * compress,
        z + grain * 0.0009,
        shade,
        0.312 + 0.151 * a,
      ]
    },
    0,
    0.151 * tau
  )
  // Clouded corneas retain an offset specular fleck. Most of the eye is
  // opaque skin-shaded geometry, so it receives the player's torch.
  const sclera = new T.Color(0xc3bca9),
    iris = new T.Color(style % 3 === 1 ? 0x889591 : 0x988c75)
  for (const s of [-1, 1]) {
    f.ear(pale, s, style, breadth, far)
    const ex = eyesApart * s,
      ey = socketY(ex),
      ez = zAt(ex, ey) + 0.00574
    const wide = 0.0121 + (style % 3) * 0.0013 + 0.0012 * Math.sin(style * 3 + s)
    const open =
      s === woundSide && style % 4 === 1 ? 0.0014 : eyelid * (0.00488 + 0.00138 * Math.cos(style * 11 + s))
    const tilt = canthus * s
    const edgeY = (dx: number, vertical: number) =>
      dx * tilt +
      open * vertical * (1 - (0.2 * s * dx) / wide) * (vertical > 0 ? 0.91 + 0.12 * vertical : 0.95) -
      0.00035 * (dx / wide) ** 2 +
      0.00041 * Math.sin(dx * 189)
    const infectedSide = s === woundSide && style % 3 === 1
    const cloud = s === woundSide ? (style % 3 === 0 ? 0.48 : style % 3 === 1 ? 0.12 : 0.84) : 0.045
    const scleralHaze = new T.Color(style % 2 ? 0x978e72 : 0xafa88c)
    const offset = 0.0027 * Math.sin(style * 11 + s)
    const depth = (dx: number) => ez - dx * ex * 9.7 - 0.0014 * (dx / wide) ** 2
    f.surface(far ? 4 : 10, far ? 12 : 32, (u, v) => {
      const a = u * tau
      const dx = Math.sin(a) * wide * v
      const dy = edgeY(dx, Math.cos(a) * v)
      const r = Math.hypot(dx - offset, dy + 0.0006)
      shade
        .copy(sclera)
        .lerp(socket, 0.5 * bell(r - 0.0057, 0.0011))
        .lerp(iris, blend((0.0059 - r) / 0.0013))
        .lerp(socket, (style % 3 === 0 ? 0.93 : 0.63) * blend((pupil + 0.00045 - r) / 0.0013))
        .lerp(scleralHaze, cloud * blend((0.0078 - r) / 0.0051))
        .lerp(clot, infectedSide ? 0.69 : 0.05)
        .lerp(clot, 0.52 * blend((v - 0.58) / 0.42) + 0.24 * blend(((-dx * s) / wide - 0.71) / 0.29))
        .multiplyScalar(
          (1 - 0.58 * blend((dy + 0.001) / 0.005)) * (1 - 0.42 * blend((Math.abs(dx) - 0.007) / 0.008))
        )
      return [ex + dx, ey + dy, depth(dx) + 0.00227 * (1 - v * v), shade]
    })
    // Bridge the cornea to the recessed eye socket with a swollen lid.
    // Reuse the canthus curve to keep lateral views free of an open edge.
    if (!far)
      f.surface(9, 38, (u, v) => {
        const a = u * tau,
          lateral = Math.sin(a),
          vertical = Math.cos(a)
        const ox = lateral * wide
        const x = ex + ox * (0.965 + 0.61 * v)
        const y = ey + edgeY(ox, vertical * 0.96) + vertical * v * (0.0108 + 0.0014 * Number(infectedSide))
        const ridge = Math.sin(Math.PI * v)
        const z =
          (depth(ox) + 0.00066) * (1 - v) +
          (zAt(x, y) - 0.0012) * v +
          ridge * (vertical > 0 ? 0.0011 : 0.0008) -
          0.00119 * bell(v - 0.64, 0.136) * Math.abs(vertical)
        shade
          .copy(vertical > 0.1 ? socket : lipTint)
          .lerp(bruise, v)
          .lerp(pale, 0.124 * ridge + 0.37 * blend(v))
          .lerp(socket, 0.53 * bell(v - 0.65, 0.15) * Math.abs(vertical))
        if (infectedSide) shade.lerp(clot, 0.28)
        return [x, y, z, shade]
      })
    const glint = boss === 3 ? 0x54ded0 : boss >= 0 ? 0xedb768 : 0x9dada4
    if (open >= 0.002)
      eyes.oval(
        glint,
        ex + offset - 0.0013,
        ey + Math.min(0.0011, open * 0.42),
        depth(offset - 0.0013) + 0.00228,
        far ? 0.0022 : 0.0007,
        far ? 0.0016 : 0.00069,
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
          lid.push([x, y, depth(dx)])
          crease.push([x, y + k * 0.0037, zAt(x, y + k * 0.0037) + 0.0006])
        }
        f.cord(k > 0 ? 0x492826 : 0x88524c, 0.00081, lid, 0.55, 5)
        f.cord(k > 0 ? 0x432e2c : 0x765349, 0.00039, crease, 0.46, 4)
      }
      // Short lashes break the lid margin into individual dark accents.
      const fringe = createSeededRandom(style * 404 + 22 + s)
      for (let k = 0; k < 23; k++) {
        const a = (k / 22 - 0.5) * 2.39
        const dx = wide * Math.sin(a)
        const x = ex + dx,
          y = ey + edgeY(dx, Math.cos(a))
        const z = depth(dx)
        const len = 0.00156 + 0.0029 * fringe()
        f.cord(
          hair,
          0.000295,
          [
            [x, y, z],
            [x + 0.45 * s * len, y - 0.00031, z + 0.65 * len],
            [x + s * 0.64 * len, y + 0.37 * len, z + len],
          ],
          0.047,
          3
        )
      }
      for (let i = 0; i < 53; i++) {
        const x = s * (0.012 + 0.042 * rng()),
          y =
            0.0299 +
            0.0067 * Math.sin((Math.abs(x) - 0.015) * 67) +
            rng() * 0.0047 +
            slant * x * 12 +
            Math.sin(style * 27) * 0.001
        const dx = s * (0.002 + rng() * 0.005),
          dy = 0.0017 + Math.cos(Math.abs(x) * 75) * 0.002
        f.cord(
          i % 4 ? hair : 0x523e36,
          0.000446,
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
    if (!far) {
      // A dark recessed opening follows the cartilage, including on the
      // oblique underside of the tip where the skin turns in sharply.
      f.surface(4, 18, (u, v) => {
        const a = tau * u
        const tilt = Math.sin(a) * v
        const y = tipY - 0.0063 + s * 0.00125 * Math.cos(a) * v + 0.00058 * tilt
        const x = s * noseSize * (0.0083 + 0.00335 * tilt) + noseCenter(y)
        shade.copy(inside).lerp(bruise, 0.37 + 0.62 * v * v)
        return [x, y, zAt(x, y) + 0.00084 * (1 - v * 0.61), shade]
      })
    }
  }
  if (stubble && !far) {
    const beardRng = createSeededRandom(style * 51 + 27)
    for (let i = 0; i < 451; i++) {
      const x = (beardRng() - 0.5) * 0.122,
        scanY = -0.016 - beardRng() * 0.081,
        y = scanY + Math.max(0, -0.066 - scanY) * compress
      const moustache = y < -0.022 && y > -0.034 && Math.abs(x) < 0.024
      if (Math.abs(x) > shape(y).rx * width(y) * 0.93) continue
      if (!moustache && y > -0.066 + 0.05 * blend((Math.abs(x) - 0.019) / 0.039)) continue
      const z = zAt(x, scanY)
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
    0.0886 - 12.3 * x * x - 0.0057 * blend((Math.abs(x) / mouthWidth - 0.6) / 0.36) - (k < 0 ? 0.00495 : 0)
  const gumY = (x: number, k: number) =>
    0.33 * (-0.044 + (0.38 * slant * x) / mouthWidth + k * (0.0074 + 0.16 * gap + 0.55 * x * x)) +
    0.67 * (mouthY(x) + k * (opening(x) + 0.00015))

  for (const k of [1, -1]) {
    const arch = k > 0 ? f : jaw
    if (!far) {
      // The gum line follows the inside of the lip, continuing past gaps
      // in the dentition. A scalloped margin wraps the neck of each crown.
      arch.surface(34, 10, (u, v) => {
        const x = (v - 0.5) * mouthWidth * 1.85,
          angle = tau * u
        const s = 0.00086 * Math.cos(x * (k > 0 ? 700 : 842))
        const edge = 0.0064 * Math.cos(angle)
        shade
          .copy(gum)
          .lerp(inside, blend((k * edge + 0.0007) / 0.0056))
          .multiplyScalar(1 + 0.08 * Math.cos(x * 512))
        return [
          x,
          gumY(x, k) + edge + k * (0.0035 + s),
          recess(x, k) - 0.0017 + 0.0034 * Math.sin(angle),
          shade,
        ]
      })
    }
    for (const side of [-1, 1]) {
      let edge = 0.00015
      for (let i = 0; i < (far ? 3 : 5); i++) {
        const w = (k > 0 ? 0.004 : 0.00295) * (1 - 0.044 * i + 0.074 * Math.sin(i * 3 + style))
        const x = side * (edge + w)
        edge += 2 * w + 0.00014
        if (Math.abs(x) > mouthWidth - 0.002 || rng() < (i === 2 ? 0.24 : i === 1 ? 0.1 : 0.017)) continue
        const line = gumY(x, k) + k * 0.00072
        const fracture = k < 0 && (style * 9 + i + side) % 5 === 0 ? 0.43 : 1
        const h =
          fracture *
          Math.min(
            (k > 0 ? 0.0108 : 0.0086) * (0.705 + 0.335 * rng()) * (i === 2 ? 1.19 : 1),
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
          const crown = 0.692 + 0.308 * blend(e / 0.6) - end * (i === 2 ? 0.76 : 0.14)
          const cusp = (i === 2 ? 0.28 : 0.073) * Math.abs(dx) ** 2
          const cut = 0.32 * chip * bell(dx - offset, 0.28)
          const vx = w * crown * dx
          const d = (0.0017 + 0.0006 * Math.sin(Math.PI * e) - 0.001685 * end) * dz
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
          shade.multiplyScalar(
            (k > 0.0 ? 0.85 : 0.61) + 0.14 * dz + 0.085 * Math.cos(dx * 9) - 0.17 * Math.abs(dx) ** 5
          )
          return [x + vx + tilt * e - d * rot, y, z + d + vx * rot + e * 0.0006, shade]
        })
      }
    }
  }
  // The underside of the tongue stays behind the moving lower incisors.
  if (far) jaw.oval(0x47191c, 0, -0.053, 0.071, 0.018, 0.005, 0.01)
  else {
    const tongue = new T.Color(0x602c2e)
    jaw.surface(12, 24, (u, v) => {
      const phase = (v - 0.5) * Math.PI,
        a = u * tau
      const radius = Math.cos(phase)
      const x = 0.019 * Math.sin(a) * radius
      const y = -0.052 + 0.0078 * Math.sin(phase) - 0.00155 * bell(x, 0.0034)
      const z = 0.068 + 0.0122 * Math.cos(a) * radius
      shade.copy(tongue).lerp(inside, 0.21 + 0.45 * bell(x, 0.0029) + 0.21 * (1 - v))
      return [x, y, z, shade]
    })
  }
  const jawWeight = (x: number, y: number) => {
    const g = Math.max(0.0039, opening(x))
    const local = blend((mouthY(x) + g - y) / (g * 2))
    const broad = blend((-0.037 - y) / 0.023)
    return local + (broad - local) * blend((Math.abs(x) - mouthWidth + 0.003) / 0.017)
  }
  if (hasHair) groom(locks, wisps, roots, style, far, hairline, width, shape)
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
        const vessel = createSeededRandom(371 + 17 * i + 13 * s)
        const branch: Vec[] = []
        const startY = [0.06, 0.057, 0.043, -0.004, -0.017][i]
        const startX = [0.017, 0.041, 0.059, 0.067, 0.066][i]
        const tipX = [0.013, 0.052, 0.043, 0.038, 0.05][i]
        const endY = [0.033, 0.024, 0.003, -0.033, -0.048][i] + 0.013 * vessel()
        const samples = far ? 4 : 11
        for (let k = 0; k <= samples; k++) {
          const t = k / samples
          const x =
            s * (startX + t * (tipX - startX) + 0.0025 * Math.sin(t * 9 + i + s) + 0.003 * (vessel() - 0.5))
          const y = startY + t * (endY - startY) + 0.003 * (vessel() - 0.5)
          branch.push([x, y, zAt(x, y) + 0.00087])
        }
        eyes.cord(i % 2 ? 0x36ada5 : 0x56cabe, far ? 0.00186 : 0.00127, branch, 0.19, 5)
        if (!far) {
          const [x, y, z] = branch[4]
          const fork: Vec[] = [[x, y, z]]
          for (let k = 1; k <= 5; k++) {
            const dx = x - k * s * 0.0026 + 0.002 * (vessel() - 0.5)
            const dy = y - k * 0.0016 + 0.002 * (vessel() - 0.5)
            fork.push([dx, dy, zAt(dx, dy) + 0.0007])
          }
          eyes.cord(0x358c83, 0.00072, fork, 0.12, 4)
        }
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
    hat.oval(0x111820, 0, 0.078, 0.093, 0.105, 0.009, 0.095, 0, far ? 12 : 32)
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
      0.0024,
      far ? 18 : 42
    )
    hat.loft(
      0x2e393e,
      [
        [0.089, 0.108, 0.128],
        [0.092, 0.11, 0.129],
        [0.119, 0.109, 0.126],
        [0.122, 0.103, 0.122],
      ],
      0.0006,
      far ? 16 : 40
    )
    const ringSegments = far ? 12 : 32
    hat.oval(0x34454b, 0, 0.108, 0.121, 0.044, 0.044, 0.016, 0, ringSegments)
    metal.oval(0xa9bab6, 0, 0.108, 0.129, 0.035, 0.035, 0.011, 0, ringSegments)
    metal.oval(0x151e20, 0, 0.108, 0.139, 0.012, 0.012, 0.006, 0, far ? 10 : 20)
    if (!far) {
      for (const r of [0.037, 0.034, 0.012]) {
        const path: Vec[] = []
        for (let i = 0; i <= 40; i++)
          path.push([
            Math.sin((i * tau) / 40) * r,
            0.108 + Math.cos((i * tau) / 40) * r,
            r < 0.02 ? 0.141 : 0.132,
          ])
        metal.cord(r === 0.034 ? 0x525c60 : 0xbec4bf, 0.00148, path, 1, 6)
      }
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8
        metal.oval(0xb8c4bd, 0.041 * Math.sin(a), 0.108 + 0.041 * Math.cos(a), 0.129, 0.00194, 0.00194, 0.002)
      }
    }
  }
  return { f, eyes, jaw, locks, wisps, hat, metal, upperStart, jawWeight }
}
