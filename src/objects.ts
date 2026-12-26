import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSeededRandom } from './random'
import { surface } from './surfaces'

class Pieces {
  private parts: T.BufferGeometry[] = []
  add(c: number, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.01, tilt = 0) {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.max(0, Math.min(r, w * 0.5, h * 0.5, d * 0.5)))
    g.rotateZ(tilt)
    g.translate(x, y, z)
    const n = g.attributes.position.count,
      color = new T.Color(c),
      rgb = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) color.toArray(rgb, i * 3)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    this.parts.push(g)
  }
  build(material: T.MeshStandardMaterial) {
    material.vertexColors = true
    const m = new T.Mesh(mergeGeometries(this.parts), material)
    m.castShadow = m.receiveShadow = true
    return m
  }
}
export function aidCase() {
  const p = new Pieces()
  p.add(0xbf2818, 0, 0.253, 0, 0.704, 0.445, 0.358, 0.06)
  p.add(0x191f20, 0, 0.265, 0, 0.722, 0.027, 0.366)
  p.add(0x393a3b, 0, 0.559, 0, 0.253, 0.038, 0.072, 0.014)
  for (const s of [-1, 1]) {
    p.add(0x171e20, s * 0.113, 0.51, 0, 0.03, 0.088, 0.057)
    p.add(0x252829, s * 0.207, 0.276, 0, 0.051, 0.446, 0.376)
    p.add(0xc0baaf, s * 0.207, 0.309, 0.196, 0.065, 0.102, 0.025)
    p.add(0x222829, s * 0.207, 0.294, 0.216, 0.038, 0.042, 0.008)
    p.add(0x212627, s * 0.22, 0.044, 0, 0.208, 0.081, 0.36)
    p.add(0xeeeada, 0, 0.27, s * 0.184, 0.252, 0.067, 0.015)
    p.add(0xeeeada, 0, 0.27, s * 0.185, 0.067, 0.252, 0.015)
  }
  const m = p.build(new T.MeshStandardMaterial({ roughness: 0.49, metalness: 0.2 }))
  const circle = new T.Mesh(new T.RingGeometry(0.53, 0.547, 60), new T.MeshBasicMaterial({ color: 0x63ecb0 }))
  circle.rotation.x = -Math.PI / 2
  circle.position.y = 0.012
  m.add(circle)
  return m
}

function warning() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')!,
    roll = createSeededRandom(27)
  g.fillStyle = '#212623'
  g.fillRect(0, 0, 512, 128)
  g.fillStyle = '#edac39'
  for (let x = -120; x <= 540; x += 63) {
    g.beginPath()
    g.moveTo(x, 128)
    g.lineTo(x + 102, 0)
    g.lineTo(x + 134, 0)
    g.lineTo(x + 32, 128)
    g.fill()
  }
  for (let i = 0; i < 3800; i++) {
    g.fillStyle = roll() > 0.5 ? '#271f1c9b' : '#aeb5b245'
    g.fillRect(roll() * 512, roll() * 128, roll() * 3, roll() * 5)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return new T.MeshStandardMaterial({ map: tex, roughness: 0.72 })
}
export function barrier(index: number) {
  const root = new T.Group(),
    panels: T.Group[] = []
  const color = [0x83a0a0, 0x8a8682, 0xbaced1, 0x756951, 0x869994][index]
  const paint = surface('metal_plate_02', 2.24, 'iron')
  let stripe: T.MeshStandardMaterial | undefined
  const pier = index === 4,
    grate = index === 3 || index === 0
  const fittings = new T.MeshStandardMaterial({ metalness: 0.63, roughness: 0.4 })
  const edge = new Pieces()
  for (const s of [-1, 1]) {
    edge.add(0x788580, s * 1.371, 1.48, -0.04, 0.226, 2.98, 0.314)
    edge.add(0x444941, s * 1.37, 0.17, 0.01, 0.35, 0.34, 0.46)
    const panel = new T.Group(),
      p = new Pieces()
    if (pier) {
      // Brass railing gates and a sagging chain across the boarding ramp.
      for (const a of [-1, 1]) {
        p.add(0x173144, a * 0.59, 0.589, 0, 0.083, 1.178, 0.083)
        p.add(0xd5a85c, a * 0.59, 1.221, 0, 0.104, 0.079, 0.104)
      }
      p.add(0xc99e58, 0, 1.152, 0, 1.244, 0.065, 0.076)
      for (let j = -4; j <= 4; j++) p.add(0xd9e4d3, j * 0.115, 0.633, 0, 0.024, 0.99, 0.025)
      p.add(0x203147, 0, 0.143, 0, 1.25, 0.125, 0.07)
      for (let j = 0; j < 19; j++) {
        const u = j / 18
        p.add(
          j % 2 ? 0xcdaf77 : 0x655444,
          (u - 0.5) * 1.26,
          0.913 - 0.223 * Math.sin(u * Math.PI),
          0.064,
          0.082,
          0.036,
          0.034,
          0.007,
          0.46 * Math.sin((u - 0.5) * Math.PI)
        )
      }
      const tire = new T.Mesh(
        new T.TorusGeometry(0.257, 0.062, 18, 56),
        new T.MeshStandardMaterial({ color: 0xcc3312, roughness: 0.62 })
      )
      tire.position.set(0, 0.603, 0.126)
      panel.add(tire)
      for (const a of [-1, 1]) {
        p.add(0xffefce, 0.256 * a, 0.603, 0.128, 0.127, 0.095, 0.132)
        p.add(0xffefce, 0, 0.603 + 0.256 * a, 0.128, 0.095, 0.129, 0.132)
      }
    } else if (grate) {
      const dark = index === 3 ? 0x64442b : 0x374e56
      for (let a = -6; a <= 6; a++) {
        p.add(dark, a * 0.1, 1.27, 0, 0.046, 2.47, 0.046)
        for (const y of [0.28, 1.3, 2.04]) {
          p.add(0x9b856c, a * 0.1, y, 0.011, 0.068, 0.11, 0.071)
        }
      }
      for (const y of [0.22, 1.26, 2.08, 2.26]) p.add(dark, 0, y, 0.057, 1.289, 0.077, 0.078)
      p.add(0x251e1b, -s * 0.56, 1.262, 0.128, 0.163, 0.334, 0.077)
      if (index === 3) {
        const wheel = new T.Mesh(
          new T.TorusGeometry(0.278, 0.023, 10, 46),
          new T.MeshStandardMaterial({ color: 0xb14026, metalness: 0.5 })
        )
        wheel.position.set(0, 1.239, 0.182)
        panel.add(wheel)
        for (let j = 0; j < 3; j++)
          p.add(0x9d402b, 0, 1.239, 0.181, 0.56, 0.027, 0.033, 0.006, (j * Math.PI) / 3)
        p.add(0xc28c4c, 0, 1.239, 0.199, 0.092, 0.086, 0.192)
      }
    } else {
      p.add(color, 0, 1.38, 0, 1.29, 2.69, 0.11)
      for (const a of [-1, 1]) {
        p.add(0x232b2d, a * 0.613, 1.345, 0.064, 0.049, 2.64, 0.073)
        p.add(0x8d9592, a * 0.497, 1.32, 0.089, 0.026, 2.44, 0.056)
        for (const y of [0.29, 1.58, 2.36]) p.add(0xc0c2ba, a * 0.5, y, 0.13, 0.129, 0.091, 0.05)
      }
      for (let j = 0; j < 6; j++) p.add(0x45504a, 0, 0.25 + j * 0.071, 0.061, 0.74, 0.035, 0.021)
      p.add(0x1a2120, 0, 1.826, 0.059, 0.816, 0.469, 0.034)
      for (let j = -2; j <= 2; j++) p.add(0x968c76, j * 0.15, 1.826, 0.08, 0.027, 0.49, 0.033)
      p.add(0xdcd0b3, -s * 0.32, 1.26, 0.111, 0.043, 0.294, 0.062)
      const strip = new T.Mesh(new T.PlaneGeometry(1.15, 0.132), (stripe ??= warning()))
      strip.position.set(0, 0.834, 0.107)
      panel.add(strip)
      if (index === 2) {
        p.add(0xf2ede1, 0, 1.21, 0.124, 0.33, 0.098, 0.024)
        p.add(0xf2ede1, 0, 1.21, 0.124, 0.098, 0.33, 0.024)
      }
    }
    panel.add(p.build(grate || pier ? fittings : paint))
    root.add(panel)
    panel.position.x = s * 0.648
    panels.push(panel)
  }
  if (pier) for (const a of [-1, 1]) edge.add(0xc19c5f, 1.375 * a, 2.93, 0, 0.27, 0.11, 0.36)
  edge.add(0x848986, 0, 2.839, 0.004, 2.96, 0.234, 0.31)
  root.add(edge.build(paint))
  return { root, panels }
}
