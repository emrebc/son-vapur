// Hand-edited Foley banks. Each surface holds eight walking takes, then
// eight heavier running takes. A cell has silence around its edges so an
// MP3 decoder's padding cannot cut a tail or expose the next transient.
export const surfaces = [
  { bank: 'stone', first: 0, gain: 0.305, send: 0.35 }, // rain on cobbles
  { bank: 'stone', first: 16, gain: 0.302, send: 0.33 }, // dry, gritty street
  { bank: 'boots', first: 0, gain: 0.315, send: 0.47 }, // polished tile
  { bank: 'water', first: 0, gain: 0.301, send: 0.41 }, // flooded vault
  { bank: 'wood', first: 0, gain: 0.32, send: 0.26 }, // timber pier
] as const

const cell = 0.6
const takes = 8

// Draw without replacement, excluding the last three strikes even across
// refill boundaries. Separate bags preserve the walking history after a dash.
class TakeBag {
  private unused: number[] = []
  private recent: number[] = []
  draw(random: () => number) {
    if (!this.unused.length) this.unused = Array.from({ length: takes }, (_, i) => i)
    const choices = this.unused.filter((i) => !this.recent.includes(i))
    const take = choices[Math.floor(random() * choices.length)]
    this.unused.splice(this.unused.indexOf(take), 1)
    this.recent.push(take)
    if (this.recent.length > 3) this.recent.shift()
    return take
  }
}

export class Footsteps {
  private walk = new TakeBag()
  private run = new TakeBag()
  constructor(private random: () => number = Math.random) {}
  next(chapter: number, side: number, pressure: number) {
    const surface = surfaces[chapter] ?? surfaces[0]
    const fast = pressure > 1.1
    const take = (fast ? this.run : this.walk).draw(this.random)
    const slot = surface.first + (fast ? takes : 0) + take
    const tempo = pressure < 0.8 ? 0.94 : fast ? 1.045 : 1
    return {
      bank: surface.bank,
      offset: slot * cell,
      duration: cell - 0.036,
      pan: side * (0.83 + 0.27 * this.random()),
      volume: surface.gain * pressure * (0.92 + 0.16 * this.random()),
      rate: tempo * (0.961 + 0.078 * this.random()),
      send: surface.send,
    }
  }
}
