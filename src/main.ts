import '@fontsource/anton/latin-400.css'
import '@fontsource/anton/latin-ext-400.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-ext-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-ext-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-ext-500.css'
import './style.css'
import { bindShop } from './shop'
import { chapters, readSave, storageKey } from './data'
import { idle, Run } from './game'
import { ChapterLoad } from './loading'
import { MouseLook } from './look'
import { Display, LevelView } from './view'
import { Accents } from './accents'
import { AudioBus } from './audio'
import { $, distress, hud, show, syncSettings, type Page } from './ui'

import { mobile, setupTouch } from './touch'
import './touch.css'

const config = readSave(mobile ? 0 : 2),
  audio = new AudioBus(config)
const canvas = $('#game') as HTMLCanvasElement
let display: Display, view: LevelView | undefined, run: Run | undefined
let events: Accents
let page: Page = 'home',
  back: Page = 'home',
  choice = config.weapon,
  oldVol = 0.55,
  paused = false
let loading: ChapterLoad | undefined
const look = new MouseLook(canvas, () => {
  if (page === 'loading') navigate('home')
  else pause()
})
let prev = performance.now(),
  frame = 0
const keys = new Set<string>(),
  input = { ...idle }
const touch = setupTouch(input, () => run, pause)
const save = () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(config))
  } catch {
    /* private browser */
  }
}
let recovering: HTMLDialogElement | undefined
const resize = () => display?.resize(config.quality)
function offerReload(dialog: HTMLDialogElement) {
  if (!dialog.open || dialog.querySelector('button')) return
  const note = document.createElement('p')
  note.textContent = 'Bağlantı düzelmezse sayfayı yenileyebilirsin. Bu bölümdeki konumun kaybolur.'
  const button = document.createElement('button')
  button.className = 'primary'
  button.textContent = 'SAYFAYI YENİLE'
  button.onclick = () => location.reload()
  dialog.append(note, button)
  button.focus()
}
function lostGraphics(e: Event) {
  e.preventDefault()
  if (recovering) return
  if (page === 'loading') navigate('home')
  else pause()
  // Release resources while the old context is still lost. Its handles
  // cannot be deleted by the fresh context on the restored event.
  view?.dispose()
  view = undefined
  display.releaseGraphics()
  const dialog = document.createElement('dialog')
  dialog.className = 'graphics-wait'
  dialog.setAttribute('aria-label', 'Görüntü kesildi')
  dialog.textContent = 'Görüntü bağlantısı kesildi. Yeniden bağlanılıyor…'
  dialog.oncancel = (e) => e.preventDefault()
  document.body.append(dialog)
  recovering = dialog
  dialog.showModal()
  const timer = setTimeout(() => offerReload(dialog), 4500)
  dialog.onclose = () => clearTimeout(timer)
}
function restoredGraphics() {
  // Three has rebuilt its GPU state. Refill render targets without resetting
  // the player's position, ammunition, encounters or checkpoint.
  if (!recovering) return
  try {
    display.restoreLighting()
    resize()
    if (run) view = new LevelView(display, run)
  } catch {
    offerReload(recovering)
    return
  }
  recovering.close()
  recovering.remove()
  recovering = undefined
}
function init() {
  if (!display) {
    display = new Display(canvas)
    canvas.addEventListener('webglcontextlost', lostGraphics)
    canvas.addEventListener('webglcontextrestored', restoredGraphics)
    resize()
  }
}
function refresh() {
  show(page, config, run, choice)
  if (page === 'shop') {
    init()
    bindShop(
      config,
      choice,
      display,
      (id) => {
        choice = id
      },
      (before) => {
        if (before !== config.weapon && run) {
          run.equip()
        }
        save()
        audio.play('pickup')
      },
      () => {
        audio.unlock()
        audio.play('dry')
      }
    )
  }
}
function navigate(next: Page) {
  if (next === page && next !== 'play' && next !== 'loading') return
  const fromLoading = page === 'loading'
  loading?.dispose()
  loading = undefined
  if (next === 'shop' || next === 'settings' || next === 'chapters') back = page
  touch?.reset()
  page = next
  audio.music(page === 'home' || (!run && page !== 'play' && page !== 'loading'))
  if (page !== 'play') {
    look.release()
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
    touch?.sync()
    if (!fromLoading && !mobile) look.capture()
    if (touch?.portrait.matches) pause()
    return
  }
  refresh()
}
function createRun(i: number) {
  const next = new Run(i, config)
  next.sound = audio.play
  next.impactSound = (impact) => audio.impact(impact, next.player, next.yaw)
  next.save = save
  return next
}
function enter(level: LevelView) {
  run = level.run
  view = level
  events = new Accents(run.map, Date.now())
  navigate('play')
}
let checkpointSurvey: Run['exploration']['survey'] | undefined
async function start(i: number, checkpoint?: number) {
  if (checkpoint === undefined) checkpointSurvey = undefined
  else if (run?.index === i) checkpointSurvey = run.exploration.survey
  if (!chapters[i]) return
  navigate('loading')
  const screen = (loading = new ChapterLoad($('#transit'), i, config.reduced, checkpoint))
  // Request relative mouse input in the same user gesture as the button,
  // before decoding and GPU work can consume the browser's activation.
  if (!mobile) look.capture()
  let next: LevelView | undefined
  try {
    const sounds = screen.audio(audio)
    await screen.begin()
    view?.dispose()
    view = undefined
    run = undefined
    init()
    const level = createRun(i)
    if (checkpoint !== undefined) level.resumeCheckpoint(checkpoint, checkpointSurvey)
    await screen.district()
    next = await LevelView.prepare(display, level, screen.manager, (part) => screen.built(part))
    await screen.finish(display, next, sounds)
    enter(next)
    if (document.hidden) pause()
  } catch (error) {
    next?.dispose()
    if (screen.signal.aborted) return
    console.error('Bölüm açılamadı', error)
    look.release()
    screen.fail()
  }
}
function action(act: string) {
  if (recovering) return
  if (page === 'loading') {
    if (act === 'home') navigate('home')
    else if (act === 'load-retry' && loading) void start(loading.index, loading.checkpoint)
    return
  }
  audio.unlock()
  audio.play('dry')
  if (act === 'home' || act === 'chapters' || act === 'settings' || act === 'shop') {
    navigate(act)
    return
  }
  if (act === 'back') navigate(back)
  if (act === 'start') start(config.completed === chapters.length ? 0 : config.completed)
  if (act === 'retry') start(run!.index, run!.state === 'dead' && run!.stage ? run!.checkpoint : undefined)
  if (act === 'resume') navigate('play')
  if (act === 'next') start(run!.index + 1)
  const id = Number(act.split('-')[1])
  if (act.startsWith('level-') && id <= config.unlocked) start(id)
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
    else void document.documentElement.requestFullscreen?.().catch(() => {})
  }
}
$('#transit').onclick = $('#menu').onclick = (e: MouseEvent) => {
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
  if (o.id === 'headMotion') config.headMotion = +o.value
  if (o.id === 'reduced') {
    config.reduced = o.checked
    document.querySelector<HTMLSelectElement>('#headMotion')!.disabled = o.checked
  }
  if (o.id === 'quality') {
    const changed = config.quality !== +o.value
    config.quality = +o.value
    resize()
    if (changed && run && view) {
      view.dispose()
      view = new LevelView(display, run)
    }
  }
  syncSettings(config)
  save()
}
$('#menu').oninput = settings
$('#menu').onchange = settings
document.addEventListener('fullscreenchange', () => {
  if (page !== 'play' && page !== 'loading') refresh()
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
addEventListener('keydown', (e) => {
  if (recovering || e.repeat || document.querySelector('#shop-confirm[open]')) return
  if (page !== 'play') {
    if (page === 'loading') {
      if (e.code === 'Escape') navigate('home')
      return
    }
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
      ).filter((button) => button.getClientRects().length !== 0)
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
      buttons[i < 0 ? 0 : (i + (e.code === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus()
    }
    if (page !== 'shop' && e.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement))
      $('#menu .primary')?.click()
    return
  }
  keys.add(e.code)
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
  if (e.code === 'KeyB') navigate('shop')
  if (e.code === 'KeyM' && !e.repeat) run!.showMap = !run!.showMap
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
  if (mobile || page !== 'play') return
  if (!look.locked) look.capture()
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
  if (page === 'play' && run && !paused) look.move(e, run)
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
  if (recovering) return
  if (page === 'home' && config.music) {
    const status = $('.theme span')
    const title = !config.volume ? 'SESSİZ' : audio.soundtrack ? 'JENERİK AÇIK' : 'JENERİĞİ ÇAL'
    if (status && status.textContent !== title) status.textContent = title
  }
  if (page === 'shop')
    display.drawPreview($('#preview').getBoundingClientRect(), config.reduced ? 0 : now * 0.001)
  if (page !== 'play' || !run || !view) return
  if (!paused) look.step(run, dt)
  input.side = key('KeyD') - key('KeyA')
  input.forward = key('KeyW') - key('KeyS')
  input.sprint = !!(key('ShiftLeft') || key('ShiftRight'))
  touch?.move()
  if (!paused) for (let t = dt; t > 0; t -= 1 / 90) run.update(Math.min(t, 1 / 90), input)
  if (!paused && run.state === 'live') events.tick(run.player, run.yaw, run.time, audio.accent)
  audio.updateVoices(run.map, run.player, run.yaw)
  view.update(paused ? 0 : dt)
  hud(run)
  $('#lock-tip').hidden = !look.usingEdges || run.time > 5 || run.aim > 0.05 || run.shots > 0 || run.fighting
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
      // Deterministic synchronous fixtures for stand-alone model captures.
      // The normal menu and campaign tests always use the real loading path.
      start: (i: number) => {
        init()
        view?.dispose()
        enter(new LevelView(display, createRun(i)))
      },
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
