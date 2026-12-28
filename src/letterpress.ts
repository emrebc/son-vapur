import { createSeededRandom } from './random'

type Brush = CanvasRenderingContext2D

// Painted metal, lacquered wood and translucent acrylic age differently. Give
// them a common upper lip and let the lettering sit above the reflected light.
export function backing(g: Brush, id: number, pigment: string) {
  const grain = createSeededRandom(7412 + id)
  const timber = id === 2 || id === 7 || id === 8
  g.fillStyle = pigment
  g.fillRect(0, 0, 1024, 156)
  if (timber) {
    for (let i = 0; i < 320; i++) {
      g.fillStyle = i % 3 ? '#180c0836' : '#ffd38e28'
      g.fillRect(grain() * 1110 - 160, grain() * 156, 14 + grain() ** 2 * 324, 0.4 + grain() * 1.5)
    }
    for (const y of [51, 104]) {
      g.fillStyle = '#130f0987'
      g.fillRect(0, y, 1024, 2)
      g.fillStyle = '#e8b57730'
      g.fillRect(0, y + 2, 1024, 1)
    }
  } else {
    const sheen = g.createLinearGradient(0, 0, 137, 56)
    sheen.addColorStop(0, '#110d0b33')
    sheen.addColorStop(0.82, '#fff6de10')
    sheen.addColorStop(1, '#fff6de00')
    g.fillStyle = sheen
    g.fillRect(0, 0, 1024, 156)
    for (const x of id < 2 ? [152, 492, 866] : [153, 870]) {
      const pool = g.createRadialGradient(x, 10, 5, x, 10, 199)
      pool.addColorStop(0, id < 2 ? '#fffce93d' : '#ffd59049')
      pool.addColorStop(1, '#ffefbf00')
      g.fillStyle = pool
      g.fillRect(x - 201, 0, 402, 156)
    }
  }
  const rim = g.createLinearGradient(0, 0, 0, 156)
  rim.addColorStop(0, '#130d11aa')
  rim.addColorStop(0.08, '#11090805')
  rim.addColorStop(0.49, '#fffaf210')
  rim.addColorStop(0.51, '#29170408')
  rim.addColorStop(0.91, '#160c1132')
  rim.addColorStop(1, '#0f0b0bd9')
  g.fillStyle = rim
  g.fillRect(0, 0, 1024, 156)
}

const ivory = '#ffe9be'
const brass = '#deab61'
const tile = '#70e7dc'

// The block letters have a dark return, top bevel and a smaller flush-painted
// line of type. Stretch each run separately to preserve the optical margins.
function type(g: Brush, text: string, x: number, y: number, w: number, font: string, ink = ivory, depth = 0) {
  g.save()
  g.font = font
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.translate(x, y)
  g.scale(w / g.measureText(text).width, 1)
  if (depth) {
    g.fillStyle = '#130e0bb8'
    g.fillText(text, depth, depth + 2)
    g.fillStyle = '#824c2b'
    g.fillText(text, depth * 0.55, depth * 0.7)
    g.fillStyle = '#ffffec'
    g.fillText(text, -0.6, -1.4)
  }
  g.fillStyle = ink
  g.fillText(text, 0, 0)
  g.restore()
}

function aperture(g: Brush, x: number, y: number, radius: number) {
  g.save()
  g.translate(x, y)
  g.scale(radius / 60, radius / 60)
  for (let i = 0; i < 6; i++) {
    g.fillStyle = ['#a0362c', '#d36227', '#d39936', '#357e6b', '#296184', '#63344e'][i]
    g.fill(new Path2D('M-27 -48 Q-3 -63 25 -50 L48 -11 L14 -23 Z'))
    g.rotate(Math.PI / 3)
  }
  g.restore()
}

// The photographic studio mounts cut-out letters in front of the painted
// enamel. Keep their cast shadow on the back plate when looking down the lane.
export function photoFace(g: Brush, shadow = false) {
  g.save()
  if (shadow) {
    g.globalAlpha = 0.32
    g.translate(4, 5)
  }
  type(g, 'FOTO', 324, 72, 288, 'bold 104px "IBM Plex Mono", monospace', '#18202a')
  type(g, 'RENK', 676, 73, 333, '111px Anton, sans-serif', '#262930', shadow ? 0 : 4)
  g.restore()
}

export function branch(g: Brush, id: number, chapter: number) {
  const rng = createSeededRandom(691 + id)
  const colors = [
    '#a71b25',
    '#0a3741',
    '#3d2119',
    '#102f49',
    '#dac592',
    '#5e1319',
    '#122d34',
    '#693420',
    '#15342f',
    '#e6d3a5',
  ]
  g.save()
  g.beginPath()
  g.rect(0, 0, 1024, 156)
  g.clip()
  backing(g, id, colors[id])
  const print = type.bind(null, g)
  const border = (ink: string, radius = 5) => {
    g.strokeStyle = ink
    g.lineWidth = 3
    g.beginPath()
    g.roundRect(16, 10, 992, 136, radius)
    g.stroke()
  }
  if (id === 0) {
    g.fillStyle = '#fff6e8'
    g.fillRect(14, 12, 246, 132)
    print('HAYAT', 137, 80, 211, 'bold 66px Arial', '#971928')
    print('ECZANESİ', 629, 84, 655, '900 112px Arial', '#fffdf1', 3)
  } else if (id === 1) {
    border(tile, 51)
    g.lineWidth = 6
    g.stroke(new Path2D('M90 30V87 M67 55C70 92 109 92 113 55 M90 81V120 M41 90Q90 163 139 90'))
    print('LİMAN', 374, 82, 382, '95px Anton, sans-serif', tile, 4)
    print('Lokantası', 774, 81, 378, 'italic bold 78px Georgia, serif')
  } else if (id === 2) {
    border(brass)
    print(
      chapter === 3 ? 'Fener Kahvesi' : 'Dostlar Kıraathanesi',
      512,
      61,
      863,
      'italic 86px Georgia, serif',
      ivory,
      4
    )
    print('TÜRK KAHVESİ    •    DEMLEME ÇAY', 512, 121, 418, '600 23px "Barlow Condensed", sans-serif', brass)
  } else if (id === 3) {
    g.fillStyle = ivory
    g.fill(new Path2D('M110 17L110 109H36Z M119 35V108H172Z M29 115H183L160 131H56Z'))
    print('Yelken', 412, 78, 387, 'bold italic 118px Georgia, serif', tile, 5)
    print('B A L I K E V İ', 809, 85, 305, 'bold 44px "Trebuchet MS", sans-serif')
  } else if (id === 4 && chapter === 3) {
    // The hanging pear outside the greengrocer is repeated in the type,
    // either side of the slender rooflines of the neighbouring bay houses.
    border('#805029', 18)
    g.fillStyle = '#234a39'
    g.fill(
      new Path2D('M406 96V59L434 43L460 59V96Z M461 96V38L491 22L521 38V96Z M522 96V51L549 33L577 51V96Z')
    )
    for (const x of [419, 436, 474, 493, 535, 552]) {
      g.fillStyle = '#efcf8d'
      for (const y of [61, 78]) g.fillRect(x, y, 9, 12)
    }
    print('Vodina', 217, 71, 314, 'italic bold 105px Georgia, serif', '#1e402e')
    print('MANAVI', 798, 77, 349, 'bold 91px "Barlow Condensed", sans-serif', '#273e30')
    print('B A L A T     •     H A L İ Ç', 493, 121, 263, 'bold 22px Georgia, serif', '#6e301f')
    for (const x of [268, 691]) {
      g.fillStyle = '#893b25'
      g.fillRect(x - 77, 119, 154, 3)
    }
    for (const x of [389, 596]) {
      g.save()
      g.translate(x, 69)
      g.fillStyle = '#a14316'
      g.fill(new Path2D('M0 -15 C7 -15 5 -5 10 2 C21 21 -19 21 -10 2 Q-6 -15 0 -15'))
      g.fillStyle = '#224632'
      g.fill(new Path2D('M-1 -14 Q-4 -23 -13 -23 Q-12 -12 -1 -14 M1 -15 Q7 -25 13 -19Q10 -14 1 -15'))
      g.restore()
    }
  } else if (id === 4) {
    g.fillStyle = '#205034'
    g.fillRect(642, 4, 378, 148)
    print('SEÇKİN', 321, 84, 514, 'bold 105px Georgia, serif', '#224232')
    print('MANAV', 830, 81, 301, 'bold 85px "Barlow Condensed", sans-serif')
  } else if (id === 5) {
    border(brass, 32)
    for (const x of [120, 905]) print('★', x, 78, 97, '88px serif', brass, 4)
    print('YILDIZ  OTEL', 512, 83, 639, 'bold 97px Georgia, serif', ivory, 5)
  } else if (id === 6) {
    border('#efc381', 12)
    print(
      chapter === 3 ? 'KÖŞE BERBERİ' : 'SALON  66',
      512,
      66,
      621,
      'bold 95px "Trebuchet MS", sans-serif',
      ivory,
      5
    )
    print('SAÇ   •   SAKAL   •   BIYIK', 512, 121, 342, 'bold 21px Georgia, serif', brass)
    for (const x of [94, 930]) {
      for (let i = 0; i < 5; i++) {
        g.fillStyle = ['#a02a29', ivory, '#285985', ivory][i % 4]
        g.fillRect(x - 26, 26 + i * 21, 52, 21)
      }
    }
  } else if (id === 7) {
    border(brass)
    print('ÜÇ KARDEŞLER', 512, 64, 734, 'bold 87px Georgia, serif', ivory, 4)
    print('ODUN  FIRINI     •     1947', 512, 121, 321, 'bold 23px Arial', brass)
  } else if (id === 8) {
    border(brass, 36)
    print('Ada', 244, 79, 250, 'italic bold 121px Georgia, serif', ivory, 3)
    print('K İ T A B E V İ', 649, 84, 493, '62px Georgia, serif', brass)
  } else if (chapter === 3) {
    // A strip of medium-format negatives borders a monochrome studio sign.
    g.fillStyle = '#40291c'
    for (const x of [10, 902]) {
      g.fillRect(x, 0, 112, 156)
      g.fillStyle = '#ddc999'
      for (let i = 0; i < 6; i++) {
        for (const dx of [7, 92]) g.fillRect(x + dx, 6 + i * 26, 13, 12)
      }
      g.fillRect(x + 27, 21, 58, 112)
      g.fillStyle = '#40291c'
      g.beginPath()
      g.ellipse(x + 54, 65, 15, 21, -0.17, 0, 2 * Math.PI)
      g.fill()
      g.fill(new Path2D('M' + (x + 27) + ' 124 q0 -34 27 -34 t31 34 v10 h-58 Z'))
    }
    print('Foto Balat', 512, 62, 604, 'italic bold 92px Georgia, serif', '#372417')
    print(
      'PORTRE     •     VESİKALIK     •     BANYO',
      512,
      125,
      432,
      'bold 22px "IBM Plex Mono", monospace',
      '#764433'
    )
  } else {
    aperture(g, 86, 75, 64)
    photoFace(g, chapter < 2)
    print('35', 929, 58, 75, 'bold 61px Arial', '#a1271e')
    print('mm', 929, 102, 53, 'bold 28px Arial', '#3d2922')
    for (let i = 0; i < 5; i++) {
      g.fillStyle = ['#983425', '#df692d', '#d6a23b', '#357863', '#234d76'][i]
      g.fillRect(170 + i * 135, 124, 135, 12)
    }
  }
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = i % 7 ? '#21130946' : '#ffedba6a'
    g.fillRect(rng() * 1024, rng() * 156, 0.4 + rng() ** 3 * 6, 0.4 + rng() * 1.9)
  }
  for (const x of [30, 994])
    for (const y of [24, 132]) {
      g.fillStyle = '#130c0ac9'
      g.fillRect(x - 4, y - 3, 9, 10)
      g.fillStyle = '#ac996c'
      g.fillRect(x - 3, y - 4, 7, 6)
    }
  g.restore()
}

export function arcade(g: Brush) {
  backing(g, 8, '#0a3936')
  g.lineWidth = 3
  g.strokeStyle = brass
  g.strokeRect(13, 11, 998, 134)
  g.stroke(new Path2D('M64 19H960L998 54V105L960 137H64L26 105V54Z'))
  type(g, 'GALATA', 288, 81, 391, 'bold 89px Georgia, serif', ivory, 5)
  type(g, 'PASAJI', 741, 81, 360, 'bold 89px Georgia, serif', ivory, 5)
  g.fillStyle = brass
  g.fill(new Path2D('M518 38L534 77L518 116L502 77Z'))
}

// Small counter cards sit behind glass, one per bay. Preserve the space
// underneath the print for the objects in front of it.
export function counterCard(g: Brush, id: number) {
  const rng = createSeededRandom(357 + id)
  const stock = ['#d7b581', '#113039', '#1e4940', '#702a19'][id]
  const ink = id ? ivory : '#272636'
  g.fillStyle = stock
  g.fillRect(0, 0, 512, 384)
  g.strokeStyle = id ? brass : '#5c301b'
  g.lineWidth = 5
  g.strokeRect(13, 14, 486, 355)
  if (id === 0) {
    aperture(g, 98, 104, 68)
    type(g, '24 POZ', 322, 90, 247, 'bold 78px Arial', ink)
    type(g, 'RENKLİ  FİLM', 320, 148, 227, 'bold 33px "IBM Plex Mono", monospace', ink)
    g.fillStyle = '#1c1923'
    g.fillRect(16, 195, 480, 169)
    g.fillStyle = stock
    for (let i = 0; i < 16; i++) g.fillRect(25 + 30 * i, 206, 15, 10)
  } else if (id === 1) {
    type(g, 'Ustura', 256, 87, 330, 'italic bold 94px Georgia, serif', ink, 4)
    type(g, 'K O L O N Y A S I', 256, 158, 319, 'bold 32px Georgia, serif', brass)
    g.fillStyle = brass
    g.fill(new Path2D('M46 200H237L256 187L275 200H463L275 207L256 220L237 207Z'))
  } else {
    const list =
      id === 2 ? ['Büfe', 'Kaşarlı tost', 'Ayran', 'Demli çay'] : ['Fırından', 'Simit', 'Açma', 'Poğaça']
    type(g, list[0], 256, 83, id === 2 ? 199 : 314, 'italic bold 90px Georgia, serif', ivory, 4)
    for (let i = 1; i < 4; i++) {
      const y = 105 + i * 63
      g.font = 'italic 43px Georgia, serif'
      g.textBaseline = 'middle'
      g.fillStyle = ivory
      g.textAlign = 'left'
      g.fillText(list[i], 55, y, 263)
      g.textAlign = 'right'
      g.fillText((id === 2 ? ['', '70', '20', '15'] : ['', '15', '25', '25'])[i] + ' ₺', 445, y)
    }
  }
  for (let j = 0; j < 1300; j++) {
    g.fillStyle = j % 2 ? '#2a120d5b' : '#ece5b128'
    g.fillRect(rng() * 512, rng() * 384, 2 + rng() * 5, 1 + rng())
  }
}
