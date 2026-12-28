import { runBank, runLift, walkBank, walkLift } from './strideSamples'

function trace(samples: number[], phase: number) {
  const frame = (phase % 1) * samples.length
  const i = Math.floor(frame)
  return (samples[i] + (samples[(i + 1) % samples.length] - samples[i]) * (frame - i)) * 0.001
}

// Lateral movement and roll never steer the sight line. Keep these in
// simulation time so the camera and first-person ray have one origin.
export class Stride {
  speed = 0
  pace = 0
  lean = 0
  reverse = 0
  rise = 0
  offset = 0
  bank = 0
  advance(dt: number, forward: number, right: number, steps: number, aim: number) {
    const v = Math.hypot(forward, right)
    const response = 1 - Math.exp(-dt * (v > 0 ? 13 : 18))
    this.speed += (Math.min(1, v / 3.34) - this.speed) * response
    this.pace += (Math.max(0, Math.min(1, (v - 3.34) / 1.91)) - this.pace) * response
    this.lean += (right / 5.25 - this.lean) * (1 - Math.exp(-dt * 12))
    this.reverse += (Math.max(0, -forward / 5.25) - this.reverse) * response
    const amount = this.speed * (1 - aim * 0.94)
    // Peaks between heel strikes. The second harmonic shortens the dip.
    const beat = steps * Math.PI
    const walk = steps / 10,
      run = steps / 6
    const lift = (1 - this.pace) * trace(walkLift, walk) + this.pace * trace(runLift, run)
    const roll = (1 - this.pace) * trace(walkBank, walk) + this.pace * trace(runBank, run)
    const weight = 1 - 0.18 * this.reverse - 0.09 * Math.abs(this.lean)
    this.rise =
      amount *
      (0.013 + 0.014 * this.pace) *
      weight *
      (-0.96 * Math.cos(beat * 2) - 0.095 * Math.cos(beat * 4) + 0.12 * lift)
    this.offset =
      amount *
      ((0.009 + 0.007 * this.pace) * Math.sin(beat - 0.43) * (1 - 1.51 * this.reverse) + 0.009 * this.lean)
    this.bank =
      amount *
      ((0.0034 + 0.0038 * this.pace) * Math.sin(beat - 0.82) * (1 - 1.45 * this.reverse) -
        0.009 * this.lean +
        0.00125 * roll)
  }
}
