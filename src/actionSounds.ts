// Two isolated, dry Foley cues per weapon, in weapon-list order.
// The source offsets are independent of reload duration. The animation
// supplies the event times, so cancelling a reload leaves no queued clack.
const slot = 0.42
const levels = [
  [0.42, 0.49],
  [0.49, 0.39],
  [0.41, 0.48],
  [0.46, 0.5],
  [0.45, 0.5],
  [0.47, 0.5],
]
export function actionSound(id: number, phase: 'pull' | 'release') {
  const second = Number(phase === 'release')
  return {
    volume: levels[id][second],
    rate: 1,
    offset: (2 * id + second) * slot,
    duration: slot - 0.018,
    pan: second ? 0.066 : id === 5 ? 0.09 : -0.045,
    send: second ? 0.15 : 0.09,
  }
}
