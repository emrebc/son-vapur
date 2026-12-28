import type { Sound, VoicePosition } from './game'
import { chapters, type Save } from './data'
import { actionSound } from './actionSounds'
import { makeRoom } from './acoustics'
import { Footsteps, surfaces } from './footsteps'
import { accents, type Accent } from './accents'
import type { Impact } from './impact'
import type { District, Point } from './map'
import { ImpactSounds } from './impactSounds'
import { SoundPaths } from './soundPaths'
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
const landscapes = chapters.map((c) => ['karakoy', 'pier', 'clinic', 'cistern', 'pier'][c.theme])
const clipNames = Array.from(
  new Set([
    ...shots,
    ...Object.keys(voices),
    'magazine',
    'action',
    'impacts',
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
    const c = this.ctx
    if (!c) {
      notify?.(clipNames.length, clipNames.length)
      return
    }
    // A menu click needs a small synthesized cue, not the chapter audio bank.
    this.loading ??= Promise.all(
      clipNames.map(async (name) => {
        const request = new AbortController()
        const timeout = setTimeout(() => request.abort(), 12000)
        try {
          const response = await fetch('./' + name + '.mp3', { signal: request.signal })
          if (!response.ok) throw new Error(String(response.status))
          const clip = await c.decodeAudioData(await response.arrayBuffer())
          this.clips.set(name, clip)
          if (name === landscapes[this.chapter]) this.ambient(this.chapter)
        } catch {
          console.warn('Ses yüklenemedi', name)
        } finally {
          clearTimeout(timeout)
          // Optional audio failures cannot strand the loading screen.
          this.settled++
          for (const notify of this.listeners) notify(this.settled, clipNames.length)
        }
      })
    ).then(() => {})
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
  private unavailable = false
  private ctx?: AudioContext
  private main?: GainNode
  private clips = new Map<string, AudioBuffer>()
  private bed?: AudioBufferSourceNode
  private noise?: AudioBuffer
  private chapter = -1
  private footsteps = new Footsteps()
  private impacts = new ImpactSounds()
  private space?: ReturnType<typeof makeRoom>
  private paths?: SoundPaths
  private listener?: Point
  private yaw = 0
  private active = new Set<AudioScheduledSourceNode>()
  private bedChapter = -1
  private bedOffset = 0
  private bedAt = 0
  private tracking = new Map<AudioBufferSourceNode, (t: number) => void>()
  private nextPan = 0
  updateVoices(map: District, listener: Point, yaw: number) {
    const t = this.ctx?.currentTime
    if (t === undefined || !this.config.volume || map.chapter !== this.chapter) return
    if (this.paths?.map !== map) this.paths = new SoundPaths(map)
    this.listener = listener
    this.yaw = yaw
    this.space?.follow(map, listener, t)
    if (!this.tracking.size || t < this.nextPan) return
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
      if (this.unavailable) return
      let c: AudioContext
      try {
        this.ctx = c = new AudioContext()
      } catch {
        // An embedded browser can disallow Web Audio even after a gesture.
        this.unavailable = true
        return
      }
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
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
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
      this.paths = undefined
      this.listener = undefined
      this.nextPan = 0
      if (this.ctx && chapter >= 0) this.space = makeRoom(this.ctx, chapter, this.main!)
    }
    this.chapter = chapter
    if (chapter < 0) {
      for (const track of this.active) track.stop()
      this.active.clear()
      this.tracking.clear()
    }
    if (this.bed && this.ctx && this.bed.buffer) {
      const elapsed = (this.ctx.currentTime - this.bedAt) * this.bed.playbackRate.value
      this.bedOffset = (this.bedOffset + elapsed) % this.bed.buffer.duration
      this.bed.stop()
    }
    this.bed = undefined
    if (chapter < 0 || !this.ctx) return
    if (chapter !== this.bedChapter) this.bedOffset = 0
    const src = this.sample(
      landscapes[chapter],
      [1.4, 1.16, 0.74, 0.69, 3.45, 2.42, 1.25, 0.89, 0.84, 0.93][chapter],
      [1, 0.88, 0.93, 1.09, 0.95, 0.79, 0.95, 0.86, 0.97, 1.03][chapter],
      this.bedOffset
    )
    if (src) {
      this.bed = src
      this.bedChapter = chapter
      this.bedAt = this.ctx.currentTime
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
    track?: VoicePosition,
    delay = 0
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
        const indirect =
          point.blocked && this.listener ? this.paths?.project(this.listener, this.yaw, point) : undefined
        const ramp = (param: AudioParam, value: number) =>
          first ? param.setValueAtTime(value, now) : param.setTargetAtTime(value, now, 0.027)
        const cutoff = indirect?.cutoff ?? (point.blocked ? 940 : 18300)
        ramp(filter.frequency, Math.min(cutoff, c.sampleRate * 0.48))
        ramp(g.gain, volume * (indirect?.level ?? point.level))
        ramp(spatial.pan, indirect?.pan ?? point.pan)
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
        spatial.connect(send).connect(this.space.input)
      } else spatial.connect(this.space.input)
    }
    this.register(src)

    if (duration) src.start(c.currentTime + delay, offset, duration)
    else src.start(0, offset)
    return src
  }
  private register(src: AudioScheduledSourceNode) {
    this.active.add(src)
    src.onended = () => {
      this.active.delete(src)
      if (src instanceof AudioBufferSourceNode) this.tracking.delete(src)
    }
  }
  private tone(freq: number, volume: number, secs: number, offset = 0, noise = false, keep = false) {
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
      if (!keep) this.register(src)
      src.start(t)
      src.stop(t + secs)
    } else {
      const o = c.createOscillator()
      o.frequency.setValueAtTime(freq, t)
      o.frequency.exponentialRampToValueAtTime(freq * 0.38, t + secs)
      o.connect(g)
      if (!keep) this.register(o)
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
  impact(hit: Impact, listener: Point, yaw: number) {
    if (!this.ctx || !this.config.volume || this.chapter < 0) return
    const s = this.impacts.next(hit, listener, yaw, this.ctx.currentTime)
    this.sample('impacts', s.volume, s.rate, s.offset, s.duration, s.pan, s.send, undefined, s.delay)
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
        // If the optional recordings failed, preserve a clear hit cue.
        if (!this.clips.has('impacts')) {
          this.tone(680, 0.61, 0.14, 0, true)
          this.tone(260, 0.24, 0.085)
        }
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
        const step = this.footsteps.next(
          chapters[this.chapter].key === 'kopru' ? 1 : chapters[this.chapter].theme,
          pan,
          level
        )
        this.sample(step.bank, step.volume, step.rate, step.offset, step.duration, step.pan, step.send)
        break
      }
      case 'win':
      case 'pickup':
        this.tone(830, 0.13, 0.19, 0, false, name === 'win')
        this.tone(1320, 0.09, 0.25, 0.1, false, name === 'win')
        break
      default:
        this.tone(1200, 0.11, 0.08)
        this.tone(3600, 0.32, 0.06, 0, true)
    }
  }
}
