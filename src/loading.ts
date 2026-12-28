import { LoadingManager } from 'three'
import { chapters } from './data'
import type { AudioBus } from './audio'
import type { Display, LevelView } from './view'
import './loading.css'

const number = (n: number) => ('0' + n).slice(-2)
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

// A chapter owns its loading manager. GLTFLoader may enqueue additional
// images while a file is decoded, so the denominator can grow. The barrier
// stays open until all synchronous scene builders have registered their work.
export class ChapterLoad {
  readonly manager = new LoadingManager()
  private controller = new AbortController()
  readonly signal = this.controller.signal
  private frame = 0
  private art: HTMLImageElement
  private fill: HTMLElement
  private meter: HTMLElement
  private task: HTMLElement
  private count: HTMLElement
  private value = 0
  private shown = 0
  private audioPart = 0
  private assetPart = 0
  private construction = 0
  private sceneReady: Promise<void>
  private assetsReady: Promise<void>
  private resolveAssets!: () => void
  private lastProgress = 0
  private errors = new Set<string>()
  private motion: boolean

  constructor(
    private host: HTMLElement,
    readonly index: number,
    reduced: boolean,
    readonly checkpoint?: number
  ) {
    this.motion = !reduced && !matchMedia('(prefers-reduced-motion: reduce)').matches
    const ch = chapters[index]
    const [day, time] = ch.when.split('/').map((s) => s.trim())
    const stops = chapters
      .map((c, i) => `<i class="${i === index ? 'here' : i < index ? 'past' : ''}" title="${c.name}"></i>`)
      .join('')
    host.className = this.motion ? 'cinematic' : ''
    host.innerHTML = `<img class="passage-photo" src="./chapters/${['galata', 'kopru', 'metro', 'tersane', 'vapur'].includes(ch.key) ? ch.key : ch.theme}.jpg" alt="">
    <div class="passage-shade"></div>
    <div class="passage-head">
      <div class="passage-logo"><img src="./vapur.svg" alt=""> SON VAPUR</div>
      <div class="passage-stops" aria-hidden="true">${stops}</div>
    </div>
    <div class="passage-copy">
      <div class="passage-date"><b>BÖLÜM ${number(index + 1)}</b><i></i>${day} <span>/</span> ${time}</div>
      <h2>${ch.name.toLocaleUpperCase('tr-TR')}</h2>
      <p>${ch.intro}</p>
    </div>
    <div class="passage-base">
      <div class="passage-meta">
        <div role="status"><i></i><span>Rota hazırlanıyor</span></div>
        <output aria-hidden="true">%0</output>
      </div>
      <div class="passage-track" role="progressbar" aria-label="Bölüm yükleniyor" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div></div></div>
      <div class="passage-rule"></div>
    </div>`
    host.hidden = false
    this.art = host.querySelector('.passage-photo')!
    this.fill = host.querySelector('.passage-track>div')!
    this.task = host.querySelector('[role=status] span')!
    this.count = host.querySelector('output')!
    this.meter = this.fill.parentElement!
    this.sceneReady = this.art.decode().catch(() => {
      this.art.hidden = true
    })
    this.assetsReady = new Promise((resolve) => {
      this.resolveAssets = resolve
    })
    this.manager.onError = (url) => this.errors.add(url)
    this.manager.onProgress = (_url, done, total) => {
      if (this.signal.aborted) return
      this.lastProgress = performance.now()
      this.assetPart = Math.max(this.assetPart, Math.min(0.98, done / total))
      this.advance()
    }
    this.manager.onLoad = () => {
      this.assetPart = 1
      this.advance()
      this.resolveAssets()
    }
    this.manager.itemStart('district')
  }
  // Weight measured file completions and completed CPU/GPU milestones.
  // The displayed bar can ease up to a verified value, never ahead of it.
  private advance() {
    if (this.signal.aborted) return
    this.value = Math.max(
      this.value,
      Math.round(this.construction + this.audioPart * 12 + this.assetPart * 26)
    )
    if (!this.frame && this.value > this.shown) this.frame = requestAnimationFrame(this.paint)
  }
  private paint = () => {
    this.frame = 0
    if (this.signal.aborted) return
    const distance = this.value - this.shown
    this.shown += this.motion ? Math.min(distance, Math.max(1, Math.ceil(distance * 0.29))) : distance
    this.fill.style.transform = 'scaleX(' + this.shown / 100 + ')'
    this.count.textContent = '%' + this.shown
    this.meter.setAttribute('aria-valuenow', String(this.shown))
    if (this.shown < this.value) this.frame = requestAnimationFrame(this.paint)
  }
  private stage(name: string, amount: number) {
    this.signal.throwIfAborted()
    this.task.textContent = name
    this.construction = amount
    this.advance()
  }
  async yield() {
    await nextFrame()
    await nextFrame()
    this.signal.throwIfAborted()
  }
  private async waitWithin(work: Promise<void>, ms: number) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limit = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), ms)
    })
    try {
      const ready = await Promise.race([work.then(() => true), limit])
      this.signal.throwIfAborted()
      return ready
    } finally {
      clearTimeout(timer)
    }
  }
  async begin() {
    // A slow decorative photo should not hold up scene construction.
    await this.waitWithin(this.sceneReady, 450)
    this.stage('Rota hazırlanıyor', 3)
    await this.yield()
  }
  audio(audio: AudioBus) {
    return audio.preload((done, total) => {
      // A late progress event cannot reopen a completed optional stage.
      this.audioPart = Math.max(this.audioPart, done / total)
      this.advance()
    })
  }
  async district() {
    this.stage('Çevre kuruluyor', 10)
    await this.yield()
  }
  async built(part: 'world' | 'actors') {
    if (part === 'world') this.stage('Karakterler hazırlanıyor', 27)
    else this.stage('Ekipman hazırlanıyor', 36)
    await this.yield()
  }
  async finish(display: Display, view: LevelView, sound: Promise<void>) {
    this.stage('Kaplamalar yükleniyor', 42)
    this.manager.itemEnd('district')
    // Time out an idle queue, not a long chapter that still receives files.
    this.lastProgress = performance.now()
    for (;;) {
      const remaining = 30000 - (performance.now() - this.lastProgress)
      if (remaining <= 0) throw new Error('Bölüm dosyaları zamanında yüklenemedi')
      if (await this.waitWithin(this.assetsReady, remaining)) break
    }
    if (this.errors.size) throw new Error('Eksik bölüm içeriği ' + [...this.errors].join(', '))
    if (this.audioPart < 1) this.stage('Sesler yükleniyor', 42)
    // Late samples can still join the audio bus during play.
    await this.waitWithin(sound, 450)
    this.audioPart = 1
    this.stage('Işıklar hazırlanıyor', 46)
    await this.yield()
    // Compile the visible passes and draw the real initial camera while the
    // simulation clock, enemy AI and player input are still stopped.
    const r = display.renderer
    await r.compileAsync(view.scene, view.camera)
    this.stage('İlk kare hazırlanıyor', 53)
    await this.yield()
    view.drawLoadingFrame()
    const gl = r.getContext() as WebGL2RenderingContext
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (fence) {
      gl.flush()
      try {
        while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
          await nextFrame()
          this.signal.throwIfAborted()
        }
      } finally {
        gl.deleteSync(fence)
      }
    }
    if (gl.isContextLost()) throw new Error('WebGL bağlantısı kesildi')
    this.stage('İlk kare hazırlanıyor', 62)
    while (this.shown < 100) {
      await nextFrame()
      this.signal.throwIfAborted()
    }
    this.task.textContent = 'Bölüm hazır'
    this.host.classList.add('arrived')
    if (this.motion) await Promise.all(this.host.getAnimations().map((a) => a.finished.catch(() => {})))
    await this.yield()
  }
  fail() {
    cancelAnimationFrame(this.frame)
    this.host.classList.remove('arrived')
    this.host.querySelector('.passage-base')!.innerHTML =
      `<div class="passage-error" role="alert"><span>Bölüm yüklenemedi.</span><button class="primary" data-act="load-retry">TEKRAR DENE</button><button data-act="home">ANA MENÜ</button></div>`
    this.host.querySelector('button')?.focus()
  }
  dispose() {
    this.controller.abort()
    cancelAnimationFrame(this.frame)
    this.resolveAssets()
    this.host.hidden = true
    this.host.className = ''
    this.host.replaceChildren()
  }
}
