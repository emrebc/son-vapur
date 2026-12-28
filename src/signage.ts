import { backing } from './letterpress'

// Shop lettering and clinic wayfinding use two different atlases. Dimensions
// are in metres. Keeping trim, bulb rows and artwork in sync prevents floating
// neon strips when a shop is narrower than its neighbours.
type Brush = CanvasRenderingContext2D
export const sizes = [
  [5.92, 0.62, 0, 2.99],
  [4.15, 0.48, -0.59, 3.03],
  [3.2, 0.7, 0.34, 3],
  [4.82, 0.62, 0, 3.04],
  [5.23, 0.51, 0.13, 2.97],
  [3.94, 0.72, 0, 3.08],
  [2.76, 0.48, -0.35, 2.97],
  [3.91, 0.61, 0.22, 3.04],
  [4.12, 0.4, -0.21, 3.05],
  [4.43, 0.5, 0.37, 2.98],
] as const

function words(
  g: Brush,
  text: string,
  x: number,
  y: number,
  width: number,
  font: string,
  color: string,
  relief = 0
) {
  g.save()
  g.font = font
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.translate(x, y)
  g.scale(width / g.measureText(text).width, 1)
  if (relief) {
    g.save()
    g.shadowBlur = 0
    g.fillStyle = '#0e0708c2'
    g.fillText(text, relief, relief + 2)
    g.fillStyle = '#896042'
    g.fillText(text, relief / 2, relief / 2)
    g.fillStyle = '#fff1cd'
    g.fillText(text, -0.7, -1.5)
    g.restore()
  }
  g.fillText(text, 0, 0)
  g.restore()
}

export function tradeArt(g: Brush, id: number, balat: boolean) {
  const base = [
    '#93151d',
    '#052d35',
    '#311e19',
    '#e6d7b3',
    '#f1e2bc',
    balat ? '#261917' : '#200e16',
    '#eee5ca',
    '#632215',
    '#182620',
    '#194050',
  ][id]
  const ink = [
    '#fff2db',
    '#77ffff',
    '#f5d6a1',
    '#133950',
    '#275641',
    balat ? '#e8c17c' : '#ff6372',
    '#1a2435',
    '#f9d196',
    '#dbc791',
    '#ffda69',
  ][id]
  backing(g, id, base)
  g.strokeStyle = g.fillStyle = ink
  const text = (value: string, x: number, y: number, w: number, font: string, color = ink) =>
    words(g, value, x, y, w, font, color, w > 455 && id !== 1 ? 4 : 0)
  if (id === 0) {
    // Pharmacy cross and a full-width luminous acrylic diffuser.
    g.shadowColor = '#ff9c88'
    g.shadowBlur = 15
    text('ECZANE', 512, 85, 736, '900 114px Arial')
    for (const x of [63, 961]) {
      g.fillRect(x - 9, 37, 18, 79)
      g.fillRect(x - 31, 66, 62, 22)
    }
    for (let y = 0; y < 156; y += 4) {
      g.fillStyle = '#540e1420'
      g.fillRect(0, y, 1024, 1)
    }
  } else if (id === 1) {
    // Bent turquoise tubing, two wave motifs and a small enamel subline.
    g.shadowColor = ink
    g.shadowBlur = 14
    g.lineWidth = 5
    for (const x of [39, 811])
      for (const y of [55, 80, 105]) {
        g.beginPath()
        g.moveTo(x, y)
        for (let i = 0; i < 2; i++)
          g.bezierCurveTo(x + 25 + i * 82, y - 25, x + 60 + i * 82, y + 26, x + 82 + i * 82, y)
        g.stroke()
      }
    text('Mavi Büfe', 505, 67, 510, 'bold italic 106px Georgia, serif', '#e0ffff')
    text('T O S T    •    S A N D V İ Ç    •    Ç A Y', 513, 126, 415, 'bold 22px Arial', '#f3dcb1')
  } else if (id === 2 || id === 8) {
    g.lineWidth = 2
    g.strokeRect(13, 11, 998, 132)
    g.strokeRect(20, 17, 984, 120)
    if (id === 2) {
      text('Han Kahve', 507, 62, 660, 'bold 92px "Palatino Linotype", Palatino, serif')
      text('K U R U K A H V E C İ    •    1 9 3 4', 511, 118, 400, 'bold 20px Georgia')
      for (const x of [116, 905]) {
        g.beginPath()
        g.ellipse(x, 77, 36, 40, 0.5, 0, Math.PI * 2)
        g.stroke()
        g.beginPath()
        g.moveTo(x + 15, 43)
        g.bezierCurveTo(x - 21, 73, x + 22, 75, x - 16, 112)
        g.stroke()
      }
    } else {
      text('S A H A F', 493, 83, 510, 'bold 93px Georgia')
      text('ESKİ', 138, 81, 116, '38px Georgia')
      text('KİTAP', 877, 81, 133, '38px Georgia')
    }
  } else if (id === 3) {
    text(balat ? 'Balat Balıkçısı' : 'Karaköy Balık', 594, 72, 717, 'bold italic 97px Georgia')
    text('G Ü N L Ü K    •    T A Z E', 593, 126, 316, 'bold 22px Arial')
    g.beginPath()
    g.moveTo(39, 45)
    g.lineTo(39, 106)
    g.bezierCurveTo(134, 18, 179, 41, 211, 77)
    g.bezierCurveTo(155, 123, 131, 119, 39, 45)
    g.fill()
    g.fillStyle = base
    g.beginPath()
    g.arc(173, 70, 5, 0, 7)
    g.fill()
  } else if (id === 4) {
    g.fillStyle = '#ca4830'
    g.fillRect(0, 0, 225, 156)
    text('ÖZ', 108, 82, 153, 'bold 99px Arial', '#fff0cd')
    text(balat ? 'M A N A V' : 'B A K K A L', 613, 81, 676, '91px Anton, sans-serif')
    g.fillStyle = '#297442'
    g.fillRect(230, 130, 790, 6)
  } else if (id === 5) {
    if (balat) {
      text('ÇARŞI HANI', 512, 71, 727, 'bold 94px Georgia')
      text('1 9 1 1', 513, 126, 149, '24px Georgia')
      g.lineWidth = 3
      for (const x of [84, 940]) {
        g.save()
        g.translate(x, 78)
        for (let i = 0; i < 8; i++) {
          g.stroke(new Path2D('M0 -4 Q-25 -24 0 -46 Q25 -24 0 -4'))
          g.rotate(Math.PI / 4)
        }
        g.restore()
      }
      g.stroke(new Path2D('M34 78V27L51 12H973L990 27V78 M34 96V130L51 145H411 M990 96V130L973 145H613'))
    } else {
      g.shadowBlur = 13
      g.shadowColor = '#ff2126'
      g.lineWidth = 4
      g.font = 'bold 96px Arial'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.strokeText('P A S A J', 512, 81)
      for (const x of [106, 918])
        for (let i = 0; i < 3; i++) {
          const a = x + (x > 500 ? -1 : 1) * i * 31
          g.beginPath()
          g.moveTo(a, 54)
          g.lineTo(a + (x > 500 ? -22 : 22), 81)
          g.lineTo(a, 108)
          g.stroke()
        }
    }
  } else if (id === 6) {
    for (const x of [0, 869])
      for (let j = -1; j < 5; j++) {
        g.save()
        g.beginPath()
        g.rect(x, 0, 155, 156)
        g.clip()
        g.fillStyle = j % 2 ? '#ab2928' : '#14405c'
        g.translate(x + j * 53, 0)
        g.rotate(0.34)
        g.fillRect(0, -80, 30, 300)
        g.restore()
      }
    text('BERBER', 512, 67, 578, 'bold 99px Georgia, serif')
    text('USTA  NİYAZİ    •    1966', 515, 126, 373, 'bold 22px "IBM Plex Mono", monospace', '#6d301d')
  } else if (id === 7) {
    text('TAŞ FIRIN', 504, 66, 618, 'bold 89px "Palatino Linotype", Palatino, serif')
    text('EKMEK   •   SİMİT   •   POĞAÇA', 510, 122, 498, 'bold 23px Arial')
    for (const x of [125, 899])
      for (let j = 0; j < 5; j++)
        for (const a of [-1, 1]) {
          g.beginPath()
          g.ellipse(x + a * 16, 44 + j * 16, 16, 5, a * 0.61, 0, 7)
          g.fill()
        }
  } else {
    g.fillStyle = '#dd6c36'
    g.fillRect(0, 0, 107, 156)
    text('KIRTASİYE', 548, 77, 727, '900 104px Arial')
    text('FOTOKOPİ    /    OZALİT', 764, 133, 346, 'bold 19px Arial', '#efe3d9')
  }
}

// Scaled to the actual plate aspect ratios. The number is read down the
// corridor, the smaller department name only needs to be legible up close.
export function plate(g: Brush, key: string) {
  const [type, id, title] = key.split('|')
  if (type === 'BALAT  PAZARI') {
    const panel = g.createLinearGradient(0, 0, 0, 128)
    panel.addColorStop(0, '#301816')
    panel.addColorStop(0.31, '#7d341c')
    panel.addColorStop(1, '#421910')
    g.fillStyle = panel
    g.fillRect(0, 0, 512, 128)
    g.strokeStyle = '#d5a66a'
    g.lineWidth = 3
    g.stroke(new Path2D('M38 8 H474 L499 30 V98 L474 120 H38 L13 98 V30 Z'))
    words(g, 'BALAT  PAZARI', 256, 57, 396, 'bold 68px Georgia, serif', '#ffe6af', 3)
    words(g, 'M E Y V E    •    S E B Z E', 256, 99, 201, 'bold 17px Arial', '#f1c083')
    g.fillStyle = '#edb157'
    for (const x of [34, 478]) {
      g.beginPath()
      g.ellipse(x, 61, 7, 13, 0, 0, 2 * Math.PI)
      g.fill()
    }
  } else if (type === 'tezgah') {
    g.fillStyle = '#1e2d26'
    g.fillRect(0, 0, 512, 128)
    g.strokeStyle = '#958969'
    g.lineWidth = 3
    g.strokeRect(8, 5, 495, 118)
    words(g, id, 256, 32, id === 'PORTAKAL' ? 391 : 289, 'bold 41px Georgia, serif', '#ebe5c9')
    const price = id === 'ARMUT' ? '45' : id === 'PORTAKAL' ? '30' : '35'
    words(g, price, 205, 86, 151, 'italic bold 68px Georgia, serif', '#fbce76')
    words(g, '₺ / kg', 366, 95, 106, 'bold 22px Arial', '#dedaba')
  } else if (type === 'kantar') {
    g.save()
    g.scale(4, 1)
    g.fillStyle = '#f2deb1'
    g.beginPath()
    g.arc(64, 64, 63, 0, 2 * Math.PI)
    g.fill()
    g.fillStyle = '#322b24'
    for (let i = 0; i < 40; i++) {
      g.save()
      g.translate(64, 64)
      g.rotate((i * Math.PI) / 20)
      g.fillRect(-1.25, -57, 2.5, i % 5 ? 6 : 13)
      g.restore()
    }
    words(g, 'kg', 64, 88, 18, 'bold 14px Georgia, serif', '#3a2f25')
    g.fillStyle = '#a71e15'
    g.fill(new Path2D('M59 66L39 21L68 61L74 81Z'))
    g.beginPath()
    g.arc(64, 64, 6, 0, 2 * Math.PI)
    g.fill()
    g.restore()
  } else if (type === 'room') {
    g.fillStyle = '#b4b9ab'
    g.fillRect(0, 0, 512, 128)
    g.fillStyle = '#213f48'
    g.fillRect(0, 0, 141, 128)
    g.fillRect(141, 85, 371, 2)
    words(g, id, 70, 67, 103, 'bold 51px Arial', '#ecede0')
    words(g, title, 323, 50, Math.min(317, title.length * 21), 'bold 36px Arial', '#142c31')
    words(g, 'HALİÇ HASTANESİ', 258, 105, 184, 'bold 15px Arial', '#334148')
    g.fillStyle = '#698579'
    g.fillRect(460, 96, 32, 16)
  } else if (type === 'way') {
    g.fillStyle = '#1b2d34'
    g.fillRect(0, 0, 512, 128)
    g.fillStyle = '#217685'
    g.fillRect(0, 0, 78, 128)
    g.fillStyle = '#d0d6ce'
    g.fillRect(0, 63, 512, 2)
    for (let i = 0; i < 2; i++) {
      const line = (i ? title : id).split('~')
      words(g, line[0], 39, 35 + i * 62, 35, 'bold 41px Arial', '#e8efdc')
      g.textAlign = 'left'
      g.textBaseline = 'middle'
      g.font = '600 28px Arial'
      g.fillStyle = '#e1e8df'
      g.fillText(line[1], 99, 35 + i * 62, 390)
    }
  } else if (type === 'cup') {
    g.save()
    g.scale(4, 1)
    g.fillStyle = '#412118'
    g.beginPath()
    g.arc(64, 64, 62, 0, 2 * Math.PI)
    g.fill()
    g.lineWidth = 5
    g.strokeStyle = '#f5d094'
    g.stroke()
    g.stroke(
      new Path2D(
        'M31 51H87Q85 93 61 93Q34 93 31 51Z M87 55C112 49 104 82 83 78M25 100H99 M45 43C55 34 36 33 46 22 M61 43C71 34 52 33 62 22 M77 43C87 34 68 33 78 22'
      )
    )
    g.restore()
  } else if (type === 'blade') {
    g.fillStyle = '#6c2517'
    g.fillRect(0, 0, 512, 128)
    g.strokeStyle = '#f3c976'
    g.lineWidth = 4
    g.strokeRect(11, 2, 490, 124)
    for (let i = 0; i < id.length; i++)
      words(g, id[i], 256, ((i + 0.52) * 128) / id.length, 269, 'bold 20px Georgia', '#ffe6a2')
  } else if (type === 'clinic') {
    g.fillStyle = '#25494b'
    g.fillRect(0, 0, 512, 128)
    g.fillStyle = '#488787'
    g.fillRect(0, 0, 22, 128)
    words(g, id, 264, 67, Math.min(433, id.length * 29), 'bold 53px Arial', '#d4dbd2')
  } else return false
  return true
}
