import * as T from 'three'
import { createSeededRandom } from './random'
import type { Kit } from './props'
import { chapters } from './campaign'
import type { District } from './map'

// One tile per storey rather than per building. The same window rhythm
// continues around corners. Sills and blinds cast their own painted shadows.
function plasterAtlas() {
  const g = document.createElement('canvas').getContext('2d')!
  g.canvas.width = g.canvas.height = 1024
  const random = createSeededRandom(15778)
  const rect = (ink: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = ink
    g.fillRect(x, y, w, h)
  }
  for (let i = 0; i < 32; i++) {
    g.save()
    g.translate((i % 4) * 256, Math.floor(i / 4) * 128)
    g.beginPath()
    g.rect(0, 0, 256, 128)
    g.clip()
    // Reserve the last two tiles for two silhouettes of plane trees and
    // cypresses. Each has clusters of lit leaves on its seaward edge.
    if (i >= 30) {
      const tree = createSeededRandom(4556 + i)
      const narrow = i === 30
      rect('#392e25', 124, 52, 8, 76)
      for (let j = 0; j < 64; j++) {
        const a = Math.PI * 2 * tree()
        const lateral = Math.sin(a) * Math.sqrt(tree())
        const y = narrow ? 17 + 79 * tree() : 51 + Math.cos(a) * 31 * Math.sqrt(tree())
        const x = 128 + lateral * (narrow ? 9 + 0.85 * y : 87)
        const w = narrow ? 5 + 0.2 * y : 19
        if (!narrow && j % 4 === 0) {
          g.strokeStyle = '#392e25'
          g.lineWidth = 3.5
          g.beginPath()
          g.moveTo(128, 103)
          g.lineTo(x, y)
          g.stroke()
        }
        for (let h = 0; h < 78; h++) {
          const u = (tree() - 0.5) * 2,
            v = (tree() - 0.5) * 2
          if (u * u + v * v > 1) continue
          const light = tree() - 0.35 * v - 0.18 * u - 0.003 * y
          rect(
            light > 0.9 ? '#849254' : light > 0.54 ? '#576530' : light > 0.27 ? '#394a26' : '#202f22',
            x + u * w,
            y + v * 12,
            3.5 + 2.5 * tree(),
            2 + tree() * 3
          )
        }
      }
      g.restore()
      continue
    }
    const kind = i % 8
    rect('#e8e1ce', 0, 0, 256, 128)
    if (kind === 3 || kind === 6) for (let y = 0; y < 128; y += 6) rect('#58442f45', 0, y, 256, 1.7)
    if (kind === 7) {
      // Dressed quayside stone, with a tide stain along the waterline.
      for (let y = 0; y < 128; y += 19)
        for (let x = -(y % 2) * 24; x < 256; x += 48)
          rect('rgba(25,32,34,' + (0.26 + 0.29 * random()) + ')', x, y, 47, 18)
      rect('#262e32a0', 0, 77, 256, 51)
    } else {
      const shop = kind === 4 || kind === 5
      const count = [2, 3, 3, 4, 2, 3, 3][kind]
      const spacing = 240 / count,
        base = shop ? 126 : 95
      const ww = spacing * (shop ? 0.78 : kind === 2 ? 0.72 : 0.53)
      for (let l = 0; l < count; l++) {
        const x = 8 + (l + 0.5) * spacing - ww / 2,
          top = shop ? 29 : 21 + random() * 5,
          h = base - top
        const lit = random() < 0.125
        rect('#453b2e68', x + 3, top + 3, ww + 7, h + 9)
        rect(kind === 6 ? '#46392d' : '#faf1d7', x - 4, top - 4, ww + 8, h + 8)
        rect('#201f20', x, top, ww, h)
        rect(
          lit ? '#ffce83' : ['#283543', '#2c3033', '#42505b', '#38434b'][Math.floor(random() * 4)],
          x + 4,
          top + 6,
          ww - 8,
          h - 10
        )
        rect('#12141a73', x, top, ww, h * 0.18)
        if (random() < 0.61) rect(lit ? '#e58538' : '#9c97886b', x + 4, top + 6, ww - 8, random() * h * 0.55)
        for (let side = 0; side < 2; side++) {
          if (random() < 0.52) rect('#e4c58f38', x + 4 + (ww * 0.8 - 8) * side, top + 5, ww * 0.2, h - 10)
          if (kind === 0 || kind === 1)
            rect('#4e5149', x - ww * 0.27 + (ww * 1.27 + 2) * side, top, ww * 0.21, h)
        }
        rect('#a298805c', x + ww * 0.5 - 2, top, 4, h)
        rect('#ad9f85a6', x, top + h * 0.38, ww, 3)
        rect('#fcf6dc', x - 5, base, ww + 10, 4)
        if (kind === 2 || kind === 3) {
          rect('#2c2d31', x - 6, base - 20, ww + 12, 4)
          for (let b = x - 5; b < x + ww + 6; b += 7) rect('#242629', b, base - 19, 2, 22)
        }
      }
      if (i >= 28) {
        const ink = i === 28 ? '#745641' : '#ada289'
        rect(ink, 0, 0, 256, 128)
        for (let b = 0; b < 9; b++) rect('#31271e55', 0, 15 * b, 256, 1)
        const arches = i === 28 ? 4 : 3
        for (let j = 0; j < arches; j++) {
          const step = 256 / arches,
            x = (j + 0.5) * step,
            w = step * 0.38
          g.beginPath()
          g.arc(x, 52, w, Math.PI, Math.PI * 2)
          g.lineTo(x + w, 128)
          g.lineTo(x - w, 128)
          g.closePath()
          g.lineWidth = 7
          g.strokeStyle = '#d8c7a6'
          g.stroke()
          g.fillStyle = j === 1 ? '#201d1b' : '#394446'
          g.fill()
          rect('#26262a', x - w, 54, 2 * w, 6)
          rect('#91796a', x - 2, 52 - w, 4, 128)
          if (j !== 1) rect('#14191d', x - w, 107, w * 2, 21)
        }
      }
      if (shop && i < 28) rect(kind === 4 ? '#833c33' : '#224a46', 9, 7, 238, 18)
      rect('#43372455', 0, 0, 256, 8)
      rect('#fff4de85', 0, 120, 256, 5)
    }
    const shadow = g.createLinearGradient(0, 0, 0, 128)
    shadow.addColorStop(0, '#221e22a6')
    shadow.addColorStop(0.24, '#332d341c')
    shadow.addColorStop(0.71, '#463f4500')
    shadow.addColorStop(1, kind === 5 || kind === 4 ? '#251e2199' : '#352a2a31')
    g.fillStyle = shadow
    g.fillRect(0, 0, 256, 128)
    for (let j = 0; j < 1350; j++)
      rect(j % 2 ? '#ffeac227' : '#362c2121', random() * 256, random() * 128, random() * 3, random() * 6)
    g.restore()
  }
  rect('#ffffff', 2, 2, 15, 15)
  const tex = new T.CanvasTexture(g.canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

type P = [number, number, number]

// Draw each stretch of coast as one indexed mesh. All faces have explicit
// baked sun/ambient colours, including the normally hidden gable ends.
class Quay {
  xyz: number[] = []
  uv: number[] = []
  rgb: number[] = []
  indices: number[] = []
  color = new T.Color()
  quad(a: P, b: P, c: P, d: P, tone: number, tile = -1, light = 1) {
    const at = this.xyz.length / 3
    this.xyz.push(...a, ...b, ...c, ...d)
    const x = (tile % 4) * 256,
      y = Math.floor(tile / 4) * 128
    if (tile < 0) for (let i = 0; i < 4; i++) this.uv.push(9 / 1024, 1 - 9 / 1024)
    else
      this.uv.push(
        (x + 4) / 1024,
        1 - (y + 124) / 1024,
        (x + 252) / 1024,
        1 - (y + 124) / 1024,
        (x + 252) / 1024,
        1 - (y + 4) / 1024,
        (x + 4) / 1024,
        1 - (y + 4) / 1024
      )
    const col = this.color.setHex(tone).multiplyScalar(light)
    for (let i = 0; i < 4; i++) this.rgb.push(col.r, col.g, col.b)
    this.indices.push(at, at + 1, at + 2, at, at + 2, at + 3)
  }
  wall(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    depth: number,
    color: number,
    tile = -1,
    side = tile
  ) {
    const a = x - w / 2,
      b = x + w / 2,
      t = y + h,
      u = z - depth
    this.quad([a, y, z], [b, y, z], [b, t, z], [a, t, z], color, tile)
    this.quad([b, y, z], [b, y, u], [b, t, u], [b, t, z], color, side, 0.58)
    this.quad([a, y, u], [a, y, z], [a, t, z], [a, t, u], color, side, 1.19)
    this.quad([a, t, z], [b, t, z], [b, t, u], [a, t, u], color, -1, 1.25)
  }
  roof(
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number,
    rise: number,
    hip: number,
    color: number
  ) {
    const l = x - width / 2,
      r = x + width / 2,
      f = z + 0.15,
      b = z - depth - 0.15
    const m: P = [l + hip, y + rise, (f + b) / 2],
      n: P = [r - hip, y + rise, (f + b) / 2]
    const a: P = [l, y, f],
      c: P = [r, y, f],
      d: P = [r, y, b],
      e: P = [l, y, b]
    this.quad(a, c, n, m, color, -1, 0.88)
    this.quad(c, d, n, n, color, -1, 0.58)
    this.quad(d, e, m, n, color, -1, 1.11)
    this.quad(e, a, m, m, color, -1, 1.35)
    this.wall(x, y - 0.115, f, width, 0.12, f - b, 0x493938)
  }
  build(k: Kit, mat: T.Material, x: number, z: number, theta: number) {
    const geo = new T.BufferGeometry()
    for (const [key, data, size] of [
      ['position', this.xyz, 3],
      ['color', this.rgb, 3],
      ['uv', this.uv, 2],
    ] as const)
      geo.setAttribute(key, new T.Float32BufferAttribute(data, size))
    geo.setIndex(this.indices)
    const mesh = new T.Mesh(geo, mat)
    mesh.name = 'Haliç kıyı dokusu'
    mesh.position.set(x, 0, z)
    mesh.rotation.y = theta
    k.scene.add(mesh)
  }
}

const ochres = [0xb27e59, 0xd0b991, 0x96877f, 0xa89075, 0xbbccc4, 0xb77d63, 0xd8ccb9, 0x978957, 0x98a6ac]
const tileRoof = [0x7c4134, 0x985842, 0x623e34, 0x503f3a, 0x824e37, 0x585255]

function houses(q: Quay, lo: number, hi: number, seed: number, monument: number) {
  const r = createSeededRandom(seed)
  const pick = (list: number[]) => list[Math.floor(r() * list.length)]
  for (let x = lo; x < hi; x += 5.2) {
    const w = Math.min(5.2, hi - x)
    q.wall(x + w / 2, -1.9, 2.5, w, 2.76, 8, 0x82796b, 7 + 8 * Math.floor(r() * 3))
    q.wall(x + w / 2, 0.86, 2.59, w, 0.21, 8, 0xada293)
    if (r() > 0.25) q.wall(x + 0.64, 1.07, 2.31, 0.235, 0.36, 0.229, 0x293139)
    if (r() > 0.72) q.wall(x + 1, -1, 2.73, 0.265, 2.34, 0.34, 0x36383a)
  }
  const green = createSeededRandom(9132 + seed)
  function tree(x: number, y: number, z: number, h: number, slim: boolean) {
    const w = h * (slim ? 0.24 : 0.43)
    const shade = green() < 0.5 ? 0xc0c5a1 : 0x97ae89
    for (const angle of [-0.51, 0.76]) {
      const a = Math.cos(angle) * w,
        b = Math.sin(angle) * w
      q.quad(
        [x - a, y, z - b],
        [x + a, y, z + b],
        [x + a, y + h, z + b],
        [x - a, y + h, z - b],
        shade,
        slim ? 30 : 31
      )
    }
  }
  for (let x = lo + 3.5; x < hi - 1; x += 7 + green() * 14) {
    if (Math.abs(x - monument) > 4) tree(x, 1.047, 0.78, 3.64 + green() * 3.62, false)
    const u = x + 1.45
    q.wall(u, 1.07, 1.87, 0.079, 2.84, 0.081, 0x252524)
    q.wall(u, 3.8, 1.96, 0.21, 0.326, 0.23, green() < 0.6 ? 0xffdc81 : 0xb9a171)
    q.roof(u, 4.12, 1.94, 0.35, 0.18, 0.196, 0.17, 0x242223)
    if (green() < 0.6) {
      q.wall(x, 1.07, 1.31, 2.06, 0.43, 0.9, 0x665547, 15)
      q.wall(x, 1.5, 1.335, 2.12, 0.107, 0.94, 0xa2927b)
    }
  }
  for (let t = 0; t < 3; t++) {
    let x = lo
    while (x < hi - 1) {
      let w = 4 + r() * 4.6
      if (hi - x < w + 3.5) w = hi - x
      const cx = x + w / 2
      x += w
      const hill = (0.51 + 0.32 * Math.sin(0.093 * cx + seed) + 0.17 * Math.cos(0.23 * cx + seed)) * t
      const base = 1.05 + hill * 4.25
      const front = -0.71 - t * 6.35 - r() * 0.98
      const depth = 4.36 + r() * 0.98
      const floors = 1 + Math.floor(r() * 2.52 + t * 0.64)
      const floorHeight = 2.13 + 0.34 * r()
      const tile = w < 5 ? 0 : 1 + Math.floor(r() * 3)
      const body = !t && green() < 0.16 ? 0xa04836 : pick(ochres)
      if (t && green() < 0.23) {
        q.wall(cx, -1.62, front, w, base + 2.31, depth, 0x62574a, 15)
        for (const u of [-0.3, 0.13, 0.31])
          tree(cx + w * u, base + 0.65, front - 1 - green() * 2, 5.64 + green() * 5.92, true)
        continue
      }
      if (t === 0 && (Math.abs(cx - monument) < 8.3 || Math.abs(cx - monument * 0.53 - 16) < 3)) {
        if (Math.abs(cx - monument) > 5) tree(cx, 1.68, -0.8, 6.94 + green() * 2, true)
        // A gap for the courtyard or a stair descending to the quay.
        for (let j = 0; j < 5; j++)
          q.wall(cx, 1.055 + j * 0.184, 1.64 - j * 0.329, w - 0.05, 0.189, 4.48, 0x9d9484)
        continue
      }
      if (t > 0) q.wall(cx, -1.62, front, w, base + 1.62, depth, 0x665b4b, 15)
      const bay = !t && floors > 1 && r() < 0.52
      for (let f = 0; f < floors; f++) {
        const ground = t === 0 && f === 0
        const index = ground ? 4 + Math.floor(r() * 2) : tile
        const arcade = ground && green() < 0.37
        const y = base + f * floorHeight
        q.wall(
          cx,
          y,
          front,
          w - 0.064,
          floorHeight,
          depth,
          body,
          arcade ? 28 + Math.floor(r() * 2) : index + 8 * Math.floor(r() * (ground ? 3 : 4)),
          6 + 8 * Math.floor(r() * 3)
        )
        if (!ground && !bay && t < 2 && green() < 0.34) {
          const width = w * 0.85,
            edge = front + 0.6
          q.wall(cx, y - 0.05, edge, width, 0.18, 0.68, 0x6a594d)
          q.wall(cx, y + 0.84, edge, width, 0.077, 0.06, 0x443a34)
          for (let j = 0; j <= 10; j++)
            q.wall(cx + width * (j * 0.1 - 0.5), y + 0.116, edge, 0.041, 0.77, 0.041, 0x3c3934)
          if (green() > 0.33) q.wall(cx - width * 0.19, y + 0.69, edge + 0.073, 0.81, 0.21, 0.235, 0x94432e)
        }
        if (bay && f === 1) {
          q.wall(cx, y, front + 0.52, w * 0.66, floorHeight, 0.56, body, 2 + 8 * Math.floor(r() * 4), 6)
          q.wall(cx, y - 0.14, front + 0.64, w * 0.72, 0.16, 0.78, 0x655046)
          q.wall(cx, y + floorHeight - 0.085, front + 0.595, w * 0.72, 0.132, 0.67, 0x56413b)
        }
        if (ground && !arcade && r() < 0.59) {
          const apron = pick([0x74302a, 0x2d534c, 0xa0713c])
          q.quad(
            [cx - w * 0.42, y + 1.68, front + 0.88],
            [cx + w * 0.42, y + 1.68, front + 0.88],
            [cx + w * 0.42, y + 2.01, front],
            [cx - w * 0.42, y + 2.01, front],
            apron
          )
          q.wall(cx, y + 1.53, front + 0.88, w * 0.84, 0.16, 0.12, apron)
        }
      }
      const roof = base + floors * floorHeight
      if (r() < 0.81) {
        const rise = 0.61 + r() * 0.94
        q.roof(cx, roof, front, w + 0.1, depth, rise, r() < 0.4 ? 0.09 : w * 0.21, pick(tileRoof))
        if (r() < 0.71) q.wall(cx - 0.206 * w, roof, front - depth * 0.42, 0.464, rise + 0.67, 0.52, 0x816854)
        if (!t && rise > 1.1) q.wall(cx, roof, front - 0.47, 1.4, 0.73, 1.66, body, 16)
      } else {
        q.wall(cx, roof, front + 0.1, w + 0.075, 0.21, depth + 0.1, 0x796955)
        q.wall(cx - 0.29 * w, roof + 0.15, front - 1.12, w * 0.285, 0.94, 1.95, 0x8f806f, 6)
      }
    }
  }
}

function landmark(k: Kit, q: Quay, x: number, scale: number) {
  const dome = new T.SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2)
  const tip = new T.ConeGeometry(0.5, 1, 10)
  const stone = 0x9e998a,
    slate = 0x41505b,
    z = -2.07
  const roof = 1.02 + 6.9 * scale
  for (let j = 0; j < 3; j++)
    q.wall(x, 1.02 + j * 2.3 * scale, z, 10.8 * scale, 2.3 * scale, 8.1 * scale, stone, j === 1 ? 28 : 29, 28)
  q.wall(x, roof - 0.11, z + 0.16, 11.1 * scale, 0.31, 8.62 * scale, 0x614e44)
  k.pipe(stone, x, roof + 0.44, z - 3.75 * scale, 7.97 * scale, 0.8)
  k.pipe(0x635955, x, roof + 0.805, z - 3.75 * scale, 8.23 * scale, 0.156)
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12
    k.box(
      k.flat,
      0x443f39,
      x + Math.sin(a) * 3.979 * scale,
      roof + 0.5,
      z - 3.75 * scale + Math.cos(a) * 3.979 * scale,
      0.319 * scale,
      0.441,
      0.19,
      0,
      a
    )
  }
  k.part(dome, k.flat, slate, x, roof + 0.786, z - 3.75 * scale, 4.03 * scale, 3.36 * scale, 4.03 * scale)
  k.pipe(0xc8a25d, x, roof + 0.78 + 3.36 * scale, z - 3.75 * scale, 0.095, 1.36)
  for (const side of [-1, 1]) {
    const dx = x + 3.87 * scale * side
    q.wall(dx, 1.03, z + 1.74, 3.25 * scale, 4.97 * scale, 4.9 * scale, stone, 29, 28)
    k.part(dome, k.flat, slate, dx, 1 + 4.97 * scale, z + 0.14, 1.65 * scale, 1.68 * scale, 1.65 * scale)
    if (side === 1 && scale < 1) continue
    const u = x + 6.1 * scale * side,
      h = 16.63 * scale
    k.pipe(stone, u, h / 2, z - 1, 0.393 * scale, h)
    for (const y of [0.72, 0.91]) k.pipe(0x665853, u, h * y, z - 1, 0.741 * scale, 0.219)
    k.part(tip, k.flat, slate, u, h + 1.43 * scale, z - 1, 0.653 * scale, 2.894 * scale, 0.653 * scale)
  }
}

// Woodland runs beyond the last buildings. The two headlands have
// independent profiles, with a short rock apron at the waterline.
function headland(q: Quay, side: number, start: number) {
  const rng = createSeededRandom(991 + side)
  const span = side > 0 ? 45 : 37
  for (let row = 0; row < 4; row++) {
    let prev: P | undefined
    // At this distance the entire grove is only a few pixels tall.
    // Integrate the canopy in the ridge profile so that neither minification
    // nor alpha testing can detach a crown or leave a gap below a tree.
    let t = 0
    const phase = rng() * 6
    for (;;) {
      const x = start + side * (7 - t * (span + 7))
      const hill = (row * 3.38 + 1.36) * (1 - t * t)
      const crown =
        Math.pow(0.5 + 0.5 * Math.sin(t * 31 + phase), 0.37) * 2.72 +
        Math.pow(0.5 + 0.5 * Math.cos(t * 69 + phase), 0.25) * 1.37
      const height = row ? hill + crown + Math.cos(8 * t + row) * 1.14 : hill + rng() * 0.87
      const y = (height + rng() * 0.83) * (1 - Math.pow(t, 2.6)) - 0.81
      const z =
        6.15 + Math.sin(t * 1.45) * 15.2 + 1.13 * Math.cos(t * 12) * (1 - t) - row * 4.64 + 0.59 * rng()
      const point: P = [x, y, z]
      if (prev) {
        q.quad(
          [prev[0], -1.18, prev[2]],
          [x, -1.18, z],
          point,
          prev,
          [0x594f43, 0x3a432b, 0x454e33, 0x525941][row]
        )
      }
      prev = point
      if (t === 1) break
      t = Math.min(1, t + (0.16 + (0.35 + (row ? 0 : 0.44)) * rng()) / span)
    }
  }
}

export function banks(k: Kit, map: District) {
  const mat = new T.MeshBasicMaterial({
    map: plasterAtlas(),
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.45,
  })
  // Leave room for the outbound ferry to clear the port. The canal
  // bends towards the Bosphorus instead of ending in a rectangular basin.
  const scene = chapters[map.chapter].key
  const channel = scene === 'vapur'
  const edge = map.exit.z - (channel ? 128 : 35)
  for (const side of channel ? [-1, 1] : [-1, 1, 0]) {
    const x = side > 0 ? 60 : side < 0 ? -51 : 0
    const z = side ? (edge + 79) * 0.5 : edge
    const len = side ? (79 - edge) / 2 : 60
    const theta = (-side * Math.PI) / 2
    const q = new Quay()
    const monument = side > 0 ? 18 : side < 0 ? 6 : scene === 'tersane' ? map.exit.x + 36 : map.exit.x - 17
    const bankEnd = channel ? (side > 0 ? 246 : 219) + z : len
    houses(q, side > 0 ? -bankEnd : -len, side < 0 ? bankEnd : len, 552 + 51 * map.chapter + side, monument)
    if (channel) headland(q, side, -side * bankEnd)
    k.at({ x, z }, theta)
    landmark(k, q, monument, side < 0 ? 0.82 : 1.04)
    if (side) {
      for (let i = 0; i < q.xyz.length; i += 3) {
        const u = q.xyz[i]
        const dist = Math.max(0, Math.abs(u - monument) - 9)
        const bend = Math.max(0, -side * u - z - 152)
        q.xyz[i + 2] +=
          Math.min(1, dist / 14) * (1.81 * Math.sin(u * 0.116) + 1.4 * Math.cos(u * 0.173)) +
          (channel ? side * bend * bend * 0.0022 : 0)
      }
    }
    q.build(k, mat, x, z, theta)
  }
}
