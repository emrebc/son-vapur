import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { Impact } from '../src/impact'
import { ImpactSounds } from '../src/impactSounds'
import { createSeededRandom } from '../src/random'

const target: Impact = {
  x: 0,
  y: 1,
  z: -5,
  nx: 0,
  ny: 0,
  nz: 1,
  kind: 'flesh',
  lethal: false,
  weapon: 4,
}
const listener = { x: 0, z: 0 }

test('Each surface gets four disjoint impact takes without consecutive repeats', () => {
  const sounds = new ImpactSounds(createSeededRandom(145))
  const all = new Set<number>()
  for (const kind of ['metal', 'stone', 'wood', 'flesh', 'head', 'glass'] as const) {
    let previous = -1
    const offsets = new Set<number>()
    for (let i = 0; i < 32; i++) {
      const take = sounds.next({ ...target, kind }, listener, 0, i * 0.1)
      expect(take.offset).not.toBe(previous)
      expect(take.offset + take.duration).toBeLessThan(11.52)
      offsets.add(take.offset)
      all.add(take.offset)
      previous = take.offset
    }
    expect(offsets.size).toBe(4)
  }
  expect(all.size).toBe(24)
})

test('Impact audio follows the listener and softens rapid fire without losing the final hit', () => {
  const sounds = new ImpactSounds(() => 0.5)
  const first = sounds.next(target, listener, 0, 0)
  const burst = sounds.next(target, listener, 0, 0.1)
  const kill = sounds.next({ ...target, lethal: true }, listener, 0, 0.2)
  const far = sounds.next({ ...target, z: -30 }, listener, 0, 0.6)
  expect(first.pan).toBe(0)
  expect(burst.volume).toBeLessThan(first.volume)
  expect(burst.send).toBeLessThan(first.send)
  expect(kill.volume).toBeGreaterThan(first.volume)
  expect(kill.rate).toBeLessThan(first.rate)
  expect(far.volume).toBeLessThan(first.volume)
  expect(far.delay).toBeGreaterThan(first.delay)
  expect(far.delay).toBeLessThan(0.08)
  expect(sounds.next(target, listener, Math.PI / 2, 1).pan).toBeCloseTo(1)
  expect(sounds.next(target, listener, -Math.PI / 2, 2).pan).toBeCloseTo(-1)
})

test('Web Audio decodes 24 complete, distinct impact transients with clean gaps', async ({ page }) => {
  const file = readFileSync('public/impacts.mp3').toString('base64')
  const results = await page.evaluate(async (base64) => {
    const ctx = new OfflineAudioContext(1, 48000, 48000)
    const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const clip = await ctx.decodeAudioData(data.buffer)
    const channel = clip.getChannelData(0)
    const cells = Array.from({ length: 24 }, (_, i) => {
      const sample = channel.subarray(i * 23040, (i + 1) * 23040)
      const rms = (s: Float32Array) => Math.sqrt(s.reduce((a, b) => a + b * b, 0) / s.length)
      return {
        voice: rms(sample.subarray(0, 7200)),
        tail: rms(sample.subarray(21120)),
        peak: sample.reduce((a, b) => Math.max(a, Math.abs(b)), 0),
        onset: sample.findIndex((v) => Math.abs(v) > 0.08) / 48,
        fingerprint: sample.subarray(1350, 1370).join(','),
      }
    })
    return { duration: clip.duration, cells }
  }, file)
  expect(results.duration).toBeCloseTo(11.52, 2)
  expect(new Set(results.cells.map((s) => s.fingerprint)).size).toBe(24)
  for (const cell of results.cells) {
    expect(cell.voice).toBeGreaterThan(0.09)
    expect(cell.tail).toBeLessThan(0.001)
    expect(cell.peak).toBeLessThan(0.95)
    expect(cell.onset).toBeGreaterThan(8)
    expect(cell.onset).toBeLessThan(35)
  }
})
