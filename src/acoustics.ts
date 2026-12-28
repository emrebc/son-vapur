import { createSeededRandom } from './random'
import { roomResponse } from './soundPaths'
import type { District, Point } from './map'

// Synthetic stereo room responses. Each early tap is a surface reflection,
// followed by a decorrelated, progressively damped reverberation tail.
// Taps are in ms, T60 in seconds. The render is shared between all shots.
export const spaces = [
  { t60: 1.18, taps: [24, 42, 81, 147], wet: 0.48, brightness: 0.66 }, // Karaköy
  { t60: 1.38, taps: [20, 36, 96, 154], wet: 0.44, brightness: 0.63 }, // Galata
  { t60: 0.44, taps: [55, 145], wet: 0.18, brightness: 0.56 }, // bridge
  { t60: 0.79, taps: [31, 65, 122], wet: 0.36, brightness: 0.58 }, // Balat
  { t60: 1.63, taps: [11, 18, 29, 51, 79], wet: 0.57, brightness: 0.88 }, // ward
  { t60: 2.06, taps: [13, 22, 54, 97, 165], wet: 0.59, brightness: 0.75 }, // platform
  { t60: 3.45, taps: [39, 72, 119, 173, 258], wet: 0.69, brightness: 0.49 }, // cistern
  { t60: 0.92, taps: [30, 61, 145], wet: 0.33, brightness: 0.7 }, // shipyard
  { t60: 0.53, taps: [52, 138], wet: 0.21, brightness: 0.52 }, // open pier
  { t60: 0.68, taps: [21, 39, 117], wet: 0.31, brightness: 0.62 }, // deck
]
export function impulse(i: number, rate: number, channel: number) {
  const room = spaces[i],
    rng = createSeededRandom(91 * i + channel + 3)
  const data = new Float32Array(Math.ceil(rate * room.t60))
  const start = room.taps[0] * 0.001
  let prev = 0
  for (let n = Math.floor(start * rate); n < data.length; n++) {
    const age = n / rate - start
    const brightness = room.brightness * Math.exp((-2.8 * age) / room.t60)
    prev += (rng() * 2 - 1 - prev) * brightness
    data[n] = prev * 0.058 * Math.min(1, age * 31) * Math.exp((-6.91 * age) / room.t60)
  }
  room.taps.forEach((ms, j) => {
    const o = Math.round((ms + (j % 2 === channel ? 0 : 5)) * 0.001 * rate)
    data[o] += (j % 2 === channel ? 0.68 : 0.35) / (1 + 0.56 * j)
    data[o + 1] += 0.22 / (1 + 0.5 * j)
  })
  return data
}
export function makeRoom(c: AudioContext, i: number, out: AudioNode) {
  const ir = c.createBuffer(2, Math.ceil(c.sampleRate * spaces[i].t60), c.sampleRate)
  for (let channel = 0; channel < 2; channel++)
    ir.getChannelData(channel).set(impulse(i, c.sampleRate, channel))
  const convolution = c.createConvolver(),
    tone = c.createBiquadFilter(),
    returnLevel = c.createGain()
  convolution.normalize = false
  convolution.buffer = ir
  tone.type = 'lowpass'
  tone.Q.value = -3
  tone.frequency.value = Math.min(12500, c.sampleRate * 0.48)
  returnLevel.gain.value = spaces[i].wet
  convolution.connect(tone).connect(returnLevel).connect(out)
  // Reuse this single impulse and filter for shots, impacts and footsteps.
  // Probe at most six times per second, and only after meaningful travel.
  let next = 0,
    x = Infinity,
    z = Infinity
  return {
    input: convolution,
    follow(map: District, listener: Point, now: number) {
      if (now < next) return
      next = now + 1 / 6
      if ((listener.x - x) ** 2 + (listener.z - z) ** 2 < 0.16) return
      x = listener.x
      z = listener.z
      const response = roomResponse(map, listener)
      returnLevel.gain.setTargetAtTime(spaces[i].wet * response.reflection, now, 0.14)
      tone.frequency.setTargetAtTime(Math.min(response.cutoff, c.sampleRate * 0.48), now, 0.14)
    },
    disconnect() {
      convolution.disconnect()
      tone.disconnect()
      returnLevel.disconnect()
    },
  }
}
