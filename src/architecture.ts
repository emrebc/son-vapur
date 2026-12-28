import { Storefronts } from './shopfronts'
import { awning, casing, recess } from './shopDisplay'
import { flowerBox, marketDetails, produceWindow } from './balat'
import { trades } from './streets'
import { chapters } from './campaign'
import { sizes } from './signage'
import * as T from 'three'
import { isolation, lastShop } from './relief'
import { Kit } from './props'
import {
  sill,
  exterior,
  balcony,
  shutter,
  storefront,
  fascia,
  sidewalk,
  lampDetails,
  barricade,
  districtPrint,
  cordon,
  gallery,
} from './relief'
import { directions, type District } from './map'
import { createSeededRandom } from './random'

// Decals need the correct backing surface. Key by wall identity because
// street cells can share corners and may be reached in either direction.
// Choose a construction by trade and neighbourhood. Keep the opening
// street's original impact surface and vary the doors later in the route.
function closure(id: number, chapter: number, front: boolean, position: number) {
  switch (id) {
    case 0:
      return chapter === 3 ? 6 : 4
    case 2:
      return chapter === 3 ? 3 : 1
    case 3:
      return 5
    case 6:
      return chapter === 0 ? 6 : 5
    case 8:
      if (chapter === 0) return 7
      if (chapter === 1) return 3
      return front ? 1 : 6
    case 9:
      return [6, 2, 4, 4][chapter] ?? 4
    default:
      return (position + chapter) % 2 ? 2 : 0
  }
}

type Facade = 'glass' | 'closed' | 'residence' | 'gate' | 'secured'
export const facades = new WeakMap<object, Facade>()

const PI = Math.PI,
  steel = 0x393e41,
  iron = 0x1b2125,
  white = 0xffffff
const signs = [
  ['ECZANE', '#630d12', '#ffdbcd', 0xff2920],
  ['MAVİ BÜFE', '#04222e', '#88efff', 0x34cfff],
  ['HAN KAHVE', '#28180e', '#ffb44a', 0xff7734],
  ['KARAKÖY  BALIK', '#002530', '#78c9bf', 0x6ad7ec],
  ['BAKKAL', '#143025', '#abea97', 0x70dfb9],
  ['PASAJ', '#200c14', '#fd7284', 0xff3442],
  ['BERBER', '#112c31', '#c3dbd9', 0x8ad3fe],
  ['FIRIN', '#401d0b', '#ffb762', 0xff9241],
  ['SAHAF', '#151d20', '#c2ad7b', 0xffb04e],
  ['KIRTASİYE', '#281728', '#ffd1e6', 0xff7a8a],
] as const
const rooms = [
  'ACİL SERVİS',
  'RÖNTGEN',
  'KAN BANKASI',
  'CERRAHİ',
  'YOĞUN BAKIM',
  'RADYOLOJİ',
  'MORG',
  'DANIŞMA',
  'KARDİYOLOJİ',
  'TRİYAJ',
  'ECZANE',
  'PATOLOJİ',
  'DİYALİZ',
  'NÖROLOJİ',
  'KAN ALMA',
  'ORTOPEDİ',
  'TRAVMA',
  'İZOLASYON',
  'GÖZLEM',
  'BİYOKİMYA',
  'ANESTEZİ',
  'PERSONEL',
  'KARANTİNA',
  'DAHİLİYE',
  'TOMOGRAFİ',
  'ARŞİV',
  'FİZİK TEDAVİ',
  'PEDİATRİ',
  'REANİMASYON',
  'STERİL DEPO',
  'ULTRASON',
  'MR',
  'GÖĞÜS HASTALIKLARI',
  'İDARİ BİRİM',
  'SARGI ODASI',
  'BİYOLOJİ',
  'MUAYENE',
  'AMELİYATHANE',
  'GÜVENLİK',
  'KBB',
  'GÖZ KLİNİĞİ',
  'KALP DAMAR',
  'HEMŞİRE',
  'MÜŞAHEDE',
  'LABORATUVAR',
  'DEPO',
  'ÇAMAŞIRHANE',
  'KAZAN DAİRESİ',
]
const colors = [0xd6b58a, 0x92bbba, 0xb17462, 0x8c917f, 0xdad4b0, 0x967773]
const balat = [0xdc776b, 0xe5b846, 0x5797a0, 0xb1af7a, 0x996485, 0xcc7351, 0x78a2bc]

function banner() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 384
  const g = c.getContext('2d')!
  g.fillStyle = '#9b1419'
  g.fillRect(0, 0, 256, 384)
  g.fillStyle = '#eee5d3'
  g.beginPath()
  g.arc(128, 141, 68, 0, PI * 2)
  g.fill()
  g.fillStyle = '#9b1419'
  g.beginPath()
  g.arc(128, 160, 54, 0, PI * 2)
  g.fill()
  g.fillStyle = '#eee5d3'
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 34 : 13
    g.lineTo(128 + Math.sin((i * PI) / 5) * r, 225 - Math.cos((i * PI) / 5) * r)
  }
  g.fill()
  const rng = createSeededRandom(403)
  for (let i = 0; i < 1740; i++) {
    g.fillStyle = i % 3 === 1 ? '#1b10131a' : '#efe3d814'
    g.fillRect(256 * rng(), 384 * rng(), 2.5 * rng(), 13 * rng())
  }
  for (let x = 0; x < 256; x++) {
    const wave = 0.1 + 0.095 * Math.cos(0.085 * x)
    g.fillStyle = 'rgba(8,8,12,' + wave + ')'
    g.fillRect(x, 0, 1, 384)
  }
  g.fillStyle = '#25131379'
  g.fillRect(5, 0, 2, 384)
  g.fillRect(249, 0, 2, 384)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  const plane = new T.PlaneGeometry(1, 1, 47, 28),
    p = plane.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      t = 0.5 - y
    p.setXYZ(
      i,
      x - 0.14 * t * t,
      y + (y < -0.38 ? rng() ** 3 * 0.035 : 0),
      0.045 * Math.sin(x * 19 + y * 5) + 0.131 * t * t + 0.023 * Math.cos(x * 27 - y * 3)
    )
  }
  plane.computeVertexNormals()
  plane.userData.turkishFlag = true
  return { geo: plane, mat: new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide }) }
}
type DistrictPrint = ReturnType<typeof districtPrint>
function shop(
  k: Kit,
  n: number,
  s: number,
  print: DistrictPrint,
  trade = false,
  alternate = false,
  design = 0,
  firstMarket = false
) {
  const [, bg, fg, tint] = signs[n]
  const open = n % 3 === 1
  const market = k.index === 1 && n === 4
  const inset = (k.index === 0 || market) && open && !trade
  if (inset) recess(k, s, n)
  else {
    k.wall(n % 2 ? k.coastalPlaster : k.stone, 0x9c9383, 0, 1.73, 0.104, s, 3.47, 0.197)
    k.box(k.flat, iron, 0, 1.36, 0.199, s - 0.64, 2.71, 0.081)
    if (!trade && open) k.box(k.aged, 0x666f73, 0, 1.37, 0.242, s - 0.8, 2.52, 0.055)
  }
  if (trade) {
    lastShop(k, k.index === 1)
    // Consume the shutter scuff draws to preserve the surrounding district.
    for (let i = 0; i < 9; i++) k.rng()
  } else if (open) {
    if (!inset) k.box(k.glass, 0x08212a, 0, 1.239, 0.265, s - 0.88, 2.292, 0.031)
    storefront(k, s, n, alternate)
    if (market && firstMarket) produceWindow(k)
    for (const x of [-1.25, 0.08, 1.61]) k.box(k.metal, iron, x, 1.28, 0.31, 0.052, 2.453, 0.079)
    k.box(k.metal, steel, 0, 2.03, 0.329, s - 0.78, 0.053, 0.067)
    for (let i = 0; i < 4; i++) {
      const a = k.rng() * 0.35 - 0.174
      if (n === 7 && k.index === 0) {
        // Bread shelves are still visible through the surviving bakery pane.
        if (i === 0) barricade(k, 1.831, 0.963, 0.395, 1.86, 0.121, -0.46, 0x956741)
      } else if (k.index === 1 && (n === 7 || market)) {
        if (i < 2)
          barricade(
            k,
            1.446,
            1.385,
            0.388 + i * 0.054,
            2.786,
            0.136,
            i ? 0.494 : -0.451,
            i ? 0x94634a : 0xbf8e54
          )
      } else {
        barricade(
          k,
          -1.73,
          0.62 + i * 0.354,
          0.383 + i * 0.016,
          2.269,
          0.169 + i * 0.009,
          a,
          i % 2 ? 0x91664b : 0xab876e
        )
      }
    }
    const cx = n === 7 ? -0.661 : 0.824
    for (const side of [-1, 1])
      k.box(k.metal, 0x7d6453, cx + side * 0.14, 1.794, 0.354, 0.009, 0.526, 0.01, 0, 0, side * 0.523)
    k.box(k.wood, 0x49342c, cx, 1.447, 0.356, 0.902, 0.286, 0.023, 0, 0, 0.091)
    k.label(n === 4 ? 'DEVREN' : 'KAPALI', '#841713', '#cfbcb4', cx, 1.447, 0.369, 0.861, 0.25, 0, 0.091)
  } else {
    shutter(k, s, n, design)
    // Damage is part of the coating. Preserve the facade seed.
    for (let j = 0; j < 9; j++) k.rng()
  }
  const tilt = n === 2 ? -0.038 : n === 9 ? 0.023 : 0
  const [w, h, sx, sy] = sizes[n]
  const powered = n === 0 || n === 1 || (n === 5 && k.index === 0)
  const frame = n === 2 || n === 7 || n === 8 ? k.wood : k.alloy
  k.box(frame, powered ? 0x3e4347 : 0x624f36, sx, sy, 0.264, w + 0.126, h + 0.104, 0.269, 0, 0, tilt)
  if (k.index === 0 || market || (k.index === 1 && n === 5)) casing(k, n, tilt)
  if (n === 0) fascia(k, s, tilt, tint)
  else {
    for (const side of [-1, 1]) {
      const x = sx + side * w * 0.35
      k.box(k.metal, iron, x, sy, 0.24, 0.071, 0.68, 0.164)
      if (!powered) {
        k.pipe(steel, x, 3.416, 0.47, 0.035, 0.56, PI / 2)
        k.box(k.metal, iron, x, 3.38, 0.729, 0.349, 0.088, 0.143, -0.42)
        k.box(k.light, 0xf7d49c, x, 3.351, 0.691, 0.291, 0.043, 0.121, -0.42)
        k.sheet(k.bloom, 0xffcc89, x, 3.18, 0.438, 1.342, 0.765)
      }
    }
  }
  if (!alternate) print.sign(n, tilt)
  if (powered) {
    k.box(k.light, tint, sx, sy - h * 0.5 - 0.056, 0.431, w, 0.023, 0.03, 0, 0, tilt)
    k.lamp(sx, 2.59, 1.252, tint, n === 0 ? 39 : n === 1 ? 27 : 13, 7.75)
    k.sheet(k.bloom, tint, sx, sy, 0.49, w, 1.73)
    k.sheet(k.bloom, tint, sx, 0.112, 0.91, w * 0.88, 1.25, -PI / 2)
  } else k.lamp(sx, 3.24, 0.962, 0xffba76, 6.8, 5.44)
  if (n === 0 || (n === 7 && k.index !== 0) || n === 2) {
    const x = 2.431,
      z = 0.947,
      pastry = n === 7,
      cafe = n === 2
    const width = pastry ? 0.407 : 0.826,
      height = pastry ? 1.48 : 0.826,
      cy = 3.924 - height / 2
    k.pipe(steel, x, 4.082, 0.733, 0.046, 1.51, PI / 2)
    for (const a of [-1, 1]) k.pipe(steel, x, 3.984, z + a * width * 0.311, 0.029, 0.246)
    if (cafe) k.oval(k.metal, 0x614328, x, cy, z, 0.159, 0.827, 0.815)
    else k.box(k.metal, iron, x, cy, z, 0.172, height + 0.04, width + 0.04)
    for (const a of [-1, 1]) {
      const glyph = pastry ? 'blade|FIRIN' : cafe ? 'cup' : 'E'
      k.label(glyph, bg, fg, x + 0.091 * a, cy, z, cafe ? 0.48 : width, cafe ? 0.48 : height, (PI * a) / 2)
      if (!cafe) k.sheet(k.bloom, tint, x + 0.105 * a, cy, z, 1.56, 1.72, 0, (PI * a) / 2)
    }
    if (!cafe) k.box(k.light, tint, x, cy, z + width * 0.5 + 0.028, 0.082, height, 0.018)
  }
  if (market || n === 1 || n === 7 || n === 9) {
    if (k.index === 0 || market) return awning(k, n)
    for (let i = 0; i < 11; i++) {
      const color = i % 2 ? 0xb3ad91 : market ? 0x225845 : n === 1 ? 0x21626a : 0x8b2a21
      k.box(k.flat, color, (i - 5) * 0.502, 2.452, 0.831, 0.496, 0.049, 1.136, 0.247)
      k.box(k.flat, color, (i - 5) * 0.502, 2.238, 1.374, 0.496, 0.199, 0.051)
    }
  }
}
function residence(k: Kit, s: number, n: number) {
  k.wall(k.brick, 0xb9b3a8, 0, 1.66, 0.083, s, 3.303, 0.18)
  k.box(k.stone, 0xd9c8b2, 0, 0.42, 0.199, s, 0.52, 0.154)
  k.box(k.flat, 0x211916, -0.36, 1.403, 0.235, 1.64, 2.697, 0.074)
  for (const a of [-1, 1]) {
    k.box(k.metal, 0x443f38, a * 0.884 - 0.36, 1.459, 0.222, 0.124, 2.846, 0.171)
    k.box(k.wood, 0x795638, a * 0.366 - 0.36, 1.393, 0.278, 0.657, 2.514, 0.06)
    k.box(k.glass, 0x181f20, a * 0.366 - 0.36, 1.973, 0.324, 0.512, 0.924, 0.049)
    k.box(k.stone, 0xb6aa89, a * 0.366 - 0.36, 0.821, 0.324, 0.492, 0.832, 0.041)
    k.pipe(0x816641, a * 0.098 - 0.36, 1.321, 0.371, 0.027, 0.32)
  }
  k.label(String(24 + n), '#173143', '#ccdcd7', 0.879, 1.81, 0.289, 0.263, 0.202)
  k.box(k.stone, 0xb9ada2, -0.36, 2.888, 0.256, 2.128, 0.122, 0.541)
  k.box(k.glass, 0x16272b, 1.955, 1.711, 0.237, 1.11, 1.398, 0.08)
  for (let j = 0; j <= 6; j++) k.pipe(iron, 1.389 + j * 0.189, 1.702, 0.324, 0.031, 1.434)
  for (const y of [1.07, 2.35]) k.box(k.metal, iron, 1.951, y, 0.338, 1.31, 0.047, 0.044)
}
function upstairs(k: Kit, s: number, n: number, levels: number, print: DistrictPrint) {
  const p = k.index === 1 ? balat : colors,
    main = p[n % p.length],
    trim = n % 3 ? 0xbeae94 : 0x896d59
  const roof = 3.55 + levels * 3.06
  k.wall(n % 3 === 0 ? k.plaster : k.coastalPlaster, main, 0, roof / 2, -0.237, s + 0.04, roof, 0.748)
  exterior(k, s, roof, n, trim)
  for (const y of [3.49, roof, roof + 0.211]) k.box(k.stone, trim, 0, y, 0.16, s, 0.17, 0.391)
  k.box(k.flat, 0x342d2b, 0, roof + 0.32, 0.17, s + 0.059, 0.084, 0.57)
  for (const a of [-1, 1]) {
    k.wall(k.stone, trim, a * (s / 2 - 0.14), roof * 0.5, 0.159, 0.244, roof, 0.135)
    k.pipe(a === 1 ? steel : 0x644f3e, a * (s / 2 - 0.241), roof * 0.5, 0.301, 0.096, roof)
    for (let i = 0; i < levels + 1; i++) k.pipe(iron, a * (s / 2 - 0.241), 2.54 + i * 3.06, 0.3, 0.124, 0.133)
  }
  for (let f = 0; f < levels; f++) {
    const y = 5.027 + 3.06 * f,
      bay = f === 0 && n % 4 === 3
    const z = bay ? 0.618 : 0.162
    if (bay) k.box(k.coastalPlaster, main, 0, y, 0.361, s - 0.991, 3.031, 0.49)
    for (const x of [-1.986, 0, 1.986]) {
      const lit = k.rng() > 0.77
      if (f <= 1) sill(k, x, y, z, trim, lit, bay)
      k.box(k.flat, 0x221f1c, x, y, z, 1.503, 2.226, 0.106)
      print.window(x, y, z, lit)
      k.box(k.aged, trim, x, y - 0.986, z + 0.09, 1.619, 0.103, 0.253)
      k.box(k.aged, trim, x, y + 1.084, z + 0.087, 1.673, 0.125, 0.263)
      k.box(k.flat, iron, x, y, z + 0.158, 0.046, 2.053, 0.036)
      k.box(k.flat, iron, x, y + 0.324, z + 0.157, 1.336, 0.047, 0.052)
      if (k.rng() < 0.32) k.box(k.alloy, 0x666663, x, y + 0.55, z + 0.195, 1.333, 0.874, 0.042, 0, 0, 0.012)
    }
    if ((n + f) % 2 === 0) {
      if (f <= 1) balcony(k, y, z, trim)
      k.box(k.stone, trim, 0, y - 1.219, z + 0.292, 4.732, 0.194, 0.73)
      for (const dy of [-1.047, -0.406, -0.303])
        k.box(k.metal, iron, 0, y + dy, z + 0.636, 4.633, 0.042, 0.043)
      for (let j = -12; j <= 12; j++)
        k.box(k.metal, iron, j * 0.191, y - 0.717, z + 0.636, 0.026, 0.816, 0.023)
    } else if (k.rng() < 0.66) {
      k.round(k.metal, 0x9a9b8d, 1.758, y - 0.97, z + 0.187, 0.787, 0.507, 0.341)
      k.pipe(steel, 1.632, y - 0.958, z + 0.367, 0.401, 0.042, PI / 2)
      for (let j = 0; j < 8; j++)
        k.box(k.flat, 0x8c8e84, 1.633, y - 1.107 + j * 0.042, z + 0.397, 0.36, 0.016, 0.019)
    }
  }
}
function streetlight(k: Kit, x: number, broken: boolean) {
  k.pipe(steel, x, 2.23, 0.511, 0.11, 4.46)
  lampDetails(k, x, broken)
  k.pipe(steel, x, 4.34, 1.068, 0.069, 1.173, PI / 2)
  k.pipe(iron, x, 4.108, 0.916, 0.048, 0.887, 0.992)
  k.pipe(iron, x, 4.214, 1.572, 0.445, 0.056)
  k.pipe(steel, x, 4.387, 0.512, 0.127, 0.145)
  k.lamp(x, 3.765, 1.572, 0xffb762, 29, 9.95, broken)
  k.sheet(k.bloom, 0xffab42, x, 0.019, 1.915, 4.85, 4.76, -PI / 2)
}
function hospital(k: Kit, n: number, s: number, exit: boolean, arena: boolean, dir: number, column: number) {
  k.wall(k.plaster, 0xc9d3cd, 0, 1.769, 0.02, s + 0.03, 3.579, 0.228)
  k.box(k.road, 0x73938e, 0, 0.7, 0.132, s, 1.41, 0.07)
  k.box(k.metal, 0x305053, 0, 1.409, 0.186, s, 0.106, 0.052)
  k.box(k.flat, 0x292e2f, 0, 0.137, 0.169, s, 0.273, 0.073)
  const name = rooms[n] ?? 'SERVİS  ' + (n + 1)
  if (
    !exit &&
    ((arena && ((dir === 0 && column < 0) || (dir === 1 && n % 2 === 0))) || (!arena && n % 7 === 4))
  ) {
    gallery(k, arena ? -1 : n % 2 ? -1 : 1, s, arena && dir === 0 ? 'AMELİYATHANE  B' : name)
    return
  }
  const width = exit ? 2.82 : n % 2 ? 1.29 : n % 4 ? 2.16 : 2.68,
    dx = exit ? 0 : n % 2 ? -0.907 : 0.287
  const single = n % 2 && !exit
  const paint = [0x849a98, 0x607576, 0x3b5758, 0x905951, 0x526b6d][n % 5]
  k.box(k.metal, 0x172729, dx, 1.288, 0.201, width + 0.219, 2.594, 0.117)
  for (const a of [-1, 1]) {
    const x = dx + (a * width) / 4
    if (single) {
      if (a === 1) {
        k.box(k.aged, paint, dx, 1.24, 0.259, width - 0.039, 2.466, 0.052)
        k.pipe(0xaca88c, dx + 0.379, 1.103, 0.357, 0.035, 0.403)
        k.box(k.metal, 0x3d4849, dx - 0.247, 1.55, 0.303, 0.213, 0.081, 0.026)
        k.box(k.metal, 0x193139, dx + 0.285, 1.818, 0.304, 0.265, 0.935, 0.036)
        k.box(k.glass, 0x203940, dx + 0.285, 1.818, 0.327, 0.207, 0.874, 0.032)
        k.box(k.metal, 0x5e6863, dx, 0.283, 0.309, width - 0.127, 0.424, 0.025)
      }
      continue
    }
    k.box(k.aged, paint, x, 1.24, 0.259, width / 2 - 0.039, 2.466, 0.046)
    k.box(k.flat, iron, x, 1.765, 0.283, width * 0.33, 0.633, 0.046)
    k.box(k.glass, 0x132a2f, x, 1.765, 0.312, width * 0.296, 0.571, 0.024)
    for (const dir of [-1, 1]) {
      k.box(k.metal, 0x4d6263, x, 1.765 + dir * 0.297, 0.33, width * 0.325, 0.022, 0.022)
      k.box(k.metal, 0x627270, x + dir * width * 0.154, 1.765, 0.329, 0.018, 0.588, 0.023)
      k.box(k.metal, 0x657273, dx + a * 0.113, 1.071 + dir * 0.183, 0.315, 0.058, 0.058, 0.087)
    }
    if (n % 4 === 0)
      for (let i = 0; i < 8; i++)
        k.box(k.metal, 0xb9bda9, x, 1.535 + i * 0.066, 0.327, width * 0.287, 0.037, 0.016, 0.298)
    k.box(k.aged, 0xb0b4b7, x, 0.313, 0.295, width / 2 - 0.119, 0.472, 0.039)
    k.pipe(0xafb4ac, dx + a * 0.113, 1.071, 0.345, 0.028, 0.385)
    const section = (s - width) / 2 - a * dx - 0.193,
      railx = dx + a * (width / 2 + section / 2 + 0.167)
    for (const y of [0.697, 0.964]) k.box(k.metal, 0x879990, railx, y, 0.26, section, 0.071, 0.128)
  }
  if (!exit) {
    const x = dx + width / 2 + 0.445
    k.box(k.metal, 0x27363b, x, 1.664, 0.174, 0.408, 0.173, 0.057)
    k.label('room|' + (201 + n) + '|' + name, '', '', x, 1.664, 0.205, 0.394, 0.159)
    if (!single && n % 4 === 0) {
      k.box(k.metal, 0x384849, dx, 2.748, 0.19, 1.053, 0.213, 0.089)
      k.label('clinic|' + name, '', '', dx, 2.748, 0.239, 1.024, 0.187)
    }
    if (single && n % 4 === 1) {
      k.box(k.metal, 0x19252b, x, 1.242, 0.233, 0.107, 0.214, 0.061)
      k.box(k.glass, 0x27383f, x, 1.267, 0.268, 0.076, 0.082, 0.014)
      k.box(k.light, 0x81c5b8, x, 1.324, 0.27, 0.04, 0.004, 0.009)
    }
  }
  if (!exit && n % 3 === 0) {
    k.round(k.metal, 0x3c3d3f, dx + 1.771, 2.398, 0.204, 0.306, 0.186, 0.162)
    k.round(k.light, 0xff2410, dx + 1.771, 2.398, 0.274, 0.216, 0.122, 0.112)
    k.lamp(dx + 1.771, 2.442, 0.557, 0xff180e, 10, 5)
  }
  if (!exit && ((arena && dir === 0 && column > 0) || (!arena && n % 10 === 2))) isolation(k, -1.829)
  k.pipe(steel, s / 2 - 0.26, 1.722, 0.28, 0.096, 3.439)
}
export function buildings(k: Kit, map: District) {
  const flag = banner(),
    s = map.side
  const print = k.index === 2 ? null : districtPrint(k, signs)
  const style = new Storefronts(k, map.chapter)
  const fronts = print ? trades(map, signs.length) : []
  // Several façades may border the same empty parcel. Fill it only once
  // up to its highest parapet, inset behind all four street elevations.
  const lots = new Map<string, { x: number; z: number; roof: number; color: number }>()
  map.walls.forEach((wall, i) => {
    const { x, z, dir } = wall,
      exit = dir === 0 && Math.abs(x - map.exit.x) < 0.15 && Math.abs(z - map.exit.z) < s * 0.45
    k.at(wall, -dir * PI * 0.5)
    const arena = Math.hypot(x - map.arena.x, z - map.arena.z) < 1.89 * s
    if (k.index === 2) {
      hospital(k, i, s, exit, arena, dir, x - map.arena.x)
      return
    }
    print!.at(wall)
    const front = Math.abs(z) < 0.1 || Math.abs(z + s) < 0.1
    const landmark = dir === 0 && Math.abs(x) < 0.1 && z < 0 && z > -5 * s
    const anchored =
      map.chapter === 0 &&
      ((dir === 2 && z === s / 2 && x === 0) ||
        (dir === 1 && Math.abs(z - map.stops[0].z) < 0.1 && x > map.stops[0].x))
    const n = Math.floor(k.rng() * 80)
    const levels = landmark ? 1 : 2 + Math.floor(k.rng() * 4)
    upstairs(k, s, n, levels, print!)
    const [dx, dz] = directions[dir]
    const bx = x + (dx * s) / 2,
      bz = z + (dz * s) / 2,
      lot = Math.round(bx / s) + ',' + Math.round(bz / s)
    const roof = 3.55 + 3.06 * levels
    if ((lots.get(lot)?.roof ?? 0) < roof)
      lots.set(lot, { x: bx, z: bz, roof, color: [0x978674, 0xb2a693, 0xad836a, 0x958d7f][n % 4] })
    if (exit) {
      facades.set(wall, 'gate')
      k.box(k.metal, iron, 0, 1.739, 0.184, s, 3.492, 0.069)
      k.box(k.alloy, 0x334046, 0, 3.498, 0.803, 3.764, 0.586, 0.252)
      for (const side of [-1, 1]) k.box(k.metal, iron, side * 1.543, 3.426, 0.476, 0.118, 0.27, 0.572)
      k.label(chapters[map.chapter].gate, '#0a2c2c', '#a1dad6', 0, 3.501, 0.936, 3.69, 0.514)
    } else if (arena && dir === 0 && x > map.arena.x) {
      facades.set(wall, 'glass')
      shop(k, k.index === 1 ? 3 : 8, s, print!, true)
    } else if (k.index === 1 && front && dir === 1) {
      facades.set(wall, 'residence')
      residence(k, s, n % 20)
      if (map.chapter === 3 && x === s / 2) flowerBox(k, n)
    } else if (anchored || front || landmark || n % 4 !== 0) {
      // Reserve the skyline shops, then distribute different trades on
      // adjacent facades, including the opposite side of narrow streets.
      const first =
        dir === 1 && Math.abs(z + s) < 0.1
          ? map.chapter === 0
            ? 6
            : 9
          : dir === 3 && Math.abs(z + s) < 0.1
            ? map.chapter === 0
              ? 1
              : 7
            : undefined
      const id = k.index === 1 && front ? (z < 0 ? fronts[i] : 8) : landmark ? 5 : (first ?? fronts[i])
      const design = dir === 1 && z === 0 && map.chapter === 0 ? 0 : closure(id, map.chapter, front, i)
      const plain = id !== 8 && (design === 0 || design === 2 || design === 7)
      facades.set(wall, id % 3 === 1 ? 'glass' : plain ? 'closed' : 'secured')
      style.at(wall)
      const alternate = style.dress(
        id,
        id === 2 ? -0.038 : id === 9 ? 0.023 : 0,
        front && z < 0,
        i,
        dir,
        plain
      )
      shop(k, id, s, print!, false, alternate, design, map.chapter === 3 && front && z < 0)
    } else {
      facades.set(wall, 'residence')
      residence(k, s, n % 20)
    }
    sidewalk(k, s, exit)
    if (arena && !exit && (dir === 0 || (i % 3 === 0 && dir === 2))) {
      if (dir !== 0 || x < map.arena.x) cordon(k, x < map.arena.x ? -1 : 1, k.index === 1)
      if (dir === 0 && x < map.arena.x) {
        const label =
          k.index === 0
            ? x < map.arena.x
              ? 'TAHLİYE  •  01'
              : 'SON SEFER'
            : x < map.arena.x
              ? 'SAHA KLİNİĞİ'
              : 'TRİYAJ  •  02'
        for (const side of [-1, 1]) k.pipe(steel, side * 1.52, 3.886, 1.01, 0.044, 1.14)
        k.box(k.metal, 0x132222, 0, 3.925, 1.02, 3.415, 0.564, 0.1)
        k.label(label, '#163434', '#dddbc3', 0, 3.925, 1.087, 3.341, 0.484)
      }
    }
    if ((dir === 1 && z === 0) || (i % 5 === 1 && z < -s))
      streetlight(k, arena && dir === 0 && x > map.arena.x ? -3.173 : -2.759, i % 2 === 1 || z === 0)
    if ((map.chapter === 0 && dir === 1 && Math.abs(z + s) < 0.1) || (i % 9 === 4 && z < -4 * s)) {
      k.pipe(iron, -0.778, 5.852, 1.082, 0.041, 1.862, PI / 2)
      k.part(flag.geo, flag.mat, white, -0.778, 4.741, 1.835, 1.416, 2.219, 1, 0, dir === 1 ? -1.35 : 1.35)
      k.pipe(iron, -0.778, 5.852, 2.103, 0.041, 1.001, PI / 2)
    }
    if (
      (i % 7 === 1 && !arena && z < -4 * s && facades.get(wall) === 'closed') ||
      (map.chapter === 0 && dir === 1 && Math.abs(z + s) < 0.1) ||
      (landmark && k.index === 1)
    ) {
      const guide = landmark ? '←  HASTANE' : i % 2 ? 'KARANTİNA' : 'GEÇİŞ YOK'
      k.label(guide, '#362015', '#ddaa5a', -1.021, 1.32, 0.495, 1.697, 0.392, 0, 0.155)
      barricade(k, -0.82, 1.061, 0.394, 2.823, 0.149, 0.337, 0xa48452)
      barricade(k, -0.768, 0.798, 0.451, 2.751, 0.141, -0.395, 0xb79361)
    }
    if (i % 4 === 0 && !exit && !front && !arena) {
      const quarter = k.index === 1 ? 'BALAT MAH.' : map.chapter === 1 ? 'GALATA' : 'KARAKÖY'
      const streetName =
        k.index === 1 ? ['AYNA SOK.', 'KİREMİT SK.', 'HIRKA SOK.'] : ['RİHTIM SK.', 'HAN SOK.', 'BEREKET SK.']
      k.box(k.metal, iron, 2.809, 1.873, 0.343, 0.818, 0.262, 0.094)
      k.label(
        i === 0 ? quarter : streetName[(i / 4) % 3],
        '#721d1c',
        '#d7b598',
        2.809,
        1.873,
        0.396,
        0.792,
        0.231
      )
    }
    for (let j = 0; j < 6; j++) {
      const r = 0.085 + k.rng() * 0.24
      k.rubble((k.rng() - 0.5) * s, 0.0975, 0.491 + k.rng() * 0.468, r, k.rng() < 0.5 ? 0x88685a : 0x9d9181)
    }
  })
  for (const lot of lots.values()) {
    k.at(lot)
    k.box(k.plaster, lot.color, 0, lot.roof / 2, 0, s - 0.956, lot.roof, s - 0.956)
    k.box(k.flat, 0x41362c, 0, lot.roof + 0.078, 0, s - 0.802, 0.166, s - 0.802)
  }
  if (map.chapter === 1) {
    // A suspended enamel arcade sign over the narrow approach to Galata.
    k.at({ x: 0, z: -s * 1.315 })
    k.pipe(iron, 0, 4.73, 0, 0.086, s, 0, PI / 2)
    for (const side of [-1, 1]) {
      k.box(k.metal, iron, side * (s / 2 - 0.153), 4.73, 0, 0.068, 0.399, 0.19)
      k.pipe(steel, side * 1.12, 4.512, 0, 0.032, 0.482)
      k.pipe(iron, side * 2.578, 4.349, 0, 0.071, 1.545, 0, -side * 0.5)
      for (let j = 0; j < 4; j++) {
        const dx = side * (1.68 + 0.273 * j)
        k.pipe(iron, dx, 4.601, 0, 0.028, 0.261)
        k.oval(k.light, 0xffca77, dx, 4.433, 0, 0.081, 0.096, 0.081)
      }
    }
    k.box(k.aged, 0xb48951, 0, 3.987, 0, 3.04, 0.686, 0.133)
    for (const side of [-1, 1]) {
      k.box(k.metal, 0xb8914e, 0, 3.987 + side * 0.327, 0, 3.116, 0.049, 0.196)
      k.box(k.metal, 0x745637, side * 1.513, 3.987, 0, 0.071, 0.713, 0.179)
      k.box(k.alloy, 0xcc954e, side * 1.55, 3.987, 0, 0.119, 0.383, 0.113)
    }
    style.arcade(-s * 1.315)
    k.lamp(0, 3.712, 0.45, 0xffc083, 13, 5.3)
  }
  if (map.chapter === 3) marketDetails(k, map)
  print?.finish()
  style.finish()
}
