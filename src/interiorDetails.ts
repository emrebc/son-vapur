import * as T from 'three'
import type { Kit } from './props'

// Rescue supplies occupy the same parking bay as a stretcher. The short
// cabinet, side baskets and push handle all stay inside its collision box.
export function emergencyCart(k: Kit) {
  const red = 0x9e3024,
    steel = 0xaab8ae
  k.contact(0, 0, 0, 1.22, 2.23)
  k.round(k.aged, 0x28505a, 0, 0.28, 0, 0.812, 0.13, 1.91)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      k.pipe(steel, side * 0.334, 0.2, end * 0.788, 0.066, 0.223)
      k.pipe(0x212a30, side * 0.334, 0.089, end * 0.788, 0.173, 0.104, 0, Math.PI / 2)
      k.pipe(steel, side * 0.357, 0.72, end * 0.742, 0.037, 0.81)
    }
    k.pipe(steel, side * 0.353, 1.125, 0, 0.032, 1.664, Math.PI / 2)
    for (let i = 0; i < 4; i++) {
      k.box(k.aged, i === 3 ? 0xc29342 : red, side * 0.386, 0.421 + i * 0.157, -0.04, 0.041, 0.141, 1.212)
      k.box(k.metal, steel, side * 0.411, 0.449 + i * 0.157, -0.04, 0.026, 0.028, 0.301)
    }
  }
  k.box(k.flat, red, 0, 0.667, -0.04, 0.722, 0.691, 1.319)
  k.round(k.metal, steel, 0, 1.013, 0, 0.81, 0.074, 1.682)
  k.box(k.aged, 0xcac5b1, 0, 1.147, -0.369, 0.443, 0.19, 0.44)
  for (const [w, h] of [
    [0.124, 0.041],
    [0.041, 0.124],
  ])
    k.box(k.flat, red, 0, 1.153, -0.145, w, h, 0.014)
  for (const side of [-1, 1]) {
    k.pipe(steel, side * 0.157, 1.148, 0.374, 0.116, 0.198)
    k.pipe(0x297879, side * 0.157, 1.274, 0.374, 0.073, 0.054)
    k.pipe(steel, side * 0.34, 1.126, 0.813, 0.032, 0.227)
  }
  k.pipe(0x192c30, 0, 1.237, 0.817, 0.048, 0.718, 0, Math.PI / 2)
}

export function wardSign(k: Kit, side: number) {
  const x = -side * 0.5 + 0.881
  // Individual enamel letters stand proud of the dark face. Extrude the
  // entire word together so the two orientations share one draw.
  const glyph = (points: number[]) =>
    new T.Shape(
      Array.from({ length: points.length / 2 }, (_, i) => new T.Vector2(points[2 * i], points[2 * i + 1]))
    )
  const a = glyph([0, 0, 0.061, 0.222, 0.12, 0.222, 0.181, 0, 0.136, 0, 0.123, 0.05, 0.057, 0.05, 0.044, 0])
  a.holes.push(glyph([0.068, 0.088, 0.113, 0.088, 0.09, 0.18]))
  const letters = new T.ExtrudeGeometry(
    [
      a,
      glyph([
        0.19, 0.053, 0.19, 0.17, 0.205, 0.203, 0.234, 0.222, 0.301, 0.222, 0.335, 0.194, 0.34, 0.153, 0.298,
        0.153, 0.294, 0.173, 0.281, 0.183, 0.249, 0.183, 0.233, 0.166, 0.233, 0.055, 0.248, 0.039, 0.283,
        0.039, 0.297, 0.053, 0.299, 0.073, 0.341, 0.073, 0.337, 0.032, 0.307, 0.003, 0.237, 0, 0.206, 0.018,
      ]),
      glyph([0.378, 0, 0.378, 0.222, 0.422, 0.222, 0.422, 0]),
      glyph([0.378, 0.241, 0.378, 0.279, 0.422, 0.279, 0.422, 0.241]),
      glyph([0.468, 0, 0.468, 0.222, 0.511, 0.222, 0.511, 0.04, 0.604, 0.04, 0.604, 0]),
    ],
    { depth: 0.025, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 }
  )
  k.box(k.metal, 0x18383b, x + 0.41, 2.698, 0, 1.41, 0.536, 0.158)
  for (const edge of [-1, 1]) {
    k.box(k.metal, 0xa4b1a9, x + 0.41, 2.698 + edge * 0.255, 0, 1.43, 0.029, 0.223)
    k.box(k.aged, 0x9daca3, x + 0.41 + edge * 0.697, 2.698, 0, 0.036, 0.49, 0.221)
  }
  for (const face of [-1, 1]) {
    const yaw = face > 0 ? 0 : Math.PI
    k.box(k.flat, 0x147371, x + 0.41, 2.698, 0.084 * face, 1.352, 0.468, 0.017)
    k.part(letters, k.light, 0xe0efe1, x + 0.092 - face * 0.302, 2.581, face * 0.096, 1, 1, 1, 0, yaw)
    k.box(k.metal, 0x22444b, x + 0.586, 2.694, face * 0.105, 0.247, 0.326, 0.033)
    k.label('02', '#102c2d', '#e9dcb2', x + 0.586, 2.694, face * 0.124, 0.219, 0.283, yaw)
    for (const offset of [-0.232, 1.05])
      for (const y of [2.511, 2.882]) k.pipe(0xa9b5a5, x + offset, y, face * 0.099, 0.024, 0.019, Math.PI / 2)
    for (const [w, h] of [
      [0.237, 0.079],
      [0.079, 0.237],
    ])
      k.box(k.light, 0xff6652, x + 0.91, 2.691, face * 0.112, w, h, w > h ? 0.038 : 0.041)
  }
  for (const dx of [0.08, 0.883]) {
    k.pipe(0x939d96, x + dx, 3.21, 0, 0.028, 0.516)
    k.pipe(0x5c7779, x + dx, 3.43, 0, 0.128, 0.045)
    k.pipe(0x789195, x + dx, 3.012, 0, 0.059, 0.088)
  }
  k.lamp(x + 0.73, 2.409, 0, 0x85e1d6, 14, 6.9)
}

// Original, illuminated station diagram printed behind the train window.
export function routePanel(k: Kit) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 360
  const g = c.getContext('2d')!
  g.fillStyle = '#d3ddd1'
  g.fillRect(0, 0, 512, 360)
  g.fillStyle = '#093e43'
  g.fillRect(0, 0, 512, 76)
  g.fillStyle = '#fff6db'
  g.font = '700 39px sans-serif'
  g.fillText('M2    HALİÇ', 22, 52)
  g.font = 'bold 19px sans-serif'
  g.fillText('HAT PLANI', 368, 46)
  g.fillStyle = '#37667a'
  g.fillRect(0, 229, 512, 131)
  g.fillStyle = '#aad5e4'
  g.fillRect(0, 230, 512, 128)
  g.strokeStyle = '#088570'
  g.lineWidth = 12
  g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(0, 185)
  g.lineTo(293, 185)
  g.lineTo(382, 274)
  g.lineTo(512, 274)
  g.stroke()
  g.textAlign = 'center'
  for (const [j, label] of ['Vezneciler', 'Haliç', 'Şişhane', 'Taksim'].entries()) {
    const x = [75, 189, 295, 419][j],
      y = j === 3 ? 274 : 185
    g.beginPath()
    g.arc(x, y, 14, 0, 2 * Math.PI)
    g.fillStyle = j === 1 ? '#9d3020' : '#faf6b4'
    g.strokeStyle = '#153638'
    g.lineWidth = 6
    g.fill()
    g.stroke()
    g.fillStyle = '#092f34'
    g.fillText(label, x, y + (j === 1 || j === 3 ? 45 : -30))
  }
  // Pin and key behind an acrylic cover. Leave the stop names free of glare.
  g.fillStyle = '#a13926'
  g.beginPath()
  g.moveTo(189, 164)
  g.lineTo(177, 144)
  g.lineTo(201, 144)
  g.fill()
  g.font = 'bold 15px sans-serif'
  g.fillText('BURADASIN', 189, 132)
  g.fillStyle = '#336a76'
  g.font = 'italic 18px sans-serif'
  g.fillText('H A L İ Ç', 115, 284)
  const sheen = g.createLinearGradient(0, 0, 512, 116)
  sheen.addColorStop(0, '#031a2550')
  sheen.addColorStop(0.12, '#f2fffd07')
  sheen.addColorStop(0.53, '#ffffff21')
  sheen.addColorStop(0.54, '#ffffff00')
  sheen.addColorStop(1, '#04152547')
  g.fillStyle = sheen
  g.fillRect(0, 0, 512, 360)
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const print = new T.MeshBasicMaterial({ map: texture, color: 0xc0dacf })
  k.sheet(print, 0xffffff, 1.62, 1.72, 0.14, 1.153, 0.814)
  for (const side of [-1, 1]) {
    k.box(k.metal, 0x789c96, 1.62 + side * 0.586, 1.72, 0.155, 0.028, 0.85, 0.051)
    k.box(k.metal, 0x98a599, 1.62, 1.72 + side * 0.416, 0.156, 1.152, 0.024, 0.047)
    for (const end of [-1, 1])
      k.pipe(0x3c4f55, 1.62 + side * 0.585, 1.72 + end * 0.373, 0.186, 0.018, 0.014, Math.PI / 2)
  }
  k.box(k.metal, 0x336262, 1.62, 2.255, 0.176, 1.211, 0.049, 0.21)
  k.box(k.light, 0x61d5c8, 1.62, 2.217, 0.141, 1.148, 0.034, 0.018)
  k.lamp(1.08, 2.168, 0.572, 0x9ce6d6, 5.4, 5.3)
}
