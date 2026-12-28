import { camouflage } from './camouflage'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSeededRandom } from './random'
import { equipment } from './equipment'
import { ornament } from './armory'
import { skins, weapons } from './data'

// Mechanical parts are drawn in millimetres, with a single 1:1000 conversion
// at the root. The bore is the local -Z axis. Moving assemblies keep their pivots.
type Mat = T.Material
const pi = Math.PI
// Keep the small CPU-side artwork across shop previews and retries, while
// each model owns and disposes its own GPU textures. Bounded by 6 stamps,
// 8 finishes, two receiver weathering maps, leather, wood and roughness.
const artwork = new Map<string, HTMLCanvasElement>()
type Pattern = 'steel' | 'wood' | 'leather' | 'stamp' | 'roughness' | 'receiver'
function texture(kind: Pattern, id = 0, finish = 0) {
  const key = kind + '-' + id + '-' + finish
  if (!artwork.has(key)) artwork.set(key, drawTile(kind, id, finish))
  const t = new T.CanvasTexture(artwork.get(key)!)
  t.name = kind
  t.colorSpace = kind === 'roughness' ? T.NoColorSpace : T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
// Painted contact shading and longitudinal machining marks are stored once
// per casting. Projection matches the Blender collection's local side view.
function receiverTile(ak: boolean) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  const random = createSeededRandom(ak ? 512 : 423)
  const pixels = g.createImageData(c.width, c.height)
  for (let y = 0; y < c.height; y++) {
    const band = 184 + random() * 28 + Math.sin(y * 0.123) * 3
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4
      const scuff =
        band +
        random() * 36 +
        Math.cos(x * 0.038 + y * 0.07) * 3 +
        Math.sin(y * 1.1 + 0.3 * Math.sin(x * 0.023)) * 6
      const oxide = ak ? 7 * Math.sin(x * 0.043 + y * 0.012) + 6 * Math.cos(y * 0.075) : 0
      pixels.data[i] = scuff + oxide
      pixels.data[i + 1] = scuff
      pixels.data[i + 2] = scuff - oxide
      pixels.data[i + 3] = 255
    }
  }
  g.putImageData(pixels, 0, 0)
  g.setTransform(4, 0, 0, -4, 768, 160)
  for (let i = 0; i < 1100; i++) {
    const z = random() * 224 - 178,
      y = random() * 96 - 72
    g.strokeStyle = random() < 0.53 ? '#0f0b094a' : '#f7fcff93'
    g.lineWidth = 0.11 + random() * 0.31
    g.beginPath()
    g.moveTo(z, y)
    g.lineTo(z + random() ** 3 * 37, y + (random() - 0.5) * (random() < 0.91 ? 0.62 : 7))
    g.stroke()
  }
  const spots = ak
    ? [
        [-152, -4, 10],
        [-147, -29, 10],
        [-63, -31, 9],
        [-33.5, -33, 8],
        [20, -23, 15],
        [-68, -17, 15],
      ]
    : [
        [-153, 0.78, 10],
        [-36, -29, 9],
        [22, -20, 10],
        [-9, -27, 17],
        [-58, -25, 16],
        [-21, 2, 16],
      ]
  for (const [z, y, r] of spots) {
    const stain = g.createRadialGradient(z, y, r * 0.25, z, y, r)
    stain.addColorStop(0, '#050609f9')
    stain.addColorStop(0.31, '#0c0a08a4')
    stain.addColorStop(0.58, '#231a123f')
    stain.addColorStop(1, '#2b1d1200')
    g.fillStyle = stain
    g.fillRect(z - r, y - r, r * 2, r * 2)
  }
  // Recessed channels self-shadow regardless of the sun direction.
  const seams = ak
    ? [
        [-140, -1, 105, 13],
        [-137, -30, 53, 9],
        [-161, 6, 190, 3],
        [-157, -51, 92, 4],
      ]
    : [
        [-140, 1, 112, 17],
        [-166, -12, 201, 5],
        [-150, -39, 71, 34],
        [-10, 1, 45, 13],
      ]
  g.shadowColor = '#020304cf'
  g.shadowBlur = 12
  g.fillStyle = '#030408dd'
  for (const [z, y, w, h] of seams) g.fillRect(z, y - h * 0.5, w, h)
  return c
}
function drawTile(kind: Pattern, id = 0, finish = 0) {
  if (kind === 'receiver') return receiverTile(id === 5)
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
      let v = 229 + rng() * 20 + Math.sin(y * 2.73 + 0.12 * Math.cos(x / 23)) * 3.5
      if (kind === 'roughness') {
        const wipe =
          Math.sin(x * 0.049 + 1.2 * Math.sin(y * 0.0245)) + Math.cos(y * 0.0368 + Math.sin(x * 0.01227))
        v = 201 + wipe * 9 + rng() * 45 + 8 * Math.sin(y * 1.865) + 6 * Math.cos(x * 0.54 + y * 2.24)
      }
      if (kind === 'wood') {
        const grain = y * 0.277 + 1.37 * Math.sin(x * 0.018) + 2.34 * Math.cos(y * 0.102)
        const grainFine = 0.54 * Math.sin(y * 0.065 + x * 0.013) + 0.94 * Math.sin(y * 0.08 - x * 0.021)
        v =
          172 +
          Math.cos(grain) * 23 +
          Math.sin(grain * 3.9 + grainFine) * 13 +
          Math.sin(y * 0.097) * 16 +
          rng() * 47
      }
      if (kind === 'leather') v = 190 + rng() * 45 + 17 * Math.cos(x * 0.88) * Math.sin(y * 0.88)
      a.data.fill(v, 4 * i, 4 * i + 3)
      a.data[i * 4 + 3] = 255
    }
    g.putImageData(a, 0, 0)
    if (finish >= 4) g.drawImage(camouflage(finish), 0, 0, 512, 512)
    else if (finish === 1) {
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
      // Shallow gilt tulip engraving. Leave broad fields of satin metal
      // between curls so the small cylindrical fittings stay legible.
      g.strokeStyle = '#7e583352'
      g.lineWidth = 2.15
      for (const y of [128, 384]) {
        for (const x of [128, 384]) {
          g.save()
          g.translate(x, y)
          for (const sign of [-1, 1]) {
            g.save()
            g.scale(sign, 1)
            g.beginPath()
            g.moveTo(0, 43)
            g.bezierCurveTo(25, 39, 57, 24, 40, -57)
            g.bezierCurveTo(33, -28, 7, -36, 0, 14)
            g.moveTo(0, -62)
            g.quadraticCurveTo(20, -36, 14, -20)
            g.moveTo(0, 43)
            g.bezierCurveTo(47, 62, 99, 19, 91, -25)
            g.bezierCurveTo(76, -16, 60, -12, 58, 17)
            g.moveTo(0, 52)
            g.bezierCurveTo(34, 71, 114, 31, 128, 0)
            g.stroke()
            g.restore()
          }
          g.restore()
        }
      }
    }
    if (kind === 'steel') {
      // Streaks on a satin finish. Oil changes the roughness rather than
      // leaving dark dots in the base colour.
      g.globalAlpha = finish === 3 ? 0.21 : 0.32
      for (let i = 0; i < 620; i++) {
        const x = rng() * 512,
          y = rng() * 512
        g.strokeStyle = rng() < 0.6 ? '#29282a92' : '#ffffffcc'
        g.lineWidth = 0.25 + rng() * 0.85
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + rng() ** 3 * 53, y + (rng() - 0.5) * 10)
        g.stroke()
      }
      for (let i = 0; i < 120; i++) {
        const x = rng() * 512,
          y = i % 2 ? rng() ** 3 * 34 : 512 - rng() ** 3 * 34
        g.fillStyle = rng() < 0.25 ? '#0b0f17ec' : '#f4f3e7ec'
        g.fillRect(x, y, 0.4 + rng() ** 2 * 17, 0.5 + rng() * 2)
      }
    }
  }
  return c
}
function materials(skin: number, id: number) {
  const steel = texture('steel'),
    finishMap = texture('roughness'),
    leather = texture('leather')
  function metal(color: number, roughness = 0.42, metalness = 0.72, map = steel) {
    return new T.MeshStandardMaterial({
      color,
      roughness: metalness > 0.2 ? roughness * 1.115 : roughness,
      roughnessMap: metalness > 0.2 ? finishMap : null,
      metalness,
      map,
      bumpMap: map,
      bumpScale: map === leather ? 0.0002 : 0.000098,
    })
  }
  const paint = skin
    ? skins[skin].color
    : id === 3
      ? 0x8e949d
      : id === 1
        ? 0x565b61
        : id === 2
          ? 0x35393b
          : 0x646e78
  return {
    brass: id === 1 ? metal(0xb09156, 0.437, 0.682) : null,
    paint: metal(
      paint,
      skin === 3 ? 0.325 : id === 1 ? 0.49 : 0.425,
      skin === 3 ? 0.86 : 0.65,
      skin ? texture('steel', 0, skin) : steel
    ),
    edge: metal(0x7c8389, 0.395, 0.79),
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

// Project in model space once. A small screw and its surrounding plate then
// pick up the same grain density, regardless of the size of the UV island.
function projectSteel(g: T.BufferGeometry, receiver = false) {
  const p = g.attributes.position
  const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2)
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1).sub(a)
    c.fromBufferAttribute(p, i + 2).sub(a)
    b.cross(c)
    const x = Math.abs(b.x),
      y = Math.abs(b.y),
      z = Math.abs(b.z)
    for (let j = i; j < i + 3; j++) {
      const u = x > y && x > z ? p.getZ(j) : p.getX(j)
      const v = y > x && y > z ? p.getZ(j) : p.getY(j)
      if (receiver && x > y && x > z) uv.setXY(j, (u + 192) / 256, (v + 88) / 128)
      else uv.setXY(j, u / 47 + 0.38, v / 47 + 0.61)
    }
  }
  g.setAttribute('uv', uv)
}

// Bake machining details into one geometry per surface on each moving part.
export class Assembly {
  private batches = new Map<Mat, T.BufferGeometry[]>()
  put(m: Mat, geo: T.BufferGeometry, x: number, y: number, z: number) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.translate(x, y, z)
    if (!g.hasAttribute('uv') || (m instanceof T.MeshStandardMaterial && m.roughnessMap))
      projectSteel(g, m instanceof T.MeshStandardMaterial && m.map?.name === 'receiver')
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
  // Paint wears along milled bevels. Evaluate the normals once at assembly
  // time instead of sampling another mask for every fragment of the weapon.
  polish(paint: T.MeshStandardMaterial) {
    paint.vertexColors = true
    for (const geo of this.batches.get(paint) ?? []) {
      const n = geo.getAttribute('normal')
      const p = geo.getAttribute('position')
      const color = new Float32Array(n.count * 3)
      for (let i = 0; i < n.count; i++) {
        const principal = Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i)))
        const brush = 0.12 + 0.06 * Math.cos(p.getY(i) * 1.41 + p.getZ(i) * 0.26 + p.getX(i) * 0.7)
        const polished = 1 + brush * Math.min(1, (1 - principal) * 4)
        color.fill(polished, i * 3, i * 3 + 3)
      }
      geo.setAttribute('color', new T.BufferAttribute(color, 3))
    }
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

function ironSight(
  b: Assembly,
  m: ReturnType<typeof materials>,
  front: number,
  rear: number,
  top: number,
  id: number,
  integrated = false
) {
  const design = id === 5 ? 'Vane' : id === 2 ? 'Bracket' : id === 1 ? 'Arc' : 'Crown'
  if (!integrated && !ornament(b, m, design, 0, top, rear)) {
    b.box(m.dark, 0, top - 8, rear, 24, 4, 13, 1)
    for (const s of [-1, 1]) {
      b.box(m.steel, s * 7, top - 3.6, rear, 7, 7.2, 11, 1)
      b.cyl(m.tritium, s * 6.6, top - 2.7, rear + 5.6, 1.34, 0.5)
    }
  }
  if (!ornament(b, m, 'Post', 0, top, front)) {
    b.box(m.dark, 0, top - 4, front, 4, 8, 10, 1)
    b.cyl(m.dot, 0, top - 2, front + 5.1, 1.7, 0.5)
  }
}
type Hardware = ReturnType<typeof materials>

// In the Blender export the side paddle and its cap share material batches
// with the slide. Their X ranges are disjoint within each finish. Transfer
// whole triangles only, preserving the imported bevels and split normals.
function sideHandle(bolt: Assembly, handle: Assembly, m: Hardware) {
  const split = {
    put(surface: Mat, geo: T.BufferGeometry, x: number, y: number, z: number) {
      const cut = surface === m.steel ? 23.6 : surface === m.dark ? 30 : Infinity
      if (!Number.isFinite(cut)) return bolt.put(surface, geo, x, y, z)
      const pos = geo.attributes.position
      const slideFaces: number[] = [],
        gripFaces: number[] = []
      for (let i = 0; i < pos.count; i += 3) {
        const dest = pos.getX(i) > cut ? gripFaces : slideFaces
        dest.push(i, i + 1, i + 2)
      }
      // Assembly.put copies indexed input to independent triangle buffers.
      if (slideFaces.length) bolt.put(surface, geo.setIndex(slideFaces), x, y, z)
      if (gripFaces.length) handle.put(surface, geo.setIndex(gripFaces), x, y, z)
    },
  }
  if (!ornament(split, m, 'FerrySlide', 0, 0, 0)) {
    for (const s of [-1, 1]) bolt.box(m.edge, s * 22, 0, -98, 2, 11, 59, 0.8)
    handle.box(m.steel, 30, -2, -82, 19, 7, 8, 1.3)
    handle.cyl(m.dark, 40, -2, -82, 5, 9, 'x')
  }
  // Turned, flared grip with a worn outer lip and recessed end face.
  const center = -81.86
  handle.cyl(m.edge, 36.8, -2, center, 5.52, 1.03, 'x')
  handle.cyl(m.steel, 43.56, -2, center, 6.17, 11.41, 'x', 36)
  for (let i = 0; i < 5; i++) {
    handle.cyl(m.dark, 39.22 + i * 1.96, -2, center, 6.43, 0.72, 'x', 36)
  }
  handle.cyl(m.edge, 48.76, -2, center, 6.72, 1.53, 'x', 36)
  handle.cyl(m.steel, 49.61, -2, center, 5.59, 0.64, 'x', 36)
  handle.cyl(m.dark, 49.95, -2, center, 3.83, 0.27, 'x', 36)
  handle.cyl(m.black, 50.13, -2, center, 2.23, 0.19, 'x', 6)
}

function rearHandle(handle: Assembly, m: Hardware) {
  // The saddle and both wings translate with the spine. Leave clearance
  // over the cheek pad as the grip passes the back of the upper receiver.
  if (!ornament(handle, m, 'Bridge', 0, 16, 43, 1.06, 1.08)) {
    handle.box(m.dark, 0, 16, 43, 65, 9, 16, 2)
    handle.box(m.steel, 0, 17, 49, 33, 5, 8, 2)
  }
  handle.box(m.steel, 0, 15.95, -8, 12.8, 7.13, 94, 1.32)
  handle.box(m.dark, 0, 19.24, -7, 7.11, 1.39, 89.17, 0.55)
  for (const s of [-1, 1]) {
    handle.box(m.edge, s * 5.34, 19.31, -7, 1.07, 0.61, 89.4, 0.24)
    const x = s < 0 ? -34 : 32
    handle.box(m.steel, x, 16.36, 42.78, 8.65, 10.83, 16.13, 1.74, 0, -s * 0.18)
    for (let i = 0; i < 5; i++)
      handle.box(
        m.dark,
        x + (i - 2) * 1.41,
        16.34,
        50.87 + s * (i - 2) * 0.24,
        0.87,
        8.22,
        1.04,
        0.37,
        0,
        -s * 0.18
      )
    handle.cyl(m.dark, x, 21.65, 42.52, 2.35, 0.8, 'y')
    handle.cyl(m.edge, x, 22.08, 42.52, 1.49, 0.33, 'y')
    handle.cyl(m.black, x, 22.3, 42.52, 0.83, 0.16, 'y', 6)
  }
}

export function assemble(id: number, skin: number, held: boolean) {
  const model = equipment(id, skin)
  if (model) return model
  const body = new Assembly(),
    bolt = new Assembly(),
    mag = new Assembly(),
    strut = new Assembly(),
    mechanism = new Assembly()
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
  const compact = id === 2
  body.panel(
    m.dark,
    rev ? 28 : 29,
    rev
      ? [
          [23, base + 7],
          [-23, base + 7],
          [-26, base - 6],
          [-16, base - 21],
          [-8, base - 47],
          [-7, base - 75],
          [-12, base - 88],
          [-8, base - 96],
          [8, base - 102],
          [32, base - 101],
          [42, base - 93],
          [43, base - 78],
          [31, base - 52],
          [23, base - 28],
        ]
      : compact
        ? [
            [25, base + 4],
            [-27, base + 3],
            [-18, base - 28],
            [-2, base - 98],
            [36, base - 96],
            [32, base - 69],
            [24, base - 33],
          ]
        : [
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
      rev
        ? [
            [17, base - 12],
            [-15, base - 15],
            [-6, base - 46],
            [-4, base - 73],
            [-8, base - 88],
            [-4, base - 93],
            [13, base - 97],
            [30, base - 96],
            [37, base - 90],
            [37, base - 79],
            [25, base - 51],
          ]
        : compact
          ? [
              [-19, base - 13],
              [17, base - 11],
              [31, base - 91],
              [3, base - 94],
              [-6, base - 58],
            ]
          : [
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
    if (eagle) {
      // Polished medallion above a tapered, swept rubber inlay.
      body.panel(
        m.dark,
        2.72,
        [
          [-10, base - 33],
          [18, base - 29],
          [27, base - 78],
          [5, base - 83],
        ],
        0.84,
        s * 16.83
      )
      for (let i = 0; i < 9; i++) {
        body.box(m.rubber, 18.33 * s, base - 37 - i * 4.67, 6.17 + i * 0.94, 1.14, 2.43, 20, 0.51, -0.258)
      }
      body.cyl(m.steel, 18.42 * s, base - 25, 4, 7.25, 2.46, 'x', 12)
      body.cyl(m.black, 19.54 * s, base - 25, 4, 5.93, 0.88, 'x', 12)
      body.cyl(m.edge, 20.09 * s, base - 25, 4, 3.21, 0.71, 'x', 6)
      body.cyl(m.dark, 20.55 * s, base - 25, 4, 1.77, 0.4, 'x', 6)
    } else if (compact) {
      body.panel(
        m.dark,
        1.76,
        [
          [-13, base - 26],
          [15, base - 23],
          [26, base - 82],
          [3, base - 85],
        ],
        0.66,
        s * 16.92
      )
      for (let j = 0; j < 15; j++) {
        body.box(m.rubber, 17.91 * s, base - 30 - j * 3.47, 2.11 + j * 0.64, 1.08, 1.81, 21, 0.38, -0.13)
      }
      for (let j = 0; j < 3; j++) {
        body.box(m.dark, 11.4 * s, base - 39 - j * 16.5, -14 + j * 3.53, 7.74, 6.2, 6.37, 2.33, -0.21)
      }
    } else if (!rev) {
      for (let i = 0; i < 13; i++)
        body.box(m.rubber, 17.5 * s, base - 31 - i * 4.5, 6 + i * 0.94, 1.3, 1.5, 28, 0.55, -0.17)
      if (!rifle)
        for (let i = 0; i < 3; i++)
          body.box(m.dark, 17.95 * s, base - 56, 3 + 8 * i, 1.176, 53, 1.35, 0.422, -0.208)
    }
    if (!compact)
      for (const j of eagle ? [1] : [0, 1]) {
        body.cyl(rev ? m.brass! : m.steel, 18 * s, base - 24 - j * 62, 1 + j * 19, 3, 1.3, 'x')
        body.box(m.black, 18.7 * s, base - 24 - j * 62, 1 + j * 19, 0.5, 1, 4, 0, 0.53)
      }
  }
  body.panel(
    compact ? m.dark : m.steel,
    11,
    rev
      ? [
          [-69, base + 5],
          [-68, base - 10],
          [-64, base - 21],
          [-52, base - 30],
          [-37, base - 32],
          [-16, base - 29],
          [-8, base - 22],
          [-8, base - 16],
          [-19, base - 25],
          [-37, base - 28],
          [-50, base - 26],
          [-60, base - 18],
          [-63, base - 7],
          [-63, base + 5],
        ]
      : compact
        ? [
            [-70, base + 4],
            [-70, base - 28],
            [-66, base - 32],
            [-7, base - 32],
            [-7, base - 28],
            [-63, base - 28],
            [-65, base - 26],
            [-65, base + 4],
          ]
        : [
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
    const heel = eagle ? 'Plume' : compact ? 'SlateGrip' : 'Collar'
    const rearBody = ornament(body, m, heel, 0, 0, 0)
    if (compact) {
      for (const s of [-1, 1]) {
        body.box(m.dark, 15.22 * s, -16.33, -93, 2.17, 4.94, 68, 1.036)
        body.box(m.steel, 16.22 * s, -16.33, -83, 1.65, 2.622, 25, 0.784)
      }
      mag.box(m.rubber, 0, -120, 17, 37, 10, 54, 2.974)
    } else if (eagle) {
      mag.box(m.rubber, 0, -120, 18, 37, 12, 53, 3.82)
      for (const s of [-1, 1]) mag.box(m.steel, 18.35 * s, -121, 18, 1.33, 3.65, 41, 0.63)
    }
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
    if (eagle) {
      // Broad front shoulders taper into the polished back of the slide.
      const profile = new T.Shape(
        [
          [-17, -8],
          [-18, -6],
          [-18, 9],
          [-10, 17.5],
          [10, 17.5],
          [18, 9],
          [18, -6],
          [17, -8],
        ].map(([x, y]) => new T.Vector2(x, y))
      )
      bolt.put(
        m.paint,
        new T.ExtrudeGeometry(profile, {
          depth: 25 - z,
          bevelThickness: 0.93,
          bevelSize: 0.46,
          bevelSegments: 3,
        }),
        0,
        0,
        z + 1.15
      )
    } else {
      bolt.box(m.paint, 0, 2, (z + 31) / 2, width, top + 12, 27 - z, compact ? 1.5 : 3.7)
    }
    const rearSkin = eagle ? 'Talon' : compact ? 'Slate' : 'Cap'
    const integrated = ornament(bolt, m, rearSkin, 0, 0, 0)
    if (id === 0) ornament(bolt, m, 'Beacon', 0, 0, 0)
    if (id === 0)
      for (let i = 0; i < 6; i++) {
        bolt.box(m.dark, 0, top + 1, z + 17 + i * 8, 13, 1.3, 4, 1)
        bolt.box(m.black, 0, top + 1.6, z + 17 + i * 8, 10, 0.65, 3, 0.4)
      }
    bolt.box(m.steel, 0, top, (z + 32) / 2, width - 10, 2, 23 - z, 1)
    if (!ornament(bolt, m, 'Window', 0, top, -49)) {
      bolt.box(m.dark, 0, top, -49, 21, 3.5, 36, 1.4)
      bolt.box(m.edge, 0, top + 1, -49, 18, 2, 32, 0.8)
      bolt.box(m.steel, 0, top + 2, -49, 16, 0.35, 29, 0.15)
      for (let k = 0; k < 3; k++) bolt.box(m.black, 0, top + 2.25, -55 + k * 2.1, 9, 0.25, 0.55)
    }
    for (const s of [-1, 1]) {
      bolt.box(m.edge, s * (width / 2 - 3), top - 1.4, -57, 0.8, 0.6, 128, 0.2)
      if (!compact && !eagle) bolt.box(m.edge, s * 7.5, 10, 30, 7, 0.6, 1.5, 0.22)
      body.box(m.black, s * 16, -19, -21, 3, 7, 22, 1, -0.13)
      for (let j = 0; j < 5; j++) body.box(m.steel, s * 17.5, -19, -23 + j * 2, 1, 4, 1, 0.25)
    }
    if (!integrated) {
      bolt.box(m.black, 0, 2, 30, width - 7, 18, 3, 1)
      bolt.box(m.steel, 0, 3, 31.5, width - 10, 15, 3, 1)
      for (let i = 0; i < 6; i++) bolt.box(m.dark, 0, -2 + i * 2, 33, 13, 1, 1)
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < (id === 0 ? 2 : 1); j++)
        for (let i = 0; i < (j ? 6 : eagle ? 7 : 9); i++) {
          const offset = j ? z + 16 : eagle ? -47 : -14
          bolt.box(
            m.dark,
            (s * width) / 2,
            eagle ? 2 : 1.5,
            offset + i * (eagle ? 5.38 : 4),
            1.3,
            eagle ? 14 : 18,
            eagle ? 2.58 : 1.75,
            0.48,
            compact ? 0 : eagle ? -0.31 : 0.29
          )
        }
      bolt.put(
        m.marking,
        new T.PlaneGeometry(eagle ? 63 : 43, 9).rotateY((s * pi) / 2),
        s * (width / 2 + (eagle ? 1.1 : compact ? 0.1 : 1.04)),
        1.78,
        eagle ? -112 : -82
      )
      body.box(m.steel, s * 15.4, -18, -22, 4, 7, 26, 1.8, -0.13)
      body.cyl(m.dark, s * 15.5, -18, 12, 4.4, 4, 'x')
      body.cyl(m.dot, s * 17.8, -18, 12, 1.3, 0.7, 'x')
    }
    if (!compact && (!eagle || !rearBody)) {
      if (!ornament(body, m, 'Spur', 0, 0, 0)) {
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
    ironSight(bolt, m, z + 9, 18, sight, id, eagle && integrated)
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
    ornament(body, m, 'Heel', 0, 0, 0)
    ornament(body, { ...m, edge: m.brass! }, 'Oriole', 0, 0, 0)
    for (const end of [z + 3, z + 14, -96]) {
      body.cyl(m.dark, 0, 0, end, 14.94, 3.85)
      body.cyl(m.brass!, 0, 0, end + 1.72, 15.11, 0.96)
    }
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
    // Keep the crest local to the pin. Both Blender and fallback geometry
    // rotate as one piece, including the short neck below the thumb pad.
    if (!ornament(mechanism, { ...m, edge: m.brass! }, 'Spur', 0, 16.38, -24, 1.05, 0.996)) {
      mechanism.panel(
        m.steel,
        9,
        [
          [-4, 4],
          [7, 24],
          [20, 23],
          [16, 19],
          [5, 0],
        ],
        1.4
      )
    }
    mechanism.cyl(m.steel, 0, 0, 0, 5.9, 9, 'x')
    mechanism.panel(
      m.steel,
      7.18,
      [
        [-3, 0],
        [-2, 6],
        [4, 8],
        [8, 6],
        [5, -2],
      ],
      0.78
    )
    for (const s of [-1, 1]) {
      body.cyl(m.dark, s * 15.48, -8, 17, 3.91, 1.18, 'x')
      body.cyl(m.edge, s * 16.12, -8, 17, 2.91, 0.38, 'x')
      body.cyl(m.black, s * 16.34, -8, 17, 1.58, 0.24, 'x', 6)
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3
      const x = Math.sin(a) * 12,
        y = Math.cos(a) * 12
      bolt.cyl(m.dark, x, y, 0, 5.4, 47.2)
      for (const s of [-1, 1]) {
        bolt.put(m.edge, new T.TorusGeometry(5.06, 0.378, 6, 28), x, y, s * 23.697)
        bolt.cyl(m.black, x, y, s * 23.883, 4.673, 0.483)
      }
      bolt.cyl(m.brass!, x, y, 24.194, 4.172, 0.472)
      bolt.put(m.steel, new T.TorusGeometry(1.843, 0.184, 5, 20), x, y, 24.392)
      bolt.cyl(m.edge, x, y, 24.479, 1.459, 0.299)
      bolt.cyl(m.dark, x, y, 24.663, 0.511, 0.134)
      bolt.cyl(m.steel, Math.sin(a) * 20, Math.cos(a) * 20, -4, 3.6, 30)
    }
    // Keep the drum visually tethered to its frame throughout the reload.
    // The bright central boss and its hub spin with the outer chambers.
    for (const s of [-1, 1]) {
      bolt.cyl(m.steel, 0, 0, s * 25.4, 4.34, 5.41)
      bolt.cyl(m.edge, 0, 0, s * 28.19, 3.477, 0.696, 'z', 8)
      bolt.cyl(m.black, 0, 0, s * 28.51, 1.832, 0.883, 'z', 6)
    }
    strut.box(m.steel, -20.5, -12, -67, 41.4, 7.77, 7.33, 2.121)
    strut.box(m.paint, -20.5, -12, -64, 36.29, 4.807, 2.53, 0.84)
    strut.cyl(m.steel, -40.87, -12, -67, 5.64, 7.06)
    strut.cyl(m.edge, -40.87, -12, -71, 4.097, 1.52)
    bolt.cyl(m.paint, 0, 0, 0, 21, 46, 'z', 44)
    for (const s of [-1, 1]) bolt.cyl(m.steel, 0, 0, s * 21, 22, 2)
    ironSight(body, m, z + 12, 5, sight, id)
  } else {
    // Distinct Blender shells share the paint chosen in the shop. Only the
    // uncoated side panels receive the full directional wear texture.
    const coat = skin ? m.paint : m.paint.clone()
    if (!skin) {
      coat.map = coat.bumpMap = texture('receiver', id)
      coat.color.set(ak ? 0x565457 : 0x5c6976)
      coat.roughness = ak ? 0.565 : 0.493
      coat.bumpScale = 0.000079
    }
    const casing = { ...m, paint: coat }
    if (!ornament(body, casing, ak ? 'Ferry' : 'Bastion', 0, 0, 0)) {
      body.box(coat, 0, -16, -62, 40, 55, 200, 6)
      body.box(m.steel, 0, -37, -117, 45, ak ? 32 : 51, 82, 4)
    }
    if (ak) sideHandle(bolt, mechanism, m)
    else if (!ornament(bolt, m, 'BastionSlide', 0, 0, 0))
      for (const s of [-1, 1]) bolt.box(m.edge, s * 22, 0, -98, 2, 11, 59, 0.8)
    body.cyl(m.steel, 0, 0, -72, ak ? 17.8 : 19.4, 225, 'z', 32)
    for (const s of [-1, 1]) {
      body.put(
        m.marking,
        new T.PlaneGeometry(ak ? 35 : 41, ak ? 7 : 9).rotateY(s * pi * 0.5),
        (ak ? 20.85 : 23.97) * s,
        ak ? -42.8 : -38.1,
        ak ? -111 : -105
      )
    }
    // Camera-facing receiver, rear sight windage drum and sling swivel.
    if (ak) {
      // Rounded cover at the back of the stamped receiver. The only
      // charging grip on this variant is the one on the right flank.
      body.box(m.dark, 0, 12, 45.41, 32, 14, 9.11, 4.13)
      body.box(m.steel, 0, 13.8, 49.22, 19.45, 8.34, 5.97, 2.31)
      for (let i = 0; i < 3; i++) body.box(m.dark, 0, 11.76 + i * 1.92, 52.15, 13.4, 0.86, 0.63, 0.29)
    } else rearHandle(mechanism, m)
    body.box(m.black, 0, -14, 42, 42, 52, 6, 2)
    body.cyl(m.dark, 0, -12, 49, 22, 11)
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9
      body.box(m.steel, Math.cos(a) * 22, Math.sin(a) * 22 - 12, 49, 3, 4, 9, 0.6, 0, 0, a)
    }
    if (!ornament(body, m, ak ? 'Vernier' : 'Dial', 0, 38, 5)) {
      for (const side of [-1, 1]) {
        body.cyl(m.dark, side * 16, 38, 4, 9, 9, 'x')
        body.cyl(m.steel, side * 21, 38, 4, 6, 2, 'x')
        body.box(m.black, side * 22, 38, 4, 0.8, 2, 9, 0, 0.6)
        if (!ak) mechanism.cyl(m.black, side * 25, 16, 51, 3, 0.8)
      }
      body.cyl(m.steel, 0, 38, 17, 7, 6)
      body.cyl(m.dark, 0, 38, 20, 5, 2, 'z', 6)
      body.box(m.black, 0, 38, 21, 2, 8, 1)
    }
    if (ak) {
      // Round the comb and pull in the neck. Place the UV seam underneath
      // and follow the timber along its length even as the section flares.
      const cap = new T.PlaneGeometry(1, 1, 32, 32)
      const { position, uv } = cap.attributes
      for (let i = 0; i < position.count; i++) {
        const a = (uv.getX(i) * 2 - 1) * pi,
          t = 1 - uv.getY(i)
        const z = 45 + t * (held ? 228 : 275)
        const neck = Math.exp(-(((z - 95) / 38) ** 2))
        const width = 18.6 - 4.76 * neck + 3 * t
        const depth = 19.7 + (held ? 21 : 30) * t - 4 * neck
        const top = 1.5 - 0.157 * (z - 48) + 3.6 * Math.sin(t * t * pi) + (held ? 0 : 20 * t * t * t)
        const sn = Math.sin(a),
          cs = Math.cos(a)
        const x = width * Math.sign(sn) * Math.abs(sn) ** 0.814
        const y = top - depth * (1 - Math.sign(cs) * Math.abs(cs) ** 0.814)
        position.setXYZ(i, x, y, z)
        uv.setXY(i, 0.037 + t * 0.932, uv.getX(i))
      }
      cap.computeVertexNormals()
      body.put(stock, cap, 0, 0, 0)
      if (held) {
        // The shortened stock can rotate completely inside the FPS
        // frustum. Trace its actual last ring so even a grazing view
        // sees a closed rubber heel instead of the hollow timber mesh.
        const heel = new T.Shape()
        const center = 1.5 - 0.157 * (273 - 48) - 40.7
        for (let i = 0; i < 32; i++) {
          const j = position.count - 33 + i
          const x = position.getX(j)
          const y = position.getY(j)
          if (i === 0) heel.moveTo(x, y)
          else heel.lineTo(x, y)
        }
        heel.closePath()
        const layer = (mat: Mat, z: number, depth: number, bevel: number) => {
          const g = new T.ExtrudeGeometry(heel, {
            depth,
            bevelEnabled: true,
            bevelSize: bevel,
            bevelThickness: bevel,
            bevelSegments: 3,
          })
          const uv = g.attributes.uv
          for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 78, uv.getY(i) / 78)
          body.put(mat, g, 0, 0, z)
        }
        layer(m.steel, 271.6, 1.87, 1.25)
        layer(m.rubber, 275.4, 7.8, 1.86)
        for (let i = -2; i <= 2; i++)
          body.box(m.dark, 0, center + i * 8, 285.45, 36.5 - Math.abs(i) * 2.5, 4.4, 2.2, 1.07)
        for (const s of [-1, 1]) {
          const y = center + s * 28.3
          body.cyl(m.black, 0, y, 285.19, 5.38, 0.81)
          body.cyl(m.steel, 0, y, 285.56, 4.06, 0.68)
          body.cyl(m.dark, 0, y, 285.98, 2.56, 0.19, 'z', 6)
        }
      }
      // Recessed strap, collar and turned fastener.
      body.box(m.dark, 0, -15.47, 52, 38.8, 38.8, 8.51, 4)
      body.box(m.steel, 0, -15.47, 54.5, 39.4, 39.4, 1.8, 0.71)
      const tilt = 0.155
      body.box(m.dark, 0, -3, 80, 13.43, 2.61, 54.8, 1.2, tilt)
      body.box(m.steel, 0, -2.54, 79, 11.62, 2.47, 54.8, 1.19, tilt)
      body.put(m.black, new T.CylinderGeometry(4.3, 4.3, 1.78, 28).rotateX(tilt), 0, -3.12, 92)
      body.put(m.edge, new T.CylinderGeometry(3.64, 3.64, 1.38, 28).rotateX(tilt), 0, -2.59, 92)
      body.put(m.black, new T.BoxGeometry(0.89, 0.53, 6.54).rotateY(0.72).rotateX(tilt), 0, -1.93, 92)
    } else if (held) {
      body.cyl(m.steel, 0, -12, 112, 18, 129)
      for (let i = 0; i < 4; i++) body.cyl(m.dark, 0, -12, 58 + i * 9, 19, 5)
      // Close-up cheek pad. The central insert hides the seam on the
      // inner tube and the fine ribs pick up grazing light in focus mode.
      body.box(m.dark, 0, -14, 159, 45, 40, 102, 7)
      body.box(m.steel, 0, -13, 110, 46.3, 41, 6.41, 3.1)
      body.box(m.black, 0, 5.73, 157, 32.1, 3.94, 96, 1.93)
      body.box(m.rubber, 0, 7.44, 158, 30.95, 3.67, 93, 1.79)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 11; i++)
          body.box(m.dark, 7.43 * side, 9.27, 135 + i * 5.93, 13.51, 1.14, 2.29, 0.493, 0, 0.213 * side)
        body.box(m.steel, 16.47 * side, 5.62, 151, 1.58, 1.94, 83, 0.7)
      }
      body.box(m.dark, 0, 9.298, 121, 17, 1.51, 10, 0.73)
      body.cyl(m.black, 0, 10.01, 121, 4.1, 0.61, 'y')
      body.cyl(m.steel, 0, 10.337, 121, 3.37, 0.872, 'y')
      body.cyl(m.black, 0, 10.848, 121, 1.98, 0.303, 'y', 6)
    }
    body.cyl(m.dark, 0, 0, (z - 151) / 2, 10, -z - 151)
    // Different silhouettes at the far end are visible when the shop
    // model rotates. Stepped rings catch the same key light as the receiver.
    body.cyl(m.steel, 0, 0, z + 26, ak ? 13.8 : 14.7, 51)
    body.cyl(m.black, 0, 0, z + 0.46, 9, 1.5)
    body.cyl(m.dark, 0, 0, z + 2.13, ak ? 14.5 : 15.21, 4.11)
    body.cyl(m.black, 0, 0, z, 8, 0.41)
    body.cyl(m.edge, 0, 0, z + 46, 14.97, 2)
    if (ak) {
      for (const z0 of [7, 33, 41]) body.cyl(m.dark, 0, 0, z + z0, 14.88, 4.29)
      for (const s of [-1, 1]) {
        body.box(m.dark, 13.54 * s, 0, z + 19, 2.78, 15.4, 16, 1.22)
        body.box(m.black, 14.96 * s, 0, z + 19, 1, 11.61, 13, 0.39)
      }
    } else {
      for (let j = 0; j < 8; j++) {
        const a = (j * pi) / 4
        body.box(m.black, -14.37 * Math.sin(a), 14.37 * Math.cos(a), z + 17, 5.8, 1.64, 25, 0.74, 0, 0, a)
      }
      for (const z0 of [32, 37, 42]) body.cyl(m.dark, 0, 0, z + z0, 15.48, 2.33)
    }
    if (ak) {
      body.cyl(m.paint, 0, 8.4, -57.93, 18.91, 210.12)
      for (let i = 0; i < 4; i++) {
        const z = -34 - i * 33
        body.cyl(m.dark, 0, 8.4, z, 19.073, 8.637)
        body.cyl(m.steel, 0, 8.4, z, 19.73, 5.498)
      }
      body.box(m.steel, 0, 25, -10, 23, 7, 67, 2.12)
      for (const s of [-1, 1]) body.box(m.steel, 14 * s, 22, -14, 4, 9, 54, 1.73)
      body.cyl(m.steel, 0, 8.4, -157.92, 19.594, 7.03)
    } else {
      body.box(m.dark, 0, 19, -60, 24, 7, 208, 1)
      for (let i = 0; i < 20; i++) {
        body.box(m.steel, 0, 23, 35 - i * 10, 29, 6, 6, 0.6)
        if (i % 4 === 0) {
          body.cyl(m.dark, 0, 26.02, 35 - i * 10, 2.48, 0.204, 'y', 14)
          body.cyl(m.edge, 0, 26.14, 35 - i * 10, 1.642, 0.144, 'y', 8)
          body.cyl(m.black, 0, 26.211, 35 - i * 10, 0.903, 0.229, 'y', 6)
        }
      }
    }
    if (ak) {
      body.cyl(m.steel, 0, 28, -304, 10, 298)
      body.cyl(m.dark, 0, 28, -174, 14.85, 11.2)
      body.cyl(m.edge, 0, 28, -169.72, 10.83, 4.311)
      // Carved timber, scalloped fingers and two darkened friction ridges.
      for (const upper of [false, true]) {
        const points = []
        for (let j = 0; j <= 28; j++) {
          const u = j / 28
          const radius =
            (upper ? 19.9 : 27.1) *
            (1 - (upper ? 0.16 : 0.116) * Math.sin(u * pi) ** 2 - 0.081 * Math.exp(-((u - 0.79) ** 2) * 130))
          points.push(new T.Vector2(radius, (u - 0.5) * (upper ? 156 : 172)))
        }
        // Close both cut ends. Lathe UVs run around the ring by default,
        // whereas the stock fibres run down the length of the timber.
        points.unshift(new T.Vector2(0, points[0].y))
        points.push(new T.Vector2(0, points.at(-1)!.y))
        const geometry = new T.LatheGeometry(points, 32)
        const uv = geometry.attributes.uv
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i),
            v = uv.getY(i)
          uv.setXY(i, v * 0.94 + 0.02, (upper ? 0.16 : 0.61) + u * 0.435)
        }
        geometry.scale(1, 1, upper ? 0.833 : 1.028).rotateX(-pi / 2)
        body.put(stock, geometry, 0, upper ? 26.68 : 0, -259)
      }
      for (const s of [-1, 1]) {
        body.panel(
          m.dark,
          2,
          [
            [-182, 11],
            [-198, 14],
            [-312, 14],
            [-331, 10],
            [-313, 5],
            [-209, 5],
          ],
          0.92,
          21.94 * s
        )
        body.panel(
          stock,
          1.74,
          [
            [-189, 11],
            [-203, 12],
            [-311, 12],
            [-325, 10],
            [-311, 7],
            [-211, 7],
          ],
          0.731,
          22.32 * s
        )
        body.cyl(m.dark, s * 25, 2, -192, 4.79, 2.21, 'x')
        body.cyl(m.edge, s * 26.22, 2, -192, 2.772, 0.841, 'x')
        body.cyl(m.black, s * 26.672, 2, -192, 1.495, 0.668, 'x', 6)
      }
      for (const z of [-338.6, -179.4]) {
        body.cyl(m.steel, 0, 0, z, 27.95, 10.11)
        body.cyl(m.dark, 0, 26.8, z, 20.29, 10.08)
        for (const s of [-1, 1]) body.cyl(m.edge, 21.267 * s, 25.4, z, 2.687, 3.011, 'x', 11)
      }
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
      for (const s of [-1, 1]) {
        // Transverse ribs, interrupted by shadowed insets down the flanks.
        for (let i = 0; i < 23; i++) body.box(m.steel, 0, s * 32, -184 - i * 10, 25, 6, 6, 0.7)
        body.box(m.steel, s * 29, 0, -294, 7, 29, 223, 2.74)
        for (let i = 0; i < 7; i++) {
          const z0 = -203 - i * 30
          body.box(m.dark, s * 32.12, 0, z0, 2.17, 15.42, 25, 0.98, 0.13)
          body.box(m.black, s * 33.26, 0, z0, 1.18, 11.294, 20.24, 0.53, 0.13)
          body.box(m.edge, s * 33.43, 5.93, z0, 1.23, 1.32, 17, 0.53, 0.13)
        }
        for (const z0 of [-186, -261, -352, -401]) {
          body.cyl(m.dark, s * 32.84, 10.22, z0, 3.68, 2.34, 'x', 15)
          body.cyl(m.edge, s * 34.27, 10.22, z0, 2.68, 1.11, 'x', 12)
          body.cyl(m.black, s * 34.892, 10.22, z0, 1.53, 0.55, 'x', 6)
        }
      }
      for (const end of [-414, -173]) {
        body.cyl(m.paint, 0, 0, end, 35, 12, 'z', 16)
        body.cyl(m.dark, 0, 0, end + (end === -414 ? -6 : 6), 33.28, 4.14, 'z', 16)
      }
    }
    const front = ak ? -475 : -437
    if (ak) {
      body.panel(
        m.steel,
        19,
        [
          [front - 11, 0],
          [front - 7, 45],
          [front + 7, 45],
          [front + 17, 0],
        ],
        1.7
      )
      for (const side of [-1, 1]) {
        body.box(m.dark, side * 9.2, 31, front + 1, 4, 36, 8, 1.63)
        body.cyl(m.steel, side * 11.2, 20, front + 1, 4.1, 3, 'x')
      }
    } else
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
    body.box(m.dark, 0, 34, 0, 28, 24, 21, 2)
    body.box(m.paint, 0, 48, 3, 34, 13, 19, 2)
    ironSight(body, m, front, 3, sight, id)
    // Carry the stamped channels around a continuous bend on the AK.
    // Each raised strip follows the same arc as the silhouette.
    if (ak) {
      const edge = (u: number, start: number, end: number) =>
        Array.from({ length: 11 }, (_, i) => {
          const t = start + (end - start) * i * 0.1
          return [-77 - 71 * u - (44 - 2 * u) * t * t, -45 - (165 - 23 * u) * t]
        })
      const band = (l: number, r: number, a = 0, b = 1) => [...edge(l, a, b), ...edge(r, b, a)]
      mag.panel(m.dark, 32, band(0, 1), 1.64)
      for (const s of [-1, 1]) {
        for (const t of [0.08, 0.29, 0.51, 0.73, 0.91]) {
          mag.panel(m.steel, 3.12, band(t - 0.024, t + 0.024, 0.093, 0.954), 0.82, s * 16.1)
        }
        for (const t of [0.16, 0.22]) {
          mag.panel(m.steel, 3.95, band(0.03, 0.97, t, t + 0.012), 0.61, s * 16.29)
        }
      }
      mag.box(m.dark, 0, -199, -156, 35, 8.28, 78, 2.65, 0.317)
      mag.box(m.steel, 0, -202.52, -157.2, 35.89, 2.25, 78, 1, 0.317)
    } else {
      mag.panel(
        m.dark,
        32,
        [
          [-148, -45],
          [-79, -45],
          [-81, -135],
          [-95, -188],
          [-160, -176],
          [-149, -126],
        ],
        2
      )
      for (const s of [-1, 1]) {
        for (const y of [-81, -109, -138]) {
          mag.box(m.steel, 15.9 * s, y, -116 + (y + 81) * 0.08, 3.6, 3.14, 68, 1.17, 0.11)
        }
        for (const z0 of [-89, -106, -129, -145]) {
          mag.box(m.steel, 16 * s, -106, z0, 3.35, 73, 4.27, 1.42, 0.044)
          mag.box(m.steel, 16 * s, -156, z0 - 7.47, 3.35, 39, 4.27, 1.42, 0.237)
        }
        mag.box(m.rubber, 16.3 * s, -154, -123, 3.27, 20, 26, 1.61, 0.232)
        for (let i = 0; i < 3; i++)
          mag.box(m.dark, 18.1 * s, -148 - i * 5, -121 - i, 1.76, 2.2, 21, 0.8, 0.15)
      }
      mag.box(m.rubber, 0, -181, -127, 37, 12, 74, 3.866, 0.17)
      mag.box(m.steel, 0, -176, -126, 35.52, 2.36, 73, 0.98, 0.17)
    }
    mag.box(m.black, 0, -43.81, -113, 30.52, 4.116, 67, 1.92)
    for (const s of [-1, 1]) {
      mag.box(m.steel, 12.2 * s, -43.16, -113, 5.88, 7.15, 64, 1.944)
      mag.box(m.dark, 16.12 * s, -53, -112, 2.5, 3.45, 64, 1.161)
    }
    if (!held) {
      if (!ak) {
        // A cheek rest with an open triangular space and sloping lower rib.
        body.cyl(m.steel, 0, -12, 136, 19, 174)
        for (let i = 0; i < 4; i++) body.cyl(m.dark, 0, -12, 58 + i * 9, 19.6, 5)
        body.panel(
          m.dark,
          46,
          [
            [111, 9],
            [298, 10],
            [314, 4],
            [314, -34],
            [156, -35],
            [110, -24],
          ],
          3.21
        )
        body.panel(
          m.dark,
          41,
          [
            [273, -29],
            [313, -27],
            [313, -105],
            [275, -99],
            [259, -83],
          ],
          3.14
        )
        body.panel(
          m.dark,
          22,
          [
            [133, -30],
            [175, -29],
            [283, -85],
            [284, -104],
            [256, -94],
            [173, -54],
          ],
          2.72
        )
        body.box(m.rubber, 0, 10, 212, 44, 12, 147, 4.91)
        for (const s of [-1, 1]) {
          body.panel(
            m.paint,
            6,
            [
              [119, 6],
              [286, 6],
              [305, -9],
              [299, -22],
              [155, -24],
              [119, -17],
            ],
            2.144,
            s * 22.78
          )
          body.panel(
            m.dark,
            3.73,
            [
              [191, 1],
              [270, 1],
              [286, -9],
              [278, -16],
              [196, -16],
            ],
            1.08,
            s * 25.66
          )
          body.box(m.steel, s * 27, -7, 235, 2.42, 6.76, 77, 1.02)
          for (let i = 0; i < 5; i++)
            body.box(m.dark, 25.92 * s, -8, 133 + i * 9, 3.92, 17.56, 5.45, 1.52, 0.215)
          body.cyl(m.dark, s * 26, -10, 295, 6.32, 4, 'x')
          body.cyl(m.edge, s * 28.04, -10, 295, 4, 1.245, 'x')
          body.cyl(m.black, s * 28.83, -10, 295, 2.54, 0.65, 'x', 6)
          body.box(m.steel, s * 20.49, -57, 284, 3, 18, 34, 1.36)
          body.box(m.black, s * 22.07, -57, 284, 1.82, 11, 24, 0.836)
          body.box(m.steel, s * 11, -67.54, 224, 3.2, 4.21, 73, 1.39, 0.479)
        }
      } else {
        body.box(m.dark, 0, -71, 314, 44, 101, 7, 3.48)
        for (const s of [-1, 1]) {
          body.cyl(m.dark, 20.3 * s, -64, 287, 9.5, 3.94, 'x')
          body.cyl(m.steel, 22.57 * s, -64, 287, 7.88, 1.91, 'x')
          body.cyl(m.black, 23.52 * s, -64, 287, 4.16, 0.85, 'x', 8)
          body.put(m.steel, new T.TorusGeometry(9.1, 1.35, 6, 24).rotateY(pi * 0.5), 24.39 * s, -72, 287)
        }
      }
      body.box(m.rubber, 0, ak ? -73 : -50, 321, 47, ak ? 110 : 130, 19, 5)
      for (let j = 0; j < 7; j++) body.box(m.dark, 0, (ak ? -36 : -4) - j * 14, 330.71, 38, 5.29, 3.74, 1.71)
    }
  }
  const fittings = m.steel.clone()
  fittings.color.set(0xffffff)
  fittings.vertexColors = true
  for (const piece of [body, bolt, mag, strut, mechanism]) {
    piece.polish(m.paint)
    piece.tintGroup([m.steel, m.edge], fittings)
  }
  body.bake(root, 'frame')
  const action = bolt.bake(root, rev ? 'cylinder' : 'slide')
  if (rev) action.position.set(0, -12, -40)
  const yoke = rev ? strut.bake(root, 'carrier') : null
  if (yoke) yoke.visible = false
  const magazine = mag.bake(root, 'magazine')
  const hammer = rev ? mechanism.bake(root, 'hammer') : undefined
  hammer?.position.set(0, -8, 17)
  const chargingHandle = rifle ? mechanism.bake(root, 'chargingHandle') : undefined
  return { root, action, magazine, z, sight, yoke, hammer, chargingHandle }
}
export function gunModel(id: number, skin: number) {
  const { root } = assemble(id, skin, false)
  const centered = new T.Group()
  root.position.copy(new T.Box3().setFromObject(root).getCenter(new T.Vector3())).negate()
  centered.add(root)
  return centered
}
