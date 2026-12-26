import type { Run } from './game'
import { clamp } from './map'

// Pointer lock delivers relative deltas even after the physical mouse has
// crossed the screen. Embedded browsers may deny it. In that case holding
// the pointer against either side keeps steering until it comes back in.
export class MouseLook {
  private claimed = false
  private pending = false
  private edge = 0
  private session = 0
  private active = false
  private fallback = false

  constructor(
    private canvas: HTMLCanvasElement,
    onRelease: () => void
  ) {
    document.addEventListener('pointerlockchange', () => {
      if (this.locked) {
        if (!this.active) {
          document.exitPointerLock?.()
          return
        }
        this.claimed = true
        this.pending = this.fallback = false
        this.edge = 0
      } else if (this.claimed) {
        this.claimed = false
        onRelease()
      }
    })
    document.addEventListener('pointerlockerror', () => {
      if (!this.locked && this.active) this.unavailable()
    })
    window.addEventListener('blur', () => {
      this.edge = 0
    })
    document.documentElement.addEventListener('mouseleave', () => {
      this.edge = 0
    })
  }
  get locked() {
    return document.pointerLockElement === this.canvas
  }
  get usingEdges() {
    return this.fallback && !this.locked
  }
  private unavailable() {
    this.pending = false
    this.fallback = true
  }
  capture() {
    this.active = true
    if (this.locked || this.pending) return
    if (!this.canvas.requestPointerLock) {
      this.unavailable()
      return
    }
    const id = this.session
    this.pending = true
    // Some WebKit versions report the outcome by event only.
    try {
      this.canvas.requestPointerLock()?.catch(() => {
        if (id === this.session && !this.locked) this.unavailable()
      })
    } catch {
      this.unavailable()
    }
  }
  release() {
    this.active = this.claimed = this.pending = this.fallback = false
    this.session++
    this.edge = 0
    if (this.locked) document.exitPointerLock?.()
  }
  move(event: MouseEvent, run: Run) {
    const gain = run.profile.sensitivity * (1 - run.aim * 0.39)
    run.yaw -= event.movementX * 0.0021 * gain
    run.pitch = clamp(run.pitch - event.movementY * 0.0021 * gain, -1.32, 1.29)
    if (this.locked || !this.active) {
      this.edge = 0
      return
    }
    const margin = clamp(innerWidth * 0.035, 16, 52)
    const mouseX = event.clientX
    const edgeDistance = Math.min(mouseX, innerWidth - mouseX)
    const boundary = clamp(1 - edgeDistance / margin, 0, 1)
    const side = mouseX < innerWidth / 2 ? -1 : 1
    if (event.movementX * side < 0 || !boundary) this.edge = 0
    else if (event.movementX || Math.abs(event.movementY)) this.edge = side * boundary ** 2
  }
  step(run: Run, dt: number) {
    if (!this.active || this.locked || !this.edge) return
    run.yaw -= this.edge * dt * 3.35 * run.profile.sensitivity * (1 - run.aim * 0.39)
  }
}
