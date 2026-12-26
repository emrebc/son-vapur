import '@fontsource/anton/latin-400.css'
import '@fontsource/anton/latin-ext-400.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-ext-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-ext-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-ext-500.css'
import './style.css'
import { chapters, purchase, readSave, storageKey } from './data'
import { idle, Run } from './game'
import { clamp } from './map'
import { Display, LevelView } from './view'
import { Accents } from './accents'
import { AudioBus } from './audio'
import { $, distress, hud, show, type Page } from './ui'

const config = readSave(),
  audio = new AudioBus(config)
const canvas = $('#game') as HTMLCanvasElement
let display: Display, view: LevelView | undefined, run: Run | undefined
let events: Accents
let page: Page = 'home',
  back: Page = 'home',
  choice = config.weapon,
  oldVol = 0.55,
  paused = false
let loose = false,
  hadLock = false
let prev = performance.now(),
  frame = 0
const keys = new Set<string>(),
  input = { ...idle }
const save = () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(config))
  } catch {
    /* private browser */
  }
}
const resize = () => display?.resize(config.quality)
function init() {
  if (!display) {
    display = new Display(canvas)
    resize()
  }
}
function refresh() {
  show(page, config, run, choice)
  if (page === 'shop') {
    init()
    display.preview(choice, config.skin[choice])
    const panel = $('#preview')
    panel.onpointerdown = (event) => {
      if (event.button === 0) panel.setPointerCapture(event.pointerId)
    }
    panel.onpointermove = (event) => {
      if (panel.hasPointerCapture(event.pointerId))
        display.turn(event.movementX * 0.012, event.movementY * 0.009)
    }
    panel.ondblclick = () => display.resetInspection()
    panel.onkeydown = (event) => {
      const dir = event.code === 'ArrowLeft' ? -1 : event.code === 'ArrowRight' ? 1 : 0
      if (dir) display.turn(dir * 0.28, 0)
      else if (event.code === 'Enter' || event.code === 'Home') display.resetInspection()
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    // Inspect any finish, even on a locked weapon. Only purchase() changes
    // inventory, currency or the currently equipped finish.
    let current = config.skin[choice]
    const sample = (index: number) => {
      if (index === current || page !== 'shop' || !panel.isConnected) return
      current = index
      display.preview(choice, index)
    }
    document.querySelectorAll<HTMLButtonElement>('.skins button').forEach((button, index) => {
      button.onpointerenter = button.onfocus = () => sample(index)
      button.onblur = () => sample(config.skin[choice])
    })
    $('.skins').onpointerleave = () => sample(config.skin[choice])
  }
}
function capture() {
  if (!canvas.requestPointerLock) {
    loose = true
    return
  }
  void canvas.requestPointerLock()?.catch(() => {
    if (page === 'play') loose = true
  })
}
function navigate(next: Page) {
  if (next === page && next !== 'play') return
  if (next === 'shop' || next === 'settings' || next === 'chapters') back = page
  page = next
  audio.music(page === 'home' || (!run && page !== 'play'))
  if (page !== 'play') {
    hadLock = loose = false
    document.exitPointerLock?.()
    keys.clear()
    Object.assign(input, idle)
    audio.ambient(-1)
    $('#fx').style.opacity = '0'
  }
  if (page === 'home') {
    view?.dispose()
    view = undefined
    run = undefined
  }
  if (page === 'shop') {
    choice = config.weapon
    display?.resetInspection()
  }
  if (page === 'play') {
    prev = performance.now()
    audio.ambient(run!.index)
    refresh()
    capture()
    return
  }
  refresh()
}
function start(i: number) {
  init()
  view?.dispose()
  run = new Run(i, config)
  events = new Accents(run.map, Date.now())
  run.sound = audio.play
  run.save = save
  view = new LevelView(display, run)
  navigate('play')
}
function action(act: string) {
  audio.unlock()
  audio.play('dry')
  if (act === 'home' || act === 'chapters' || act === 'settings' || act === 'shop') {
    navigate(act)
    return
  }
  if (act === 'back') navigate(back)
  if (act === 'start') start(config.completed === chapters.length ? 0 : config.unlocked)
  if (act === 'retry') start(run!.index)
  if (act === 'resume') navigate('play')
  if (act === 'next') start(run!.index + 1)
  const id = Number(act.split('-')[1])
  if (act.startsWith('level-') && id <= config.unlocked) start(id)
  if (act.startsWith('select-')) {
    choice = id
    refresh()
  }
  if (act === 'buy' || act.startsWith('skin-')) {
    const before = config.weapon
    if (purchase(config, choice, act === 'buy' ? undefined : id)) {
      if (before !== config.weapon && run) {
        run.reload = 0
        run.cooldown = 0.2
      }
      save()
      audio.play('pickup')
      refresh()
    }
  }
  if (act === 'mute') {
    if (config.volume) {
      oldVol = config.volume
      config.volume = 0
    } else config.volume = oldVol
    audio.sync()
    audio.music()
    save()
    refresh()
  }
  if (act === 'music') {
    config.music = !config.music || (!audio.soundtrack && config.volume > 0)
    audio.music()
    save()
    refresh()
  }
  if (act === 'full') {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen().catch(() => {})
  }
}
$('#menu').onclick = (e) => {
  const b = (e.target as Element).closest('button')
  if (b?.dataset.act && !b.disabled) action(b.dataset.act)
}
function settings(e: Event) {
  const o = e.target as HTMLInputElement
  if (o.id === 'sensitivity') config.sensitivity = +o.value
  if (o.id === 'volume') {
    config.volume = +o.value
    audio.unlock()
    audio.sync()
    audio.music()
  }
  if (o.id === 'music') {
    config.music = o.checked
    audio.music()
  }
  if (o.id === 'reduced') config.reduced = o.checked
  if (o.id === 'quality') {
    const changed = config.quality !== +o.value
    config.quality = +o.value
    resize()
    if (changed && run && view) {
      view.dispose()
      view = new LevelView(display, run)
    }
  }
  save()
}
$('#menu').oninput = settings
$('#menu').onchange = settings
document.addEventListener('fullscreenchange', () => {
  if (page !== 'play') refresh()
})
function pause() {
  if (page === 'play') navigate('pause')
}
addEventListener('resize', resize)
addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  audio.music()
})
for (const trigger of ['pointerdown', 'keydown'])
  addEventListener(
    trigger,
    (e) => {
      if (!(e.target as Element)?.closest?.('[data-act=music]')) audio.music()
    },
    { once: true }
  )
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) {
    hadLock = true
    loose = false
  } else if (hadLock) pause()
})
document.addEventListener('pointerlockerror', () => {
  loose = page === 'play'
})
addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (page !== 'play') {
    if (page === 'shop' && e.code === 'KeyB') {
      action('back')
      return
    }
    if (e.code === 'Escape') {
      if (page === 'pause') action('resume')
      else if (['settings', 'shop', 'chapters'].includes(page)) action('back')
      return
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if (['ArrowDown', 'ArrowUp'].includes(e.code)) {
      e.preventDefault()
      const buttons = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#menu :is(section,.start) button:enabled')
      )
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
      buttons[i < 0 ? 0 : (i + (e.code === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus()
    }
    if (e.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement))
      $('#menu .primary')?.click()
    return
  }
  keys.add(e.code)
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
  if (e.code === 'KeyB') navigate('shop')
  if (e.code === 'KeyR') run!.load()
  if (e.code === 'KeyF') {
    run!.flash = !run!.flash
    audio.play('dry')
  }
  if (e.code.startsWith('Digit')) {
    input.fire = false
    run!.switchWeapon(+e.code[5] - 1)
  }
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('contextmenu', (e) => e.preventDefault())
canvas.onmousedown = (e) => {
  if (page !== 'play') return
  if (document.pointerLockElement !== canvas) capture()
  if (e.button === 0) {
    input.fire = config.weapon >= 4
    run!.shoot()
  }
  if (e.button === 2) input.aim = true
}
addEventListener('mouseup', (e) => {
  if (e.button === 0) input.fire = false
  if (e.button === 2) input.aim = false
})
addEventListener('mousemove', (e) => {
  if (page !== 'play' || !run || (!document.pointerLockElement && !loose && !e.buttons)) return
  const s = 0.0021 * config.sensitivity * (1 - run.aim * 0.39)
  run.yaw -= e.movementX * s
  run.pitch = clamp(run.pitch - e.movementY * s, -1.32, 1.29)
})
canvas.onwheel = (e) => {
  if (page !== 'play') return
  input.fire = false
  const ids = config.owned
  run!.switchWeapon(ids[(ids.indexOf(config.weapon) + Math.sign(e.deltaY) + ids.length) % ids.length])
}
const key = (code: string) => +keys.has(code)
function loop(now: number) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.09, Math.max(0, (now - prev) / 1000))
  prev = now
  if (page === 'home' && config.music) {
    const status = $('.theme span')
    const title = !config.volume ? 'SESSİZ' : audio.soundtrack ? 'JENERİK AÇIK' : 'JENERİĞİ ÇAL'
    if (status && status.textContent !== title) status.textContent = title
  }
  if (page === 'shop')
    display.drawPreview($('#preview').getBoundingClientRect(), config.reduced ? 0 : now * 0.001)
  if (page !== 'play' || !run || !view) return
  input.side = key('KeyD') - key('KeyA')
  input.forward = key('KeyW') - key('KeyS')
  input.sprint = !!(key('ShiftLeft') || key('ShiftRight'))
  if (!paused) for (let t = dt; t > 0; t -= 1 / 90) run.update(Math.min(t, 1 / 90), input)
  if (!paused && run.state === 'live') events.tick(run.player, run.yaw, run.time, audio.accent)
  audio.updateVoices()
  view.update(paused ? 0 : dt)
  hud(run)
  $('#lock-tip').hidden = !loose || run.time > 5 || run.aim > 0.05 || run.shots > 0 || !!run.boss
  if (import.meta.env.DEV) {
    const info = display.renderer.info
    Object.assign(window, {
      __THREE_GAME_DIAGNOSTICS__: {
        frame: ++frame,
        elapsed: run.time,
        score: config.points,
        complete: run.state === 'won',
        player: { position: run.player, hp: run.hp },
        renderer: { ...info.render, ...info.memory },
        canvas: {
          width: canvas.width,
          height: canvas.height,
          clientWidth: innerWidth,
          clientHeight: innerHeight,
          dpr: display.renderer.getPixelRatio(),
        },
      },
    })
  }
  if (run.state !== 'live') navigate(run.state)
}
if (import.meta.env.DEV && location.search.includes('qa')) {
  Object.assign(window, {
    qa: {
      start,
      audio,
      get events() {
        return events
      },
      get run() {
        return run
      },
      config,
      navigate,
      freeze: (value: boolean) => (paused = value),
      get view() {
        return view
      },
      get page() {
        return page
      },
    },
  })
}
distress()
refresh()
audio.music()
requestAnimationFrame(loop)
