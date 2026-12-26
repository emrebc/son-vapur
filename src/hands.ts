import * as T from 'three'
import { Assembly } from './gunModels'
import { createSeededRandom } from './random'

type Joint = [number, number, number, number, number?]
// Smooth bent fingers and tapered, folded fabric. Vary the section along
// the curve to fit knuckles, palm and wrist instead of scaling a rigid prop.
function sweep(points: Joint[], seam?: T.Vector3[]) {
  const maxRadius = Math.max(...points.map((p) => p[3]))
  const segments = maxRadius > 15 ? 24 : maxRadius > 4 ? 18 : 8
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const steps = (points.length - 1) * (maxRadius > 4 ? 5 : 3)
  const length = curve.getLength()
  const circumference = (2 * Math.PI * points.reduce((sum, p) => sum + p[3], 0)) / points.length
  const geometry = new T.TubeGeometry(curve, steps, 1, segments, false)
  const verts = geometry.getAttribute('position')
  const axis = new T.Vector3(),
    v = new T.Vector3()
  const uv = geometry.getAttribute('uv')
  // Round the transitions between joints. Limit the derivatives near the tips.
  function section(i: number, t: number, dim: 3 | 4) {
    const at = (j: number) => {
      const p = points[T.MathUtils.clamp(j, 0, points.length - 1)]
      return p[dim] ?? p[3]
    }
    const y0 = at(i - 1),
      y1 = at(i),
      y2 = at(i + 1),
      y3 = at(i + 2)
    return Math.max(
      0.1,
      y1 + 0.5 * t * (y2 - y0 + t * (2 * y0 - 5 * y1 + 4 * y2 - y3 + t * (3 * (y1 - y2) + y3 - y0)))
    )
  }
  for (let i = 0; i <= steps; i++) {
    const center = curve.getPointAt(i / steps)
    const parameter = curve.getUtoTmapping(i / steps, 0) * (points.length - 1)
    const a = Math.min(points.length - 2, Math.floor(parameter)),
      t = parameter - a
    const r = section(a, t, 3),
      h = section(a, t, 4)
    const tangent = curve.getTangentAt(i / steps)
    axis.set(0, 1, 0).addScaledVector(tangent, -tangent.y).normalize()
    if (seam) {
      const out = new T.Vector3(-0.92, 0.41, 0.52)
      out.addScaledVector(tangent, -tangent.dot(out)).normalize()
      const rise = out.dot(axis)
      seam.push(
        out
          .multiplyScalar(r + 0.12)
          .addScaledVector(axis, rise * (h - r))
          .add(center)
      )
    }
    for (let j = 0; j <= segments; j++) {
      const k = i * (segments + 1) + j
      v.fromBufferAttribute(verts, k).sub(center)
      const y = v.dot(axis)
      v.multiplyScalar(r)
        .addScaledVector(axis, y * (h - r))
        .add(center)
      verts.setXYZ(k, v.x, v.y, v.z)
      uv.setXY(k, ((i / steps) * length) / 68, ((j / segments) * circumference) / 68)
    }
  }
  geometry.computeVertexNormals()
  // TubeGeometry uses two UV vertices on the same edge. Share their normal.
  const n = geometry.getAttribute('normal'),
    last = new T.Vector3()
  for (let i = 0; i <= steps; i++) {
    const a = i * (segments + 1),
      b = a + segments
    v.fromBufferAttribute(n, a).add(last.fromBufferAttribute(n, b)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(b, v.x, v.y, v.z)
  }
  return geometry
}
function weave() {
  const size = 256,
    pixels = new Uint8Array(size * size * 4),
    rng = createSeededRandom(348)
  // Alternating pairs of cotton warp and weft. Worn folds, fine dust and
  // irregular dark stains break up the pattern at arm's length.
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = (x + y * size) * 4
      const warp = Math.sin((x * Math.PI) / 2),
        weft = Math.sin((y * Math.PI) / 2)
      const twill = Math.sin(((x + y) * Math.PI) / 8)
      const n = T.MathUtils.clamp(
        165 + 62 * rng() + 27 * twill + 21 * (warp + weft) + 31 * warp * weft,
        52,
        255
      )
      pixels.fill(n, k, k + 3)
      pixels[k + 3] = 255
    }
  for (let i = 0; i < 850; i++) {
    const x = Math.floor(rng() * size),
      y = Math.floor(rng() * size),
      r = 1 + rng() ** 4 * 26
    const tint = rng() < 0.72 ? 0.67 : 1.4
    for (let yy = Math.floor(-r); yy < r; yy++)
      for (let xx = Math.floor(-r); xx < r; xx++) {
        const d = (xx ** 2 + yy ** 2) / r ** 2
        if (d > 1) continue
        const k = 4 * (((x + xx + size) % size) + ((y + yy + size) % size) * size)
        const shade = (1 - d) ** 2 * (0.52 + rng() * 0.48)
        for (let j = 0; j < 3; j++)
          pixels[k + j] = Math.min(255, pixels[k + j] * (1 + (tint - 1) * shade * (1 - j * 0.095)))
      }
  }
  const t = new T.DataTexture(pixels, size, size)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipMapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

// Bake contact shadows around the finger joints, palm and strap in model
// space so the hand can animate freely with no per-frame shadow passes.
const shadeCache = new Map<string, Float32Array>()
function contactShadows(group: T.Group, anchors: Joint[], rifle: boolean) {
  for (const part of group.children) {
    if (!(part instanceof T.Mesh)) continue
    const { position: p, normal: n, color: c } = part.geometry.attributes
    if (!c) continue
    // Four fixed poses. Keep only their CPU vertex colours across retries.
    const key = group.name + Number(rifle) + '/' + group.children.indexOf(part)
    const saved = shadeCache.get(key)
    if (saved) {
      c.array.set(saved)
      continue
    }
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const nx = n.getX(i),
        ny = n.getY(i),
        nz = n.getZ(i)
      let shade = 0
      for (let j = 0; j < anchors.length; j++) {
        const a = anchors[j],
          dx = a[0] - x,
          dy = a[1] - y,
          dz = a[2] - z,
          r = a[3]
        const dot = dx * nx + dy * ny + dz * nz
        if (dot <= 0) continue
        const d = dx * dx + dy * dy + dz * dz + 1
        if (d > r * r * 8) continue
        shade = Math.max(shade, (Math.min(1, (r * r) / d) * dot) / Math.sqrt(d))
      }
      const k = 1 - shade * 0.76
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k)
    }
    shadeCache.set(key, c.array.slice())
  }
}
export function hands(parent: T.Group, rifle: boolean) {
  const map = weave()
  function material(color: number, roughness = 0.76) {
    return new T.MeshStandardMaterial({ color, roughness, map, bumpMap: map, bumpScale: 0.00038 })
  }
  const glove = material(0x49463f),
    patch = material(0x242323, 0.72),
    shell = material(0x121413, 0.43)
  const sleeve = material(0x3b433a),
    stitch = material(0x7a6a51),
    metal = material(0x72716a, 0.33)
  const textile = material(0xffffff, 0.87),
    trim = material(0xffffff, 0.54)
  textile.bumpScale = 0.00065
  trim.bumpScale = 0.00015
  trim.metalness = 0.38
  textile.vertexColors = trim.vertexColors = true
  const luminous = new T.MeshBasicMaterial({ color: 0x84bca3 })
  function build(s: number) {
    const b = new Assembly(),
      front = s < 0 && rifle,
      gripY = rifle ? -31 : 0
    const x = front ? -45 : s * 32,
      y = front ? -8 : gripY - (s === 1 ? 69 : 78),
      z = front ? -265 : s === 1 ? 14 : -1
    const anchors: Joint[] = []
    function tube(m: T.Material, ...p: Joint[]) {
      b.put(m, sweep(p), 0, 0, 0)
      for (const a of p) if (a[3] >= 8) anchors.push(a)
    }
    // Wrap rubber ribs around the curving thumb pads. Each strip follows a
    // cross-section of the underlying glove, even at the thumb's bend.
    function ribbed(direction: T.Vector3, ...p: Joint[]) {
      tube(patch, ...p)
      const curve = new T.CatmullRomCurve3(p.map(([x, y, z]) => new T.Vector3(x, y, z)))
      for (let i = 0; i < 6; i++) {
        const t = 0.2 + 0.106 * i
        const center = curve.getPointAt(t),
          tangent = curve.getTangentAt(t)
        const along = curve.getUtoTmapping(t, 0) * (p.length - 1)
        const k = Math.floor(along)
        const radius = T.MathUtils.lerp(p[k][3], p[k + 1][3], along - k)
        const facing = direction.clone().addScaledVector(tangent, -tangent.dot(direction)).normalize()
        const strip: Joint[] = []
        for (let j = -3; j <= 3; j++) {
          const d = facing.clone().applyAxisAngle(tangent, 0.23 * j)
          const v = center.clone().addScaledVector(d, radius - 0.45)
          strip.push([v.x, v.y, v.z, Math.abs(j) === 3 ? 0.25 : 1.84])
        }
        tube(shell, ...strip)
      }
    }
    // Lay a waxed thread along the actual curved surface of each panel.
    function hem(m: T.Material, ...p: Joint[]) {
      const path: T.Vector3[] = []
      b.put(m, sweep(p, path), 0, 0, 0)
      for (const a of p) if (a[3] >= 8) anchors.push(a)
      // Stop the seam at the wrist before it crosses under the watch bezel.
      if (s < 0 && p[0][2] === z - 30) path.splice(Math.floor(path.length * 0.62))
      const line = new T.CatmullRomCurve3(path)
      const count = Math.floor(line.getLength() / 3.25)
      b.put(shell, new T.TubeGeometry(line, count * 2, 0.36, 6, false), 0, 0, 0)
      for (let i = 1; i < count - 1; i++) {
        const a = line.getPointAt(i / count),
          bEnd = line.getPointAt((i + 0.67) / count)
        b.put(stitch, new T.TubeGeometry(new T.LineCurve3(a, bEnd), 1, 0.425, 6, false), 0, 0, 0)
      }
    }
    const wristX = x + s * 17,
      wristY = y - 17,
      wristZ = z + 57
    // Palm and the outer reinforcement running into the wrist.
    hem(
      glove,
      [x, y, z - 30, 7, 22],
      [x, y, z, 20, 37],
      [x, y - 6, z + 23, 26, 39],
      [wristX, wristY, wristZ, 31, 30],
      [wristX, wristY - 8, wristZ + 27, 27]
    )
    tube(patch, [x, y + 22, z - 25, 8], [x, y + 24, z + 6, 12], [wristX, wristY + 19, wristZ, 11])
    for (let j = 0; j < 4; j++) {
      const py = y + 27 - j * 17
      if (s > 0 && j === 0) {
        tube(
          glove,
          [x, py, z, 10],
          [22, gripY - 36, -31, 9.5],
          [9, gripY - 34, -47, 9],
          [0, gripY - 34, -46, 7],
          [-5, gripY - 34, -44, 1]
        )
      } else if (front) {
        const pz = z - 28 + j * 18
        tube(
          glove,
          [-37, -7, pz, 10],
          [-30, -29, pz, 10],
          [13, -41, pz, 10],
          [38, -14, pz, 9],
          [36, -4, pz, 2]
        )
        tube(patch, [36, -13, pz, 6], [38, -22, pz, 9], [34, -28, pz, 3])
      } else {
        const bend = (s > 0 ? -35 : -48) + j * 4
        tube(
          glove,
          [x, py, z, 10],
          [x, py, bend + 6, 10],
          [s * 7, py, bend, 9],
          [-s * 16, py, bend + 7, 9],
          [-s * 24, py, bend + 16, 4]
        )
        tube(patch, [x, py + 2, z + 13, 6], [x + s * 8, py, z, 8], [x + s * 6, py, bend + 10, 6])
      }
      if (!front) b.box(shell, x + s * 17, py, z + 5, 9, 14, 21, 4, -0.12)
    }
    if (s < 0) {
      const tx = front ? -32 : -24,
        ty = front ? 20 : y + 43
      hem(
        glove,
        [x, y + 6, z + 39, 17],
        [x - 6, ty - 14, z + 9, 15],
        [x - 2, ty - 4, z - 13, 11, 14],
        [tx, ty, z - 26, 11, 12],
        [tx, ty + 3, z - 40, 9],
        [tx, ty + 5, z - 53, 10],
        [tx, ty + 4, z - 59, 7],
        [tx, ty + 3, z - 63, 1]
      )
      tube(patch, [tx - 7, ty + 6, z - 30, 6], [tx - 5, ty + 11, z - 44, 5], [tx - 6, ty + 8, z - 55, 1])
      tube(
        patch,
        [x - 7, ty + 7, z - 14, 0.62],
        [tx - 9, ty + 10, z - 28, 0.6],
        [tx - 6, ty + 12, z - 52, 0.58]
      )
      tube(
        patch,
        [x - 5, ty + 6, z - 16, 3],
        [x - 11, ty - 2, z + 3, 9],
        [x - 15, ty - 21, z + 23, 7],
        [x - 24, ty - 34, z + 39, 5]
      )
      ribbed(
        new T.Vector3(-1, 0.12, 0.55),
        [x - 8, ty - 14, z - 16, 8],
        [x - 14, ty - 19, z + 3, 12],
        [x - 17, ty - 35, z + 37, 10]
      )
    } else {
      // Thenar web curves up into the beavertail, with the thumb projecting
      // forward on the far side of the frame rather than spanning the back.
      tube(
        glove,
        [37, y - 4, 46, 24],
        [19, y + 4, 42, 24, 33],
        [3, y + 9, 35, 18, 29],
        [-12, y + 15, 29, 18, 24],
        [-17, y + 17, 19, 12]
      )
      hem(
        glove,
        [26, y + 8, 38, 21],
        [15, y + 21, 44, 20],
        [0, y + 31, 40, 15],
        [-14, y + 33, 30, 13],
        [-20, y + 35, 10, 11],
        [-18, y + 32, -15, 6],
        [-18, y + 32, -18, 1]
      )
      ribbed(
        new T.Vector3(-0.25, 0.2, 1),
        [29, y + 5, 61, 8],
        [13, y + 18, 56, 14],
        [4, y + 30, 49, 12],
        [-4, y + 35, 43, 10],
        [-18, y + 34, 23, 3.2]
      )
      tube(patch, [23, y - 9, 43, 13], [15, y - 6, 60, 10], [1, y - 5, 55, 9], [-14, y + 6, 45, 4])
      for (let j = 0; j < 4; j++) b.box(patch, 4 + j * 5, y + 3, 61 + j * 1.6, 4, 18, 3, 1, 0.25, 0.35, -0.31)
    }
    // Layered cuff, watch and sleeve folds.
    const rx = wristX,
      ry = wristY,
      rz = wristZ
    tube(patch, [rx, ry, rz - 5, 31], [rx + s * 3, ry - 2, rz, 34], [rx + s * 7, ry - 7, rz + 24, 35])
    tube(
      shell,
      [rx, ry - 1, rz - 2, 30],
      [rx + s * 2, ry - 2, rz + 1, 35],
      [rx + s * 4, ry - 4, rz + 14, 36],
      [rx + s * 5, ry - 6, rz + 17, 32]
    )
    if (s < 0) {
      b.box(patch, rx, ry + 20, rz + 13, 45, 19, 30, 4)
      b.cyl(metal, rx - 22, ry + 31, rz + 13, 3, 5, 'x', 16)
      b.cyl(shell, rx, ry + 31, rz + 13, 22, 11, 'y', 32)
      b.cyl(metal, rx, ry + 36, rz + 13, 21, 4, 'y', 48)
      b.cyl(shell, rx, ry + 38, rz + 13, 18, 2, 'y', 48)
      b.put(metal, new T.TorusGeometry(19.5, 1.6, 8, 48).rotateX(Math.PI / 2), rx, ry + 39.6, rz + 13)
      b.put(shell, new T.TorusGeometry(17.4, 0.8, 8, 48).rotateX(Math.PI / 2), rx, ry + 39.3, rz + 13)
      // Recessed minute track and knurled crown.
      b.put(metal, new T.TorusGeometry(16.75, 0.24, 6, 48).rotateX(Math.PI / 2), rx, ry + 39.54, rz + 13)
      for (let i = 0; i < 4; i++)
        b.cyl(i % 2 ? metal : shell, rx - 21.5 - i, ry + 31, rz + 13, 3.15, 0.52, 'x', 20)
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI) / 24,
          dx = Math.sin(a),
          dz = Math.cos(a)
        const bright = i % 4 === 0
        b.box(
          bright ? luminous : metal,
          rx + dx * 14.5,
          ry + 39.1,
          rz + 13 + dz * 14.5,
          bright ? 0.85 : 0.48,
          0.5,
          bright ? 2.4 : 1.5,
          0,
          0,
          a
        )
        if (i % 2 === 0) b.box(shell, rx + dx * 20.6, ry + 39.6, rz + 13 + dz * 20.6, 1.1, 3, 1.7, 0, 0, a)
      }
      b.cyl(metal, rx, ry + 39.4, rz + 13, 1.5, 1.2, 'y', 12)
      b.box(luminous, rx - 4, ry + 39.5, rz + 8, 0.85, 0.6, 14, 0, 0, 0.64)
      b.box(luminous, rx + 4, ry + 39.5, rz + 11, 1.4, 0.6, 10, 0, 0, -1.18)
      b.box(stitch, rx - 2.5, ry + 39.5, rz + 19, 0.45, 0.6, 14, 0, 0, -0.4)
    }
    const end = front ? 455 : 222
    tube(
      shell,
      [rx + s * 6, ry - 8, rz + 16, 32],
      [rx + s * 9, ry - 11, rz + 24, 40],
      [rx + s * 16, ry - 17, rz + 38, 43],
      [rx + s * 18, ry - 19, rz + 41, 36]
    )
    tube(
      patch,
      [rx + s * 9, ry - 11, rz + 24, 38],
      [rx + s * 13, ry - 12, rz + 27, 42],
      [rx + s * 14, ry - 14, rz + 34, 43],
      [rx + s * 15, ry - 15, rz + 38, 39]
    )
    b.box(patch, rx + s * 8, ry + 25, rz + 31, 45, 9, 24, 3, 0.4)
    for (let i = 0; i < 6; i++)
      b.box(shell, rx + s * 9, ry + 32 - i * 1.2, rz + 20 + i * 4, 23, 6, 2, 0.9, 0.3)
    tube(
      sleeve,
      [rx + s * 6, ry - 6, rz + 19, 33],
      [rx + s * 13, ry - 13, rz + 31, 44],
      [rx + s * 17, ry - 16, rz + 40, 40],
      [rx + s * 22, ry - 21, rz + 51, 47],
      [rx + s * 27, ry - 25, rz + 64, 43],
      [rx + s * 35, ry - 28, rz + 76, 47],
      [rx + s * 46, ry - 40, rz + 96, 45],
      [rx + s * 59, ry - 47, rz + 121, 50],
      [rx + s * 67, ry - 56, rz + 143, 54],
      [rx + s * 78, ry - 66, rz + 158, 49],
      [rx + s * 85, ry - 72, rz + 178, 56],
      [rx + s * 129, -232, rz + end, 61]
    )
    // Contrast curved reinforcement panel with a raised seam along the jacket.
    hem(
      patch,
      [rx + s * 26, ry + 17, rz + 42, 2],
      [rx + s * 28, ry + 17, rz + 76, 23, 8],
      [rx + s * 46, ry + 8, rz + 113, 25, 8],
      [rx + s * 59, ry - 5, rz + 143, 19, 5],
      [rx + s * 80, ry - 25, rz + 172, 2]
    )
    if (front) {
      // Two shallow bands of stitching on the reinforced forearm.
      for (const cut of [0, 7]) {
        const chevron: Joint[] = []
        for (let j = -5; j <= 5; j++) {
          const dz = 89 + cut + Math.abs(j) * 1.4
          const u = (dz - 76) / 37
          const bend = 2.35 * j
          chevron.push([
            rx - 28 - 18 * u + bend,
            ry + 25.65 - 9 * u + (5 - Math.abs(j)) * 0.11 - bend * bend * 0.006,
            rz + dz + bend * 0.49,
            Math.abs(j) === 5 ? 0.2 : 1.15,
          ])
        }
        tube(stitch, ...chevron)
      }
    }
    b.tintGroup([glove, patch, sleeve, stitch], textile)
    b.tintGroup([shell, metal], trim)
    const result = b.bake(parent, s > 0 ? 'triggerHand' : 'supportHand')
    contactShadows(result, anchors, rifle)
    return result
  }
  return { right: build(1), left: build(-1) }
}
