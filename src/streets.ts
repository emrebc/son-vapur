import { createSeededRandom } from './random'
import { dist, type District } from './map'

// Simple tiled WFC with equal weights. Collapse the most constrained storefront
// first and propagate exclusions around corners and across narrow streets.
// Only choose decorations here. Navigation never depends on the seed.
export function trades(map: District, count: number) {
  const random = createSeededRandom(791 + map.chapter)
  const pharmacy =
    map.chapter === 0
      ? map.walls.findIndex(
          ({ x, z, dir }) => dir === 1 && Math.abs(z - map.stops[0].z) < 0.1 && x > map.stops[0].x
        )
      : -1
  const cells = map.walls.map(({ x, z, dir }, i) => {
    // Preserve the glass behind spawn and the right-hand metal shutter.
    // The pharmacy belongs to the first objective on the east court.
    // Balat's produce shop opens onto the first market corner.
    if (map.chapter === 3 && x === -map.side / 2 && z === -map.side && dir === 3) return [4]
    if (map.chapter === 0) {
      if (dir === 2 && z === map.side / 2 && x === 0) return [4]
      if (dir === 1 && z === 0) return [2]
      if (i === pharmacy) return [0]
    }
    return Array.from({ length: count }, (_, i) => i).filter(
      (id) => z <= -map.side * 3 || ![0, 1, 5, ...(map.index === 1 ? [7, 8] : [])].includes(id)
    )
  })
  const result: number[] = []
  for (let step = 0; step < cells.length; step++) {
    let pos = -1,
      entropy = Infinity
    for (const [i, domain] of cells.entries()) {
      if (result[i] !== undefined) continue
      const uncertainty = domain.length + random() * 0.01
      if (uncertainty < entropy) {
        pos = i
        entropy = uncertainty
      }
    }
    const choices = cells[pos]
    if (!choices.length) throw new Error('Insufficient shop variants for street')
    const id = (result[pos] = choices[Math.floor(random() * choices.length)])
    for (const [i, w] of map.walls.entries()) {
      if (result[i] !== undefined || dist(w, map.walls[pos]) > map.side * 1.48) continue
      cells[i] = cells[i].filter((n) => n !== id)
    }
  }
  // Keep the seeded storefront layout and its window/shutter mix. Changing
  // the initial domains also changes the roofs in front of Galata Tower.
  if (map.chapter === 0) {
    for (const [i, wall] of map.walls.entries()) {
      if (result[i] !== 0 || i === pharmacy) continue
      const alternatives = cells[i].filter(
        (id) =>
          id !== 0 &&
          id % 3 !== 1 &&
          map.walls.every((other, j) => result[j] !== id || dist(wall, other) > map.side * 1.48)
      )
      if (alternatives.length) result[i] = alternatives[i % alternatives.length]
    }
  }
  // Galata's landmark bakery and greengrocer share a glass frontage.
  // Swap the two trades as a pair, retaining both exclusions in the plan.
  if (map.chapter === 1) {
    const west = (z: number) => map.walls.findIndex((w) => w.dir === 3 && w.x === -map.side / 2 && w.z === z)
    const market = west(0),
      bakery = west(-map.side)
    if (result[market] === 7 && result[bakery] === 4) {
      result[market] = 4
      result[bakery] = 7
    }
  }
  return result
}
