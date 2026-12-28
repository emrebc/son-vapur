import { Color } from 'three'
import { Part } from './anatomy'

type Ring = Parameters<Part['loft']>[1][number]
type Panel =
  | 'coat'
  | 'shoulders'
  | 'shirt'
  | 'quilt'
  | 'sleeve'
  | 'forearm'
  | 'skin'
  | 'thigh'
  | 'calf'
  | 'boot'
  | 'armour'
const around: Record<Panel, number> = {
  coat: 84,
  shoulders: 64,
  shirt: 38,
  quilt: 64,
  sleeve: 48,
  forearm: 44,
  skin: 38,
  thigh: 48,
  calf: 44,
  boot: 40,
  armour: 54,
}
const bell = (d: number, width: number) => Math.exp(-((d / width) ** 2))
// A compression fold has a shallow ridge on one side and a narrow valley
// on the other. Distances are in metres on the original tailoring pattern.
const fold = (d: number, width = 0.012) => bell(d, width) - 0.8 * bell(d + width * 1.18, width * 0.7)

function slope(a: number, b: number) {
  return a * b > 0 ? (2 * a * b) / (a + b) : 0
}

// Follow each original cross section. Monotonic interpolation keeps thin
// cuffs and the varying shoulder radius inside the artist's control rings.
function sections(rows: Ring[], step: number) {
  const out: number[][] = []
  let v = 0.6 + rows[0][0] * 1.55
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i],
      b = rows[i + 1]
    const length = Math.hypot(
      b[0] - a[0],
      (b[1] - a[1]) * 0.707,
      (b[2] - a[2]) * 0.707,
      (b[3] ?? 0) - (a[3] ?? 0),
      (b[4] ?? 0) - (a[4] ?? 0)
    )
    const steps = Math.ceil(length / step)
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const ring = [a[0] + t * (b[0] - a[0])]
      for (let j = 1; j < 5; j++) {
        const x = a[j] ?? 0,
          y = b[j] ?? 0
        const l = slope(x - (rows[i - 1]?.[j] ?? x), y - x)
        const r = slope(y - x, (rows[i + 2]?.[j] ?? y) - y)
        ring.push(x + (y - x) * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * l - t * r))
      }
      ring.push(v + length * t * 1.55)
      out.push(ring)
    }
    v += length * 1.55
  }
  const [y, w, d, z = 0, x = 0] = rows[rows.length - 1]
  out.push([y, w, d, z, x, v])
  return out
}

export class Garment extends Part {
  constructor(
    private style: number,
    private detail: number,
    private side = 1
  ) {
    super()
  }

  // Stitch the flap to the curved front of the pocket and curl its lower
  // edge out over the snap. Keep all thread and hardware in the coat mesh.
  pocket(c: number, s: number) {
    const base = new Color(c),
      shade = new Color()
    const surface = (t: number, v: number): [number, number, number] => [
      s * (0.117 + 0.047 * t),
      0.373 + 0.012 * Math.abs(t) + v * (0.038 - 0.009 * Math.abs(t)),
      0.146 - 0.013 * t - 0.006 * t * t + 0.006 * Math.sin(Math.PI * (v + 0.14)) - 0.004 * v,
    ]
    this.strip(7, 16, (u, v) => {
      const [x, y, z] = surface(s * (2 * u - 1), v)
      const turn = Math.min(u, 1 - u, v, 1 - v)
      shade.copy(base).multiplyScalar(0.76 + 0.44 * Math.min(1, turn * 10))
      return [x, y, z, shade, 0.3 + x * 1.6, 0.22 + y * 1.6]
    })
    const stitches = this.detail > 0.6 ? 13 : 7
    for (let j = 0; j < stitches; j++) {
      const t = -0.96 + (1.92 * j) / stitches
      this.cord(0xb4a688, 0.00125, [surface(t, 0.14), surface(t + 1.31 / stitches, 0.14)], 0.85, 4)
    }
    this.oval(0x282426, s * 0.117, 0.386, 0.151, 0.009, 0.009, 0.003)
    this.oval(0xbba476, s * 0.117, 0.386, 0.154, 0.006, 0.006, 0.002)
  }

  panel(kind: Panel, c: number, rows: Ring[], ripple: number, n = 20) {
    if (!this.detail) return this.loft(c, rows, ripple, n)
    const scale = this.detail
    const rings = sections(rows, (kind === 'shirt' ? 0.009 : 0.0075) / scale)
    const cols = Math.round((around[kind] * scale) / 2) * 2
    const phase = this.style * 1.71 + this.side * 0.73
    const base = new Color(c),
      shade = new Color()
    const span = Math.max(...rows.map(([, w, d]) => (w + d) * 0.5)) * Math.PI * 2 * 1.62
    this.surface(
      rings.length - 1,
      cols,
      (u, v) => {
        const [y, w, d, z, x, uv] = rings[Math.round(v * (rings.length - 1))]
        const a = (u - 0.5) * 2 * Math.PI
        const sn = Math.sin(a),
          cs = Math.cos(a),
          outside = this.side * sn
        const sweep = Math.sin(a * 2 + phase)
        const taper = Math.min(1, Math.min(w, d) / 0.035)
        const grain = 0.39 * Math.sin(a * 5 + phase + 13 * y) + 0.19 * Math.cos(a * 9 - 19 * y + phase)
        let relief = 0,
          seam = 0,
          wear = 0
        switch (kind) {
          case 'coat': {
            // Pull from the underarm to the placket. Pinch the fabric above
            // the waistband, leaving room for the appliqued chest pockets.
            const flank = sn * sn
            const pinch = y + 0.037 * sn + 0.018 * sweep
            relief =
              0.009 * fold(pinch - 0.085, 0.018) +
              0.006 * fold(y - 0.143 - 0.048 * sweep, 0.014) +
              0.005 * fold(y - 0.221 + 0.077 * sn - 0.019 * cs, 0.016) * (0.42 + 0.58 * flank) +
              flank * (0.008 * fold(y - 0.328 + 0.09 * cs, 0.018) + 0.004 * fold(y - 0.402 - 0.073 * cs)) +
              0.0035 * bell(y - 0.255, 0.21) * Math.sin(10 * a + 6 * y + phase)
            seam = bell(cs + 0.085 + 0.09 * y, 0.066) + 0.9 * bell(y - 0.012, 0.006)
            wear = 0.16 * flank * bell(y - 0.41, 0.067) + 0.18 * bell(y - 0.022, 0.013)
            break
          }
          case 'shoulders':
            relief = 0.004 * fold(y - 0.486 + 0.032 * sn, 0.013) + 0.003 * sn * sn * Math.sin(7 * a + 36 * y)
            seam = bell(y - 0.485 - 0.017 * cs, 0.007)
            break
          case 'shirt':
            relief =
              0.0045 * fold(y - 0.108 + 0.026 * sn, 0.014) +
              0.004 * fold(y - 0.165 - 0.022 * sn) +
              0.0026 * fold(y - 0.252 + 0.032 * sn, 0.019) +
              0.0016 * Math.sin(6 * a + 8 * y)
            break
          case 'quilt':
            relief = 0.0028 * Math.sin(12 * a + phase + 20 * y) * Math.sin(v * Math.PI)
            seam = bell(v - 0.17, 0.12)
            break
          case 'sleeve':
            relief =
              0.0068 * fold(y + 0.201 - 0.043 * cs + 0.008 * sweep) +
              0.005 * fold(y + 0.246 + 0.021 * cs - 0.018 * outside) +
              0.0053 * fold(y + 0.131 + 0.036 * sweep, 0.014) +
              0.003 * fold(y + 0.049 - 0.027 * outside, 0.016)
            seam = bell(cs + 0.22, 0.108) * Math.max(0, outside) + bell(y + 0.035 - 0.017 * sn, 0.006)
            wear = 0.22 * bell(y + 0.286, 0.044) + 0.11 * bell(y - 0.013, 0.046)
            break
          case 'skin':
            // A bare forearm narrows at the wrist. The two tendons follow
            // the dorsal side, and the flexor mass lies inside the elbow.
            relief =
              0.0032 * bell(y + 0.097, 0.06) * outside +
              0.0021 *
                bell(y + 0.197, 0.066) *
                (bell(sn + 0.29 + (0.15 + y) * 3, 0.18) + bell(sn - 0.23, 0.17)) -
              0.0016 * bell(y + 0.25, 0.007)
            break
          case 'forearm':
            relief =
              0.006 * fold(y + 0.058 - 0.023 * cs + 0.01 * sweep) +
              0.0045 * fold(y + 0.118 + 0.037 * outside, 0.014) +
              0.005 * fold(y + 0.195 - 0.02 * sweep) +
              0.003 * fold(y + 0.223 + 0.015 * cs, 0.009)
            seam = bell(cs + 0.2, 0.12) * Math.max(0, outside)
            wear = 0.16 * bell(y + 0.028, 0.035)
            break
          case 'thigh':
            relief =
              0.0075 * fold(y + 0.132 - 0.052 * outside, 0.016) +
              0.005 * fold(y + 0.183 + 0.05 * sweep, 0.015) +
              0.006 * fold(y + 0.335 + 0.036 * cs + 0.021 * sweep, 0.017) +
              0.005 * fold(y + 0.383 - 0.029 * cs, 0.012)
            seam = bell(cs - 0.28, 0.105) * Math.max(0, outside)
            wear = 0.19 * bell(y + 0.413, 0.074) * Math.max(0, cs)
            break
          case 'calf':
            relief =
              0.006 * fold(y + 0.066 - 0.03 * outside + 0.018 * cs) +
              0.004 * fold(y + 0.116 + 0.039 * outside) +
              0.006 * fold(y + 0.259 + 0.022 * sweep) +
              0.005 * fold(y + 0.291 - 0.021 * sn, 0.011) +
              0.003 * bell(y + 0.022, 0.052) * cs
            seam = bell(cs - 0.16, 0.12) * Math.max(0, outside)
            wear = 0.19 * bell(y + 0.035, 0.046) * Math.max(0, cs)
            break
          case 'armour': {
            const edging = Math.min(v, 1 - v)
            seam = bell(edging - 0.16, 0.035)
            relief = 0.0025 * bell(edging - 0.12, 0.052) + 0.0016 * Math.cos(12 * a) * Math.sin(v * Math.PI)
            wear = 0.27 * bell(edging - 0.11, 0.08)
            break
          }
          case 'boot':
            relief = 0.0028 * fold(y + 0.352 - 0.017 * cs, 0.008)
            seam = bell(y + 0.42 + 0.008 * cs, 0.0045)
            wear = 0.24 * bell(y + 0.411, 0.028) * Math.max(0, cs)
        }
        const lift = taper * (relief + 0.002 * seam + ripple * grain)
        const valley = Math.min(0, relief) * 38
        shade.copy(base).multiplyScalar(1 + valley + 0.074 * grain - 0.17 * seam + wear)
        return [x + (w + lift) * sn, y, z + (d + lift) * cs, shade, 0.45 + (u - 0.5) * span, uv]
      },
      0,
      span
    )
    return this
  }
}
