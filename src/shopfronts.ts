import * as T from 'three'
import type { Kit } from './props'
import { sizes } from './signage'
import { createSeededRandom } from './random'
import { arcade, branch, counterCard, photoFace } from './letterpress'
import { barberPole, showcase } from './shopDisplay'

// One sheet and one draw for the cut-out street signs, painted shutters and
// handbills. Two faces per projecting sign keep Turkish lettering readable
// from either direction of travel.
function lettering(chapter: number, quality: number) {
  const c = document.createElement('canvas')
  c.width = 2048
  const height = chapter < 2 ? 2048 : 1536
  c.height = quality === 0 ? height * 0.75 : height
  const g = c.getContext('2d')!,
    rnd = createSeededRandom(3062 + chapter)
  g.scale(1, c.height / height)
  const cream = '#ffe2a6',
    sea = '#70e5e2',
    red = '#ff5640',
    ochre = '#f7a734'
  function disk(x: number, y: number, r: number, ink: string) {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fillStyle = ink
    g.fill()
  }
  function text(str: string, x: number, y: number, h: number, w: number, ink: string, face = 'Anton') {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = ink
    g.font = h + 'px ' + face
    g.fillText(str, x, y, w)
  }
  function line(ink: string, w: number, ...p: number[]) {
    g.strokeStyle = ink
    g.lineJoin = g.lineCap = 'round'
    g.lineWidth = w
    g.beginPath()
    g.moveTo(p[0], p[1])
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
    g.stroke()
  }
  function path(ink: string, d: string) {
    g.fillStyle = ink
    g.fill(new Path2D(d))
  }
  function frame(color: string, edge: string, r = 22) {
    g.beginPath()
    g.roundRect(8, 7, 240, 370, r)
    g.fillStyle = color
    g.fill()
    g.strokeStyle = edge
    g.lineWidth = 7
    g.stroke()
  }
  for (let i = 0; i < 8; i++) {
    g.save()
    g.translate(i * 256, 0)
    if (i === 0) {
      // A barber's projecting enamel medallion, scissors with crossed blades.
      disk(128, 189, 123, '#262625')
      disk(128, 189, 117, cream)
      disk(128, 189, 111, '#7b241c')
      disk(128, 189, 103, '#142128')
      text('BERBER', 128, 237, 35, 151, cream, 'Georgia, serif')
      for (const s of [-1, 1]) {
        disk(128 + s * 29, 144, 18, cream)
        disk(128 + s * 29, 144, 10, '#142128')
        line(cream, 8, 128 + s * 20, 157, 128 - s * 52, 203)
      }
      disk(128, 170, 4, red)
      for (let a = -6; a <= 6; a++)
        disk(128 + Math.sin(a * 0.19) * 87, 189 - Math.cos(a * 0.19) * 87, 3, ochre)
    } else if (i === 1) {
      // A tulip-shaped tea glass.
      frame('#07303b', sea, 112)
      path('#ee6131', 'M61 116 Q110 158 67 220 Q53 251 128 251 Q203 251 189 220 Q146 158 195 116Z')
      line(cream, 7, 56, 100, 85, 161, 57, 233, 70, 252, 185, 252, 200, 233, 171, 161, 200, 100, 56, 100)
      line(cream, 7, 37, 263, 218, 263)
      for (const x of [109, 145]) line(sea, 6, x, 76, x - 7, 63, x + 5, 52, x, 39)
      text('ÇAY', 128, 310, 51, 115, cream, '"Barlow Condensed", sans-serif')
    } else if (i === 2) {
      frame('#3e1514', '#d08838', 32)
      for (const x of [23, 233])
        for (let j = 0; j < 17; j++) disk(x, 30 + j * 20, 5, j === 7 ? '#733c20' : '#fff098')
      for (const [j, a] of [...'OTEL'].entries()) text(a, 128, 54 + j * 89, 83, 161, '#ffded6')
    } else if (i === 3) {
      disk(128, 184, 122, '#0c353c')
      disk(128, 184, 116, sea)
      disk(128, 184, 111, '#0c353c')
      path(cream, 'M28 216 L30 146 L73 165 Q161 107 226 181 Q154 254 73 196Z')
      disk(186, 171, 8, '#0c353c')
      line('#167e89', 6, 158, 150, 147, 181, 157, 212)
      text('BALIK', 128, 248, 36, 116, sea)
    } else if (i === 4) {
      frame('#073a2f', '#c3aa63', 17)
      for (const [j, a] of [...'SAHAF'].entries()) text(a, 128, 43 + j * 72, 66, 147, cream, 'Georgia')
    } else if (i === 5) {
      frame('#512311', cream, 82)
      // Score the loaf after painting the silhouette so every cut survives.
      path(ochre, 'M59 114 Q60 37 128 37 Q196 37 197 114 L197 168 Q196 228 128 228 Q59 227 59 168Z')
      for (let j = 0; j < 3; j++) line('#773216', 11, 91, 75 + j * 39, 159, 107 + j * 39)
      text('FIRIN', 128, 278, 55, 177, cream, 'Georgia, serif')
      text('•  1 9 2 8  •', 128, 326, 21, 139, cream, 'Georgia')
    } else if (i === 6) {
      disk(128, 187, 123, '#291619')
      disk(128, 187, 117, cream)
      disk(128, 187, 109, '#281919')
      for (let j = 0; j < 7; j++) line(ochre, 8, 66 + j * 19, 155, 76 + j * 16, 213)
      line(cream, 9, 56, 145, 202, 145, 211, 155, 209, 181, 191, 182)
      line(cream, 8, 48, 225, 204, 225)
      text('KAHVE', 128, 261, 30, 115, cream, 'Georgia')
      for (let j = 0; j < 3; j++) line(ochre, 5, 97 + j * 30, 130, 93 + j * 30, 119, 102 + j * 30, 109)
    } else {
      frame('#b5221e', '#fff3d1', 20)
      text('E', 128, 180, 230, 187, '#fffbe7')
      text('ECZANE', 128, 332, 39, 192, '#fffbe7')
    }
    // Glazed enamel has a polished upper edge and a dark return. Composite
    // onto the painted silhouette only, keeping the cut-out shape intact.
    g.globalCompositeOperation = 'source-atop'
    const glint = g.createLinearGradient(0, 0, 192, 327)
    glint.addColorStop(0, '#0e0706a0')
    glint.addColorStop(0.28, '#fff8e534')
    glint.addColorStop(0.42, '#fff6d00c')
    glint.addColorStop(0.43, '#1309080a')
    glint.addColorStop(1, '#1b0a0642')
    g.fillStyle = glint
    g.fillRect(0, 0, 256, 384)
    const chips = [new Path2D(), new Path2D()]
    for (let j = 0; j < 550; j++) chips[j % 4 ? 0 : 1].rect(rnd() * 253, rnd() * 380, 0.9 + rnd() * 2.4, 1.2)
    g.fillStyle = '#32160f48'
    g.fill(chips[0])
    g.fillStyle = '#e2b98573'
    g.fill(chips[1])
    g.restore()
  }
  for (let i = 0; i < 8; i++) {
    const x = i * 256
    g.save()
    g.translate(x, 384)
    const dark = ['#092c3e', '#331d1c', '#15393b', '#191d31', '#40271d', '#212032', '#203038', '#303530'][i]
    const fg = [sea, '#df3e25', ochre, '#f96a35', '#eb9e52', '#ff8797', '#9bd3d1', '#d7c797'][i]
    g.fillStyle = '#ddcc9f'
    g.fillRect(3, 2, 250, 312)
    g.fillStyle = dark
    g.fillRect(11, 10, 234, 296)
    text(
      ['HALİÇ', 'DİKKAT', 'SİMİT', 'BEYOĞLU', 'SÜMER', 'PLAK', 'BUZ', 'ARANIYOR'][i],
      128,
      48,
      54,
      212,
      cream
    )
    if (i === 0 || i === 6) {
      disk(169, 137, 55, fg)
      path(cream, 'M23 190 L226 190 L191 218 L60 218Z')
      g.fillStyle = cream
      g.fillRect(64, 154, 127, 32)
      g.fillRect(94, 132, 58, 22)
      g.fillRect(112, 99, 11, 33)
      for (let j = 0; j < 7; j++) disk(75 + j * 17, 169, 6, dark)
      for (let i = 0; i < 8; i++) line(fg, 4, 34 + i * 24, 230, 44 + i * 24, 225, 54 + i * 24, 230)
    } else if (i === 1) {
      path(fg, 'M128 81 L235 228 L21 228Z')
      text('!', 128, 178, 100, 41, cream)
    } else if (i === 7) {
      disk(123, 144, 56, '#0e1515')
      path('#0e1515', 'M49 229Q53 181 132 181Q206 191 211 229Z')
    } else {
      disk(128, 158, 74, fg)
      disk(128, 158, 53, dark)
      if (i === 3) path(cream, 'M90 220 L108 128 L95 128 L128 69 L164 128 L151 128 L166 220Z')
      if (i === 2)
        for (let a = 0; a < 32; a++)
          disk(128 + 63 * Math.cos(a * 0.196), 158 + 63 * Math.sin(a * 0.196), 3, cream)
      if (i === 4) text('S', 128, 153, 93, 89, cream, 'Georgia')
      if (i === 5) disk(128, 158, 17, cream)
    }
    text(
      [
        'ŞEHİR HATLARI',
        'SOKAĞA ÇIKMA',
        'TAZE  •  SICAK',
        'AÇIK HAVA',
        'YERLİ MALI',
        '45 DEVİR',
        'GÜNLÜK SEFER',
        'KAYIP İLANI',
      ][i],
      128,
      265,
      25,
      201,
      cream
    )
    for (let j = 0; j < 1000; j++) {
      g.fillStyle = j % 2 ? '#f8c77530' : '#130d0966'
      g.fillRect(rnd() * 256, rnd() * 312, 2 + rnd() * 6, rnd() * 3)
    }
    g.restore()
  }
  for (let i = 0; i < 10; i++) {
    g.save()
    g.translate((i % 2) * 1024, 704 + Math.floor(i / 2) * 160)
    branch(g, i, chapter)
    g.restore()
  }
  if (chapter < 2) {
    g.save()
    g.translate(0, 1504)
    arcade(g)
    g.translate(1024, 0)
    photoFace(g)
    g.restore()
    for (let i = 0; i < 4; i++) {
      g.save()
      g.translate(i * 512, 1664)
      counterCard(g, i)
      g.restore()
    }
  }
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = quality === 2 ? 12 : 6
  return texture
}

export class Storefronts {
  private xyz: number[] = []
  private uv: number[] = []
  private index: number[] = []
  private rgb: number[] = []
  private local = new T.Matrix4()
  // A festoon bulb projects to just a few pixels at street distance.
  private bulb = new T.SphereGeometry(0.5, 8, 5)
  private counts = Array(10).fill(0)
  private fishmongers: { point: T.Vector3; alternate: boolean }[] = []
  constructor(
    private k: Kit,
    private chapter: number
  ) {}
  at(wall: { x: number; z: number; dir: number }) {
    this.local.makeRotationY((-wall.dir * Math.PI) / 2).setPosition(wall.x, 0, wall.z)
  }
  private panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    a: number,
    u: number,
    v: number,
    du: number,
    dv: number,
    lum: number
  ) {
    const start = this.xyz.length / 3
    for (const j of [-1, 1])
      for (const i of [-1, 1]) {
        const p = new T.Vector3((i * w) / 2, (j * h) / 2, 0)
          .applyEuler(new T.Euler(0, yaw, a, 'YXZ'))
          .add(new T.Vector3(x, y, z))
          .applyMatrix4(this.local)
        this.xyz.push(p.x, p.y, p.z)
        const height = this.chapter < 2 ? 2048 : 1536
        this.uv.push((u + (i === 1 ? du - 2 : 2)) / 2048, 1 - (v + (j === 1 ? 2 : dv - 2)) / height)
        this.rgb.push(lum, lum, lum)
      }
    this.index.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
  }
  arcade(z: number) {
    this.local.makeTranslation(0, 0, z)
    for (const side of [-1, 1])
      this.panel(0, 3.987, 0.077 * side, 2.968, 0.616, side > 0 ? 0 : Math.PI, 0, 0, 1504, 1024, 156, 1.03)
  }
  dress(id: number, angle: number, front: boolean, key: number, dir: number, plain: boolean) {
    const k = this.k
    // Rusticated returns, wrought brackets and enamel street plates.
    if (front || key % 4 === 2) {
      const edge = dir === 1 ? -1 : 1
      for (let j = 0; j < 9; j++) {
        k.box(
          k.stone,
          j % 3 === 1 ? 0xb5ab96 : 0xa29886,
          edge * 3.112,
          0.235 + j * 0.372,
          0.225,
          j % 2 ? 0.414 : 0.47,
          0.353,
          0.17
        )
      }
      k.box(k.stone, 0xbeb19a, edge * 3.064, 0.184, 0.251, 0.56, 0.247, 0.242)
      k.box(k.stone, 0xb7a68e, edge * 3.064, 2.703, 0.246, 0.546, 0.095, 0.225)
      if (front && dir === 1) {
        const street =
          this.chapter === 3 ? 'VODİNA CAD.' : this.chapter === 1 ? 'SERDAR-I EKREM SK.' : 'KEMANKEŞ CAD.'
        const px = edge * 2.881
        k.box(k.metal, 0x352922, px, 1.827, 0.358, 0.887, 0.273, 0.096)
        k.label(street, '#921e1a', '#ffe7d2', px, 1.827, 0.412, 0.866, 0.249)
      }
    }
    const visit = this.counts[id]++
    let variant =
      (this.chapter === 3 && id === 4 && front) ||
      (!front && (visit + this.chapter) % 2 === 1) ||
      (this.chapter === 1 && id === 9)
    // Corners can reveal two markets that are far apart in creation
    // order. Give the nearer neighbour the other fascia.
    if (id === 3) {
      const point = new T.Vector3().setFromMatrixPosition(this.local)
      let nearest = 28 * 28
      for (const shop of this.fishmongers) {
        const distance = point.distanceToSquared(shop.point)
        if (distance < nearest) {
          nearest = distance
          variant = !shop.alternate
        }
      }
      this.fishmongers.push({ point, alternate: variant })
    }
    if (variant) {
      const [w, h, x, y] = sizes[id]
      this.panel(
        x,
        y,
        0.41,
        w,
        h,
        0,
        angle,
        (id % 2) * 1024,
        704 + Math.floor(id / 2) * 160,
        1024,
        156,
        id === 0 ? 1.4 : 0.74
      )
      if (id === 9 && this.chapter < 2) this.panel(x, y, 0.432, w, h, 0, angle, 1024, 1504, 1024, 156, 0.87)
    }
    if (this.chapter < 2) {
      if (front && (id === 6 || (id === 9 && variant))) {
        const x = showcase(k, id === 9)
        this.panel(x, 1.368, 0.327, 1.045, 0.795, 0, 0, id === 9 ? 0 : 512, 1664, 512, 384, 0.69)
      }
      if (id === 7 || id === 1) {
        const x = id === 7 ? 0.824 : -0.56
        this.panel(x, 1.446, -0.148, 0.848, 0.638, 0, 0, id === 7 ? 1536 : 1024, 1664, 512, 384, 0.52)
      }
    }
    // A hotel blade belongs exclusively to the Yıldız Otel sign.
    const type = [7, 1, 6, 3, -1, variant ? 2 : -1, 0, 5, 4, -1][id]
    if (id === 9 && variant) {
      // Hang the camera above the fascia to keep FOTO RENK legible from the lane.
      const x = dir === 1 ? 0.54 : -0.54,
        y = 4.066
      k.pipe(0x805136, x, y + 0.746, 0.801, 0.06, 1.481, Math.PI / 2)
      for (const a of [-1, 1]) k.pipe(0x805136, x, y + 0.563, 1.09 + a * 0.31, 0.039, 0.41)
      k.round(k.aged, 0x2a302c, x, y, 1.09, 0.203, 0.772, 1.09)
      k.box(k.metal, 0xc8a776, x, y + 0.42, 0.983, 0.17, 0.124, 0.402)
      for (const a of [-1, 1]) {
        for (const [r, d, c] of [
          [0.614, 0.104, 0xe3b374],
          [0.546, 0.131, 0x1e2224],
          [0.414, 0.159, 0x62d4c5],
          [0.34, 0.183, 0x153843],
        ])
          k.part(k.wheel, k.flat, c, x + a * d, y, 1.088, r, 0.04, r, 0, 0, Math.PI / 2)
        k.box(k.light, 0xffb654, x + a * 0.122, y + 0.214, 1.486, 0.05, 0.103, 0.141)
      }
    }
    const painted = [0, 3, 6].includes(type)
    if (type >= 0 && id !== 2 && (front || key % 3 === 1)) {
      const x = dir === 3 ? -1.42 : dir === 1 ? 1.42 : 1.75
      const w = painted ? 0.94 : type === 2 ? 0.55 : 0.64,
        h = painted ? 1.41 : type === 2 ? 2.16 : 1.27
      const y = (type === 1 || (type === 5 && this.chapter < 2) ? 3.16 : 2.69) + h / 2,
        z = type === 1 ? 1.64 : 1.27
      k.pipe(0x433528, x, y + h / 2 + 0.11, z * 0.5 + 0.32, 0.048, z + 0.56, Math.PI / 2)
      for (const a of [-1, 1]) {
        k.pipe(0x927049, x, y + h / 2, z + a * w * 0.23, 0.024, painted ? 0.62 : 0.23)
        this.panel(
          x + a * 0.045,
          y,
          z,
          w,
          h,
          (a * Math.PI) / 2,
          0,
          type * 256,
          0,
          256,
          384,
          k.index === 1 ? 0.93 : 1.32
        )
      }
      if (painted) k.part(k.wheel, k.metal, 0x51371c, x, y + 0.01, z, 0.89, 0.079, 0.89, 0, 0, Math.PI / 2)
      else k.box(k.metal, 0x31282a, x, y, z, 0.078, h * 0.92, w * 0.87)
      if (!painted)
        for (const s of [-1, 1])
          k.box(k.light, type === 2 ? 0xff8826 : 0xfac485, x, y, z + s * w * 0.456, 0.069, h * 0.855, 0.016)
      if (id === 6) {
        const poleX = x - 0.42
        for (const y of [1.82, 2.66]) k.pipe(0x604f37, poleX, y, 0.392, 0.043, 0.34, Math.PI / 2)
        barberPole(k, poleX)
        for (const y of [1.82, 2.665]) k.part(k.rod, k.metal, 0xbaa67e, poleX, y, 0.538, 0.24, 0.137, 0.24)
      }
    }
    // Printed paper is layered against shutters, with torn edges and varied stock.
    if (plain && id % 3 !== 1 && id !== 0 && (front || key % 2)) {
      const left = dir === 1 ? (id === 9 ? -0.91 : -1.62) : 1.63
      for (let j = 0; j < (front ? 4 : 2); j++) {
        const poster = (key * 3 + id + 3 * j + this.chapter) % 8,
          x = left + (j % 2) * 0.435
        this.panel(
          x,
          0.963 + 0.531 * Math.floor(j / 2),
          0.322 + j * 0.008,
          0.464,
          0.59,
          0,
          0.051 * Math.sin(j + key),
          poster * 256,
          384,
          256,
          316,
          k.index === 1 ? 0.54 : 0.31
        )
      }
    }
    if (id === 3 || (id === 8 && this.chapter === 0) || id === 6) {
      const x = id === 6 ? -1.28 : 1.65
      for (const side of [-1, 1]) {
        k.box(k.wood, 0x62402a, x + side * 0.319, 0.68, 0.678, 0.064, 1.21, 0.055, -0.161)
        k.box(k.wood, 0x62402a, x + side * 0.319, 0.68, 0.531, 0.064, 1.21, 0.055, 0.161)
      }
      const p = id === 3 ? 0 : id === 6 ? 3 : 5
      k.box(k.wood, 0x946131, x, 0.738, 0.817, 0.689, 0.973, 0.062)
      this.panel(x, 0.736, 0.853, 0.62, 0.9, 0, 0, p * 256, 384, 256, 316, 0.63)
    }
    // A caged ferry lamp on the shop return. Shade the glass towards
    // both end caps and keep the spill local to the facade and pavement.
    if (k.index === 0 && (front || key % 5 === 3) && id !== 0 && id !== 9) {
      const x = dir === 1 ? 2.61 : -2.6,
        y = 2.12,
        z = 0.653
      const dusk = key % 4 === 0 && !front
      const body = 0x51381e
      k.box(k.alloy, body, x, 2.35, 0.36, 0.192, 0.287, 0.094)
      k.pipe(body, x, 2.46, 0.512, 0.033, 0.47, Math.PI / 2)
      k.pipe(body, x, 2.368, z, 0.023, 0.21)
      for (let j = -2; j <= 2; j++) {
        k.part(
          k.rod,
          dusk ? k.aged : k.light,
          dusk ? 0x614d38 : [0xff943b, 0xffd580, 0xfff0ba][2 - Math.abs(j)],
          x,
          y + j * 0.053,
          z,
          0.174,
          0.054,
          0.174
        )
      }
      for (const side of [-1, 1]) {
        k.part(k.rod, k.alloy, body, x, y + side * 0.155, z, 0.229, 0.051, 0.229)
        k.pipe(body, x + side * 0.091, y, z + 0.044, 0.012, 0.319)
      }
      k.pipe(body, x, y, z + 0.093, 0.009, 0.312)
      if (!dusk) {
        k.sheet(k.bloom, 0xff9836, x, y, z + 0.107, 0.84, 1.02)
        k.sheet(k.bloom, 0xea7b27, x, 1.94, 0.33, 1.73, 2.53)
        k.sheet(k.bloom, 0xca6820, x, 0.112, 0.739, 1.95, 0.94, -Math.PI / 2)
      }
    }
    if (id === 1 || id === 7) {
      // Anchor the bulb cord at both ends. Closed shops keep one dead lamp.
      k.pipe(0x2d211c, -0.06, 2.293, 1.356, 0.019, 5.08, 0, Math.PI / 2)
      for (const sx of [-2.58, 2.46]) k.pipe(0x43392f, sx, 2.293, 0.823, 0.043, 1.116, Math.PI / 2)
      if (k.index === 0) {
        for (const sx of [-1.83, 1.94]) k.sheet(k.bloom, 0x985125, sx, 1.29, 0.319, 1.93, 2.42)
      }
      for (let j = 0; j < 8; j++) {
        const x = -2.37 + j * 0.66,
          y = 2.121 - 0.125 * Math.sin(j * 0.46)
        k.pipe(0x252327, x, (2.28 + y) / 2, 1.356, 0.015, 2.3 - y)
        k.part(this.bulb, k.light, j === 5 ? 0x483834 : 0xffbd55, x, y, 1.356, 0.081, 0.104, 0.081)
        if (j % 3 === 0) k.sheet(k.bloom, 0xff9832, x, y, 1.37, 0.489, 0.489)
      }
    }
    return variant
  }
  finish() {
    if (!this.index.length) return
    const mesh = new T.BufferGeometry()
    mesh.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    mesh.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    mesh.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    mesh.setIndex(this.index)
    const obj = new T.Mesh(
      mesh,
      new T.MeshBasicMaterial({
        map: lettering(this.chapter, this.k.quality),
        alphaTest: 0.46,
        vertexColors: true,
      })
    )
    obj.name = 'Esnaf tabelaları'
    this.k.scene.add(obj)
  }
}
