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

function words(g: Brush, text: string, x: number, y: number, width: number, font: string, color: string) {
  g.save()
  g.font = font
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.translate(x, y)
  g.scale(width / g.measureText(text).width, 1)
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
  const grad = g.createLinearGradient(0, 0, 0, 156)
  grad.addColorStop(0, base)
  grad.addColorStop(0.6, base)
  grad.addColorStop(1, '#120f13')
  g.fillStyle = grad
  g.fillRect(0, 0, 1024, 156)
  g.strokeStyle = g.fillStyle = ink
  const text = (value: string, x: number, y: number, w: number, font: string, color = ink) =>
    words(g, value, x, y, w, font, color)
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
    text('Mavi Büfe', 505, 67, 510, 'bold italic 106px Georgia', '#beffff')
    text('T O S T    •    S A N D V İ Ç    •    Ç A Y', 513, 126, 415, 'bold 22px Arial', '#f3dcb1')
  } else if (id === 2 || id === 8) {
    g.lineWidth = 2
    g.strokeRect(13, 11, 998, 132)
    g.strokeRect(20, 17, 984, 120)
    if (id === 2) {
      text('Han Kahve', 507, 62, 660, 'italic bold 94px Georgia')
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
    text('B A K K A L', 613, 85, 676, 'bold 91px Arial')
    g.fillStyle = '#297442'
    g.fillRect(230, 130, 790, 6)
  } else if (id === 5) {
    if (balat) {
      text('ÇARŞI HANI', 512, 71, 727, 'bold 94px Georgia')
      text('1 9 1 1', 513, 126, 149, '24px Georgia')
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
    text('BERBER', 512, 86, 556, 'bold 103px Georgia')
  } else if (id === 7) {
    text('TAŞ FIRIN', 504, 66, 618, 'bold 85px Georgia')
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
  if (type === 'room') {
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
