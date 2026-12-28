import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Kit } from './props'
import { createSeededRandom } from './random'

// Car-local space is in metres with +Z towards the nose. One mesh for each
// surface type per wreck, including all its frame tubes and panel seams.
type XYZ = [number, number, number]
type Patch = (u: number, v: number) => XYZ
const { PI, sin, cos, abs, max, min, exp } = Math
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const fade = (a: number, b: number, t: number) => {
  const x = max(0, min(1, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}
function tile(mode: 'paint' | 'windshield' | 'side' | 'rear' | 'roof') {
  const g = document.createElement('canvas').getContext('2d')!
  const horizontal = mode === 'roof'
  const glass = mode !== 'paint' && !horizontal
  const w = (g.canvas.width = glass ? 1024 : 2048),
    h = (g.canvas.height = horizontal ? 1024 : 512)
  const rnd = createSeededRandom(horizontal ? 183 : mode === 'rear' ? 557 : 374)
  const gradient = g.createLinearGradient(0, 0, 0, h)
  if (glass) {
    gradient.addColorStop(0, '#112027')
    gradient.addColorStop(0.16, '#4b6673')
    gradient.addColorStop(0.58, '#172c37')
    gradient.addColorStop(1, '#0e1316')
  } else {
    gradient.addColorStop(0, '#fffeec')
    gradient.addColorStop(0.56, '#f6ece2')
    gradient.addColorStop(0.87, horizontal ? '#faf5ef' : '#bda994')
    gradient.addColorStop(1, horizontal ? '#e4d3c1' : '#7f7062')
  }
  g.fillStyle = gradient
  g.fillRect(0, 0, w, h)
  // Cracked glazing, rain trails, and urban reflections.
  if (glass) {
    g.save()
    g.transform(1, -0.24, 0.33, 1, 0, 0)
    for (let i = 0; i < 18; i++) {
      const x = rnd() * 1200 - 300,
        y = rnd() * 360 - 180,
        s = rnd() * 128 + 29
      g.fillStyle = 'rgba(6,13,16,.43)'
      g.fillRect(x, y, s, 746)
      for (let j = 0; j < 5; j++)
        for (let a = 0; a < 3; a++) {
          g.fillStyle = rnd() > 0.95 ? 'rgba(248,213,153,.33)' : 'rgba(121,183,194,.13)'
          g.fillRect(x + 8 + s * 0.3 * a, y + 12 + j * 44, s * 0.18, 23)
        }
    }
    g.restore()
    for (let i = 0; i < 18; i++) {
      g.fillStyle = 'rgba(180,201,210,.08)'
      const x = rnd() * w
      g.fillRect(x, 0, rnd() * 4, rnd() * h)
    }
    if (mode === 'rear') {
      // Heating elements sit behind the surface dirt on the rear window.
      for (let j = 1; j < 15; j++) {
        g.strokeStyle = '#aa67427c'
        g.lineWidth = 1.2
        g.beginPath()
        g.moveTo(0, j * 34)
        g.quadraticCurveTo(512, j * 34 - 9, 1024, j * 34)
        g.stroke()
      }
    } else {
      const x = mode === 'side' ? 657 : 327,
        y = mode === 'side' ? 277 : 301
      const paths: number[][][] = []
      for (let j = 0; j < 15; j++) {
        const angle = (2 * PI * (j + 0.23 * rnd())) / 15
        let a = x,
          b = y
        const path = []
        g.beginPath()
        g.moveTo(a, b)
        const length = 3 + rnd() ** 2 * 20
        for (let i = 0; i < length; i++) {
          const d = angle + (rnd() - 0.5) * 0.76,
            l = 8 + rnd() * 16
          a += cos(d) * l
          b += sin(d) * l
          path.push([a, b])
          g.lineTo(a, b)
        }
        paths.push(path)
        g.strokeStyle = '#a4c3d1b0'
        g.lineWidth = 0.8 + rnd() * 1.55
        g.stroke()
      }
      for (let i = 0; i < 15; i++)
        for (let j = 0; j < 9; j++) {
          const a = paths[i][j],
            b = paths[(i + 1) % 15][j]
          if (!a || !b || rnd() < 0.3) continue
          g.lineWidth = 0.8 + rnd() * 0.8
          g.beginPath()
          g.moveTo(a[0], a[1])
          g.lineTo(b[0], b[1])
          g.stroke()
        }
      g.fillStyle = '#030708'
      g.beginPath()
      g.ellipse(x, y, 18, 13, 0.1, 0, PI * 2)
      g.fill()
    }
  } else {
    for (let i = 0; i < (horizontal ? 970 : 810); i++) {
      const x = rnd() * w,
        y = rnd() * h,
        r = 4 + rnd() ** 2 * 55
      const f = g.createRadialGradient(x, y, 1, x, y, r)
      f.addColorStop(0, 'rgba(38,23,19,' + (0.055 + rnd() * 0.145) + ')')
      f.addColorStop(1, 'rgba(38,23,19,0)')
      g.fillStyle = f
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < 37; i++) {
      const x = rnd() * w,
        y = rnd() * h,
        r = 4 + rnd() ** 2 * 35
      for (let j = 0; j < 75; j++) {
        g.fillStyle = j % 3 ? '#341c12be' : '#8d321780'
        g.fillRect(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, rnd() * 5, rnd() * 3)
      }
    }
    // Gravity streaks on the doors, fine abrasions and beaded rain above.
    if (horizontal) {
      for (let i = 0; i < 41; i++) {
        const x = w * rnd(),
          y = h * rnd(),
          end = x + (rnd() - 0.5) * 235
        g.beginPath()
        g.moveTo(x, y)
        g.quadraticCurveTo((x + end) * 0.5, y + 2, end, y + (rnd() - 0.5) * 29)
        g.strokeStyle = i % 4 ? '#523c245b' : '#fff8e4bb'
        g.lineWidth = 0.6 + 0.94 * rnd()
        g.stroke()
      }
      for (let i = 0; i < 2700; i++) {
        const x = w * rnd(),
          y = h * rnd(),
          radius = 0.45 + 1.65 * rnd()
        g.fillStyle = '#634d3647'
        g.beginPath()
        g.arc(x, y, radius, 0, 2 * PI)
        g.fill()
        g.fillStyle = '#ffffefcc'
        g.fillRect(x - 0.42, y - radius, 1.1, 0.7)
      }
    } else
      for (let i = 0; i < 200; i++) {
        const x = rnd() * w,
          y = h * (1 - rnd() ** 2)
        g.fillStyle = '#29190777'
        g.fillRect(x, y, rnd() * 3, 3 + rnd() * 38)
      }
  }
  for (let i = 0; i < 8300; i++) {
    const x = rnd() * w,
      y = rnd() * h
    g.fillStyle = glass ? '#bdc9cc66' : rnd() < 0.5 ? '#43240d57' : '#ffffff7a'
    g.fillRect(x, y, rnd() * 2 + 0.35, rnd() * 2 + 1)
  }
  const t = new T.CanvasTexture(g.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// A separate linear map for weathering. Mud and oxidation dull a surface
// even where a clear, reflective patch borders it on the same door.
function weathering(paint: T.CanvasTexture) {
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')!
  canvas.width = paint.image.width
  canvas.height = paint.image.height
  c.drawImage(paint.image, 0, 0)
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height),
    d = pixels.data
  for (let i = 0; i < d.length; i += 4) {
    const rough = Math.min(244, 93 + (255 - d[i + 1]) * 1.04)
    d[i] = d[i + 1] = d[i + 2] = rough
  }
  c.putImageData(pixels, 0, 0)
  const tex = new T.CanvasTexture(canvas)
  tex.anisotropy = 4
  return tex
}

class Shell {
  private batches = new Map<T.Material, T.BufferGeometry[]>()
  add(m: T.Material, c: number, source: T.BufferGeometry) {
    const g = source.index ? source.toNonIndexed() : source
    const colors = new Float32Array(g.attributes.position.count * 3),
      tint = new T.Color(c)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!this.batches.has(m)) this.batches.set(m, [])
    this.batches.get(m)!.push(g)
  }
  surface(
    m: T.Material,
    c: number,
    w: number,
    h: number,
    point: Patch,
    layout?: 'side' | 'top' | 'pillar' | 'end'
  ) {
    const g = new T.PlaneGeometry(1, 1, w, h),
      p = g.attributes.position
    for (let y = 0; y <= h; y++)
      for (let x = 0; x <= w; x++) p.setXYZ(y * (w + 1) + x, ...point(x / w, y / h))
    if (layout) {
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i)
        const u = layout === 'end' ? x : z
        const v =
          layout === 'top'
            ? 0.5 + x / 2.05
            : layout === 'pillar'
              ? 0.22 + (y - 0.92) / 2.05
              : (y - 0.135) / 0.912
        g.attributes.uv.setXY(i, 0.5 + u / 4.1, v)
      }
    }
    g.computeVertexNormals()
    this.add(m, c, g)
  }
  bead(m: T.Material, c: number, r: number, points: XYZ[]) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    this.add(m, c, new T.TubeGeometry(path, max(3, points.length), r, 5, false))
  }
  part(
    m: T.Material,
    c: number,
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    this.add(m, c, g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z))
  }
  block(
    m: T.Material,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0
  ) {
    this.part(m, c, new RoundedBoxGeometry(w, h, d, 1, 0.012), x, y, z, 0, ry, rz)
  }
  finish(k: Kit, detail = false) {
    for (const [m, pieces] of this.batches) {
      const g = mergeGeometries(pieces)
      g.userData.detail = detail
      if (!detail) g.userData.vehicleSurface = m.userData.glazing ? 'glass' : 'metal'
      k.part(g, m, 0xffffff, 0, 0, 0, 1, 1, 1)
      for (const p of pieces) p.dispose()
    }
  }
}

// Share generated maps only among cars whose lifetime is the same district.
const maps = new WeakMap<Kit, T.CanvasTexture[]>()
export function taxi(k: Kit, n: number, loaded = false) {
  const cab = n === 0 && !loaded
  const paint = loaded ? 0x7b302b : ([0xffb418, 0x5e2834, 0xd2d2c0, 0x304d57][n] ?? 0xd29e12)
  const black = 0x101318,
    chrome = 0xadb4b6,
    white = 0xffffff
  const mat = (roughness: number, metalness: number, map: T.Texture | null = null) =>
    new T.MeshStandardMaterial({ roughness, metalness, map, vertexColors: true, side: T.DoubleSide })
  if (!maps.has(k)) {
    const paint = tile('paint')
    const horizontal = tile('roof')
    maps.set(k, [
      paint,
      tile('windshield'),
      tile('side'),
      weathering(paint),
      tile('rear'),
      horizontal,
      weathering(horizontal),
    ])
  }
  const [enamel, wind, side, rough, rear, skyward, topRough] = maps.get(k)!
  const coat = mat(1, 0.19, enamel),
    rubber = mat(0.79, 0.02),
    trim = mat(0.23, 0.7)
  const frontGlass = mat(0.255, 0.16, wind),
    sideGlass = mat(0.22, 0.28, side)
  const lights = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  frontGlass.envMapIntensity = 0.35
  sideGlass.envMapIntensity = 0.39
  coat.bumpMap = enamel
  coat.bumpScale = 0.0016
  coat.roughnessMap = rough
  const rearGlass = mat(0.28, 0.23, rear)
  rearGlass.envMapIntensity = 0.36
  const deck = mat(0.91, 0.22, skyward)
  deck.bumpMap = skyward
  deck.bumpScale = 0.00054
  deck.roughnessMap = topRough
  const mirror = mat(0.105, 0.86)
  for (const pane of [frontGlass, sideGlass, rearGlass, lights, mirror]) pane.userData.glazing = true
  mirror.envMapIntensity = 1.58
  const door = cab ? coat.clone() : coat
  if (cab) {
    // Ink is on the panel, underneath the existing dirt and scratches.
    door.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        vec2 metric=vMapUv*vec2(4.1,.912)+vec2(-2.05,.135);
        vec2 checkCell=(metric-vec2(-1.014,.68))/.039;
        if(checkCell.x>=0. && checkCell.x<52. && checkCell.y>=0. && checkCell.y<2.){
          float edge=min(min(fract(checkCell.x),1.-fract(checkCell.x)),min(fract(checkCell.y),1.-fract(checkCell.y)));
          float coverage=smoothstep(0.,min(.15,length(fwidth(checkCell))*.62),edge);
          vec3 ink=vec3(.008,.038,.066)*texture2D(map,vMapUv).rgb;
          diffuseColor.rgb=mix(diffuseColor.rgb,ink,coverage*(1.-mod(floor(checkCell.x)+floor(checkCell.y),2.)));
        }
      `
      )
    }
  }
  frontGlass.bumpMap = wind
  frontGlass.bumpScale = 0.0007
  const b = new Shell(),
    detail = new Shell()
  const damage = loaded ? 0.37 : cab ? 1 : n === 1 ? 0.35 : 0.8
  const dent = (x: number, z: number) =>
    damage * exp(-((x + (loaded ? -0.36 : 0.41)) ** 2 * 6 + (z - 1.76) ** 2 * 9))
  const front = (x: number) => 2.078 - 0.189 * x * x - 0.55 * x ** 12
  const back = (x: number) => -2.03 + 0.14 * x * x + 0.5 * x ** 12
  const along = (x: number, t: number) => mix(back(x), front(x), t)
  const belt = (z: number) => 0.928 - 0.035 * z - 0.118 * fade(1.25, 2.09, z) - 0.074 * fade(-1.62, -2.1, z)
  const top = (x: number, z: number) => {
    const u = abs(x)
    const crumple = dent(x, z) * (0.04 + 0.062 * sin(19 * z + 7 * x) + 0.023 * cos(32 * x - 23 * z))
    return (
      belt(z) +
      0.049 * (1 - u * u) +
      0.024 * exp(-((u - 0.57) ** 2 * 330)) -
      0.03 * fade(0.76, 0.904, u) +
      crumple
    )
  }
  const arch = (z: number) => {
    const r = abs(abs(z) - 1.272)
    return 0.174 + 0.17 * fade(0.415, 0.362, r) + Math.sqrt(max(0, 0.367 ** 2 - r * r))
  }
  const panelX = (z: number, t: number) =>
    0.84 +
    0.048 * (1 - (1 - t) ** 3) -
    0.051 * t ** 3 +
    0.009 * exp(-((t - 0.2) ** 2 * 440)) +
    0.002 * sin(z * 2) * sin(t * PI)
  // Hood and boot lid, with longitudinal creases, buckled hood and seams.
  b.surface(
    deck,
    paint,
    46,
    54,
    (u, v) => {
      const x = (u - 0.5) * 1.68,
        z = along(x, 1 - v)
      return [x, top(x, z), z]
    },
    'top'
  )
  for (const s of [-1, 1]) {
    const seam: XYZ[] = []
    for (let j = 0; j <= 12; j++) {
      const z = 1.965 - j * 0.088,
        x = s * (0.56 + (0.112 * j) / 12)
      seam.push([x, top(x, z) + 0.004, z])
    }
    detail.bead(rubber, black, 0.005, seam)
    // Side panels are cut out over the wheel wells.
    const flank: Patch = (u, v) => {
      const z = along(0.84, u),
        y = mix(top(s * 0.84, z), arch(z), v)
      return [s * panelX(z, v), y, z]
    }
    b.surface(door, paint, 126, 21, flank, 'side')
    for (const rz of [-1, 1]) {
      const lip: XYZ[] = []
      for (let i = 0; i <= 20; i++) {
        const a = (i * PI) / 20
        lip.push([s * 0.875, 0.337 + 0.359 * sin(a), rz * 1.272 + 0.367 * cos(a)])
      }
      b.bead(rubber, black, 0.016, lip)
      detail.bead(
        trim,
        paint,
        0.012,
        lip.map(([x, y, z]) => [x, y + 0.014, z])
      )
      b.surface(rubber, 0x131718, 18, 1, (u, v) => [
        s * mix(0.874, 0.732, v),
        0.338 + 0.36 * sin(u * PI),
        rz * 1.272 + 0.367 * cos(u * PI),
      ])
      b.part(
        rubber,
        black,
        new T.CylinderGeometry(0.365, 0.365, 0.13, 22),
        s * 0.641,
        0.34,
        rz * 1.272,
        0,
        0,
        PI / 2
      )
    }
    // Horizontal shut lines under the doors and lower rocker panel.
    b.bead(rubber, black, 0.011, [
      [s * 0.863, 0.215, -0.897],
      [s * 0.864, 0.205, 0],
      [s * 0.867, 0.215, 0.886],
    ])
    b.bead(trim, paint, 0.014, [
      [s * 0.869, 0.251, -0.895],
      [s * 0.877, 0.235, 0],
      [s * 0.873, 0.249, 0.89],
    ])
    for (const z of [-0.94, -0.091, 0.874]) {
      const points: XYZ[] = []
      for (let j = 0; j <= 8; j++) {
        const f = j / 8,
          depth = z + 0.075 * f * f
        points.push([s * (panelX(depth, f) + 0.004), mix(belt(z), 0.228, f), depth])
      }
      detail.bead(rubber, 0x25201e, 0.005, points)
    }
    for (const z of [-0.84, 0.049]) {
      detail.block(rubber, black, s * 0.887, 0.821, z, 0.019, 0.046, 0.178)
      detail.block(trim, chrome, s * 0.907, 0.828, z, 0.028, 0.026, 0.155)
    }
  }

  // The bumper wraps back toward both fenders. Front lamp and grille patches
  // follow the same curvature so their chrome edges sit flush on the paint.
  for (const f of [front, back]) {
    const dir = f === front ? 1 : -1
    b.surface(
      coat,
      paint,
      38,
      9,
      (u, v) => {
        const x = (u - 0.5) * 1.68,
          z = f(x)
        const edge = fade(0.62, 0.84, abs(x))
        const depth = 0.027 * sin(v * PI) - 0.031 * v ** 5 - 0.019 * exp(-((v - 0.54) ** 2 * 440))
        return [(x * panelX(z, v)) / 0.84, mix(top(x, z), 0.174, v), z + (1 - edge) * dir * depth]
      },
      'end'
    )
  }
  b.bead(trim, 0x6e766f, 0.013, [
    [-0.74, 0.76, -1.975],
    [-0.42, 0.754, -2.032],
    [0, 0.743, -2.069],
    [0.42, 0.754, -2.032],
    [0.74, 0.76, -1.975],
  ])
  b.bead(rubber, black, 0.023, [
    [-0.796, 0.249, -1.935],
    [-0.56, 0.26, -2.006],
    [0, 0.268, -2.057],
    [0.56, 0.26, -2.006],
    [0.796, 0.249, -1.935],
  ])
  b.block(trim, chrome, 0, 0.844, -2.056, 0.101, 0.077, 0.035)
  b.block(rubber, black, 0, 0.848, -2.072, 0.081, 0.056, 0.021)
  b.part(trim, 0x858c8d, new T.TorusGeometry(0.045, 0.008, 5, 20), -0.53, 0.214, -2.035)
  b.part(rubber, black, new T.CylinderGeometry(0.042, 0.042, 0.05, 16), -0.53, 0.214, -2.013, PI / 2)
  const grille: Patch = (u, v) => {
    const x = (u - 0.5) * mix(0.927, 0.681, v)
    return [x, 0.733 - 0.185 * v + 0.046 * x * x, front(x) + 0.042]
  }
  b.surface(rubber, 0x080d12, 26, 3, grille)
  function edge(path: Patch, v: number, depth = 0.007): XYZ[] {
    return Array.from({ length: 15 }, (_, i) => {
      const p = path(i / 14, v)
      p[2] += depth
      return p
    })
  }
  b.bead(trim, chrome, 0.012, edge(grille, 0))
  b.bead(trim, 0x8a8d89, 0.01, [grille(0, 0), ...edge(grille, 1), grille(1, 0)])
  for (let j = 1; j < 5; j++) detail.bead(trim, 0x47525c, 0.006, edge(grille, j / 5))
  for (let j = 0; j < 14; j++)
    detail.bead(trim, 0x35424a, 0.003, [grille((j + 0.5) / 14, 0), grille((j + 0.5) / 14, 1)])
  b.part(trim, chrome, new T.CylinderGeometry(0.057, 0.057, 0.02, 32), 0, 0.65, 2.133, PI / 2)
  b.part(rubber, 0x231520, new T.CylinderGeometry(0.046, 0.046, 0.02, 32), 0, 0.65, 2.145, PI / 2)
  const intake: Patch = (u, v) => {
    const x = (u - 0.5) * mix(0.79, 1.002, v)
    return [x, 0.419 - 0.145 * v, front(x) + 0.039]
  }
  b.surface(rubber, 0x070a0c, 18, 2, intake)
  for (let j = 1; j < 4; j++) detail.bead(trim, 0x30393c, 0.007, edge(intake, j / 4))
  b.bead(rubber, black, 0.021, [
    [-0.8, 0.22, 1.913],
    [-0.5, 0.224, 2.008],
    [0, 0.215, 2.076],
    [0.5, 0.224, 2.008],
    [0.8, 0.22, 1.913],
  ])
  b.block(rubber, black, 0, 0.488, 2.116, 0.56, 0.131, 0.033, 0, -0.03)
  b.block(rubber, black, 0, 0.625, -2.055, 0.57, 0.13, 0.04)
  const number = loaded ? '34 VU 418' : ['34 TFA 27', '34 AZ 916', '34 CT 743', '34 HV 811'][n]
  k.label(number, '#bcc2b8', '#141b20', 0, 0.488, 2.134, 0.526, 0.112, 0, -0.03)
  k.label(number, '#a3a9ac', '#111619', 0, 0.625, -2.078, 0.526, 0.112, PI)
  for (const s of [-1, 1]) {
    const lamp: Patch = (u, v) => {
      const x = s * (0.38 + 0.419 * u + 0.033 * (1 - v)),
        z = front(x)
      return [x, mix(0.746 + 0.047 * u - 0.043 * u * u, 0.596 + 0.071 * u * u, v), z + 0.032]
    }
    const on = s === 1 && cab
    b.surface(trim, 0x192331, 12, 3, lamp)
    b.surface(rubber, black, 12, 2, (u, v) => {
      const [x, y, z] = lamp(u, 0)
      return [x, y + 0.005, z - 0.039 * v]
    })
    b.bead(trim, chrome, 0.009, edge(lamp, 1))
    b.bead(on ? lights : trim, on ? 0xffddaa : chrome, 0.009, edge(lamp, 0, 0.016))
    for (const j of [0, 1]) {
      const [x, y, z] = lamp(0.278 + j * 0.319, 0.5)
      const a = s * (0.226 + j * 0.12)
      detail.part(trim, chrome, new T.TorusGeometry(0.057, 0.009, 8, 24), x, y, z + 0.012, 0, a)
      b.part(
        on ? lights : trim,
        on ? 0xffedc9 : 0x2d383e,
        new T.SphereGeometry(0.051, 16, 10).scale(1, 1, 0.66),
        x,
        y,
        z + 0.012,
        0,
        a
      )
      if (!on) b.part(trim, 0x6e5942, new T.SphereGeometry(0.019, 10, 7), x, y, z + 0.038)
    }
    detail.block(trim, 0x975117, s * 0.785, 0.702, front(0.785) + 0.069, 0.043, 0.054, 0.03, s * 0.44)
    b.block(rubber, black, s * 0.65, 0.36, front(0.65) + 0.039, 0.233, 0.126, 0.026, s * 0.265, s * 0.052)
    detail.part(
      trim,
      chrome,
      new T.TorusGeometry(0.044, 0.005, 6, 24),
      s * 0.66,
      0.358,
      front(0.66) + 0.059,
      0,
      s * 0.255
    )
    b.part(
      trim,
      0x344043,
      new T.SphereGeometry(0.042, 16, 8).scale(1, 1, 0.55),
      s * 0.66,
      0.358,
      front(0.66) + 0.055
    )
    const tail: Patch = (u, v) => {
      const x = s * (0.372 + 0.449 * u + 0.012 * v)
      return [x, 0.831 + 0.033 * u - v * (0.119 + 0.032 * u), back(x) - 0.043]
    }
    b.surface(trim, 0x9d1d18, 14, 4, tail)
    b.bead(trim, 0x701614, 0.012, edge(tail, 0, -0.015))
    b.bead(trim, 0x460b08, 0.012, edge(tail, 1, -0.015))
    b.bead(trim, chrome, 0.012, edge(tail, 0.53, -0.016).slice(0, 9))
    for (let i = 0; i < 4; i++) {
      const x = s * (0.614 + 0.037 * i)
      detail.part(
        trim,
        0xaf1c1b,
        new T.TorusGeometry(0.02, 0.005, 5, 12),
        x,
        0.788,
        back(x) - 0.048,
        0,
        -s * 0.31
      )
    }
    if (on) {
      k.sheet(k.bloom, 0xffd9a0, 0.588, 0.694, 2.177, 2.06, 1.54)
      k.sheet(k.bloom, 0xffe3ad, 0.588, 0.694, 2.174, 1.14, 0.562)
      k.lamp(0.592, 0.655, 2.422, 0xffd6a0, 3.3, 5.6)
    }
  }
  // Pillars follow a convex glass surface rather than a tilted box.
  const roofEdge = (t: number) => mix(0.492, -1.029, t)
  const roof: Patch = (u, v) => {
    const x = 2 * u - 1
    return [0.638 * x, 1.425 + 0.047 * (1 - x * x) + 0.042 * sin(v * PI), roofEdge(v)]
  }
  b.surface(deck, paint, 18, 14, roof, 'top')
  for (const end of [-1, 1]) {
    const windshield: Patch = (u, v) => {
      const angle = (u - 0.5) * 2,
        x = angle * mix(0.638, 0.821, v)
      const z = mix(end > 0 ? 0.492 : -1.029, end > 0 ? 1.159 : -1.634, v)
      return [
        x,
        mix(1.425 + 0.047 * (1 - angle * angle), top(x, z) - 0.004, v) + 0.023 * sin(v * PI),
        z + end * 0.084 * sin(v * PI) * (1 - angle * angle),
      ]
    }
    b.surface(end > 0 ? frontGlass : rearGlass, white, 22, 9, windshield)
    b.bead(rubber, black, 0.018, edge(windshield, 0, 0))
    b.bead(rubber, black, 0.023, edge(windshield, 1, 0))
    for (const u of [0, 1]) {
      const a = windshield(u, 0),
        c = windshield(u, 1)
      b.bead(trim, paint, 0.042, [a, windshield(u, 0.5), c])
      if (end > 0) {
        const l = u === 0 ? 0.025 : 0.491
        const w0 = windshield(l, 0.849),
          w1 = windshield(l + 0.386, 0.917)
        w0[2] += 0.017
        w1[2] += 0.014
        detail.bead(rubber, black, 0.009, [w0, w1])
        detail.bead(rubber, black, 0.008, [windshield(l + 0.447, 1), windshield(l + 0.258, 0.883)])
      }
    }
  }
  for (const s of [-1, 1]) {
    const window: Patch = (u, v) => {
      const z = mix(roofEdge(u), mix(1.159, -1.634, u), v)
      return [
        s * (mix(0.638, 0.821, v) + 0.014 * sin(v * PI) * sin(u * PI)),
        mix(1.425 + 0.042 * sin(u * PI), top(0.837, z) - 0.011, v),
        z,
      ]
    }
    b.surface(sideGlass, white, 21, 8, window)
    const rim = (v: number): XYZ[] => Array.from({ length: 16 }, (_, j) => window(j / 15, v))
    b.bead(trim, paint, 0.036, rim(0))
    b.bead(trim, chrome, 0.013, rim(1))
    for (const u of [0.477, 0.925]) {
      b.surface(
        u > 0.8 ? deck : rubber,
        u > 0.8 ? paint : black,
        3,
        8,
        (x, v) => {
          const p = window(u + (x - 0.5) * (u > 0.8 ? 0.14 : 0.05), v)
          p[0] += 0.009 * s
          return p
        },
        'pillar'
      )
    }
    b.bead(trim, black, 0.031, [
      [s * 0.782, 0.979, 0.837],
      [s * 0.885, 1, 0.883],
      [s * 0.958, 1.015, 0.858],
    ])
    // Cut the housing at its widest section. The rubber gasket and the
    // slightly convex mirror both face back towards the driver's eye.
    const angle = -s * 0.49
    const lens = (depth: number): XYZ => [s * 0.966 + sin(angle) * depth, 1.026, 0.84 + cos(angle) * depth]
    b.part(
      trim,
      paint,
      new T.SphereGeometry(1, 28, 16, 0, PI).scale(0.132, 0.07, 0.101),
      ...lens(0),
      0,
      angle
    )
    b.part(
      rubber,
      black,
      new T.CylinderGeometry(1, 1, 1, 34).rotateX(PI / 2).scale(0.131, 0.069, 0.021),
      ...lens(-0.01),
      0,
      angle
    )
    detail.part(
      rubber,
      0x363e43,
      new T.TorusGeometry(1, 0.047, 7, 38).scale(0.12, 0.06, 0.081),
      ...lens(-0.021),
      0,
      angle
    )
    b.part(
      mirror,
      0xbdd6de,
      new T.SphereGeometry(1, 32, 14, PI, PI).scale(0.115, 0.055, 0.009),
      ...lens(-0.022),
      0,
      angle
    )
    detail.bead(
      trim,
      chrome,
      0.005,
      Array.from({ length: 10 }, (_, i) => {
        const a = (0.07 + (0.45 * i) / 9) * PI
        const center = lens(0.101 * sin(a))
        center[0] += s * 0.132 * cos(a) * cos(angle)
        center[2] -= s * 0.132 * cos(a) * sin(angle)
        return center
      })
    )
  }
  if (cab) {
    b.block(rubber, black, 0, 1.512, -0.073, 0.528, 0.025, 0.205)
    b.block(trim, paint, 0, 1.58, -0.073, 0.478, 0.125, 0.171)
    for (const sign of [-1, 1])
      k.label(
        'TAKSİ',
        '#eea409',
        '#161411',
        0,
        1.58,
        -0.073 + sign * 0.09,
        0.424,
        0.101,
        sign === -1 ? PI : 0
      )
  }
  if (loaded) {
    // A family leaving Galata, suitcases tied to a two-bar carrier.
    for (const side of [-1, 1]) {
      const z = -0.221 + side * 0.388
      b.block(trim, chrome, 0, 1.587, z, 1.32, 0.052, 0.057)
      for (const edge of [-1, 1]) b.block(rubber, black, edge * 0.526, 1.505, z, 0.121, 0.154, 0.127)
      const x = side * 0.296
      const h = side > 0 ? 0.329 : 0.262
      b.block(door, side > 0 ? 0xb47442 : 0x3c5959, x, 1.613 + h / 2, -0.219, 0.575, h, 0.939)
      for (const a of [-1, 1]) {
        b.block(rubber, 0x45332a, x, 1.613 + h / 2, -0.219 + a * 0.292, 0.589, h + 0.021, 0.053)
        b.block(trim, 0xc6a871, x + a * 0.191, 1.609 + h / 2, 0.259, 0.054, 0.077, 0.024)
      }
      b.block(rubber, black, x, 1.605 + h / 2, 0.266, 0.148, 0.035, 0.047)
    }
  }
  b.bead(rubber, black, 0.007, [
    [0, 1.5, -0.868],
    [0, 1.683, -1.084],
    [0, 1.796, -1.228],
  ])

  // Radial tread, alloy spokes, hub bolts and brake discs.
  b.block(rubber, black, 0, 0.23, 0, 1.342, 0.163, 3.443)
  for (const s of [-1, 1])
    for (const sign of [-1, 1]) {
      const z = sign * 1.272,
        y = 0.316 + (s < 0 && (cab || loaded) ? 0.046 : 0)
      const wheel = (m: T.Material, c: number, g: T.BufferGeometry, x: number) => {
        ;(g instanceof T.TorusGeometry ? detail : b).part(m, c, g, x * s, y, z, 0, PI / 2)
      }
      wheel(rubber, 0x090d0e, new T.CylinderGeometry(0.335, 0.335, 0.19, 36).rotateX(PI / 2), 0.741)
      b.part(rubber, 0x171b1c, new T.TorusGeometry(0.263, 0.073, 7, 30), s * 0.787, y, z, 0, PI / 2)
      for (const r of [0.233, 0.269]) {
        wheel(rubber, 0x282d2f, new T.TorusGeometry(r, 0.004, 4, 24), 0.859)
      }
      wheel(trim, chrome, new T.TorusGeometry(0.197, 0.014, 6, 26), 0.862)
      wheel(trim, 0x343636, new T.CylinderGeometry(0.183, 0.183, 0.008, 28).rotateX(PI / 2), 0.844)
      for (let i = 0; i < 10; i++) {
        const a = (i * PI) / 5
        detail.part(
          trim,
          0x8b9193,
          new T.BoxGeometry(0.019, 0.178, 0.029),
          s * 0.868,
          y + cos(a) * 0.104,
          z + sin(a) * 0.104,
          a
        )
        if (i % 2 === 0)
          detail.part(
            trim,
            0x2e353b,
            new T.CylinderGeometry(0.012, 0.012, 0.019, 6),
            s * 0.89,
            y + cos(a) * 0.039,
            z + sin(a) * 0.039,
            0,
            0,
            PI / 2
          )
      }
      wheel(trim, chrome, new T.CylinderGeometry(0.059, 0.059, 0.026, 20).rotateX(PI / 2), 0.872)
      k.sheet(k.shadow, white, s * 0.788, 0.012, z, 1.17, 1.31, -PI / 2)
    }
  k.sheet(k.shadow, white, 0, 0.013, 0, 4.45, 7.8, -PI / 2)
  k.sheet(k.shadow, white, 0, 0.011, 0, 4.83, 9.9, -PI / 2)
  b.finish(k)
  detail.finish(k, true)
}
