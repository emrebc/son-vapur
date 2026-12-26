import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSeededRandom } from './random'
import { skins, weapons } from './data'

// Mechanical parts are drawn in millimetres, with a single 1:1000 conversion
// at the root. The bore is the local -Z axis. Moving assemblies keep their pivots.
type Mat = T.Material
const pi = Math.PI
// Keep the small CPU-side artwork across shop previews and retries, while
// each model owns and disposes its own GPU textures. Bounded by 6 stamps,
// 4 finishes, one leather and one wood tile.
const artwork = new Map<string, HTMLCanvasElement>()
function texture(kind: 'steel' | 'wood' | 'leather' | 'stamp', id = 0, finish = 0) {
  const key = kind + '-' + id + '-' + finish
  if (!artwork.has(key)) artwork.set(key, drawTile(kind, id, finish))
  const t = new T.CanvasTexture(artwork.get(key)!)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
function drawTile(kind: 'steel' | 'wood' | 'leather' | 'stamp', id = 0, finish = 0) {
  const c = document.createElement('canvas')
  const w = (c.width = 512),
    h = (c.height = kind === 'stamp' ? 96 : 512)
  const g = c.getContext('2d')!,
    rng = createSeededRandom(42)
  if (kind === 'stamp') {
    g.font = 'bold 59px monospace'
    g.textAlign = 'center'
    g.fillStyle = '#c4bfae'
    g.fillText(weapons[id].name.toUpperCase() + ' / 34', 256, 69, 488)
  } else {
    const a = g.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      const x = i % w,
        y = i >> 9
      let v = 223 + rng() * 31
      if (kind === 'wood')
        v = 174 + Math.cos(y * 0.29 + 1.6 * Math.sin(x * 0.02) + 3 * Math.cos(y * 0.11)) * 30 + rng() * 50
      if (kind === 'leather') v = 190 + rng() * 45 + 17 * Math.cos(x * 0.88) * Math.sin(y * 0.88)
      a.data.fill(v, 4 * i, 4 * i + 3)
      a.data[i * 4 + 3] = 255
    }
    g.putImageData(a, 0, 0)
    if (finish === 1) {
      // Engraved Bosphorus waves in blued metal.
      for (let i = -1; i < 41; i++) {
        g.beginPath()
        for (let x = 0; x <= 512; x += 4)
          g.lineTo(x, 13 * i + 6 * Math.sin((x * Math.PI) / 64 + i * 0.45) + 3 * Math.sin((x * Math.PI) / 32))
        g.lineWidth = 4
        g.strokeStyle = '#102c3d97'
        g.stroke()
      }
    } else if (finish === 2) {
      for (let i = 0; i < 115; i++) {
        const x = rng() * 512,
          y = rng() * 512
        g.fillStyle = i % 3 ? '#151113be' : '#6816257b'
        g.fillRect(x, y, rng() * 84, rng() * 66)
      }
    } else if (finish === 3) {
      g.strokeStyle = '#69482e9c'
      g.lineWidth = 3
      for (let i = 0; i <= 8; i++)
        for (let j = 0; j <= 8; j++) {
          g.save()
          g.translate(i * 64, j * 64)
          for (let k = 0; k < 2; k++) {
            g.strokeRect(-23, -23, 46, 46)
            g.rotate(Math.PI / 4)
          }
          g.restore()
        }
    }
    if (kind === 'steel') {
      // Oil, carbon and abrasion in the brushed finish.
      for (let i = 0; i < 122; i++) {
        const x = rng() * 512,
          y = rng() * 512,
          r = 4 + rng() * 54
        const f = g.createRadialGradient(x, y, 0, x, y, r)
        f.addColorStop(0, rng() < 0.6 ? '#30231638' : '#080f143b')
        f.addColorStop(1, '#201d1700')
        g.fillStyle = f
        g.fillRect(x - r, y - r, r * 2, r * 2)
      }
      for (let i = 0; i < 2900; i++) {
        const x = rng() * 512,
          y = rng() * 512
        g.strokeStyle = rng() < 0.6 ? '#29282a92' : '#ffffffcc'
        g.lineWidth = 0.3 + rng() * 1.6
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + rng() ** 4 * 65, y + (rng() - 0.5) * 29)
        g.stroke()
      }
      for (let i = 0; i < 480; i++) {
        const x = rng() * 512,
          y = i % 2 ? rng() ** 3 * 34 : 512 - rng() ** 3 * 34
        g.fillStyle = rng() < 0.25 ? '#0b0f17ec' : '#f4f3e7ec'
        g.fillRect(x, y, 0.7 + rng() ** 2 * 23, 0.7 + rng() * 4)
      }
    }
  }
  return c
}
function materials(skin: number, id: number) {
  const steel = texture('steel'),
    leather = texture('leather')
  function metal(color: number, roughness = 0.42, metalness = 0.72, map = steel) {
    return new T.MeshStandardMaterial({ color, roughness, metalness, map, bumpMap: map, bumpScale: 0.00023 })
  }
  const paint = skin
    ? skins[skin].color
    : id === 3
      ? 0x9da3ae
      : id === 1
        ? 0x8d959c
        : id === 2
          ? 0x35393b
          : 0x646e78
  return {
    paint: metal(
      paint,
      skin === 3 ? 0.26 : 0.4,
      skin === 3 ? 0.86 : 0.65,
      skin ? texture('steel', 0, skin) : steel
    ),
    edge: metal(0x93999e, 0.34, 0.81),
    steel: metal(0x45484c),
    dark: metal(0x20242a, 0.57, 0.39),
    black: metal(0x090b0f, 0.85, 0.06),
    rubber: metal(0x29292a, 0.79, 0.04, leather),
    wood: id === 1 || id === 5 ? metal(0x884325, 0.42, 0.09, texture('wood')) : null,
    tritium: new T.MeshBasicMaterial({ color: 0x9bffda, toneMapped: false }),
    dot: new T.MeshBasicMaterial({ color: 0xff5337, toneMapped: false }),
    marking: new T.MeshStandardMaterial({
      map: texture('stamp', id),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  }
}

// Bake machining details into one geometry per surface on each moving part.
export class Assembly {
  private batches = new Map<Mat, T.BufferGeometry[]>()
  put(m: Mat, geo: T.BufferGeometry, x: number, y: number, z: number) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.translate(x, y, z)
    if (!this.batches.has(m)) this.batches.set(m, [])
    this.batches.get(m)!.push(g)
  }
  box(
    m: Mat,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    tilt = 0,
    turn = 0,
    roll = 0
  ) {
    const g = r ? new RoundedBoxGeometry(w, h, d, r > 3 ? 2 : 1, r) : new T.BoxGeometry(w, h, d)
    this.put(m, g.rotateX(tilt).rotateY(turn).rotateZ(roll), x, y, z)
  }
  cyl(m: Mat, x: number, y: number, z: number, r: number, d: number, axis: 'x' | 'y' | 'z' = 'z', n = 24) {
    const g = new T.CylinderGeometry(r, r, d, n)
    if (axis === 'z') g.rotateX(pi / 2)
    if (axis === 'x') g.rotateZ(pi / 2)
    this.put(m, g, x, y, z)
  }
  panel(m: Mat, width: number, points: number[][], bevel = 1.2, x = 0) {
    const shape = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)))
    const geo = new T.ExtrudeGeometry(shape, {
      depth: width - 2 * bevel,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    })
    const uv = geo.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 90, uv.getY(i) / 90)
    this.put(m, geo.translate(0, 0, -width / 2 + bevel).rotateY(pi / 2), x, 0, 0)
  }
  // Combine fabric colours or small coatings with similar responses.
  tintGroup(parts: T.MeshStandardMaterial[], surface: T.MeshStandardMaterial) {
    const pieces: T.BufferGeometry[] = []
    for (const m of parts) {
      const source = this.batches.get(m)
      if (!source) continue
      for (const geo of source) {
        const colors = new Float32Array(geo.attributes.position.count * 3)
        for (let i = 0; i < colors.length; i += 3) m.color.toArray(colors, i)
        geo.setAttribute('color', new T.BufferAttribute(colors, 3))
        pieces.push(geo)
      }
      this.batches.delete(m)
    }
    if (pieces.length) this.batches.set(surface, pieces)
  }
  bake(parent: T.Group, name: string) {
    const group = new T.Group()
    group.name = name
    parent.add(group)
    for (const [m, pieces] of this.batches) {
      const g = mergeGeometries(pieces)
      group.add(new T.Mesh(g, m))
      for (const piece of pieces) piece.dispose()
    }
    this.batches.clear()
    return group
  }
}

function ironSight(b: Assembly, m: ReturnType<typeof materials>, front: number, rear: number, top: number) {
  b.box(m.dark, 0, top - 8, rear, 24, 4, 13, 1)
  for (const s of [-1, 1]) {
    b.box(m.steel, s * 7, top - 3.6, rear, 7, 7.2, 11, 1)
    b.cyl(m.tritium, s * 6.6, top - 2.7, rear + 5.6, 1.34, 0.5)
  }
  b.box(m.dark, 0, top - 4, front, 4, 8, 10, 1)
  b.cyl(m.dot, 0, top - 2, front + 5.1, 1.7, 0.5)
}
export function assemble(id: number, skin: number, held: boolean) {
  const body = new Assembly(),
    bolt = new Assembly(),
    mag = new Assembly()
  const root = new T.Group()
  root.name = weapons[id].name
  root.scale.setScalar(0.001)
  const m = materials(skin, id),
    rifle = id >= 4,
    ak = id === 5,
    rev = id === 1,
    eagle = id === 3
  const z = [-163, -240, -149, -219, -548, -577][id],
    sight = rifle ? 64 : rev ? 25 : eagle ? 26 : 22
  const stock = m.wood ?? m.rubber
  const base = rifle ? -49 : rev ? -33 : eagle ? -21 : -16
  // Contoured grip, palmswell, trigger guard, trigger shoe, release and pins.
  body.panel(
    m.dark,
    rev ? 28 : 29,
    [
      [26, base + 5],
      [-26, base + 5],
      [-18, base - 28],
      [-2, base - 99],
      [34, base - 99],
      [42, base - 94],
      [34, base - 74],
      [24, base - 28],
    ],
    3
  )
  for (const s of [-1, 1]) {
    body.panel(
      stock,
      5,
      [
        [18, base - 14],
        [-13, base - 21],
        [-1, base - 92],
        [31, base - 92],
        [35, base - 88],
        [25, base - 51],
      ],
      1,
      15 * s
    )
    if (!rev)
      for (let i = 0; i < 13; i++)
        body.box(m.rubber, 17.5 * s, base - 31 - i * 4.5, 6 + i * 0.94, 1.3, 1.5, 28, 0.55, -0.17)
    for (const j of [0, 1]) {
      body.cyl(m.steel, 18 * s, base - 24 - j * 62, 1 + j * 19, 3, 1.3, 'x')
      body.box(m.black, 18.7 * s, base - 24 - j * 62, 1 + j * 19, 0.5, 1, 4, 0, 0.53)
    }
  }
  body.panel(
    m.steel,
    11,
    [
      [-69, base + 4],
      [-65, base - 27],
      [-55, base - 34],
      [-8, base - 34],
      [-8, base - 30],
      [-54, base - 30],
      [-61, base - 25],
      [-61, base + 4],
    ],
    1
  )
  body.panel(
    m.dark,
    7,
    [
      [-36, base],
      [-43, base - 5],
      [-41, base - 19],
      [-48, base - 26],
      [-38, base - 22],
      [-34, base - 14],
      [-29, base],
    ],
    0.75
  )
  body.cyl(m.edge, 0, base - 8, -13, 4, 34, 'x')
  if (!rifle && !rev) {
    mag.box(m.steel, 0, -104, 17, 23, 19, 30, 2)
    mag.box(m.dark, 0, -119, 20, 35, 10, 50, 2)
    mag.box(m.paint, 0, -123, 20, 34, 3, 49, 1)
    body.panel(
      eagle ? m.steel : m.rubber,
      30,
      [
        [26, -10],
        [37, -18],
        [27, -21],
        [18, -35],
        [-30, -26],
        [-71, -22],
        [z + 20, -22],
        [z + 12, -9],
      ],
      2
    )
    if (id === 0) {
      // Flush weapon light with retaining ring, heat fins and grip switches.
      body.box(m.dark, 0, -29, -108, 31, 14, 68, 2.5)
      body.cyl(m.steel, 0, -37, -127, 13.5, 49)
      body.cyl(m.dark, 0, -37, -148, 15, 16)
      body.cyl(m.edge, 0, -37, -156, 12, 1)
      body.cyl(m.black, 0, -37, -157, 9, 1)
      for (let i = 0; i < 6; i++) body.cyl(m.dark, 0, -37, -111 - i * 4, 14.2, 1.8)
      for (const s of [-1, 1]) {
        body.box(m.steel, s * 16, -29, -92, 5, 10, 24, 2)
        body.cyl(m.black, s * 18.5, -29, -99, 3, 1, 'x')
        body.box(m.edge, s * 19, -29, -99, 0.5, 1.2, 4, 0, 0.5)
      }
    }
    for (let i = 0; i < 6; i++) body.box(m.dark, 0, -23, z + 24 + i * 7, 27, 5, 4, 0.8)
    body.box(m.black, 0, -10, (z + 28) / 2, 31, 3, 26 - z)
    body.cyl(m.steel, 0, 0, z / 2, 8, -z + 4)
    body.cyl(m.edge, 0, 0, z, 8.2, 6)
    body.cyl(m.black, 0, 0, z - 3, 5.5, 1)
    body.cyl(m.dark, 0, -12, z + 4, 4.25, 11)
    const width = eagle ? 36 : id === 2 ? 27 : 31,
      top = sight - 9
    bolt.box(
      m.paint,
      0,
      eagle ? 4 : 2,
      (z + 31) / 2,
      width,
      eagle ? 27 : top + 12,
      27 - z,
      eagle ? 6 : id === 2 ? 1.5 : 3.7
    )
    if (id === 0)
      for (let i = 0; i < 6; i++) {
        bolt.box(m.dark, 0, top + 1, z + 17 + i * 8, 13, 1.3, 4, 1)
        bolt.box(m.black, 0, top + 1.6, z + 17 + i * 8, 10, 0.65, 3, 0.4)
      }
    bolt.box(m.steel, 0, top, (z + 32) / 2, width - 10, 2, 23 - z, 1)
    bolt.box(m.dark, 0, top, -49, 21, 3.5, 36, 1.4)
    bolt.box(m.edge, 0, top + 1, -49, 18, 2, 32, 0.8)
    bolt.box(m.steel, 0, top + 2, -49, 16, 0.35, 29, 0.15)
    for (let k = 0; k < 3; k++) bolt.box(m.black, 0, top + 2.25, -55 + k * 2.1, 9, 0.25, 0.55)
    for (const s of [-1, 1]) {
      bolt.box(m.edge, s * (width / 2 - 3), top - 1.4, -57, 0.8, 0.6, 128, 0.2)
      bolt.cyl(m.dark, s * (width / 2 + 0.1), 5, -24, 2.1, 1, 'x')
      bolt.cyl(m.edge, s * (width / 2 + 0.65), 5, -24, 0.95, 0.4, 'x')
      bolt.box(m.black, s * 8, 2, 33.16, 2, 10, 0.5, 0.2)
      bolt.box(m.edge, s * 7.5, 10, 30, 7, 0.6, 1.5, 0.22)
      body.box(m.black, s * 16, -19, -21, 3, 7, 22, 1, -0.13)
      for (let j = 0; j < 5; j++) body.box(m.steel, s * 17.5, -19, -23 + j * 2, 1, 4, 1, 0.25)
    }
    bolt.box(m.black, 0, 2, 30, width - 7, 18, 3, 1)
    bolt.box(m.steel, 0, 3, 31.5, width - 10, 15, 3, 1)
    for (let i = 0; i < 6; i++) bolt.box(m.dark, 0, -2 + i * 2, 33, 13, 1, 1)
    for (const s of [-1, 1]) {
      for (let j = 0; j < (id === 2 ? 1 : 2); j++)
        for (let i = 0; i < (j ? 6 : 9); i++) {
          const offset = j ? z + 16 : -14
          bolt.box(
            m.dark,
            (s * width) / 2,
            eagle ? 4 : 1.5,
            offset + i * 4,
            1.3,
            18,
            1.75,
            0.48,
            id === 2 ? 0 : 0.29
          )
        }
      bolt.put(
        m.marking,
        new T.PlaneGeometry(eagle ? 63 : 43, 9).rotateY((s * pi) / 2),
        s * (width / 2 + 0.1),
        2,
        eagle ? -116 : -82
      )
      body.box(m.steel, s * 15.4, -18, -22, 4, 7, 26, 1.8, -0.13)
      body.cyl(m.dark, s * 15.5, -18, 12, 4.4, 4, 'x')
      body.cyl(m.dot, s * 17.8, -18, 12, 1.3, 0.7, 'x')
    }
    if (id !== 2) {
      body.panel(
        m.dark,
        9,
        [
          [24, -15],
          [34, 4],
          [43, 6],
          [40, 0],
          [33, -14],
        ],
        1
      )
      for (let i = 0; i < 4; i++) body.box(m.edge, 0, 4.9 + i * 0.38, 35 + i * 2, 9, 1.2, 1, 0.3)
    }
    if (eagle) {
      body.panel(
        m.paint,
        33,
        [
          [z + 3, -6],
          [-79, -6],
          [-91, -26],
          [z + 20, -19],
        ],
        2
      )
      for (const s of [-1, 1]) {
        body.box(m.edge, s * 17, -13, z + 56, 1.5, 3, 85, 0.5)
        body.cyl(m.steel, s * 17, -14, -37, 6, 4, 'x')
        body.box(m.steel, s * 18, -17, -53, 5, 7, 32, 2, -0.2)
      }
      for (let i = 0; i < 11; i++) bolt.box(m.steel, 0, top + 1.5, z + 25 + i * 10, 20, 4, 6, 0.7)
    }
    ironSight(bolt, m, z + 9, 18, sight)
  } else if (rev) {
    // The cylinder is built about its own axis, offset below the bore.
    body.panel(
      m.paint,
      30,
      [
        [19, 16],
        [-14, 16],
        [-14, -37],
        [-65, -37],
        [-66, 16],
        [-93, 16],
        [-92, -28],
        [-76, -40],
        [-23, -42],
        [21, -26],
      ],
      2.5
    )
    body.panel(
      m.paint,
      31,
      [
        [4, -12],
        [23, -14],
        [27, -37],
        [-21, -43],
        [-18, -23],
      ],
      2
    )
    body.box(m.steel, 0, 0, 20, 14, 26, 7, 2)
    for (const s of [-1, 1]) {
      body.cyl(m.steel, 16 * s, -8, -3, 5, 4, 'x')
      body.box(m.steel, s * 18, -7, -2, 4, 9, 15, 2, -0.33)
      for (let i = 0; i < 5; i++) body.box(m.dark, s * 20, -7, -7 + i * 2.6, 1, 6, 1)
    }
    body.box(m.paint, 0, 13, -44, 26, 9, 72, 2)
    body.cyl(m.paint, 0, 0, (z - 76) / 2, 14, -z - 76)
    body.box(m.steel, 0, -13, (z - 76) / 2, 20, 20, -z - 79, 4)
    body.cyl(m.black, 0, 0, z, 7, 2)
    body.box(m.paint, 0, 14, (z - 76) / 2, 16, 6, -z - 76, 1.4)
    for (let i = 0; i < 10; i++) body.box(m.dark, 0, 14, z + 19 + i * 13, 16.5, 4, 9)
    body.panel(
      m.steel,
      9,
      [
        [12, -1],
        [23, 19],
        [40, 17],
        [32, 12],
        [23, -10],
      ],
      2
    )
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3
      bolt.cyl(m.dark, Math.sin(a) * 12, Math.cos(a) * 12, 0, 5, 48)
      bolt.cyl(m.steel, Math.sin(a) * 20, Math.cos(a) * 20, -4, 3.6, 30)
    }
    bolt.cyl(m.paint, 0, 0, 0, 21, 46, 'z', 44)
    for (const s of [-1, 1]) bolt.cyl(m.steel, 0, 0, s * 21, 22, 2)
    ironSight(body, m, z + 12, 5, sight)
  } else {
    body.panel(
      m.paint,
      42,
      [
        [37, 10],
        [-164, 10],
        [-156, -47],
        [-138, -58],
        [-71, -58],
        [-64, -44],
        [-3, -45],
        [19, -56],
        [32, -45],
      ],
      2.5
    )
    body.cyl(m.steel, 0, 0, -72, 20, 225, 'z', ak ? 16 : 32)
    // Camera-facing receiver, rear sight windage drum and sling swivel.
    body.box(m.dark, 0, 13, 43, 63, 9, 16, 2)
    body.box(m.steel, 0, 15, 49, 33, 5, 8, 2)
    body.box(m.black, 0, -14, 42, 42, 52, 6, 2)
    body.cyl(m.dark, 0, -12, 49, 22, 11)
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9
      body.box(m.steel, Math.cos(a) * 22, Math.sin(a) * 22 - 12, 49, 3, 4, 9, 0.6, 0, 0, a)
    }
    for (const side of [-1, 1]) {
      body.cyl(m.dark, side * 16, 38, 4, 9, 9, 'x')
      body.cyl(m.steel, side * 21, 38, 4, 6, 2, 'x')
      body.box(m.black, side * 22, 38, 4, 0.8, 2, 9, 0, 0.6)
      body.cyl(m.black, side * 25, 13, 51, 3, 0.8)
    }
    body.cyl(m.steel, 0, 38, 17, 7, 6)
    body.cyl(m.dark, 0, 38, 20, 5, 2, 'z', 6)
    body.box(m.black, 0, 38, 21, 2, 8, 1)
    if (held) {
      if (ak)
        body.panel(
          stock,
          43,
          [
            [48, 1],
            [173, -20],
            [173, -83],
            [57, -35],
          ],
          3
        )
      else {
        body.cyl(m.steel, 0, -12, 112, 18, 129)
        for (let i = 0; i < 4; i++) body.cyl(m.dark, 0, -12, 58 + i * 9, 19, 5)
        body.box(m.dark, 0, -14, 145, 44, 39, 72, 7)
      }
    }
    body.cyl(m.dark, 0, 0, (z - 151) / 2, 10, -z - 151)
    body.cyl(m.steel, 0, 0, z + 27, 14, 54)
    body.cyl(m.black, 0, 0, z, 7, 2)
    for (let i = 0; i < 5; i++) body.cyl(m.dark, 0, 0, z + 5 + i * 8, 14.2, 4)
    for (const s of [-1, 1]) {
      body.box(m.dark, s * 21, -7, -73, 4, 19, 80, 2)
      bolt.box(m.edge, s * 23, -7, -75, 2, 14, 62, 1.5)
      body.put(m.marking, new T.PlaneGeometry(52, 12).rotateY((s * pi) / 2), 21.5 * s, -32, -109)
      for (const j of [15, -19, -53, -145]) body.cyl(m.steel, s * 21, -23, j, 4.2, 3, 'x')
    }
    bolt.cyl(m.steel, 29, -7, -62, 5, 20, 'x')
    body.box(m.dark, 0, 19, -60, 24, 7, 208, 1)
    for (let i = 0; i < 20; i++) body.box(m.steel, 0, 23, 35 - i * 10, 29, 6, 6, 0.6)
    if (ak) {
      body.cyl(m.steel, 0, 28, -304, 10, 298)
      body.box(stock, 0, 0, -259, 51, 54, 172, 9)
      body.box(stock, 0, 27, -260, 42, 30, 156, 7)
      body.box(m.steel, 0, 4, -175, 53, 59, 12, 3)
      body.box(m.steel, 0, 4, -343, 53, 59, 12, 3)
      body.panel(
        m.steel,
        28,
        [
          [-423, 1],
          [-373, 29],
          [-400, 33],
          [-444, 1],
        ],
        2
      )
    } else {
      body.cyl(m.dark, 0, 0, -295, 31, 244, 'z', 16)
      for (const j of [0, 1, 2, 3]) {
        const a = (j * pi) / 2,
          s = Math.sin(a),
          c = Math.cos(a)
        for (let i = 0; i < 23; i++) body.box(m.steel, -s * 32, c * 32, -184 - i * 10, 25, 6, 6, 0.7, 0, 0, a)
      }
      for (const end of [-414, -173]) body.cyl(m.paint, 0, 0, end, 35, 12)
    }
    const front = ak ? -475 : -437
    body.panel(
      m.steel,
      17,
      [
        [front + 40, 1],
        [front + 9, 50],
        [front - 9, 50],
        [front - 12, 1],
        [front + 4, 1],
        [front + 4, 30],
        [front + 27, 1],
      ],
      1
    )
    body.cyl(m.dark, 0, 0, front, 16, 29)
    body.box(m.dark, 0, 53, front, 28, 6, 17, 1)
    for (const s of [-1, 1]) body.box(m.steel, s * 13, 60, front, 4, 16, 14, 1, 0, 0, -0.15 * s)
    body.box(m.dark, 0, 34, 3, 28, 24, 27, 2)
    body.box(m.paint, 0, 48, 3, 34, 13, 19, 2)
    ironSight(body, m, front, 3, sight)
    // Separate curved and straight box magazines.
    mag.panel(
      m.dark,
      32,
      ak
        ? [
            [-148, -45],
            [-77, -45],
            [-83, -136],
            [-122, -210],
            [-190, -187],
            [-153, -121],
          ]
        : [
            [-148, -45],
            [-79, -45],
            [-81, -135],
            [-95, -188],
            [-160, -176],
            [-149, -126],
          ],
      2
    )
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        mag.box(m.steel, 16 * s, -94, -92 - i * 14, 3, 75, 6, 1, 0.061)
        mag.box(
          m.steel,
          16 * s,
          ak ? -162 : -153,
          -(ak ? 112 : 101) - i * 14,
          3,
          ak ? 67 : 44,
          6,
          1,
          ak ? 0.48 : 0.21
        )
      }
    if (!held) {
      if (!ak) body.cyl(m.steel, 0, -12, 136, 19, 174)
      body.panel(
        stock,
        47,
        ak
          ? [
              [33, 4],
              [317, -23],
              [320, -125],
              [110, -42],
              [36, -36],
            ]
          : [
              [110, 11],
              [312, 11],
              [312, -111],
              [271, -101],
              [152, -31],
              [109, -26],
            ],
        4
      )
      body.box(m.rubber, 0, ak ? -73 : -50, 321, 47, ak ? 110 : 130, 19, 5)
      if (!ak) {
        body.box(m.paint, 0, -7, 214, 52, 41, 188, 6)
        body.panel(
          m.steel,
          23,
          [
            [133, -25],
            [224, -28],
            [214, -53],
            [155, -46],
          ],
          2
        )
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++) body.box(m.dark, 25 * s, -5, 139 + i * 14, 4, 29, 6, 1, 0.21)
          body.box(m.dark, 24 * s, -59, 282, 3, 15, 23, 2)
          body.box(m.steel, 26 * s, -59, 282, 3, 5, 28, 0.7)
          body.cyl(m.dark, s * 26, -6, 283, 7, 3, 'x')
        }
      }
    }
  }
  const fittings = m.steel.clone()
  fittings.color.set(0xffffff)
  fittings.vertexColors = true
  for (const piece of [body, bolt, mag]) piece.tintGroup([m.steel, m.edge], fittings)
  body.bake(root, 'frame')
  const action = bolt.bake(root, rev ? 'cylinder' : 'slide')
  if (rev) action.position.set(0, -12, -40)
  const magazine = mag.bake(root, 'magazine')
  return { root, action, magazine, z, sight }
}
export function gunModel(id: number, skin: number) {
  const { root } = assemble(id, skin, false)
  const centered = new T.Group()
  root.position.copy(new T.Box3().setFromObject(root).getCenter(new T.Vector3())).negate()
  centered.add(root)
  return centered
}
