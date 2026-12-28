import { Exploration, type InFrame, type Survey } from './exploration'
import { Stride } from './stride'
import { Earnings, rates } from './economy'
import { complete, chapters, weapons, type Save } from './data'
import { clamp, dist, District, type Point } from './map'
import { Crowd } from './crowd'
import { createSeededRandom } from './random'
import { crossed, reloadTiming as timing } from './reload'
import { type Impact, sceneryImpact } from './impact'

// Camera impulses in radians. The weapon model already animates its slide and
// muzzle separately. Let automatic weapons settle before the next round.
const recoil = [
  { rise: 0.016, roll: 0.0035, recovery: 0.136 },
  { rise: 0.031, roll: 0.0075, recovery: 0.21 },
  { rise: 0.012, roll: 0.003, recovery: 0.119 },
  { rise: 0.027, roll: 0.006, recovery: 0.195 },
  { rise: 0.011, roll: 0.0025, recovery: 0.096 },
  { rise: 0.02, roll: 0.0045, recovery: 0.121 },
]
const twist = [1, 0.45, -0.8, -0.3, 0.7, -0.55]
const population = (count: number) => Math.round(count * 1.5)

export class Enemy {
  gaunt = false
  patrol?: { from: Point; to: Point; towards: boolean }
  head?: { x: number; y: number; z: number }
  wound = 0
  headHit = false
  strike = 0
  x: number
  z: number
  hp: number
  scale: number
  speed: number
  yaw = 0
  attack = 0
  pain = 0
  active = false
  dead = 0
  walk = 0
  steer = 0
  wind = 0
  rush = 0
  ability = 3
  burst = 0
  burstWait = 0
  get bodyRadius() {
    return this.boss ? 0.62 : 0.31
  }
  get wallRadius() {
    // Leave room for swinging shoulders and the relief on street façades.
    return 0.42 * this.scale + 0.16
  }
  move(map: District, dx: number, dz: number) {
    map.move(this, dx, dz, Math.max(this.bodyRadius, 0.38 * this.scale), this.wallRadius)
  }
  constructor(
    p: Point,
    public id: number,
    public type: number,
    public boss: boolean,
    level: number
  ) {
    this.x = p.x
    this.z = p.z
    this.hp = boss ? chapters[level].hp : [66, 48, 112, 80][type] + Math.round(level * 2.7)
    this.scale = boss ? 1.56 : [1, 0.93, 1.1, 0.98][type]
    this.speed = (boss ? 1.88 : [1.07, 2.25, 0.94, 1.36][type]) + level * 0.048
    this.active = boss
  }
}
export type VoicePosition = () => { pan: number; level: number; blocked: boolean; source?: Point }
export type Sound =
  | 'shot'
  | 'growl'
  | 'shriek'
  | 'roar'
  | 'hit'
  | 'hurt'
  | 'reload'
  | 'remove'
  | 'seat'
  | 'pull'
  | 'release'
  | 'pickup'
  | 'step'
  | 'win'
  | 'kill'
  | 'dry'
  | 'snarl'
  | 'wheeze'
  | 'wound'
  | 'collapse'
  | 'mob'
export type Input = { side: number; forward: number; sprint: boolean; fire: boolean; aim: boolean }
export const idle: Input = { side: 0, forward: 0, sprint: false, fire: false, aim: false }

export class Run {
  map: District
  player = { x: 0, z: 0 }
  yaw = 0
  pitch = 0
  hp = 100
  time = 0
  kills = 0
  headshots = 0
  earned = 0
  shots = 0
  hits = 0
  enemies: Enemy[] = []
  boss: Enemy
  readonly escorts: Enemy[] = []
  // Infected are drawn up to this distance, including the gate squad.
  readonly sightDistance = 37
  pools: (Point & { life: number })[] = []
  state: 'live' | 'dead' | 'won' = 'live'
  flash = true
  aim = 0
  bob = 0
  moving = 0
  readonly stride = new Stride()
  get motionScale() {
    return this.profile.reduced ? 0 : this.profile.headMotion
  }
  get cameraOrigin() {
    const shift = this.stride.offset * this.motionScale
    if (!shift) return this.player
    return { x: this.player.x + Math.cos(this.yaw) * shift, z: this.player.z - Math.sin(this.yaw) * shift }
  }
  kick = 0
  private shotTime = -1
  private shotWeapon = 0
  private burstStep = 0
  private get recoilWeight() {
    if (this.profile.reduced || this.profile.weapon !== this.shotWeapon) return 0
    const age = (this.time - this.shotTime) / recoil[this.shotWeapon].recovery
    return Math.max(0, 1 - age) ** 2 * (1 - this.aim * 0.56)
  }
  get recoilPitch() {
    return this.recoilWeight * recoil[this.shotWeapon].rise
  }
  get viewPitch() {
    return this.pitch + this.recoilPitch
  }
  get fireBlocked() {
    const probe = this.map.flagProbe
    const view = this.viewPitch
    if (!probe || view <= 0) return false
    // During recoil the centre of the screen can be above the actual shot.
    const origin = this.cameraOrigin,
      dx = -Math.sin(this.yaw),
      dz = -Math.cos(this.yaw)
    return (
      probe(origin, this.eye, dx, Math.tan(this.pitch), dz) ||
      (view !== this.pitch && probe(origin, this.eye, dx, Math.tan(view), dz))
    )
  }
  get recoilRoll() {
    return this.recoilWeight * recoil[this.shotWeapon].roll * twist[this.burstStep]
  }
  hit = 0
  hurt = 0
  kill = false
  critical = false
  reload = 0
  cocked = false
  get reloadPhase() {
    return this.reload > 0 ? 1 - this.reload / this.gun.reload : 0
  }
  cooldown = 0
  private readyAt = weapons.map(() => 0)
  ammo: number[]
  step = 0
  private gait = 0.88
  growl = 0
  message = ''
  notice = 0
  hurtAngle = 0
  lastDamage = 0
  waves: number[] = []
  showMap = false
  scoreUntil = 0
  readonly exploration = new Exploration()
  checkpoint = 0
  stage = 0
  transfer = 0
  readonly wallet: Earnings
  get spec() {
    return chapters[this.index]
  }
  get theme() {
    return this.spec.theme
  }
  get tier() {
    return Math.round((this.index * 4) / 9)
  }
  get objective() {
    return this.map.stops[this.stage]
  }
  get mapGoal() {
    return this.objective ?? (this.open ? this.map.exit : this.fighting ? undefined : this.map.arena)
  }
  observe(inFrame?: InFrame) {
    this.exploration.update(this.map, this.player, this.yaw, this.time, this.mapGoal, inFrame)
  }
  get hold() {
    return this.spec.hold[this.stage] ?? 1
  }
  private progress(dt: number) {
    const point = this.objective
    if (!point) return
    if (dist(point, this.player) > 2.18) {
      this.transfer = Math.max(0, this.transfer - dt * 0.4)
      return
    }
    this.transfer += dt
    // Summing 1/90 s can leave the last tick just shy of a completed hold.
    if (this.hold - this.transfer > 1e-9) return
    this.transfer = 0
    const bonus = this.wallet.claim('task' + this.stage, rates.task)
    if (!this.stage) this.checkpoint = this.wallet.score
    this.exploration.survey.mark(point)
    this.stage++
    this.reward(bonus)
    this.sound('pickup')
    this.say(
      (this.stage === 1 ? 'Kontrol noktası' : 'Geçit hattı açık') + (bonus ? '  +' + bonus + ' P' : ''),
      2.2
    )
  }
  resumeCheckpoint(score: number, survey?: Survey) {
    if (survey) this.exploration.survey = survey
    this.exploration.survey.mark(this.map.stops[0])
    this.stage = 1
    const p = this.map.stops[0]
    Object.assign(this.player, p)
    const next = this.map.route[this.spec.stops[0] + 1]
    this.yaw = Math.atan2(p.x - next.x, p.z - next.z)
    this.enemies = this.enemies.filter(
      (e) =>
        this.patrol(e) ||
        (dist(p, e) > this.map.side * 1.6 &&
          this.map.path(e, this.map.arena).length < this.map.path(p, this.map.arena).length)
    )
    this.waves = this.waves.filter((k) => k > this.spec.stops[0])
    this.wallet.score = this.checkpoint = score
  }
  private seed
  private uid = 0
  private nextVocal = 0
  private nextAttack = 0
  private hazardTarget?: Point
  private vocal(e: Enemy, name: Sound) {
    // Keep a voice tied to its source for the full sample, even if the player turns away.
    const track = () => {
      const x = e.x - this.player.x,
        z = e.z - this.player.z,
        d = Math.hypot(x, z)
      const pan = (x * Math.cos(this.yaw) - z * Math.sin(this.yaw)) / (d || 1)
      const blocked = !this.map.clear(e, this.player)
      const falloff = 1 / (1 + 0.04 * d + 0.008 * d * d)
      return {
        pan: clamp(pan, -1, 1),
        level: (blocked ? 0.32 : 1) * (e.boss ? Math.sqrt(falloff) : falloff),
        blocked,
        source: e,
      }
    }
    const { pan, level } = track()
    this.sound(name, pan, level, track)
  }
  sound: (name: Sound, pan?: number, level?: number, track?: VoicePosition) => void = () => {}
  save: () => void = () => {}
  impact: (contact: Impact) => void = () => {}
  impactSound: (contact: Impact) => void = () => {}
  private contact(hit: Impact) {
    this.impact(hit)
    this.impactSound(hit)
  }
  constructor(
    public index: number,
    public profile: Save
  ) {
    this.map = new District(index)
    this.wallet = new Earnings(index, profile.paid)
    this.seed = createSeededRandom(11 + index)
    this.ammo = weapons.map((w) => w.mag)
    this.flash = this.theme !== 1 && (this.theme !== 4 || this.spec.key === 'tersane')
    const path = this.map.route
    const [[x, z, type], [rearX, rearZ, rearType]] = this.spec.opening
    this.spawn({ x, z }, type, false, 0)
    for (const i of [4, 8, path.length - 9]) this.spawn(path[i], this.uid % 4, false, 1.35)
    // The second lookout watches the lead across the street or down the lane.
    const lookout = this.spawn({ x: rearX, z: rearZ }, rearType, false, 0)
    // Vary the new skinned walker rather than repeating the same opening.
    // Keep the heavy variant's broad silhouette and original hit scale.
    if (index < 3 || (index % 2 === 0 && rearType !== 2)) lookout.gaunt = true
    else this.enemies[1].gaunt = true
    lookout.yaw = Math.atan2(x - rearX, z - rearZ)
    for (const i of [6, Math.floor(path.length / 2), path.length - 7])
      this.spawn(path[i], (i + index) % 4, false, 1.15)
    this.waves = [3, ...this.spec.stops]
    const { arena, side } = this.map
    this.boss = this.spawn({ x: arena.x, z: arena.z - 3 }, index % 4, false, 0, true)
    this.boss.ability = 1.45
    for (const [i, [dx, dz]] of [
      [-0.46, -0.08],
      [0.48, 0.09],
      [-0.86, -0.64],
      [0.9, -0.47],
      [-0.33, -1.08],
      [0.43, -1.12],
    ]
      .slice(0, this.groupSize)
      .entries()) {
      const guard = this.spawn(
        { x: arena.x + dx * side, z: arena.z + dz * side },
        (index + i + 1) % 4,
        false,
        0
      )
      guard.yaw = -dx * 0.28
      this.escorts.push(guard)
    }
    this.populateStreets()
  }
  private populateStreets() {
    const { route, side, caches } = this.map
    const squad = (p: Point) => this.enemies.some((e) => dist(p, e) < side * 0.84)
    // Fill the gaps between the original lookouts along the entire route.
    // The first two opponents and the gate formation keep their own space.
    const add = (p: Point, next: Point, slot: number) => {
      if (squad(p) || dist(p, this.player) < side * 2 || dist(p, this.map.arena) < side * 2) return
      const dx = (next.x - p.x) / side,
        dz = (next.z - p.z) / side
      const edge = slot % 2 ? 1 : -1
      for (const offset of [edge * 1.26, -edge * 0.92, 0]) {
        const from = { x: p.x - dz * offset, z: p.z + dx * offset }
        const to = { x: from.x + dx * 2.4, z: from.z + dz * 2.4 }
        if (!this.map.clear(p, from, 0.6) || !this.map.clear(from, to, 0.6)) continue
        const e = this.spawn(from, [0, 3, 1, 0, 2, 3][(slot + this.index) % 6], false, 0)
        e.gaunt = e.type !== 2 && (slot % 3 === 0 || slot === 1)
        e.yaw = Math.atan2(dx, dz)
        e.patrol = { from, to, towards: true }
        return
      }
    }
    for (let i = 3; i < route.length - 4; i += 3) add(route[i], route[i + 1], i / 3)
    // Patrol cache detours too, so a shortcut has its own encounter.
    for (const [i, p] of caches.entries()) {
      const next = this.map.path(p, this.map.arena)[0]
      if (next) add(p, next, 12 + i)
    }
    // Round once per district, counting the enlarged gate squad but never
    // duplicating the boss. Put extra patrols in the longest remaining gaps.
    const base = this.enemies.length - 1 - this.escorts.length + this.baseGroupSize
    const target = population(base) + 1
    const gaps = route.slice(3, -4).map((p, i) => ({ p, i: i + 3 }))
    while (this.enemies.length < target && gaps.length) {
      let best = 0,
        widest = -1
      for (const [i, { p }] of gaps.entries()) {
        const width = Math.min(...this.enemies.map((e) => dist(e, p)))
        if (width > widest) {
          best = i
          widest = width
        }
      }
      const [{ p, i }] = gaps.splice(best, 1)
      add(p, route[i + 1], i + 17)
    }
  }
  private get baseGroupSize() {
    return [2, 4, 2, 2, 3][this.theme]
  }
  get groupSize() {
    return population(this.baseGroupSize)
  }
  get fighting() {
    return this.boss.active && this.boss.hp > 0
  }
  private patrol(e: Enemy) {
    return e === this.boss || this.escorts.includes(e)
  }
  private engage(provoked = false) {
    // A stray shot cannot wake the squad through a wall. A direct hit
    // does start the fight so nobody can kill a stationary boss for free.
    if (this.boss.active) return
    if (!provoked) {
      const d = dist(this.player, this.boss)
      if (this.boss.hp <= 0 || d >= this.sightDistance || !this.map.canSee(this.cameraOrigin, this.boss))
        return
    }
    this.boss.active = true
    for (const guard of this.escorts) if (guard.hp > 0) guard.active = true
    if (!this.open) {
      this.say(chapters[this.index].boss, 1.15)
      this.vocal(this.boss, 'roar')
      this.growl = 2.6
    }
  }
  get gun() {
    return weapons[this.profile.weapon]
  }
  get rounds() {
    return this.ammo[this.profile.weapon]
  }
  get open() {
    return this.boss.hp <= 0 && !this.objective
  }
  get target() {
    return this.open ? this.map.exit : this.fighting ? this.boss : (this.objective ?? this.map.arena)
  }
  get eye() {
    return 1.58 + this.stride.rise * this.motionScale
  }
  spawn(p: Point, type: number, active = true, jitter = 1.6, boss = false) {
    const e = new Enemy(p, this.uid++, type, boss, this.index)
    for (let i = 0; i < 10; i++)
      e.move(this.map, (this.seed() - 0.5) * jitter * 0.3, (this.seed() - 0.5) * jitter * 0.3)
    e.active = active
    this.enemies.push(e)
    return e
  }
  say(s: string, t = 2.4) {
    this.message = s
    this.notice = t
  }
  reward(n: number) {
    if (n <= 0) return
    this.profile.points += n
    this.earned += n
    this.scoreUntil = this.time + 2.4
    this.save()
  }
  switchWeapon(id: number) {
    if (!this.profile.owned.includes(id) || this.profile.weapon === id) return
    this.profile.weapon = id
    this.equip()
    this.save()
    this.sound('reload')
  }
  equip() {
    // A quick round-trip through another slot cannot reset a slow hammer.
    this.reload = 0
    this.cooldown = Math.max(0.24, this.readyAt[this.profile.weapon] - this.time)
  }
  load() {
    if (!this.reload && this.rounds < this.gun.mag) {
      this.reload = this.gun.reload
      if (this.profile.weapon === 1) this.cocked = false
    }
  }
  damage(n: number, source?: Point) {
    if (this.hurt > 0 || this.state !== 'live') return
    this.hurtAngle = source ? Math.atan2(source.x - this.player.x, this.player.z - source.z) : -this.yaw
    this.lastDamage = n
    this.hurt = 0.45
    this.hp = Math.max(0, this.hp - n)
    this.sound('hurt')
    if (!this.hp) this.state = 'dead'
  }
  shoot() {
    this.fire(0)
  }
  private fire(lag: number) {
    if (this.cooldown > 1e-9 || this.reload > 0 || this.state !== 'live' || this.fireBlocked) return
    if (!this.rounds) {
      this.load()
      return
    }
    this.ammo[this.profile.weapon]--
    if (this.profile.weapon === 1) this.cocked = false
    this.shots++
    // A later miss in a burst must not inherit the last round's hit marker.
    this.hit = 0
    this.kill = false
    this.critical = false
    this.cooldown = this.gun.interval - lag
    this.readyAt[this.profile.weapon] = this.time + this.cooldown
    this.kick = 1
    const weapon = this.profile.weapon
    this.burstStep =
      weapon === this.shotWeapon && this.time - this.shotTime < 0.35 ? (this.burstStep + 1) % twist.length : 0
    this.shotTime = this.time
    this.shotWeapon = weapon
    this.sound('shot')
    const dx = -Math.sin(this.yaw),
      dz = -Math.cos(this.yaw),
      slope = Math.tan(this.pitch)
    const origin = this.cameraOrigin
    const wall = { nx: 0, nz: 0 }
    let range = this.map.range(origin, dx, dz, 65, 0, wall, { eye: this.eye, slope })
    const surface = sceneryImpact(this.map, wall, origin, this.eye, dx, slope, dz, range, weapon)
    if (surface) range = Math.min(range, (surface.x - origin.x) * dx + (surface.z - origin.z) * dz)
    let target: Enemy | undefined,
      head = false
    for (const e of this.enemies) {
      if (e.hp <= 0) continue
      const x = e.x - origin.x,
        z = e.z - origin.z
      const l = dx * x + dz * z
      if (l < 0) continue
      const h = (this.eye + l * slope) / e.scale
      const side = Math.abs(dx * z - dz * x) / e.scale
      // Use the animated skull when rendering. Offline simulations use the
      // standing pose. A target recoiling or ducking retains a moving head.
      const skull = e.head
      const hx = skull ? skull.x - origin.x : x,
        hz = skull ? skull.z - origin.z : z
      const along = hx * dx + hz * dz
      const lateral = (dx * hz - dz * hx) / e.scale
      const dy = (this.eye + along * slope - (skull?.y ?? 1.63 * e.scale)) / e.scale
      const critical = along > 0 && (lateral / 0.188) ** 2 + (dy / 0.226) ** 2 <= 1
      if ((critical ? along : l) > range) continue
      if (!critical && (h < 0 || h > 1.505 || side > (h > 0.76 ? 0.345 : 0.215))) continue
      target = e
      head = critical
      range = critical ? along : l
    }
    if (!target) {
      if (surface) this.contact(surface)
      return
    }
    target.wound = clamp((dx * (target.z - origin.z) - dz * (target.x - origin.x)) / 0.3, -1, 1)
    target.headHit = head
    this.hits++
    this.hit = 0.185
    this.critical = head
    target.pain = 0.13
    if (this.patrol(target)) this.engage(true)
    else target.active = true
    target.hp = Math.max(0, target.hp - this.gun.damage * (head ? 2.25 : 1))
    this.kill = target.hp === 0
    // Start the flecks on the near side of the target, outside its clothing.
    const contactRange = Math.max(0, range - (head ? 0.155 : 0.19) * target.scale)
    const invLength = 1 / Math.hypot(1, slope)
    this.contact({
      x: origin.x + dx * contactRange,
      y: this.eye + slope * contactRange,
      z: origin.z + dz * contactRange,
      nx: -dx * invLength,
      ny: -slope * invLength,
      nz: -dz * invLength,
      kind: head ? 'head' : 'flesh',
      lethal: this.kill,
      weapon,
    })
    if (this.kill) {
      if (target.boss) this.pools.length = 0
      const reward = this.wallet.defeat(target.boss, head)
      if (head) this.headshots++
      this.kills++
      this.scoreUntil = this.time + 2.4
      this.reward(reward)
      if (this.boss.wind <= 0 || target.boss)
        this.say(
          (target.boss
            ? this.open
              ? 'Çıkış açıldı'
              : 'Önce görevleri tamamla'
            : head
              ? 'Kafadan vuruş'
              : '') + (reward ? '  +' + reward : '') || 'Enfekte düştü',
          target.boss ? 3 : 1
        )
      this.sound('kill')
      if (target.boss || this.time >= this.nextVocal - 0.23) {
        this.vocal(target, 'collapse')
        this.nextVocal = this.time + 0.36
      }
    } else {
      this.sound('hit')
      if (this.time >= this.nextVocal) {
        this.vocal(target, 'wound')
        this.nextVocal = this.time + 0.44
      }
    }
  }
  private reinforce(limit: number) {
    const { arena, side, route } = this.map
    const alive = this.enemies.filter((e) => e.hp > 0 && e.active)
    if (alive.length + this.groupSize > population(limit)) return
    // Additional waves approach from behind a corner or outside the
    // player's view, with a buffer for very wide screens and moving limbs.
    const entries: { point: Point; score: number }[] = []
    const candidate = (point: Point) => {
      const d = dist(point, this.player)
      if (d < 7 || d > 36 || this.enemies.some((e) => e.hp > 0 && dist(e, point) < 1.3)) return
      const dx = point.x - this.player.x,
        dz = point.z - this.player.z
      const behind = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)
      const hidden = !this.map.canSee(this.player, point)
      if (!hidden && behind < 2.5) return
      entries.push({ point, score: Math.abs(12 - d) + (hidden ? 0 : 6) })
    }
    for (let i = -4; i <= 4; i++) {
      for (const sign of [-1, 1]) {
        candidate({ x: arena.x + sign * side * 1.27, z: arena.z + i * side * 0.29 })
        if (Math.abs(i) > 1) candidate({ x: arena.x + i * side * 0.29, z: arena.z + sign * side * 1.26 })
      }
    }
    for (const lane of route.slice(-7, -2)) {
      for (const dx of [-1.5, 0, 1.5]) {
        const q = { x: lane.x + dx, z: lane.z }
        if (this.map.clear(lane, q, 0.36)) candidate(q)
      }
    }
    const picks: Point[] = []
    for (const { point } of entries.sort((a, b) => a.score - b.score)) {
      if (picks.every((pos) => dist(pos, point) > 1.65)) picks.push(point)
      if (picks.length === this.groupSize) break
    }
    if (picks.length !== this.groupSize) return
    for (const [i, p] of picks.entries()) this.spawn(p, this.theme === 4 ? 1 : i % 2, true, 0)
  }
  special(e: Enemy, dt: number) {
    const p = this.player
    e.ability -= dt
    if (e.ability <= 0 && e.wind <= 0 && e.rush <= 0) {
      // Round the corner before starting a special. Never track through cover.
      if (e.strike > 0 || !this.map.clear(e, p, 0.12)) return false
      if (this.theme === 2 || this.theme === 3) this.hazardTarget = { ...p }
      e.wind = 1.25
      e.ability = [6, 8, 5, 6, 7][this.theme]
      this.say(chapters[this.index].hint, 1.7)
      this.vocal(e, 'roar')
      this.growl = 2.6
      e.yaw = Math.atan2(p.x - e.x, p.z - e.z)
    }
    if (e.wind > 0) {
      e.wind -= dt
      if (e.wind <= 0) {
        if (this.theme === 0 || this.theme === 4) {
          e.rush = 1.05
          if (this.theme === 4) this.reinforce(14)
        } else if (this.theme === 1) {
          this.vocal(e, 'mob')
          this.reinforce(18)
        } else {
          // Commit to the telegraphed location so moving on the cue matters.
          const mark = this.hazardTarget ?? p
          if (this.map.clear(e, mark, 0.12)) this.pools.push({ ...mark, life: this.theme === 3 ? 1.55 : 6.2 })
          this.hazardTarget = undefined
        }
      }
      return true
    }
    if (e.rush > 0) {
      e.rush -= dt
      e.move(this.map, Math.sin(e.yaw) * dt * 9, Math.cos(e.yaw) * dt * 9)
      if (dist(e, p) < 1.55 && this.map.clear(e, p)) {
        this.damage(34, e)
        e.rush = 0
      }
      return true
    }
    return false
  }
  private crowd = new Crowd()
  updateEnemy(e: Enemy, dt: number) {
    if (e.hp <= 0) {
      e.dead += dt
      return
    }
    const p = this.player,
      d = dist(p, e)
    if (!e.active && this.patrol(e)) {
      e.pain = Math.max(0, e.pain - dt)
      return
    }
    if (!e.active && d < this.sightDistance) {
      // Look over guardrails, then navigate around them. Hearing a recent
      // shot also draws neighbours from the next bend, never across a map.
      e.active =
        this.map.canSee(this.cameraOrigin, e) ||
        (this.time - this.shotTime < 0.05 && d < 13 && this.map.path(e, p).length <= 3)
      if (!e.active && e.patrol) {
        const path = e.patrol,
          q = path.towards ? path.to : path.from
        const left = dist(e, q)
        if (left < 0.045) path.towards = !path.towards
        else {
          e.yaw = Math.atan2(q.x - e.x, q.z - e.z)
          const step = Math.min(left, dt * (0.43 + (e.id % 4) * 0.08))
          e.move(this.map, Math.sin(e.yaw) * step, Math.cos(e.yaw) * step)
          e.walk += step * 5.5
        }
      }
    }
    if (!e.active) return
    if (d < 8 && this.growl <= 0 && (!e.boss || e.ability > 3.2)) {
      this.vocal(
        e,
        e.boss
          ? 'roar'
          : e.type === 1
            ? 'shriek'
            : (e.id + Math.floor(this.time / 3)) % 2
              ? 'growl'
              : 'wheeze'
      )
      this.growl = 2.65 + (e.id % 3) * 0.41
    }
    e.pain = Math.max(0, e.pain - dt)
    e.attack = Math.max(0, e.attack - dt)
    if (e.boss && this.special(e, dt)) return
    const r = e.bodyRadius
    // Melee needs line of sight. A shortcut on approach needs shoulder room.
    const clear = this.map.clear(e, p, d < r + 1.2 ? 0.12 : e.wallRadius - 0.02)
    // Only the lean runners commit to a short surge. A wall, a hit
    // or entering striking distance cuts the burst without a speed snap.
    if (e.type === 1 && !e.boss) {
      e.burstWait = Math.max(0, e.burstWait - dt)
      const canRun = clear && !e.pain && !e.strike && !e.attack
      if (!e.burstWait && canRun && d > 4 && d < 10.5) e.burstWait = 5.6 + (e.id % 4) * 0.24
      const push = canRun && d > 1.95 && e.burstWait > 4.3 + (e.id % 4) * 0.24
      e.burst += clamp(Number(push) - e.burst, -dt * 4.8, dt * 3.8)
    }
    const speed = e.speed * (1 + 0.22 * e.burst) * dt * (e.pain > 0 && !e.boss ? 0.24 : 1)
    this.crowd.approach(this.map, this.enemies, e, p, clear, speed, dt)
    if (e.strike > 0) {
      e.strike = Math.max(0, e.strike - dt)
      if (!e.strike) {
        e.attack = 1.34
        if (d < r + 1.13 && clear) this.damage(e.boss ? 23 : e.type === 2 ? 16 : 11, e)
      }
    } else if (d < r + 0.97 && !e.attack && clear) {
      e.strike = 0.36
      if (this.time >= this.nextAttack) {
        this.vocal(e, 'snarl')
        this.nextAttack = this.time + 0.78
      }
    }
  }
  // Separate after movement, including boss dashes and knockback. A speed-
  // limited shove lets a sprinter overtake the attacker in a single step.
  separateBodies() {
    const p = this.player
    for (let pass = 0; pass < 3; pass++) {
      let contact = false
      for (const e of this.enemies) {
        if (e.hp <= 0) continue
        const limit = e.bodyRadius + 0.34
        const gap = dist(p, e)
        if (gap >= limit - 0.00001) continue
        contact = true
        const x = gap ? (p.x - e.x) / gap : Math.sin(e.yaw),
          z = gap ? (p.z - e.z) / gap : Math.cos(e.yaw)
        this.map.move(p, x * (limit - gap), z * (limit - gap), 0.34)
        // When backed against a wall, let the attacker give way.
        const remaining = limit - dist(p, e)
        if (remaining > 0.00001) e.move(this.map, -x * remaining, -z * remaining)
      }
      if (!contact) break
    }
  }
  update(dt: number, input: Input) {
    if (this.state !== 'live') return
    this.time += dt
    const p = this.player,
      map = this.map
    this.aim += (Number(input.aim && !this.reload) - this.aim) * Math.min(1, dt * 14)
    this.hit = Math.max(0, this.hit - dt)
    this.kick = Math.max(0, this.kick - dt * 6.3)
    // Only a held trigger can carry the fractional remainder of a fire interval.
    // Manual taps and a freshly seated magazine start a full interval.
    const carry = input.fire && !this.reload && this.cooldown > 0
    this.cooldown -= dt
    this.notice -= dt
    this.hurt -= dt
    this.growl -= dt
    if (this.reload > 0) {
      const before = this.reloadPhase
      this.reload = Math.max(0, this.reload - dt)
      const after = this.reload ? this.reloadPhase : 1,
        revolver = this.profile.weapon === 1
      if (crossed(before, after, timing.remove)) this.sound('remove')
      if (!revolver && crossed(before, after, timing.seat)) this.sound('seat')
      if (crossed(before, after, revolver ? timing.closeDrum : timing.pull)) this.sound('pull')
      if (crossed(before, after, revolver ? timing.hammer : timing.slam)) this.sound('release')
      if (!this.reload) {
        this.ammo[this.profile.weapon] = this.gun.mag
        if (revolver) this.cocked = true
      }
    }
    const mag = Math.hypot(input.side, input.forward)
    let travel = 0,
      forward = 0,
      right = 0
    if (mag) {
      const speed = (input.aim ? 2.08 : input.sprint ? 5.25 : 3.34) * Math.min(mag, 1)
      const x = (input.side * speed * dt) / mag,
        z = (-input.forward * speed * dt) / mag
      const s = Math.sin(this.yaw),
        c = Math.cos(this.yaw)
      const oldX = p.x,
        oldZ = p.z
      map.move(p, c * x + s * z, -s * x + c * z, 0.34)
      const dx = p.x - oldX,
        dz = p.z - oldZ
      const distance = Math.hypot(dx, dz)
      travel = Math.min(speed * dt, distance)
      if (distance > 0 && dt > 0) {
        const rate = travel / distance / dt
        right = (dx * c - dz * s) * rate
        forward = -(dx * s + dz * c) * rate
      }
    }
    // Advancing into a wall cannot play footsteps. One phase drives the
    // camera, weapon sway, water rings and left/right sole contacts.
    const moving = travel > 0.0001
    this.moving += ((moving ? 1 : 0) - this.moving) * (1 - Math.exp(-14 * dt))
    if (moving) {
      const stride =
        1.48 + 0.043 * Math.sin(this.step * 2.37) + (input.aim ? -0.135 : input.sprint ? 0.065 : 0)
      this.gait += travel / stride
      if (this.gait >= 1) {
        this.gait -= 1
        const side = this.step++ % 2 ? 0.12 : -0.12
        const pressure = input.aim ? 0.61 : input.sprint ? 1.32 : 1
        this.sound('step', side, pressure)
      }
      this.bob = Math.PI * (this.step + this.gait - 1.25)
    } else if (this.moving < 0.035) {
      this.gait = 0.88
    }
    this.stride.advance(dt, forward, right, this.step + this.gait, this.aim)
    if (input.fire) this.fire(carry ? clamp(-this.cooldown, 0, 1 / 90) : 0)
    this.progress(dt)
    for (const cache of map.caches)
      if (dist(p, cache) < 1.65) {
        const bonus = this.wallet.claim('kit' + cache.x + ',' + cache.z, rates.kit)
        // Leave a previously paid kit available until it can actually heal.
        if (!bonus && this.hp >= 100) continue
        this.hp = clamp(this.hp + 40, 0, 100)
        this.reward(bonus)
        this.sound('pickup')
        this.say('Sağlık çantası' + (bonus ? '  /  +' + bonus + ' P' : ''))
        map.caches.splice(map.caches.indexOf(cache), 1)
      }
    if (
      this.waves.length &&
      (dist(p, map.route[this.waves[0]]) < map.side * 0.8 ||
        (this.waves[0] === 3 && dist(p, this.map.stops[0]) < map.side * 1.1))
    ) {
      const k = this.waves.shift()!
      const stressed = this.hp < 36 || this.enemies.filter((e) => e.active && e.hp > 0).length >= 6
      const marksman = this.hp > 85 && this.hits >= 5 && this.headshots / this.shots > 0.45
      const count = population(2 * (3 + this.tier + (stressed ? -1 : marksman ? 2 : 0)))
      const screened = (q: Point) =>
        !map.canSee(p, q, -0.09) ||
        (q.x - p.x) * Math.sin(this.yaw) + (q.z - p.z) * Math.cos(this.yaw) > 3.5 ||
        dist(p, q) > this.sightDistance + 2
      const tucked = (q: Point) => screened(q) && !map.clear(p, q, -0.09) && dist(q, p) > map.side * 1.3
      const hidden = map.route
        .slice(k + 1, k + 8)
        .filter(tucked)
        .slice(0, 3)
      if (hidden.length < 3) {
        const alleys = [...map.cells.values()].filter((q) => tucked(q) && !hidden.includes(q))
        alleys.sort((a, b) => dist(a, p) - dist(b, p))
        hidden.push(...alleys.slice(0, 3 - hidden.length))
      }
      for (let n = 0; n < count; n++) {
        const home = hidden[n % hidden.length] ?? map.route[k + 2 + (n % 2)]
        // Fill hidden lanes first. Spread larger waves across the width of
        // each street so the extra bodies never start in the same spot.
        let spot = home
        let best = -1
        for (let j = 0; j < 32; j++) {
          const q = {
            x: home.x + (this.seed() - 0.5) * (map.side - 1.25),
            z: home.z + (this.seed() - 0.5) * (map.side - 1.25),
          }
          if (!map.clear(home, q, 0.36)) continue
          const gap = this.enemies.reduce((d, e) => (e.hp <= 0 ? d : Math.min(d, dist(q, e))), 2)
          if (!screened(q) || map.clear(p, q, -0.09)) continue
          const score = gap + 3
          if (score > best) {
            spot = q
            best = score
          }
          if (score > 4.1) break
        }
        const reinforcement = this.spawn(spot, stressed && n % 4 === 1 ? 0 : n % 4, true, 0)
        reinforcement.gaunt = n === 1 && k !== 3
      }
      this.sound('mob', 0, 0.78)
      this.growl = 2.1
    }
    this.engage()
    for (const e of this.enemies) this.updateEnemy(e, dt)
    this.separateBodies()
    this.enemies = this.enemies.filter((e) => e.dead < 3)
    for (const pool of this.pools) {
      pool.life -= dt
      if (pool.life <= 0 || !map.clear(pool, p)) continue
      if (this.theme === 3) {
        if (pool.life < 0.32 && dist(pool, p) < 3.25) this.damage(27, pool)
      } else if (pool.life < 5.7 && dist(pool, p) < 2.6) this.damage(9, pool)
    }
    this.pools = this.pools.filter((a) => a.life > 0)
    if (this.hp > 0 && dist(map.exit, p) < 1.75) {
      if (!this.open)
        this.say(this.objective ? this.spec.tasks[this.stage] : 'Geçit kilitli • Önce boss’u yen', 0.6)
      else {
        this.state = 'won'
        const repeat = this.profile.won.includes(this.spec.key)
        complete(this.profile, this.index)
        const payout = this.wallet.finish(repeat, this.profile.completed === chapters.length)
        if (payout) this.reward(payout)
        else this.save()
        this.sound('win')
      }
    }
  }
}
