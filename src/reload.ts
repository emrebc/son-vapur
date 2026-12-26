// Normalized phases shared by the first-person rig, HUD and audio.
// Keeping the latch and release separate makes even an empty pistol's
// last few millimetres of travel visible before it snaps into battery.
export const reloadTiming = {
  remove: 0.16,
  seat: 0.55,
  grip: 0.695,
  pull: 0.704,
  back: 0.802,
  release: 0.825,
  slam: 0.874,
  clear: 0.932,
  closeDrum: 0.604,
  hammer: 0.858,
} as const
export function crossed(before: number, after: number, mark: number) {
  return before < mark && after >= mark
}
