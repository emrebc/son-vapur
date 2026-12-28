import {
  createElement,
  Smartphone,
  Map as MapIcon,
  RotateCw,
  Flashlight,
  Pause,
  Scan,
  Crosshair,
  ChevronsUp,
  Repeat2,
  type IconNode,
} from 'lucide'
import type { Run, Input } from './game'
import { clamp } from './map'

export const mobile = matchMedia('(pointer: coarse)').matches
const icon = (node: IconNode) => createElement(node, { 'stroke-width': 1.7 }).outerHTML

export function setupTouch(input: Input, current: () => Run | undefined, pause: () => void) {
  if (!mobile) return
  document.body.classList.add('mobile')
  const root = document.createElement('div')
  root.id = 'touch'
  const key = (name: string, label: string, svg: IconNode) =>
    `<button type="button" data-pad="${name}" aria-label="${label}">${icon(svg)}</button>`
  root.innerHTML = `<div id="stick">${icon(ChevronsUp)}<i></i></div>
    ${key('route', 'Harita', MapIcon)}${key('pause', 'Duraklat', Pause)}${key('flash', 'Fener', Flashlight)}
    ${key('aim', 'Odaklan', Scan)}${key('reload', 'Şarjör değiştir', RotateCw)}
    ${key('fire', 'Ateş et', Crosshair)}${key('swap', 'Sonraki silah', Repeat2)}`
  const rotate = document.createElement('div')
  rotate.id = 'rotate'
  rotate.innerHTML = `${icon(Smartphone)}<strong>TELEFONU YATAY ÇEVİR</strong><span>Son Vapur yatay ekranda oynanır.</span>`
  document.body.append(root, rotate)
  const portrait = matchMedia('(orientation: portrait)')
  const stick = root.querySelector<HTMLElement>('#stick')!
  const knob = stick.querySelector('i')!
  const button = (name: string) => root.querySelector<HTMLButtonElement>('[data-pad=' + name + ']')!
  const pointers = new Map<number, { kind: string; x: number; y: number }>()
  let side = 0,
    forward = 0,
    sprint = false
  function end(id: number) {
    const p = pointers.get(id)
    if (!p) return
    pointers.delete(id)
    if (p.kind === 'move') {
      side = forward = 0
      sprint = false
      stick.removeAttribute('style')
      knob.removeAttribute('style')
      stick.className = ''
    }
    if (p.kind === 'fire') {
      input.fire = false
      button('fire').classList.remove('down')
    }
  }
  function reset() {
    for (const id of pointers.keys()) end(id)
    input.aim = input.fire = false
    button('aim').setAttribute('aria-pressed', 'false')
  }
  function sync() {
    const r = current()
    if (!r) return
    button('flash').setAttribute('aria-pressed', String(r.flash))
    button('route').setAttribute('aria-pressed', String(r.showMap))
    button('swap').hidden = r.profile.owned.length < 2
  }
  root.onpointerdown = (e) => {
    const r = current()
    if (!r || portrait.matches || e.button !== 0) return
    e.preventDefault()
    const kind =
      (e.target as Element).closest('button')?.dataset.pad ??
      (e.clientX < innerWidth * 0.42 ? 'move' : 'look')
    if (kind === 'route') {
      r.showMap = !r.showMap
      button('route').setAttribute('aria-pressed', String(r.showMap))
      return
    }
    if (kind === 'pause') {
      pause()
      return
    }
    if (kind === 'reload') {
      r.load()
      return
    }
    if (kind === 'flash') {
      r.flash = !r.flash
      r.sound('dry')
      sync()
      return
    }
    if (kind === 'swap') {
      const ids = r.profile.owned
      input.fire = false
      r.switchWeapon(ids[(ids.indexOf(r.profile.weapon) + 1) % ids.length])
      return
    }
    if (kind === 'aim') {
      input.aim = !input.aim
      button('aim').setAttribute('aria-pressed', String(input.aim))
      return
    }
    if ([...pointers.values()].some((p) => p.kind === kind)) return
    root.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { kind, x: e.clientX, y: e.clientY })
    if (kind === 'move') {
      stick.style.left = e.clientX + 'px'
      stick.style.top = e.clientY + 'px'
      stick.className = 'active'
    }
    if (kind === 'fire') {
      button('fire').classList.add('down')
      r.shoot()
      input.fire = r.profile.weapon >= 4
    }
  }
  root.onpointermove = (e) => {
    const p = pointers.get(e.pointerId),
      r = current()
    if (!p || !r) return
    const x = e.clientX - p.x,
      y = e.clientY - p.y
    if (p.kind === 'move') {
      const radius = stick.offsetWidth * 0.38
      const len = Math.hypot(x, y)
      const strength = clamp((len / radius - 0.13) / 0.87, 0, 1)
      side = (x / (len || 1)) * strength
      forward = (-y / (len || 1)) * strength
      sprint = forward > 0.75 && -y > radius * 1.18
      stick.classList.toggle('running', sprint)
      const scale = Math.min(1, radius / (len || 1))
      knob.style.transform = 'translate(' + x * scale + 'px,' + y * scale + 'px)'
    } else {
      // A held trigger doubles as a look surface for two-thumb play.
      const gain = (3.6 / Math.min(innerWidth, 1050)) * r.profile.sensitivity * (1 - r.aim * 0.49)
      r.yaw -= x * gain
      r.pitch = clamp(r.pitch - y * gain, -1.32, 1.29)
      p.x = e.clientX
      p.y = e.clientY
    }
  }
  root.onpointerup = root.onpointercancel = root.onlostpointercapture = (e) => end(e.pointerId)
  portrait.addEventListener('change', () => {
    reset()
    if (portrait.matches) pause()
  })
  return {
    reset,
    sync,
    portrait,
    move() {
      if (side || forward) {
        input.side = side
        input.forward = forward
        input.sprint = sprint
      }
    },
  }
}
