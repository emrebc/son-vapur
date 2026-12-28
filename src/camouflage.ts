import { createSeededRandom } from './random'

// Each swatch samples the same seamless tile used on the moving model.
const palette = [
  ['#63663c', '#313f2e', '#a59969', '#594031', '#22251d'],
  ['#c7ac7a', '#b28a5d', '#e6d5a6', '#866444', '#614437'],
  ['#657077', '#41484d', '#acb6bb', '#838887', '#20292f'],
  ['#dce1df', '#adbdbf', '#f3f4ed', '#829097', '#434d53'],
]
const tiles = new Map<number, HTMLCanvasElement>()
export function camouflage(index: number) {
  const existing = tiles.get(index)
  if (existing) return existing
  const tile = document.createElement('canvas')
  const size = (tile.width = tile.height = 256)
  const ctx = tile.getContext('2d')!
  const colors = palette[index - 4]
  const random = createSeededRandom(index * 3129)
  ctx.fillStyle = colors[0]
  ctx.fillRect(0, 0, size, size)
  for (let layer = 1; layer < 5; layer++) {
    ctx.fillStyle = colors[layer]
    for (let n = 0; n < 18; n++) {
      const x = random() * size,
        y = random() * size,
        radius = (6 + random() * 16) * (layer === 4 ? 0.52 : 1)
      const angle = random() * 1.3 - 0.65
      for (let i = -2; i <= 2; i++) {
        const dx = x + i * radius * 0.75,
          dy = y + angle * i * radius * 0.6 + (random() - 0.5) * radius
        const r = radius * (0.5 + random() * 0.6)
        for (const u of [dx - size, dx, dx + size])
          for (const v of [dy - size, dy, dy + size]) {
            if (index === 6) {
              ctx.fillRect(
                Math.floor(u / 8) * 8,
                Math.floor(v / 8) * 8,
                8 * Math.ceil(r / 5),
                8 * Math.ceil(r / 8)
              )
            } else {
              ctx.beginPath()
              ctx.ellipse(u, v, r, r * (index === 7 ? 0.32 : 0.67), angle, 0, Math.PI * 2)
              ctx.fill()
            }
          }
      }
    }
  }
  tiles.set(index, tile)
  return tile
}
