import * as T from 'three'
import { bodies, strikeAxes, strikeMs } from './rigSamples'

// The baked gait repeats its first sample at the end of the clip. Share the
// tangent across the seam and flatten it at each reversal. This keeps the
// motion inside the authored range even across uneven shoulder swings.
export function loopTrack(keys: readonly number[]) {
  const n = keys.length - 1
  const slope = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) {
    const left = keys[i] - keys[i ? i - 1 : n - 1]
    const right = keys[i + 1] - keys[i]
    slope[i] = left * right > 0 ? (2 * left * right) / (left + right) : 0
  }
  slope[n] = slope[0]
  return (phase: number) => {
    const cursor = (phase - Math.floor(phase)) * n
    const i = Math.min(n - 1, Math.floor(cursor))
    const t = cursor - i
    const delta = keys[i + 1] - keys[i]
    const a = slope[i] + slope[i + 1] - 2 * delta
    const b = delta - a - slope[i]
    return (keys[i] + t * (slope[i] + t * (b + t * a))) * 0.001
  }
}

// Match the fitted skeleton to the game's boot and neck landmarks. Root
// scale and hit volumes stay in gameplay metres. Scale only the clothing
// mesh of each rigid segment, never the local frame of its children.
export function buildFor(role: number) {
  const b = bodies[role],
    base = bodies[0]
  const leg = b.thigh + b.shin,
    arm = b.upper + b.lower
  const limbRatio = arm / leg / ((base.upper + base.lower) / (base.thigh + base.shin))
  const thigh = (0.791 * b.thigh) / leg
  const sleeve = 0.582 * limbRatio
  return {
    thigh,
    shin: 0.791 - thigh,
    upper: (sleeve * b.upper) / arm,
    lower: (sleeve * b.lower) / arm,
    width: 1 + 0.76 * (b.shoulder / base.shoulder - 1),
    hip: (0.095 * b.hip) / base.hip,
    girth: [0.97, 0.9, 1.16, 0.88, 1.12][role],
  }
}
export function segment(part: T.Mesh, stretch: number, girth: number) {
  const pivot = new T.Group()
  part.scale.set(girth, stretch, girth)
  pivot.add(part)
  return pivot
}

const upper = new T.Vector3(),
  lower = new T.Vector3(),
  old = new T.Vector3(),
  q = new T.Quaternion(),
  inv = new T.Quaternion()
const up = new T.Vector3(0, -1, 0)
function steer(joint: T.Object3D, direction: T.Vector3, w: number) {
  old.copy(up).applyQuaternion(joint.quaternion)
  q.setFromUnitVectors(old, direction).multiply(joint.quaternion)
  joint.quaternion.slerp(q, w)
}
// Local joint axes interpolated between the evaluated GameRig FK poses.
// Mirroring the axes preserves handedness without reflected bone scales.
export function strikePose(
  role: number,
  side: number,
  ms: number,
  pelvis: T.Object3D,
  spine: T.Object3D,
  shoulder: T.Object3D,
  elbow: T.Object3D,
  blend: number
) {
  if (ms <= strikeMs[0] || ms >= strikeMs.at(-1)! || blend <= 0) return
  const clip = strikeAxes[role === 1 ? 1 : role === 2 || role === 4 ? 2 : 0]
  let i = 0
  while (ms > strikeMs[i + 1]) i++
  const a = clip[i],
    b = clip[i + 1],
    t = (ms - strikeMs[i]) / (strikeMs[i + 1] - strikeMs[i])
  const weight = blend * T.MathUtils.smoothstep(ms, -360, -193) * (1 - T.MathUtils.smoothstep(ms, 176, 550))
  inv.copy(pelvis.quaternion).multiply(spine.quaternion).invert()
  function axis(v: T.Vector3, k: number) {
    const mix = (n: number) => a[k + n] + t * (b[k + n] - a[k + n])
    return v
      .set(side * mix(0), mix(1), mix(2))
      .normalize()
      .applyQuaternion(inv)
  }
  steer(shoulder, axis(upper, 0), weight)
  inv.premultiply(q.copy(shoulder.quaternion).invert())
  steer(elbow, axis(lower, 3), weight)
}
