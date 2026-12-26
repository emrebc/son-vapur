import * as T from 'three'
import { createSeededRandom } from './random'
import type { Part } from './anatomy'

const tau = Math.PI * 2
const blend = (t: number) => T.MathUtils.smoothstep(t, 0, 1)
type Vector = [number, number, number]

// Eight small groups of individually curved, split hair fibres. Render
// the wisps last with real alpha blending over the depth-writing hair.
export function fineHair() {
  const rng = createSeededRandom(43941)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  for (let group = 0; group < 8; group++) {
    const count = group < 4 ? 17 : 8
    for (let i = 0; i < count; i++) {
      const x = (rng() - 0.5) * 42
      const phase = rng() * tau
      const frequency = 3.15 + 5 * rng()
      const reach = 0.59 + 0.41 * rng() ** 0.46
      const bend = (rng() - 0.5) * 13
      const weight = (group < 4 ? 0.86 : 0.57) + rng() * 1.07
      const tone = 122 + rng() * 128
      const ink = ctx.createLinearGradient(0, 512, 0, 512 * (1 - reach))
      for (const [v, opacity] of [
        [0, 0],
        [0.14, 0.15],
        [0.32, 0.69],
        [0.42, 0.97],
        [0.81, 0.89],
        [0.92, 0.55],
        [1, 0],
      ]) {
        const c = Math.floor(tone * (0.93 + 0.12 * v))
        ink.addColorStop(v, 'rgba(' + c + ',' + (c - 3) + ',' + (c - 6) + ',' + opacity + ')')
      }
      ctx.fillStyle = ink
      ctx.beginPath()
      for (const s of [1, -1])
        for (let k = 0; k <= 24; k++) {
          const t = s === 1 ? k / 24 : 1 - k / 24
          const radius = weight * (1 - 0.72 * t * t)
          const dx = x * (0.64 + 0.31 * t) + bend * t * t + Math.sin(phase + t * frequency) * (1.6 + 1.9 * t)
          ctx.lineTo(64 * group + 32 + dx + radius * s, 512 * (1 - reach * t))
        }
      ctx.closePath()
      ctx.fill()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshStandardMaterial({
    map,
    transparent: true,
    alphaTest: 0.018,
    opacity: 0.76,
    depthWrite: false,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.71,
    envMapIntensity: 0.44,
    color: new T.Color().setScalar(1.62),
  })
  material.forceSinglePass = true
  return material
}

export function groom(
  locks: Part,
  wisps: Part,
  roots: T.Color,
  style: number,
  far: boolean,
  hairline: (a: number) => number,
  width: (y: number) => number,
  shape: (y: number) => { rx: number; front: number; back: number }
) {
  const long = style === 1 || style === 4,
    short = style === 3 || style === 6 || style === 8
  const rng = createSeededRandom(4301 + style * 91)
  const shade = new T.Color()
  const lift = long ? 0.008 : short ? 0.0038 : style === 5 ? 0.011 : 0.0062
  // Measure thickness along the scalp normal. All directions converge
  // on the same rounded crown, independently of the parting.
  function scalp(a: number, y: number, vol: number): Vector {
    const { rx, front, back } = shape(y)
    const h = blend((y - 0.058) / 0.083)
    const radial = vol * Math.sqrt(1 - h * h)
    return [
      (rx * width(y) + radial) * Math.sin(a),
      y + h * vol,
      (front + back) * 0.5 + ((front - back) * 0.5 + radial) * Math.cos(a),
    ]
  }
  const cut = (a: number) =>
    (style === 1 ? 0.144 : 0.105) + 0.013 * Math.sin(7 * a + style) + 0.012 * Math.sin(4 * a)
  const sweep = (a: number) =>
    style === 8
      ? -0.51
      : style === 5
        ? -0.21
        : style === 4
          ? 0.19 + 0.29 * Math.cos(a)
          : Math.sign(a + 0.18) * (0.21 + 0.1 * Math.cos(a))
  locks.surface(
    far ? 9 : 24,
    far ? 33 : 103,
    (u, v) => {
      const a = tau * (u - 0.5),
        t = 1 - v
      const y = 0.141 - (0.141 - hairline(a)) * t * t
      const theta = a + (style === 4 ? 0.37 : -0.29) * Math.cos(a + 0.2) * v
      const volume = lift * (0.96 - 0.87 * blend((t - 0.79) / 0.21)) + 0.0014 * t * Math.sin(a * 13 - v * 3)
      const [x, py, z] = scalp(theta, y, volume)
      shade.copy(roots).multiplyScalar(0.48 + 0.19 * rng() + 0.08 * Math.sin(a * 22 + v * 5))
      return [x, py, z, shade]
    },
    2.9
  )
  if (long) {
    locks.surface(
      far ? 6 : 15,
      far ? 30 : 97,
      (u, v) => {
        const a = tau * (u - 0.5),
          t = 1 - v
        const side = blend((Math.abs(a) - 1.09) / 0.39)
        const y = hairline(a) + 0.009
        const [x, py, z] = scalp(a, y, -0.001)
        const drop = (cut(a) - 0.039 + 0.008 * Math.cos(a * 24)) * t * side
        shade.copy(roots).multiplyScalar(0.55 + 0.18 * rng() + 0.14 * Math.cos(27 * a - 5 * t))
        return [
          x * (1 - 0.051 * t) + side * t * 0.009 * Math.sin(4 * a + 6 * t),
          py - drop,
          z - 0.012 * t - 0.006 * (1 - side),
          shade,
          u * 2.9,
          0.52 + 0.479 * t,
        ]
      },
      0,
      2.9
    )
  }
  if (style === 6) {
    // Pinned-up hair, with separate loops gathered behind the crown.
    locks.surface(
      far ? 7 : 16,
      far ? 14 : 36,
      (u, v) => {
        const a = tau * u,
          t = Math.PI * (v - 0.5)
        const r = Math.cos(t) * (0.039 + 0.0019 * Math.sin(a * 11 + v * 6))
        shade.copy(roots).multiplyScalar(0.71 + 0.16 * Math.sin(18 * a + 4 * v))
        return [0.009 + r * Math.sin(a), 0.121 + 0.034 * Math.sin(t), -0.073 + r * Math.cos(a), shade]
      },
      1.8
    )
  }
  if (far) return
  const count = short ? 58 : long ? 97 : 71
  const direction = new T.Vector3(),
    normal = new T.Vector3(),
    across = new T.Vector3()
  function frame(path: T.Vector3[], j: number, roll: number) {
    const p = path[j]
    direction.subVectors(path[Math.min(path.length - 1, j + 1)], path[Math.max(0, j - 1)]).normalize()
    normal.set(p.x, Math.max(p.y - 0.057, 0), p.z + 0.013).normalize()
    across.crossVectors(direction, normal).normalize().applyAxisAngle(direction, roll)
    normal.crossVectors(across, direction).normalize()
  }
  // A guide grows from a buried root. Its direction depends on the part,
  // the temple and the length of that lock. Long ends bend under gravity.
  const cards = count + (long ? 166 : short ? 80 : 111)
  const guides = cards + (long ? 111 : short ? 58 : 76)
  for (let i = 0; i < guides; i++) {
    const opaque = i < count
    const a = opaque ? ((i + 0.82 * rng()) / count - 0.5) * tau + 0.056 * (rng() - 0.5) : tau * (rng() - 0.5)
    const temple = Math.max(0, Math.sin(Math.abs(a)))
    const front = blend((Math.cos(a) - 0.33) / 0.55)
    const hanging = long && Math.abs(a) > 1.02 + 0.14 * rng()
    const phase = rng() * tau
    const loose = rng()
    const root = 0.09 + 0.41 * rng() ** 1.6
    const end = 0.97 + 0.075 * (rng() - 0.5) + (opaque ? 0 : 0.068 * (rng() - 0.5))
    const liftBias = opaque
      ? 0.00021 + 0.0024 * rng()
      : i < cards
        ? 0.0018 + 0.005 * rng()
        : 0.0025 + 0.008 * rng()
    const lay = sweep(a) * (0.62 + 1.64 * rng()) + (rng() - 0.5) * 0.62
    const bend = (0.02 + 0.14 * rng()) * (long ? 1.15 : 0.75)
    const base = hairline(a)
    const tailLength = short
      ? 0.008 * rng()
      : hanging
        ? cut(a) * (0.43 + 0.69 * loose) + (opaque ? 0.005 : 0.015)
        : (0.005 + 0.04 * rng() ** 2) * (front > 0.3 && long ? 0.44 : 1)
    const curl = style === 4 ? 0.0145 : style === 1 ? 0.015 : 0.0035
    const wave = curl * (0.47 + 0.82 * rng()) * (opaque ? 0.85 : 1.14)
    const n = opaque ? 13 : i >= cards ? 12 : 16
    const steps = hanging ? 11 : 5
    const path: T.Vector3[] = []
    for (let j = 0; j <= n; j++) {
      const t = j / n
      const f = root + (end - root) * t
      const y = 0.141 - (0.141 - base) * f * f
      const b = a - lay * (1 - t) ** 1.42 + bend * Math.sin(5.6 * t + phase) * Math.sin(t * Math.PI)
      const growth = blend((t + 0.034) / 0.47)
      const vol = -0.0029 + (lift + 0.003 + liftBias * (0.76 + 0.24 * Math.cos(t * 8 + phase))) * growth
      const [x, py, z] = scalp(b, y, vol)
      path.push(new T.Vector3(x, py, z))
    }
    const last = path[n]
    const swing = (rng() - 0.5) * (hanging ? 0.049 : 0.014)
    const flip = (rng() - 0.5) * (hanging ? 0.025 : 0.012)
    const wind = style === 4 ? -0.006 : 0.006
    for (let j = 1; j <= steps; j++) {
      const t = j / steps
      const oscillation = wave * (Math.sin(6.93 * t + phase) - Math.sin(phase)) * Math.sqrt(t)
      const dx = (hanging ? wind + flip : front * lay * tailLength * 0.9) * t + oscillation
      const dz = hanging
        ? (0.008 + swing - 0.018 * t) * t + wave * t * Math.sin(5.1 * t + phase + 2.1)
        : -0.009 * t * t * (1 - front)
      path.push(new T.Vector3(last.x + dx, last.y - tailLength * t, last.z + dz))
    }
    // C1-like transition across the ear. Stagger the curls rather than
    // ending every lock on a common horizontal line.
    for (let k = 0; k < 2; k++) {
      const original = path.map((v) => v.clone())
      for (let j = 1; j < path.length - 1; j++)
        path[j]
          .multiplyScalar(0.46)
          .addScaledVector(original[j - 1], 0.27)
          .addScaledVector(original[j + 1], 0.27)
    }
    const radius = (short ? 0.00092 : long ? 0.00105 : 0.00102) * (0.71 + 1.34 * rng())
    const tone = 0.76 + 0.55 * rng()
    const roll = (rng() - 0.5) * 0.95
    const twist = (rng() - 0.5) * (hanging ? 2.6 : 1.1)
    const taper = (v: number) => 1 - 0.96 * blend((v - (hanging ? 0.48 : 0.37)) / (hanging ? 0.52 : 0.63))
    if (i >= cards) {
      const pigment = shade
        .copy(roots)
        .multiplyScalar(0.51 + 1.14 * rng())
        .getHex()
      const strand: Vector[] = path.map(({ x, y, z }) => [x, y, z])
      locks.cord(pigment, 0.000155 + 0.000183 * rng(), strand, 0.06, 3)
    } else if (opaque) {
      const shift = rng() * 0.9
      const uvWidth = 0.035 + 0.029 * rng()
      locks.surface(
        path.length - 1,
        6,
        (u, v) => {
          const j = Math.round(v * (path.length - 1)),
            p = path[j]
          if (!u) frame(path, j, roll + twist * v + 0.18 * Math.sin(phase + 8 * v))
          const d = taper(v) * radius * (0.87 + 0.13 * Math.cos(10 * v + phase))
          const theta = u * tau + Math.PI
          const x = d * Math.sin(theta),
            z = d * 0.32 * Math.cos(theta)
          shade
            .copy(roots)
            .multiplyScalar(tone * (0.87 + 0.17 * blend(v / 0.42) + 0.11 * Math.sin(phase + 2 * theta + v)))
          return [
            p.x + across.x * x + normal.x * z,
            p.y + across.y * x + normal.y * z,
            p.z + across.z * x + normal.z * z,
            shade,
            shift + uvWidth * u,
            0.004 + v * 0.992,
          ]
        },
        0,
        uvWidth
      )
    } else {
      const lane = Math.floor(8 * rng())
      const spread = (lane < 4 ? 0.0067 : 0.0051) * (0.68 + 0.64 * rng()) * (0.79 + 0.27 * temple)
      const sections = lane < 4 ? 3 : 2
      wisps.strip(path.length - 1, sections, (u, v) => {
        const j = Math.round(v * (path.length - 1)),
          p = path[j]
        if (!u) frame(path, j, roll + twist * v + 0.42 * Math.sin(phase + 6 * v))
        const x = (u * 2 - 1) * spread * (0.26 + 0.74 * blend(v / 0.43))
        const z = spread * 0.11 * Math.sin(Math.PI * u)
        shade.copy(roots).multiplyScalar(tone * (0.92 + 0.41 * v + 0.11 * Math.cos(phase + tau * u)))
        return [
          p.x + across.x * x + normal.x * z,
          p.y + across.y * x + normal.y * z,
          p.z + across.z * x + normal.z * z,
          shade,
          (lane + u) / 8,
          v,
        ]
      })
    }
  }
  // Tiny hairs at the temples vary in both direction and break point.
  for (let i = 0; i < 121; i++) {
    const a = (i + rng()) * 0.0255 - 1.54
    const sweepAngle = (style === 4 ? 1 : Math.sign(a + 0.19)) * (0.034 + rng() * 0.091)
    const len = (0.005 + 0.018 * rng()) * (1 + 0.36 * Math.abs(a))
    const y0 = hairline(a) - (0.0015 + 0.008 * rng())
    const points: Vector[] = []
    const puff = 0.0015 + rng() * 0.002
    for (let j = 0; j < 5; j++) {
      const t = j / 4,
        b = a + sweepAngle * (t - 0.16 * Math.sin(4 * t))
      const y = Math.min(0.14, y0 + len * t)
      points.push(scalp(b, y, puff * Math.sin(2.03 * t) - 0.0015 * (1 - t) ** 2))
    }
    locks.cord(
      shade
        .copy(roots)
        .multiplyScalar(0.72 + rng())
        .getHex(),
      0.00011 + rng() * 0.00019,
      points,
      0.14,
      3
    )
  }
}
