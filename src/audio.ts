import type { Sound, VoicePosition } from './game'
import type { Save } from './data'
import { actionSound } from './actionSounds'
import { makeRoom } from './acoustics'
import { Footsteps, surfaces } from './footsteps'
import { accents, type Accent } from './accents'
const shots = ['p20', 'revolver', 'glock', 'deagle', 'm4', 'ak47']
const voices = {
  snarl: 0.47,
  wheeze: 0.69,
  wound: 0.34,
  collapse: 0.56,
  mob: 0.52,
  growl: 0.72,
  shriek: 0.65,
  roar: 0.56,
}
const gains: Record<Accent, number> = {
  howl: 0.59,
  glass: 0.54,
  gate: 0.59,
  cart: 0.62,
  chains: 0.68,
  gulls: 1.86,
  phone: 0.44,
  foghorn: 0.36,
}
const landscapes = ['karakoy', 'pier', 'clinic', 'cistern', 'pier']
const clipNames = Array.from(
  new Set([
    ...shots,
    ...Object.keys(voices),
    'magazine',
    'action',
    ...surfaces.map((surface) => surface.bank),
    ...landscapes,
    ...accents,
  ])
)
type Progress = (done: number, total: number) => void
export class AudioBus {
  private settled = 0
  private loading?: Promise<void>
  private listeners = new Set<Progress>()
  async preload(notify?: Progress) {
    this.unlock()
    if (notify) {
      notify(this.settled, clipNames.length)
      this.listeners.add(notify)
    }
    try {
      await this.loading
    } finally {
      if (notify) this.listeners.delete(notify)
    }
  }
  private ctx?: AudioContext
  private main?: GainNode
  private clips = new Map<string, AudioBuffer>()
  private bed?: AudioBufferSourceNode
  private noise?: AudioBuffer
  private chapter = -1
  private footsteps = new Footsteps()
  private space?: ConvolverNode
  private active = new Set<AudioBufferSourceNode>()
  private tracking = new Map<AudioBufferSourceNode, (t: number) => void>()
  private nextPan = 0
  updateVoices() {
    const t = this.ctx?.currentTime
    if (t === undefined || !this.tracking.size || t < this.nextPan) return
    this.nextPan = t + 0.035
    for (const update of this.tracking.values()) update(t)
  }
  private theme = new Audio('./jenerik.mp3')
  private menu = true
  constructor(private config: Save) {
    this.theme.loop = true
    this.sync()
  }
  music(menu = this.menu) {
    this.menu = menu
    if (menu && this.config.music && this.config.volume && !document.hidden) {
      if (this.theme.paused) void this.theme.play().catch(() => {})
    } else this.theme.pause()
  }
  get soundtrack() {
    return !this.theme.paused
  }
  get loaded() {
    return Array.from(this.clips.keys())
  }
  unlock() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      this.main = c.createGain()
      const limiter = c.createDynamicsCompressor()
      limiter.threshold.value = -7
      limiter.knee.value = 7
      limiter.ratio.value = 9
      limiter.attack.value = 0.002
      limiter.release.value = 0.14
      this.main.connect(limiter).connect(c.destination)
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.loading = Promise.all(
        clipNames.map(async (name) => {
          try {
            const response = await fetch('./' + name + '.mp3')
            if (!response.ok) throw new Error(String(response.status))
            const clip = await c.decodeAudioData(await response.arrayBuffer())
            this.clips.set(name, clip)
            if (name === landscapes[this.chapter]) this.ambient(this.chapter)
          } catch {
            console.warn('Ses yüklenemedi', name)
          } finally {
            // Optional audio failures cannot strand the loading screen.
            this.settled++
            for (const notify of this.listeners) notify(this.settled, clipNames.length)
          }
        })
      ).then(() => {})
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    this.sync()
  }
  sync() {
    this.theme.volume = this.config.volume * 0.57
    if (this.main) this.main.gain.setTargetAtTime(this.config.volume, this.ctx!.currentTime, 0.025)
  }
  ambient(chapter: number) {
    if (chapter !== this.chapter) {
      this.space?.disconnect()
      this.space = undefined
      if (this.ctx && chapter >= 0) this.space = makeRoom(this.ctx, chapter, this.main!)
    }
    this.chapter = chapter
    if (chapter < 0) {
      for (const track of this.active) track.stop()
      this.active.clear()
      this.tracking.clear()
    }
    this.bed?.stop()
    this.bed = undefined
    if (chapter < 0 || !this.ctx) return
    const src = this.sample(
      landscapes[chapter],
      [1.4, 0.69, 3.45, 1.25, 0.84][chapter],
      [1, 1.09, 0.95, 0.95, 0.97][chapter]
    )
    if (src) {
      this.bed = src
      src.loop = true
    }
  }
  private sample(
    name: string,
    volume: number,
    rate: number,
    offset = 0,
    duration?: number,
    pan = 0,
    wet: boolean | number = false,
    track?: VoicePosition
  ) {
    const c = this.ctx,
      b = this.clips.get(name)
    if (!c || !b) return
    const src = c.createBufferSource(),
      g = c.createGain()
    src.buffer = b
    src.playbackRate.value = rate
    g.gain.value = volume
    const spatial = c.createStereoPanner()
    spatial.pan.value = pan
    if (track) {
      const filter = c.createBiquadFilter()
      filter.type = 'lowpass'
      filter.Q.value = -3
      const adjust = (now: number, first = false) => {
        const point = track()
        const ramp = (param: AudioParam, value: number) =>
          first ? param.setValueAtTime(value, now) : param.setTargetAtTime(value, now, 0.027)
        ramp(filter.frequency, point.blocked ? 940 : Math.min(18300, c.sampleRate * 0.48))
        ramp(g.gain, volume * point.level)
        ramp(spatial.pan, point.pan)
      }
      adjust(c.currentTime, true)
      this.tracking.set(src, adjust)
      src.connect(filter).connect(g)
    } else src.connect(g)
    g.connect(spatial).connect(this.main!)
    if (wet && this.space) {
      if (typeof wet === 'number') {
        const send = c.createGain()
        send.gain.value = wet
        spatial.connect(send).connect(this.space)
      } else spatial.connect(this.space)
    }
    this.active.add(src)
    src.onended = () => {
      this.active.delete(src)
      this.tracking.delete(src)
    }
    if (duration) src.start(0, offset, duration)
    else src.start(0, offset)
    return src
  }
  private tone(freq: number, volume: number, secs: number, offset = 0, noise = false) {
    const c = this.ctx!
    const t = c.currentTime + offset,
      g = c.createGain()
    if (noise) {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter()
      src.buffer = this.noise!
      filter.type = 'bandpass'
      filter.frequency.value = freq
      src.connect(filter).connect(g)
      src.start(t)
      src.stop(t + secs)
    } else {
      const o = c.createOscillator()
      o.frequency.setValueAtTime(freq, t)
      o.frequency.exponentialRampToValueAtTime(freq * 0.38, t + secs)
      o.connect(g)
      o.start(t)
      o.stop(t + secs)
    }
    g.gain.setValueAtTime(volume, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + secs)
    g.connect(this.main!)
  }
  accent = (clip: Accent, pan: number, volume: number) => {
    if (this.chapter < 0 || !this.config.volume) return
    this.sample(clip, gains[clip] * volume, 0.94 + Math.random() * 0.1, 0, undefined, pan, true)
  }
  play = (name: Sound, pan = 0, level = 1, track?: VoicePosition) => {
    if (!this.ctx || !this.config.volume) return
    const v = 1 + Math.random() * 0.09
    switch (name) {
      case 'shot': {
        const id = this.config.weapon
        const onset = [0.037, 0.049, 0.128, 0.247, 0.025, 0.019][id]
        this.sample(
          shots[id],
          [1, 0.65, 1.36, 1.14, 1.2, 5.35][id],
          0.964 + Math.random() * 0.06,
          onset,
          undefined,
          0,
          true
        )
        this.tone(id === 1 || id === 3 ? 99 : 132, 0.44, 0.19)
        if (id === 2) {
          this.tone(375, 0.36, 0.19, 0.006, true)
          this.tone(189, 0.14, 0.148, 0.012)
        }
        this.tone(4200, 0.25, 0.085, 0.065, true)
        break
      }
      case 'shriek':
      case 'growl':
      case 'roar':
      case 'snarl':
      case 'wheeze':
      case 'wound':
      case 'collapse':
      case 'mob':
        this.sample(
          name,
          voices[name] * (track ? 1 : level),
          (name === 'wound' || name === 'snarl' ? 0.72 : 0.88) * v,
          0,
          undefined,
          pan,
          true,
          track
        )
        break
      case 'hit':
      case 'kill':
        this.tone(680, 0.61, 0.14, 0, true)
        this.tone(260, 0.24, 0.085)
        if (name === 'kill') {
          this.tone(1660, 0.16, 0.15, 0.036)
          this.tone(2160, 0.11, 0.18, 0.084)
        }
        break
      case 'hurt':
        this.tone(87, 0.65, 0.39)
        this.tone(350, 0.7, 0.34, 0, true)
        break
      case 'remove':
        this.sample('magazine', 0.58, 1.02, 0.295, 0.106, -0.06, 0.1)
        break
      case 'seat':
      case 'reload':
        this.sample('magazine', 0.52, 0.96, 0.404, 0.18, -0.04, 0.14)
        break
      case 'pull':
      case 'release': {
        const s = actionSound(this.config.weapon, name)
        this.sample('action', s.volume, s.rate, s.offset, s.duration, s.pan, s.send)
        break
      }
      case 'step': {
        if (this.chapter < 0) return
        const step = this.footsteps.next(this.chapter, pan, level)
        this.sample(step.bank, step.volume, step.rate, step.offset, step.duration, step.pan, step.send)
        break
      }
      case 'win':
      case 'pickup':
        this.tone(830, 0.13, 0.19)
        this.tone(1320, 0.09, 0.25, 0.1)
        break
      default:
        this.tone(1200, 0.11, 0.08)
        this.tone(3600, 0.32, 0.06, 0, true)
    }
  }
}
