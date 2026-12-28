import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronsRight,
  createElement,
  Crosshair,
  Eye,
  Hexagon,
  LockKeyhole,
  Minus,
  Mouse,
  Plus,
  RotateCcw,
  ShoppingCart,
  type IconNode,
} from 'lucide'
import { purchase, skins, weapons, type Save } from './data'
import type { Display } from './view'
import { camouflage } from './camouflage'
import './shop.css'

const icon = (glyph: IconNode) =>
  createElement(glyph, { 'stroke-width': 1.8, 'aria-hidden': 'true' }).outerHTML
const number = (n: number) => n.toLocaleString('tr-TR')
const upper = (text: string) => text.toLocaleUpperCase('tr')
const cash = (n: number) => `<span class="coin">${icon(Hexagon)}<i>P</i></span>${number(n)}`
const category = (i: number) =>
  i >= 4 ? 'TAARRUZ TÜFEĞİ' : i === 1 ? 'TOPLU TABANCA' : 'YARI OTOMATİK TABANCA'
const finishDetail = [
  'Saten çelik',
  'Turkuaz dalga deseni',
  'Kızıl dijital kamuflaj',
  'Altın lale işlemeleri',
  'Orman kamuflajı',
  'Çöl kamuflajı',
  'Dijital kent kamuflajı',
  'Kış kamuflajı',
]
const swatch = (i: number) =>
  `<i class="coating coating-${i}" aria-hidden="true">${i >= 4 ? '<canvas width="256" height="256"></canvas>' : ''}</i>`
const zoomControl = (action: string, label: string, symbol: IconNode) =>
  `<button data-act="${action}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`

export function shopMarkup(s: Save, id: number, silhouettes: string[]) {
  return `<section class="arsenal" aria-label="Cephanelik" data-motion="${!s.reduced}">
    <div class="arm-title"><h2>CEPHANELİK</h2><div id="arm-collection"></div></div>
    <nav class="weapons" aria-label="Silahlar">${weapons
      .map(
        (item, i) =>
          `<button data-act="select-${i}" aria-pressed="${id === i}">
       <svg class="arm-silhouette" aria-hidden="true" viewBox="0 0 122 46"><path fill="currentColor" fill-rule="evenodd" d="${silhouettes[i]}"/></svg>
       <span>${upper(item.name)}<small>${category(i)}</small></span>
       <span class="weapon-cost"></span></button>`
      )
      .join('')}
    </nav>
    <div class="arm-controls"><button data-act="back">${icon(ArrowLeft)} GERİ</button></div>
    <div class="arm-detail">
     <div class="arm-spec"><h3 id="arm-name"></h3><dl>
       <div><dt>HASAR</dt><dd id="arm-damage"></dd></div>
       <div><dt>ŞARJÖR</dt><dd id="arm-ammo"></dd></div>
       <div><dt>DOLDURMA</dt><dd id="arm-load"></dd></div></dl>
     </div>
     <div class="arm-stage">
       <div id="preview" tabindex="0" role="group" aria-label="Önizleme. Sürükleyerek veya oklarla döndür. Artı ve eksi ile yakınlığı değiştir. Çift tıkla veya Enter ile sıfırla." title="Döndürmek için sürükle. Yakınlaştırmak için tekerleği çevir. Çift tıkla ve sıfırla."></div>
       <span class="arm-guide" aria-hidden="true"></span>
       <span class="arm-gauge" aria-hidden="true"></span>
       <div class="arm-label" id="arm-label"></div>
     </div>
     <div class="arm-tools">
       <div class="arm-help">${icon(Mouse)} <span>Sürükle ve döndür</span><i></i><span id="arm-gesture">Tekerlekle yakınlaştır</span></div>
       <div class="arm-lens">
        ${zoomControl('zoom-out', 'Uzaklaştır', Minus)}<output id="arm-magnification">100%</output>${zoomControl('zoom-in', 'Yakınlaştır', Plus)}
        ${zoomControl('reset-angle', 'Görünümü sıfırla', RotateCcw)}
       </div>
     </div>
     <div class="arm-skins-title"><strong>KAPLAMALAR</strong><div class="arm-families" role="group" aria-label="Kaplama grubu"><button data-act="classic">KLASİK</button><button data-act="camo">KAMUFLAJ</button></div></div>
     <div class="skins" role="group" aria-label="Kaplama önizlemesi">${skins
       .map(
         (skin, i) => `<button data-act="skin-${i}" aria-pressed="${i === s.skin[id]}">
      ${swatch(i)}<span>${upper(skin.name)}<small></small></span><b></b></button>`
       )
       .join('')}
     </div>
    </div>
    <div class="arm-actions">
      <div id="arm-note" role="status" aria-live="polite"></div>
      <button class="primary" data-act="buy"></button>
    </div>
    <dialog id="shop-confirm" aria-labelledby="arm-question" aria-describedby="arm-description">
      <div class="arm-modal">
        <div class="arm-kicker">${icon(ShoppingCart)} SATIN ALMA ONAYI</div>
        <h3 id="arm-question"></h3>
        <div id="arm-description"></div>
        <div class="arm-confirm-controls">
          <button data-act="cancel-buy" autofocus>VAZGEÇ</button>
          <button class="primary" data-act="confirm-buy">${icon(Check)} ONAYLA</button>
        </div>
      </div>
    </dialog>
  </section>`
}

// Selecting a swatch only pins the preview. A quote is captured when the
// review dialog opens and rechecked before the only inventory mutation.
function offer(s: Save, id: number, skin: number) {
  const weapon = weapons[id]
  const locked = !s.owned.includes(id)
  const missing = !s.finishes[id].includes(skin)
  const price = locked ? weapon.cost : missing ? skins[skin].cost : 0
  const equipped = s.weapon === id && s.skin[id] === skin
  const label = locked
    ? 'SİLAHI SATIN AL'
    : missing
      ? 'KAPLAMAYI SATIN AL'
      : equipped
        ? 'KUŞANILDI'
        : s.weapon === id
          ? 'UYGULA'
          : 'KUŞAN'
  const item = locked ? upper(weapon.name) : upper(weapon.name) + ' · ' + upper(skins[skin].name)
  return { locked, price, equipped, label, item, balance: s.points - price }
}

function inspect(root: HTMLElement, display: Display) {
  const panel = root.querySelector<HTMLElement>('#preview')!
  const output = root.querySelector<HTMLOutputElement>('#arm-magnification')!
  const gesture = root.querySelector<HTMLElement>('#arm-gesture')!
  const plus = root.querySelector<HTMLButtonElement>('[data-act=zoom-in]')!
  const minus = root.querySelector<HTMLButtonElement>('[data-act=zoom-out]')!
  const zoom = (step: number) => {
    const pct = display.zoomPreview(step)
    output.value = '%' + pct
    plus.disabled = pct >= 250
    minus.disabled = pct <= 80
    gesture.textContent = pct > 100 ? 'Sağ tuşla kaydır' : 'Tekerlekle yakınlaştır'
  }
  const reset = () => {
    display.resetInspection(false)
    zoom(0)
  }
  plus.onclick = () => zoom(0.2)
  minus.onclick = () => zoom(-0.2)
  root.querySelector<HTMLButtonElement>('[data-act=reset-angle]')!.onclick = reset
  panel.ondblclick = reset
  let drag: { id: number; x: number; y: number; pan: boolean } | undefined
  panel.onpointerdown = (e) => {
    if (!e.isPrimary || (e.button !== 0 && e.button !== 2)) return
    panel.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2 }
  }
  panel.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId || !panel.hasPointerCapture(e.pointerId)) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (drag.pan) display.movePreview(dx / panel.offsetWidth, dy / panel.offsetHeight)
    else display.turn(dx * 0.011, dy * 0.009)
    drag.x = e.clientX
    drag.y = e.clientY
  }
  panel.onlostpointercapture =
    panel.onpointercancel =
    panel.onpointerup =
      () => {
        drag = undefined
      }
  panel.onwheel = (e) => {
    if (e.ctrlKey || e.deltaY === 0) return
    e.preventDefault()
    zoom(-Math.sign(e.deltaY) * Math.min(0.2, Math.abs(e.deltaY) * (e.deltaMode ? 0.075 : 0.0025)))
  }
  panel.onkeydown = (e) => {
    switch (e.key) {
      case 'ArrowRight':
        display.turn(0.22, 0)
        break
      case 'ArrowLeft':
        display.turn(-0.22, 0)
        break
      case 'ArrowUp':
        display.turn(0, -0.18)
        break
      case 'ArrowDown':
        display.turn(0, 0.18)
        break
      case '+':
      case '=':
        zoom(0.2)
        break
      case '-':
        zoom(-0.2)
        break
      case 'Enter':
      case 'Home':
      case '0':
        reset()
        break
      default:
        return
    }
    e.preventDefault()
    e.stopPropagation()
  }
  zoom(0)
  return reset
}

export function bindShop(
  s: Save,
  id: number,
  display: Display,
  onSelect: (id: number) => void,
  onSaved: (before: number) => void,
  tap: () => void
) {
  const root = document.querySelector<HTMLElement>('.arsenal')!
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const buy = get<HTMLButtonElement>('[data-act=buy]')
  const dialog = get<HTMLDialogElement>('#shop-confirm')
  const confirm = get<HTMLButtonElement>('[data-act=confirm-buy]')
  const cancel = get<HTMLButtonElement>('[data-act=cancel-buy]')
  const choices = Array.from(root.querySelectorAll<HTMLButtonElement>('.weapons button'))
  const samples = Array.from(root.querySelectorAll<HTMLButtonElement>('.skins button'))
  const reset = inspect(root, display)
  // Volume and full-screen changes remount this UI during an inspection.
  let selected = display.pinnedFinish ?? s.skin[id]
  let shown = -1
  const families = [get('[data-act="classic"]'), get('[data-act="camo"]')]
  samples.forEach((button, i) =>
    button.querySelector('canvas')?.getContext('2d')?.drawImage(camouflage(i), 0, 0)
  )
  families.forEach((button, group) => {
    button.onclick = () => {
      if (dialog.open || Math.floor(selected / 4) === group) return
      tap()
      selected = Math.floor(s.skin[id] / 4) === group ? s.skin[id] : group * 4
      render()
    }
  })
  const preview = (skin: number) => {
    if (dialog.open || shown === skin) return
    shown = skin
    display.preview(id, skin)
    const current = skin === s.skin[id] && id === s.weapon
    get('#arm-label').innerHTML =
      `${icon(current ? BadgeCheck : Eye)} <b>${upper(skins[skin].name)}</b><span>${current ? 'KUŞANILDI' : 'ÖNİZLEME'}</span>`
  }
  const render = (receipt?: string) => {
    const weapon = weapons[id]
    const { locked, price, equipped, label, item, balance } = offer(s, id, selected)
    get('#arm-collection').textContent = s.owned.length + ' / ' + weapons.length + ' SİLAH'
    get('#arm-name').textContent = upper(weapon.name)
    get('#arm-ammo').textContent = String(weapon.mag)
    get('#arm-damage').textContent = String(weapon.damage)
    get('#arm-load').textContent = number(weapon.reload) + ' sn'
    choices.forEach((button, index) => {
      const active = index === s.weapon
      button.setAttribute('aria-pressed', String(index === id))
      const cost = button.querySelector<HTMLSpanElement>('.weapon-cost')!
      cost.innerHTML = active
        ? icon(BadgeCheck)
        : s.owned.includes(index)
          ? icon(Check)
          : cash(weapons[index].cost)
      cost.setAttribute(
        'aria-label',
        active ? 'Kuşanıldı' : s.owned.includes(index) ? 'Envanterde' : number(weapons[index].cost) + ' puan'
      )
    })
    samples.forEach((button, index) => {
      button.hidden = Math.floor(index / 4) !== Math.floor(selected / 4)
      const owned = s.finishes[id].includes(index)
      const active = s.skin[id] === index && !locked
      button.setAttribute('aria-pressed', String(index === selected))
      button.querySelector('small')!.textContent = active
        ? 'UYGULANDI'
        : index === 0
          ? 'STANDART'
          : owned
            ? 'ENVANTERDE'
            : number(skins[index].cost) + ' P'
      button.querySelector('b')!.innerHTML = active ? icon(Check) : !owned ? icon(LockKeyhole) : ''
    })
    families.forEach((button, group) =>
      button.setAttribute('aria-pressed', String(Math.floor(selected / 4) === group))
    )
    buy.disabled = equipped || balance < 0
    buy.innerHTML = `${icon(equipped ? Check : !price ? Crosshair : ShoppingCart)} ${label}
     ${price ? `<span>${cash(price)}</span>` : equipped ? '' : icon(ChevronsRight)}`
    const hint =
      balance < 0
        ? number(-balance) + ' puan eksik'
        : locked && selected !== 0
          ? 'Kaplama ayrı satılır'
          : price
            ? 'Satın alma sonrası ' + number(balance) + ' P'
            : equipped
              ? finishDetail[selected]
              : 'Envanterde'
    get('#arm-note').innerHTML =
      `<strong>${item}</strong><span class="${receipt ? 'arm-success' : ''}">${receipt || hint}</span>`
    shown = -1
    preview(selected)
    display.pinnedFinish = selected
  }

  function apply() {
    const { locked, price, equipped, balance } = offer(s, id, selected)
    if (equipped || balance < 0 || (price > 0 && !dialog.open)) return
    const before = s.weapon
    if (!purchase(s, id, locked ? undefined : selected)) return
    if (dialog.open) dialog.close()
    selected = s.skin[id]
    onSaved(before)
    document.querySelector<HTMLElement>('header .score')!.innerHTML = cash(s.points)
    const receipt = price > 0 ? 'Satın alındı · −' + number(price) + ' P' : 'Kuşanıldı'
    render(receipt)
    samples[selected].focus({ preventScroll: true })
  }

  buy.onclick = () => {
    if (dialog.open) return
    preview(selected)
    const quote = offer(s, id, selected)
    if (quote.balance < 0 || quote.equipped) return
    if (quote.price === 0) {
      apply()
      return
    }
    tap()
    const title = quote.locked ? 'Silah' : 'Kaplama'
    get('#arm-question').textContent = quote.item
    get('#arm-description').innerHTML = `
    <div class="arm-product">
      ${swatch(quote.locked ? 0 : selected)}
      <span>${quote.locked ? 'Fabrika kaplamasıyla kuşanılacak.' : 'Bu kaplama ' + weapons[id].name + ' üzerine uygulanacak ve silah kuşanılacak.'}
      ${quote.locked && selected !== 0 ? ` ${skins[selected].name} kaplaması dahil değil.` : ''}</span>
    </div>
    <dl>
     <div><dt>Bakiyen</dt><dd>${number(s.points)} P</dd></div>
     <div><dt>${title} bedeli</dt><dd>−${number(quote.price)} P</dd></div>
     <div><dt>Kalan puan</dt><dd>${number(quote.balance)} P</dd></div>
    </dl>`
    dialog.showModal()
    cancel.focus({ preventScroll: true })
    confirm.onclick = (event) => {
      const live = offer(s, id, selected)
      if (!dialog.open || event.detail > 1) return
      if (live.item !== quote.item || live.balance !== quote.balance || live.price !== quote.price) {
        dialog.close()
        render()
        return
      }
      apply()
    }
  }
  dialog.onkeydown = (e) => {
    e.stopPropagation()
    if (e.key.toLowerCase() === 'b') {
      e.preventDefault()
      dialog.close()
    }
  }
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
  cancel.onclick = () => {
    tap()
    dialog.close()
  }
  choices.forEach((button, index) => {
    button.onclick = () => {
      if (index === id || dialog.open) return
      tap()
      id = index
      selected = s.skin[id]
      reset()
      onSelect(id)
      render()
    }
  })
  samples.forEach((button, index) => {
    button.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') preview(index)
    }
    button.onfocus = () => preview(index)
    button.onblur = (e) => {
      if (!samples.includes(e.relatedTarget as HTMLButtonElement)) preview(selected)
    }
    button.onclick = () => {
      if (dialog.open) return
      tap()
      selected = index
      render()
    }
  })
  get('.skins').onpointerleave = () => preview(selected)
  get('.skins').onkeydown = (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    e.stopPropagation()
    const at = samples.indexOf(document.activeElement as HTMLButtonElement)
    samples[Math.floor(at / 4) * 4 + ((at + d + 4) % 4)].focus()
  }
  root.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('[data-act="back"]')) e.stopPropagation()
  })
  render()
}
