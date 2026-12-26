import { sculpt } from './faceGeometry'

// Decode once, synchronously. The skin, hit volume and morph targets must
// exist on the very first tick, including on a cold browser load.
const bytes = Uint8Array.from(atob(sculpt), (c) => c.charCodeAt(0))
const data = new DataView(bytes.buffer)
const pitch = 57
let offset = 79 * pitch

function ear() {
  const n = data.getUint16(offset, true),
    triangles = data.getUint16(offset + 2, true)
  offset += 4
  const points = new Float32Array(n * 4),
    indices = new Uint16Array(triangles * 3)
  for (let i = 0; i < points.length; i += 4) {
    for (let j = 0; j < 3; j++, offset += 2) points[i + j] = 0.00001 * data.getInt16(offset, true)
    points[i + 3] = data.getUint8(offset++) / 255
  }
  for (let i = 0; i < indices.length; i++, offset += 2) indices[i] = data.getUint16(offset, true)
  return { points, indices }
}

const near = ear(),
  far = ear()
export const auricle = (distant: boolean) => (distant ? far : near)

// Sample displacement in a frontal projection. The cage is registered to
// the tip. Stretch only its upper half to keep the radix between the eyes.
export function relief(x: number, y: number) {
  const u = x * 1000 + 28,
    v = y * 1000 + 14
  if (u <= 0 || u >= 56 || v <= 0 || v >= 78) return 0
  const a = Math.floor(u),
    b = Math.floor(v),
    s = u - a,
    t = v - b
  const i = a + b * pitch
  return (
    0.0001 *
    ((bytes[i] * (1 - s) + bytes[i + 1] * s) * (1 - t) +
      (bytes[i + pitch] * (1 - s) + bytes[i + pitch + 1] * s) * t)
  )
}
