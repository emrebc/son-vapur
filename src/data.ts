import { chapters } from './campaign'
import type { Payouts } from './economy'
export { chapters }
export const weapons = [
  { name: 'P226', cost: 0, damage: 33, mag: 15, interval: 0.21, reload: 1.25 },
  { name: 'Colt Python', cost: 450, damage: 90, mag: 6, interval: 0.44, reload: 1.65 },
  { name: 'Glock 17', cost: 700, damage: 37, mag: 19, interval: 0.145, reload: 1.16 },
  { name: 'Desert Eagle', cost: 1050, damage: 120, mag: 7, interval: 0.37, reload: 1.48 },
  { name: 'M4A1', cost: 2700, damage: 48, mag: 30, interval: 0.1, reload: 1.7 },
  { name: 'AK-47 / AKM', cost: 3750, damage: 62, mag: 30, interval: 0.125, reload: 1.9 },
]
export const skins = [
  { name: 'Fabrika', color: 0x525966, cost: 0 },
  { name: 'Boğaz', color: 0x188fa7, cost: 200 },
  { name: 'Kor', color: 0xb52919, cost: 350 },
  { name: 'Saltanat', color: 0xe7ac49, cost: 600 },
  { name: 'Orman', color: 0x63663c, cost: 320 },
  { name: 'Çöl', color: 0xc7ac7a, cost: 360 },
  { name: 'Kent', color: 0x657077, cost: 400 },
  { name: 'Kutup', color: 0xdce1df, cost: 440 },
]
export const storageKey = 'son-vapur-01'
export function fresh() {
  return {
    version: 2,
    paid: {} as Payouts,
    won: [] as string[],
    points: 0,
    unlocked: 0,
    completed: 0,
    weapon: 0,
    owned: [0],
    finishes: weapons.map(() => [0]),
    skin: weapons.map(() => 0),
    volume: 0.55,
    music: true,
    sensitivity: 1,
    headMotion: 1,
    reduced: false,
    quality: 2,
  }
}
export type Save = ReturnType<typeof fresh>
export function readSave(defaultQuality = 2): Save {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (s && typeof s === 'object' && !Array.isArray(s)) return migrate(s, defaultQuality)
  } catch {
    /* Storage disabled by browser. */
  }
  return { ...fresh(), quality: defaultQuality }
}
export function purchase(s: Save, id: number, finish?: number) {
  if (!weapons[id] || (finish !== undefined && (!s.owned.includes(id) || !skins[finish]))) return false
  const items = finish === undefined ? s.owned : s.finishes[id],
    key = finish ?? id
  const price = finish === undefined ? weapons[id].cost : skins[finish].cost
  if (!items.includes(key)) {
    if (!Number.isSafeInteger(s.points) || s.points < price) return false
    s.points -= price
    items.push(key)
  }
  if (finish !== undefined) s.skin[id] = finish
  s.weapon = id
  return true
}

// Recover valid inventory independently of a damaged slot or preference.
function inventory(ids: unknown, size: number) {
  const items = new Set([0])
  if (Array.isArray(ids)) {
    for (const id of ids) if (Number.isInteger(id) && id > 0 && id < size) items.add(id)
  }
  return [...items]
}

function bounded(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === 'number' && value >= min && value <= max ? value : fallback
}

export function migrate(source: Partial<Save>, defaultQuality = 2): Save {
  const s = fresh()
  s.owned = inventory(source.owned, weapons.length)
  s.weapon = source.weapon !== undefined && s.owned.includes(source.weapon) ? source.weapon : 0
  for (const i of weapons.keys()) {
    s.finishes[i] = inventory(source.finishes?.[i], skins.length)
    const skin = source.skin?.[i]
    if (skin !== undefined && s.finishes[i].includes(skin)) s.skin[i] = skin
  }
  const { points = 0, quality = defaultQuality, headMotion = 1, unlocked = 0 } = source
  if (Number.isSafeInteger(points) && points >= 0) s.points = points
  if (source.paid && typeof source.paid === 'object' && !Array.isArray(source.paid))
    s.paid = Object.fromEntries(
      Object.entries(source.paid).filter(([, n]) => Number.isSafeInteger(n) && n > 0)
    )
  s.quality = [0, 1, 2].includes(quality) ? quality : defaultQuality
  s.volume = bounded(source.volume, 0, 1, s.volume)
  s.sensitivity = bounded(source.sensitivity, 0.2, 2.4, s.sensitivity)
  if (typeof source.music === 'boolean') s.music = source.music
  if (typeof source.reduced === 'boolean') s.reduced = source.reduced
  if ([0, 0.5, 1].includes(headMotion)) s.headMotion = headMotion
  if (Number.isInteger(unlocked) && chapters[unlocked]) s.unlocked = unlocked
  const completed = Number.isInteger(source.completed) ? bounded(source.completed, 0, chapters.length, 0) : 0
  // A missing version and win list can also indicate a damaged modern save.
  // The old five-stop campaign could never record six or more clears.
  const previous = [0, 3, 4, 6, 8]
  const legacy = source.version === undefined && !Array.isArray(source.won) && completed <= previous.length
  if (source.version === 1 || legacy) {
    s.won = previous.slice(0, completed).map((i) => chapters[i].key)
    s.unlocked = completed === 5 ? 9 : previous[Math.min(s.unlocked, 4)]
    for (const key of s.won) s.paid[key + '/exit'] = 135
  } else {
    // A damaged list must not erase the completed prefix or later legacy wins.
    const wins = new Set(Array.isArray(source.won) ? source.won : [])
    s.won = chapters.filter((c, i) => i < completed || wins.has(c.key)).map((c) => c.key)
  }
  s.completed = chapters.findIndex((ch) => !s.won.includes(ch.key))
  if (s.completed < 0) s.completed = chapters.length
  s.unlocked = Math.max(Math.min(chapters.length - 1, s.completed), s.unlocked)
  return s
}
export function complete(s: Save, index: number) {
  if (!s.won.includes(chapters[index].key)) s.won.push(chapters[index].key)
  while (s.completed < chapters.length && s.won.includes(chapters[s.completed].key)) s.completed++
  s.unlocked = Math.min(chapters.length - 1, Math.max(index + 1, s.completed, s.unlocked))
}
