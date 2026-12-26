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
import { chapters, dispatches, skins, weapons, type Save } from './data'
import { Run } from './game'
import { dist } from './map'
import { createSeededRandom } from './random'

export const $ = (sel: string) => document.querySelector<HTMLElement>(sel)!
export type Page = 'home' | 'chapters' | 'shop' | 'settings' | 'play' | 'pause' | 'won' | 'dead'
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
export function show(page: Page, s: Save, r: Run | undefined, id = 0) {
  const m = $('#menu')
  document.body.dataset.page = page
  $('#hud').hidden = page !== 'play'
  m.hidden = page === 'play'
  if (m.hidden) {
    m.innerHTML = ''
    return
  }
  const top = `<header><div class="score">${pts(s.points)}</div>
    <button data-act="mute" aria-label="Sesi aç veya kapat">${icon(s.volume ? Volume2 : VolumeX)}</button>
    <button data-act="full" aria-label="Tam ekran">${icon(document.fullscreenElement ? Minimize : Maximize)}</button></header>`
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
      <button data-act="level-${i}" ${i > s.unlocked ? 'disabled' : ''}><strong>0${i + 1}</strong>
      <div>${upper(c.name)}<small>${c.when} &nbsp;•&nbsp; ${c.goal}</small></div>
      ${icon(i > s.unlocked ? LockKeyhole : i < s.completed ? Check : ChevronRight)}</button>`
      )
      .join('')}</nav>${back()}</section>`
  } else if (page === 'shop') {
    const w = weapons[id],
      owned = s.owned.includes(id),
      equipped = s.weapon === id
    body = `<section class="arsenal">${head('SİLAHLAR  /  KAPLAMALAR', 'Cephanelik')}
      <div class="columns"><nav class="weapons">${weapons
        .map(
          (w, i) => `<button data-act="select-${i}" class="${id === i ? 'active' : ''}">${upper(w.name)}
        <span>${i === s.weapon ? 'KUŞANILDI' : s.owned.includes(i) ? 'ENVANTERDE' : pts(w.cost)}</span></button>`
        )
        .join('')}</nav>
      <article><div id="preview" tabindex="0" role="group" aria-label="Silahı fareyle sürükle veya sağ ve sol oklarla döndür. Enter ile sıfırla." title="Döndürmek için sürükle, sıfırlamak için çift tıkla"><span>${icon(RotateCcw)} SÜRÜKLE</span></div>
        <div class="specs"><b>${upper(w.name)}</b><small>HASAR &nbsp;${w.damage}　/　ŞARJÖR &nbsp;${w.mag}</small></div>
        <div class="skins">${skins
          .map((k, i) => {
            const have = s.finishes[id].includes(i)
            return `<button data-act="skin-${i}" class="${s.skin[id] === i ? 'chosen' : ''}" ${!owned || (!have && s.points < k.cost) ? 'disabled' : ''}
            style="--skin:#${k.color.toString(16)}"><i></i>${k.name}<small>${have ? (s.skin[id] === i ? 'SEÇİLİ' : 'UYGULA') : k.cost + ' P'}</small></button>`
          })
          .join('')}</div>
        <button class="primary" data-act="buy" ${equipped || (!owned && s.points < w.cost) ? 'disabled' : ''}>${icon(equipped ? Check : Crosshair)}
        ${equipped ? 'KUŞANILDI' : owned ? 'KUŞAN' : s.points < w.cost ? 'YETERSİZ PUAN' : 'SATIN AL  /  ' + w.cost + ' P'}</button>
      </article></div>${back()}</section>`
  } else if (page === 'settings') {
    body = `<section class="settings">${head('SON VAPUR', 'Ayarlar')}
      <label>Ses <input id="volume" type="range" min="0" max="1" step=".01" value="${s.volume}"></label>
      <label>Menü müziği <input id="music" type="checkbox" ${s.music ? 'checked' : ''}></label>
      <label>Fare hassasiyeti <input id="sensitivity" type="range" min=".2" max="2.4" step=".05" value="${s.sensitivity}"></label>
      <label>Görüntü kalitesi <select id="quality">${['Performans', 'Dengeli', 'Yüksek'].map((q, i) => `<option value="${i}" ${s.quality === i ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      <label>Parlamayı ve sarsıntıyı azalt <input id="reduced" type="checkbox" ${s.reduced ? 'checked' : ''}></label>
      <div class="keys">${mono('W A S D', 'Hareket')}${mono('SHIFT', 'Koş')}${mono('SOL TIK', 'Ateş')}${mono('SAĞ TIK', 'Odaklan')}
      ${mono('R', 'Doldur')}${mono('F', 'Fener')}${mono('1 – 6', 'Silah seç')}${mono('B', 'Cephanelik')}${mono('ESC', 'Duraklat')}</div>${back()}</section>`
  } else if (r) {
    const chapter = chapters[r.index],
      last = r.index === chapters.length - 1
    const title =
      page === 'pause' ? 'Duraklatıldı' : page === 'dead' ? 'Öldün' : last ? 'Tahliye tamam' : 'Bölüm sonu'
    body = `<section>${head('0' + (r.index + 1) + '  /  ' + upper(chapter.name), title)}
      ${
        page === 'pause'
          ? ''
          : `<div class="results"><div><small>ÖLDÜRME</small>${r.kills}</div><div><small>İSABET</small>%${Math.round((100 * r.hits) / (r.shots || 1))}</div>
       <div><small>SÜRE</small>${num(Math.floor(r.time / 60))}:${num(Math.floor(r.time) % 60)}</div><div><small>KAZANÇ</small>+${r.earned} P</div></div>`
      }
      ${page === 'pause' ? '' : `<p class="dispatch">${page === 'won' ? dispatches[r.index] : 'Puanların ve satın aldıkların sende kaldı. Bu bölüme tam canla dönebilirsin.'}</p>`}
      <nav>${page === 'pause' ? btn('resume', 'DEVAM ET', Play, true) : page === 'won' && !last ? btn('next', 'SONRAKİ BÖLÜM', ChevronRight, true) : btn('retry', 'TEKRAR OYNA', RotateCcw, true)}
       ${shopButton()}${page === 'pause' ? settingsButton() : ''}${homeButton()}</nav></section>`
  }
  m.innerHTML = top + body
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
const silhouettes = [
  'M29 7h5V4h5v3h42V5h4v2h5v13H63l-3 8H48l-4 14H29l5-21-5-4z M51 20l-2 6h9l2-6Z',
  'M16 8l5 2 3-4h14V3h5v3h19v4h40V6h4v5h3v8H63l-4 6h-7l-3 5H38l-6 13H16l9-23z M40 24l-1 4h8l2-4Z',
  'M25 6h6V4h4v2h53V4h3v3h3v12H64l-4 10H46l-4 13H26l7-23h-8z M49 20l-2 6h11l2-6Z',
  'M18 7l8 1 3-5h8v3h42l19 3h5V5h3v15H62l-3 10H44l-3 13H23l6-22-11-3z M46 21l-1 6h12l2-6Z',
  'M2 11h21v2h10v-3h9V5h21v4H47v2h48V6h4v9h17v-2h6v6h-6v-1H97v4H65l5 18-13 2-4-17H44l-6 14H27l5-17H19L2 30z',
  'M1 13h20l9 3 7-5h25v-2h10v3h24v3h10V7h4v8h12v5H97v4H70q2 8 11 13l-10 6q-11-8-13-19H46l-5 14H30l5-15H20L1 32z',
]
let slot = -1
export function hud(r: Run) {
  const ch = chapters[r.index],
    fight = r.boss && !r.open
  write('#objective small', '0' + (r.index + 1) + '  /  ' + upper(ch.name) + '   •   ' + ch.when)
  write(
    '#objective b',
    r.open ? (r.index === 4 ? 'Vapura bin' : 'Çıkışa ilerle') : fight ? 'Geçidi aç' : ch.goal
  )
  el('#boss').hidden = !fight
  el('#direction').hidden = !!fight
  if (fight) {
    write('#boss b', upper(ch.boss))
    el('#boss i').style.width = (100 * r.boss!.hp) / ch.hp + '%'
  } else {
    const p = r.player,
      d = r.map.path(p, r.target),
      goal = d[0] || r.target
    const angle = Math.atan2(goal.x - p.x, p.z - goal.z) + r.yaw
    el('#direction span').style.transform = 'rotate(' + angle + 'rad)'
    write('#direction small', Math.round(dist(p, goal) + Math.max(0, d.length - 1) * r.map.side) + ' M')
  }
  el('#ticks').style.backgroundPositionX = -r.yaw * 80 + 'px'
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
  el('#ticks').hidden = !!fight
  write('#ammo small', upper(r.gun.name))
  write('#ammo b', num(r.rounds))
  write('#ammo em', ' / ∞')
  write('#health b', Math.ceil(r.hp))
  el('#health i').style.width = r.hp + '%'
  el('#health').classList.toggle('low', r.hp <= 30)
  const warning = !!(fight && r.boss!.wind > 0)
  write('#message', warning ? ch.hint : r.notice > 0 ? r.message : '')
  el('#message').classList.toggle('warning', warning)
  write('#reload', r.reload ? 'DOLDURULUYOR' : !r.rounds ? '[ R ]  ŞARJÖR DEĞİŞTİR' : '')
  el('#tip').hidden = r.time > 6 || r.shots > 0 || innerWidth < 1100 || r.aim > 0.1 || !!fight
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
