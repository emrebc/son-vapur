import { rates } from './economy'
import { drawRoute } from './routeMap'
import { mobile } from './touch'
import {
  createElement,
  Play,
  Map as MapIcon,
  Settings,
  Crosshair,
  LockKeyhole,
  ArrowLeft,
  ChevronRight,
  Check,
  Music2,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Hexagon,
  ChevronsRight,
  RotateCcw,
  Menu,
  type IconNode,
} from 'lucide'
import { shopMarkup } from './shop'
import { chapters, type Save } from './data'
import { Run } from './game'
import { dist } from './map'
import { createSeededRandom } from './random'

export const $ = (sel: string) => document.querySelector<HTMLElement>(sel)!
export type Page = 'home' | 'loading' | 'chapters' | 'shop' | 'settings' | 'play' | 'pause' | 'won' | 'dead'
const icon = (n: IconNode) => createElement(n, { 'stroke-width': 1.8 }).outerHTML
const num = (n: number) => String(n).padStart(2, '0')
const upper = (s: string) => s.toLocaleUpperCase('tr')
const pts = (n: number) => `<span class="coin">${icon(Hexagon)}<i>P</i></span>${n.toLocaleString('tr-TR')}`
const btn = (id: string, text: string, svg: IconNode, primary = false) =>
  `<button data-act="${id}" class="${primary ? 'primary' : ''}">${icon(svg)}${text}${primary ? icon(ChevronsRight) : ''}</button>`
const back = () => btn('back', 'GERİ', ArrowLeft)
const shopButton = () => btn('shop', 'CEPHANELİK', Crosshair)
const settingsButton = () => btn('settings', 'AYARLAR', Settings)
const homeButton = () => btn('home', 'ANA MENÜ', Menu)
const head = (sub: string, title: string) => `<small class="caption">${sub}</small><h2>${upper(title)}</h2>`
const mono = (key: string, txt: string) => `<div><kbd>${key}</kbd> ${txt}</div>`
export function distress() {
  const c = document.createElement('canvas')
  c.width = 530
  c.height = 350
  const g = c.getContext('2d')!,
    rand = createSeededRandom(66)
  g.fillRect(0, 0, c.width, c.height)
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 4300; i++) {
    const x = rand() * 530,
      y = rand() * 350,
      s = rand() ** 4 * 2
    g.globalAlpha = 0.19 + rand() * 0.81
    for (let j = 0; j < 6; j++)
      g.fillRect(x + rand() * s * 3, y + rand() * s * 4, rand() * s + 0.2, rand() * s * 1.6 + 0.22)
    if (i % 49 === 0) g.fillRect(x, y, 0.4 + rand() * 0.65, rand() * 42)
  }
  document.documentElement.style.setProperty('--wear', 'url(' + c.toDataURL() + ')')
}
const muteIcon = (volume: number) => icon(volume ? Volume2 : VolumeX)
export function syncSettings(s: Save) {
  document.body.dataset.reduced = String(s.reduced)
  const mute = $('[data-act="mute"]')
  if (mute && mute.getAttribute('aria-pressed') !== String(!s.volume)) {
    mute.setAttribute('aria-pressed', String(!s.volume))
    mute.innerHTML = muteIcon(s.volume)
  }
  const slider = (id: string, text: string) => {
    const range = $('#' + id)
    if (!range) return
    range.setAttribute('aria-valuetext', text)
    $('#' + id + '-value').textContent = text
  }
  slider('volume', '%' + Math.round(s.volume * 100))
  slider('sensitivity', s.sensitivity.toFixed(2).replace('.', ',') + '×')
}

export function show(page: Page, s: Save, r: Run | undefined, id = 0) {
  const m = $('#menu')
  const previous = document.body.dataset.page
  const active = document.activeElement as HTMLElement | null
  const keyboard = m.contains(active) && active?.matches(':focus-visible')
  document.body.dataset.page = page
  document.body.dataset.reduced = String(s.reduced)
  $('#hud').hidden = page !== 'play'
  m.hidden = page === 'play' || page === 'loading'
  if (m.hidden) {
    m.innerHTML = ''
    return
  }
  const top = `<header><div class="score">${pts(s.points)}</div>
    <button data-act="mute" aria-label="Sessiz" aria-pressed="${!s.volume}">${muteIcon(s.volume)}</button>
    <button data-act="full" ${mobile && !document.fullscreenEnabled ? 'disabled' : ''} aria-label="Tam ekran" aria-pressed="${!!document.fullscreenElement}">${icon(document.fullscreenElement ? Minimize : Maximize)}</button></header>`
  let body = ''
  if (page === 'home') {
    body = `<div class="start"><div class="city"><img alt="" src="./vapur.svg">İSTANBUL <i></i> TÜRKİYE</div>
      <h1 aria-label="Son Vapur"><span>SON</span><span>VAPUR</span></h1>
      <nav>${btn('start', s.completed > 0 && s.completed < chapters.length ? 'DEVAM ET' : 'OYUNA BAŞLA', Play, true)}
        ${btn('chapters', 'BÖLÜMLER', MapIcon)}${shopButton()}${settingsButton()}</nav></div>
      <footer><div><kbd>↑</kbd> <kbd>↓</kbd> Seç <kbd>ENTER</kbd> Onayla</div><button class="theme" data-act="music" aria-label="Menü müziği" aria-pressed="${s.music}">${icon(Music2)} <span>${s.music ? 'JENERİĞİ ÇAL' : 'JENERİK KAPALI'}</span></button></footer>`
  } else if (page === 'chapters') {
    body = `<section>${head('SON VAPUR', 'Bölümler')}<nav class="levels">${chapters
      .map(
        (c, i) => `
      <button data-act="level-${i}" ${i > s.unlocked ? 'disabled' : ''}><strong>${String(i + 1).padStart(2, '0')}</strong>
      <div>${upper(c.name)}<small>${c.when} &nbsp;•&nbsp; ${s.completed === chapters.length && !s.paid[c.key + '/revisit'] ? 'Tekrar bitir +' + (rates.encore + rates.revisit) + ' P' : c.goal}</small></div>
      ${icon(i > s.unlocked ? LockKeyhole : s.won.includes(c.key) ? Check : ChevronRight)}</button>`
      )
      .join('')}</nav>${back()}</section>`
  } else if (page === 'shop') {
    body = shopMarkup(s, id, silhouettes)
  } else if (page === 'settings') {
    body = `<section class="settings">${head('SON VAPUR', 'Ayarlar')}
      <label for="volume">Ses <span class="setting-range"><input id="volume" type="range" min="0" max="1" step=".01" value="${s.volume}"><span id="volume-value" aria-hidden="true"></span></span></label>
      <label>Menü müziği <input id="music" type="checkbox" ${s.music ? 'checked' : ''}></label>
      <label for="sensitivity">${mobile ? 'Dokunma' : 'Fare'} hassasiyeti <span class="setting-range"><input id="sensitivity" type="range" min=".2" max="2.4" step=".05" value="${s.sensitivity}"><span id="sensitivity-value" aria-hidden="true"></span></span></label>
      <label>Görüntü kalitesi <select id="quality">${['Performans', 'Dengeli', 'Yüksek'].map((q, i) => `<option value="${i}" ${s.quality === i ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      <label>Kamera salınımı <select id="headMotion" ${s.reduced ? 'disabled' : ''}>${['Kapalı', 'Hafif', 'Doğal'].map((name, i) => `<option value="${i / 2}" ${s.headMotion === i / 2 ? 'selected' : ''}>${name}</option>`).join('')}</select></label>
      <label>Parlamayı ve sarsıntıyı azalt <input id="reduced" type="checkbox" ${s.reduced ? 'checked' : ''}></label>
      ${mobile ? '<p class="touch-help">Sol tarafta sürükleyerek yürü, daha ileri iterek koş. Sağda kaydırarak bak. Ateş düğmesinde de nişan alabilirsin. Yakınlaşmak için odak simgesine dokun. Silah değiştirmek için mermi sayısına, rotayı görmek için harita simgesine dokun.</p>' : ''}<div class="keys">${mono('W A S D', 'Hareket')}${mono('SHIFT', 'Koş')}${mono('SOL TIK', 'Ateş')}${mono('SAĞ TIK', 'Odaklan')}
      ${mono('R', 'Doldur')}${mono('F', 'Fener')}${mono('1 – 6', 'Silah seç')}${mono('B', 'Cephanelik')}${mono('M', 'Harita')}${mono('ESC / P', 'Duraklat')}${mono('TEKERLEK', 'Silah değiştir')}${mono('TAB', 'Menüde gezin')}</div>${back()}</section>`
  } else if (r) {
    const chapter = chapters[r.index],
      last = r.index === chapters.length - 1
    const title =
      page === 'pause' ? 'Duraklatıldı' : page === 'dead' ? 'Öldün' : last ? 'Tahliye tamam' : 'Bölüm sonu'
    body = `<section>${head(String(r.index + 1).padStart(2, '0') + '  /  ' + upper(chapter.name), title)}
      ${
        page === 'pause'
          ? ''
          : `<div class="results"><div><small>ÖLDÜRME</small>${r.kills}</div><div><small>İSABET</small>%${Math.round((100 * r.hits) / (r.shots || 1))}</div>
       <div><small>SÜRE</small>${num(Math.floor(r.time / 60))}:${num(Math.floor(r.time) % 60)}</div><div><small>KAZANÇ</small>+${r.earned} P</div></div>`
      }
      ${page === 'pause' ? '' : `<p class="dispatch">${page === 'won' ? chapter.dispatch : r.stage ? 'Puanların korundu. İlk görev noktasından tam canla devam edebilirsin.' : 'Puanların ve satın aldıkların sende kaldı. Bu bölüme tam canla dönebilirsin.'}</p>`}
      <nav>${page === 'pause' ? btn('resume', 'DEVAM ET', Play, true) : page === 'won' && !last ? btn('next', 'SONRAKİ BÖLÜM', ChevronRight, true) : btn('retry', page === 'dead' && r.stage ? 'KONTROL NOKTASINA DÖN' : 'TEKRAR OYNA', RotateCcw, true)}
       ${shopButton()}${page === 'pause' ? settingsButton() : ''}${homeButton()}</nav></section>`
  }
  m.innerHTML = top + body
  if (page === 'settings') syncSettings(s)
  // A remount must keep a keyboard user at the same control. On return
  // from a submenu restore its launcher rather than the first header icon.
  if (previous !== page) m.scrollTop = 0
  if (keyboard || (!mobile && previous === 'play' && page === 'pause')) {
    const fromChild =
      (page === 'home' || page === 'pause' || page === 'won' || page === 'dead') &&
      (previous === 'shop' || previous === 'settings' || previous === 'chapters')
    const restore = previous === page ? active?.dataset.act : fromChild ? previous : undefined
    const selector = restore
      ? '[data-act="' + restore + '"]'
      : page === 'settings'
        ? '#volume'
        : page === 'chapters'
          ? '[data-act="level-' + s.unlocked + '"]'
          : page === 'shop'
            ? '[data-act="select-' + id + '"]'
            : '.primary'
    m.querySelector<HTMLElement>(selector)?.focus({ preventScroll: previous === page })
  }
}

const nodes = new Map<string, HTMLElement>()
function el(s: string) {
  if (!nodes.has(s)) nodes.set(s, $(s))
  return nodes.get(s)!
}
function write(sel: string, val: string | number) {
  const o = el(sel)
  if (o.textContent !== String(val)) o.textContent = String(val)
}
// Side outlines follow the six inspection models, all facing left.
const silhouettes = [
  'M29 5h3v-1h2v1h33V3h3v2l2 5 2-2 2 3-2 3 2 3h-4l7 24H61l-5-18h-8l-3-3v-4H30v-3h-2V7z M47 16v4l2 1h6l-1-5z',
  'M23 6h3l3-3 6 2h25l2-2h6v3h4l-1 3 5-2 2 2-4 3 4 5 5 20q-2 4-13 5l-4-16q-13 1-14-7h-3v-3H23z M28 7v2h7V7z M37 7v2h7V7z M46 7v2h6V7z M54 19q1 6 11 5l-2-5z',
  'M32 6h3V4h2v2h32V4h3v2h2v9l-4 2 8 24-3 1H59l-4-17H45l-2-3v-5H32z M45 17v4l1 2h8v-6z',
  'M22 8l2-3h6V3h2v2h17l4 1h17V4h4v2l3 3 2-1v4l-3 3 9 26H63l-6-14q-13 1-14-8v-3H23z M46 17q-2 8 11 8l-3-8z',
  'M1 15h5v1h10l4-8h2l1 5h4v-2h21v-1h3v2h15V9h3v3h4v2h25v-2l19 2 3 1v16l-5-1-12-7-17-1v-5H73l-5 6 7 15-7 2-7-13h-6l-3 15-9-2 4-18H24v-3H6v1H1z M19 15h3l-1-4z M55 23v3h6l2-3z',
  'M1 15h5V8h3v5h14l3-3h15V8h5v3h22l5 3 14 3 28-2 5 1v15l-24-1-16-7h-9l3 16h-7l-6-14h-7q-3 12-12 18l-7-6q7-5 9-15h-9l-10-2v-2H1z M55 21v3h5l2-3z',
]
let slot = -1
export function hud(r: Run) {
  drawRoute(r)
  const ch = chapters[r.index],
    fight = r.fighting
  write('#objective small', upper(ch.name))
  const goal = r.mapGoal
  const known = goal && r.exploration.survey.has(goal)
  write('#objective em', known && !r.transfer ? Math.round(dist(r.player, goal)) + ' m' : '')
  write('#radio', r.exploration.hint)
  el('#score').classList.toggle('active', r.showMap || r.time < r.scoreUntil)
  write(
    '#objective b',
    r.open
      ? ch.key === 'iskele'
        ? 'Vapura bin'
        : ch.key === 'vapur'
          ? 'Dümene geç'
          : 'Çıkışa ilerle'
      : fight && !r.objective
        ? 'Geçidi aç'
        : r.objective
          ? ch.tasks[r.stage] + (r.transfer > 0 ? '  %' + Math.floor((100 * r.transfer) / r.hold) : '')
          : ch.goal
  )
  el('#boss').hidden = !fight
  el('#direction').hidden = !!fight
  if (fight) {
    write('#boss b', upper(ch.boss))
    el('#boss i').style.width = (100 * r.boss!.hp) / ch.hp + '%'
  }
  write('#points', r.profile.points.toLocaleString('tr-TR'))
  write('#score b', num(r.kills))
  if (slot !== r.profile.weapon) {
    slot = r.profile.weapon
    el('#outline').innerHTML = '<path fill-rule="evenodd" d="' + silhouettes[slot] + '"/>'
    el('#bullets').innerHTML = '<i></i>'.repeat(r.gun.mag)
  }
  for (let i = 0; i < r.gun.mag; i++) el('#bullets').children[i].classList.toggle('filled', i < r.rounds)
  el('#ammo').classList.toggle('low', r.rounds <= Math.ceil(r.gun.mag * 0.21))
  el('#flash').classList.toggle('on', r.flash)
  el('#incoming').style.opacity = String(Math.min(0.78, Math.max(0, r.hurt * 2.2)))
  el('#incoming').style.transform = 'translate(-50%,-50%) rotate(' + (r.hurtAngle + r.yaw) + 'rad)'
  el('#loading').hidden = r.reload <= 0
  el('#loading i').style.width = 100 * (1 - r.reload / r.gun.reload) + '%'
  write('#ammo small', upper(r.gun.name))
  write('#ammo b', num(r.rounds))
  write('#health b', Math.ceil(r.hp))
  el('#health i').style.width = r.hp + '%'
  el('#health').classList.toggle('low', r.hp <= 30)
  const warning = !!(fight && r.boss!.wind > 0)
  write('#message', warning ? ch.hint : r.notice > 0 ? r.message : '')
  el('#message').classList.toggle('warning', warning)
  write('#reload', !r.reload && !r.rounds ? (mobile ? 'ŞARJÖR DEĞİŞTİR' : '[ R ]  ŞARJÖR DEĞİŞTİR') : '')
  el('#tip').hidden = r.time > 6 || r.shots > 0 || innerWidth < 1100 || r.aim > 0.1 || !!fight
  el('#cross').classList.toggle('blocked', r.fireBlocked)
  el('#reticle').setAttribute(
    'transform',
    'scale(' + (0.81 + 0.15 * r.moving + 0.58 * r.kick - 0.44 * r.aim) + ')'
  )
  el('#reticle').style.opacity = String((1 - r.aim) * 0.95)
  el('#dot').style.opacity = String(1 - r.aim)
  el('#hit').style.opacity = String(Math.min(1, r.hit * 10))
  el('#hit').style.color = r.kill ? '#ff4629' : r.critical ? '#ffc457' : '#fff'
  el('#critical').style.opacity = r.critical ? '1' : '0'
  el('#fx').style.opacity = String(Math.max(0, r.hurt * 1.6, r.hp <= 25 ? 0.21 : 0))
}
