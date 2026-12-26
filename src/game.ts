import { chapters, weapons, type Save } from './data'
import { clamp, dist, District, type Point } from './map'
import { createSeededRandom } from './random'

export class Enemy {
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
  wind = 0
  rush = 0
  ability = 3
  constructor(
    p: Point,
    public id: number,
    public type: number,
    public boss: boolean,
    level: number
  ) {
    this.x = p.x
    this.z = p.z
    this.hp = boss ? chapters[level].hp : [66, 48, 112, 80][type] + level * 6
    this.scale = boss ? 1.56 : [1, 0.93, 1.1, 0.98][type]
    this.speed = (boss ? 1.88 : [1.07, 2.25, 0.94, 1.36][type]) + level * 0.11
    this.active = boss
  }
}
export type VoicePosition = () => { pan: number; level: number; blocked: boolean }
export type Sound =
  | 'shot'
  | 'growl'
  | 'shriek'
  | 'roar'
  | 'hit'
  | 'hurt'
  | 'reload'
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
  boss?: Enemy
  pools: (Point & { life: number })[] = []
  state: 'live' | 'dead' | 'won' = 'live'
  flash = true
  aim = 0
  bob = 0
  moving = 0
  kick = 0
  hit = 0
  hurt = 0
  kill = false
  critical = false
  reload = 0
  cooldown = 0
  ammo: number[]
  step = 0
  growl = 0
  message = ''
  notice = 0
  hurtAngle = 0
  lastDamage = 0
  waves: number[] = []
  private seed
  private uid = 0
  private nextVocal = 0
  private nextAttack = 0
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
      }
    }
    const { pan, level } = track()
    this.sound(name, pan, level, track)
  }
  sound: (name: Sound, pan?: number, level?: number, track?: VoicePosition) => void = () => {}
  save: () => void = () => {}
  impact: (p: Point, y: number, hit: boolean) => void = () => {}
  constructor(
    public index: number,
    public profile: Save
  ) {
    this.map = new District(index)
    this.seed = createSeededRandom(11 + index)
    this.ammo = weapons.map((w) => w.mag)
    this.flash = index !== 1 && index !== 4
    const path = this.map.route
    for (const i of [2, 4, 7, path.length - 5]) {
      if (i === 2) {
        const first = {
          x: [0.72, -0.62, 0.48, -0.81, 1.06][index],
          z: -[8.65, 9.54, 7.28, 9.16, 8.52][index],
        }
        this.spawn(first, [0, 3, 1, 2, 3][index], false, 0)
      } else this.spawn(path[i], this.uid % 4, false, 1.35)
    }
    this.waves = [3, Math.floor(path.length * 0.55)]
  }
  get gun() {
    return weapons[this.profile.weapon]
  }
  get rounds() {
    return this.ammo[this.profile.weapon]
  }
  get open() {
    return !!this.boss && this.boss.hp <= 0
  }
  get target() {
    return this.open ? this.map.exit : (this.boss ?? this.map.arena)
  }
  get eye() {
    return 1.58 + Math.sin(this.bob * 2) * 0.018 * this.moving
  }
  spawn(p: Point, type: number, active = true, jitter = 1.6, boss = false) {
    const e = new Enemy(p, this.uid++, type, boss, this.index)
    for (let i = 0; i < 10; i++)
      this.map.move(
        e,
        (this.seed() - 0.5) * jitter * 0.3,
        (this.seed() - 0.5) * jitter * 0.3,
        boss ? 0.64 : 0.34
      )
    e.active = active
    this.enemies.push(e)
    return e
  }
  say(s: string, t = 2.4) {
    this.message = s
    this.notice = t
  }
  reward(n: number) {
    this.profile.points += n
    this.earned += n
    this.save()
  }
  switchWeapon(id: number) {
    if (!this.profile.owned.includes(id) || this.profile.weapon === id) return
    this.profile.weapon = id
    this.reload = 0
    this.cooldown = 0.24
    this.save()
    this.sound('reload')
  }
  load() {
    if (!this.reload && this.rounds < this.gun.mag) {
      this.reload = this.gun.reload
      this.sound('reload')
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
    if (this.cooldown > 0 || this.reload > 0 || this.state !== 'live') return
    if (!this.rounds) {
      this.load()
      return
    }
    this.ammo[this.profile.weapon]--
    this.shots++
    this.cooldown = this.gun.interval
    this.kick = 1
    this.sound('shot')
    const dx = -Math.sin(this.yaw),
      dz = -Math.cos(this.yaw)
    let range = this.map.range(this.player, dx, dz)
    let target: Enemy | undefined,
      head = false
    for (const e of this.enemies) {
      if (e.hp <= 0) continue
      const x = e.x - this.player.x,
        z = e.z - this.player.z
      const l = dx * x + dz * z
      if (l < 0 || l > range) continue
      const slope = Math.tan(this.pitch)
      const h = (this.eye + l * slope) / e.scale
      const side = Math.abs(dx * z - dz * x) / e.scale
      // Use the animated skull when rendering. Offline simulations use the
      // standing pose. A target recoiling or ducking retains a moving head.
      const skull = e.head
      const hx = skull ? skull.x - this.player.x : x,
        hz = skull ? skull.z - this.player.z : z
      const along = hx * dx + hz * dz
      const lateral = (dx * hz - dz * hx) / e.scale
      const dy = (this.eye + along * slope - (skull?.y ?? 1.63 * e.scale)) / e.scale
      const critical = along > 0 && (lateral / 0.188) ** 2 + (dy / 0.226) ** 2 <= 1
      if (!critical && (h < 0 || h > 1.505 || side > (h > 0.76 ? 0.345 : 0.215))) continue
      target = e
      head = critical
      range = critical ? along : l
    }
    const y = this.eye + range * Math.tan(this.pitch)
    this.impact({ x: this.player.x + dx * range, z: this.player.z + dz * range }, y, !!target)
    if (!target) return
    target.wound = clamp((dx * (target.z - this.player.z) - dz * (target.x - this.player.x)) / 0.3, -1, 1)
    target.headHit = head
    this.hits++
    this.hit = 0.185
    this.critical = head
    target.pain = 0.13
    target.active = true
    target.hp = Math.max(0, target.hp - this.gun.damage * (head ? 2.25 : 1))
    this.kill = target.hp === 0
    if (this.kill) {
      const reward = (target.boss ? 600 : 100) + (head ? 25 : 0)
      if (head) this.headshots++
      this.kills++
      this.reward(reward)
      if (!this.boss || this.boss.wind <= 0 || target.boss)
        this.say(
          target.boss ? 'Çıkış açıldı  +' + reward : (head ? 'Kafadan vuruş  ' : '') + '+' + reward,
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
  special(e: Enemy, dt: number) {
    const p = this.player
    e.ability -= dt
    if (e.ability <= 0) {
      e.wind = 1.25
      e.ability = [6, 8, 5, 6, 7][this.index]
      this.say(chapters[this.index].hint, 1.7)
      this.vocal(e, 'roar')
      this.growl = 2.6
      e.yaw = Math.atan2(p.x - e.x, p.z - e.z)
    }
    if (e.wind > 0) {
      e.wind -= dt
      if (e.wind <= 0) {
        if (this.index === 0 || this.index === 4) {
          e.rush = 1.05
          if (this.index === 4 && this.enemies.length < 14)
            for (const side of [-1, 1])
              this.spawn({ x: this.map.arena.x + side * 5, z: this.map.arena.z - 5 }, 1)
        } else if (this.index === 1) {
          this.vocal(e, 'mob')
          for (let i = 0; i < 3 && this.enemies.length < 18; i++)
            this.spawn(
              { ...this.map.arena, x: this.map.arena.x + (i - 1) * 4, z: this.map.arena.z - 4 },
              i % 2
            )
        } else this.pools.push({ ...p, life: this.index === 3 ? 1.55 : 6.2 })
      }
      return true
    }
    if (e.rush > 0) {
      e.rush -= dt
      this.map.move(e, Math.sin(e.yaw) * dt * 9, Math.cos(e.yaw) * dt * 9, 0.63)
      if (dist(e, p) < 1.55) {
        this.damage(34, e)
        e.rush = 0
      }
      return true
    }
    return false
  }
  updateEnemy(e: Enemy, dt: number) {
    if (e.hp <= 0) {
      e.dead += dt
      return
    }
    const p = this.player,
      d = dist(p, e)
    if (!e.active && d < (this.shots ? 16 : 10) && this.map.clear(e, p)) e.active = true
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
    const clear = this.map.clear(e, p, 0.12)
    const goal = clear ? p : this.map.path(e, p)[0]
    e.yaw = Math.atan2(goal.x - e.x, goal.z - e.z)
    const r = e.boss ? 0.62 : 0.31
    if (d > r + 0.65 || !clear) {
      const speed = e.speed * dt * (e.pain > 0 && !e.boss ? 0.24 : 1)
      this.map.move(e, Math.sin(e.yaw) * speed, Math.cos(e.yaw) * speed, r)
      e.walk += speed * 5.5
    }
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
    for (const other of this.enemies) {
      if (other === e || other.hp <= 0) continue
      const sep = dist(e, other) || 0.01
      if (sep < r + 0.38) this.map.move(e, ((e.x - other.x) / sep) * dt, ((e.z - other.z) / sep) * dt, r)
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
        const radius = e.boss ? 0.62 : 0.31,
          limit = radius + 0.34
        const gap = dist(p, e)
        if (gap >= limit - 0.00001) continue
        contact = true
        const x = gap ? (p.x - e.x) / gap : Math.sin(e.yaw),
          z = gap ? (p.z - e.z) / gap : Math.cos(e.yaw)
        this.map.move(p, x * (limit - gap), z * (limit - gap), 0.34)
        // When backed against a wall, let the attacker give way.
        const remaining = limit - dist(p, e)
        if (remaining > 0.00001) this.map.move(e, -x * remaining, -z * remaining, radius)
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
    this.cooldown -= dt
    this.notice -= dt
    this.hurt -= dt
    this.growl -= dt
    this.step -= dt
    if (this.reload > 0) {
      this.reload = Math.max(0, this.reload - dt)
      if (!this.reload) this.ammo[this.profile.weapon] = this.gun.mag
    }
    const mag = Math.hypot(input.side, input.forward)
    this.moving += ((mag ? 1 : 0) - this.moving) * Math.min(1, 12 * dt)
    if (mag) {
      const speed = input.aim ? 2.08 : input.sprint ? 5.25 : 3.34
      const x = (input.side * speed * dt) / mag,
        z = (-input.forward * speed * dt) / mag
      const s = Math.sin(this.yaw),
        c = Math.cos(this.yaw)
      map.move(p, c * x + s * z, -s * x + c * z, 0.34)
      this.bob += speed * dt * 2.12
      if (this.step <= 0) {
        this.sound('step')
        this.step = 1.55 / speed
      }
    }
    if (input.fire) this.shoot()
    for (const cache of map.caches)
      if (dist(p, cache) < 1.65) {
        this.hp = clamp(this.hp + 40, 0, 100)
        this.reward(150)
        this.sound('pickup')
        this.say('Sağlık çantası  /  +150 puan')
        map.caches.splice(map.caches.indexOf(cache), 1)
      }
    if (this.waves.length && dist(p, map.route[this.waves[0]]) < map.side * 0.8) {
      const k = this.waves.shift()!
      const stressed = this.hp < 36 || this.enemies.filter((e) => e.active && e.hp > 0).length >= 3
      const marksman = this.hp > 85 && this.hits >= 5 && this.headshots / this.shots > 0.45
      const count = 3 + this.index + (stressed ? -1 : marksman ? 2 : 0)
      const hidden = map.route.slice(k + 1, k + 5).filter((q) => !map.clear(p, q))
      for (let n = 0; n < count; n++) {
        const home = hidden[n % hidden.length] ?? map.route[k + 2 + (n % 2)]
        this.spawn(home, stressed && n === 1 ? 0 : n % 4, true, 2.3)
      }
      this.sound('mob', 0, 0.78)
      this.growl = 2.1
    }
    if (!this.boss && dist(p, map.arena) < map.side * 1.76) {
      this.boss = this.spawn({ ...map.arena, z: map.arena.z - 3 }, this.index % 4, true, 0, true)
      this.boss.ability = 1.45
      this.say('Geçit kapandı', 1.1)
      this.vocal(this.boss, 'roar')
      this.growl = 2.6
    }
    for (const e of this.enemies) this.updateEnemy(e, dt)
    this.separateBodies()
    this.enemies = this.enemies.filter((e) => e.dead < 3)
    for (const pool of this.pools) {
      pool.life -= dt
      if (this.index === 3) {
        if (pool.life < 0.32 && pool.life > 0 && dist(pool, p) < 3.25) this.damage(27, pool)
      } else if (pool.life < 5.7 && dist(pool, p) < 2.6) this.damage(9, pool)
    }
    this.pools = this.pools.filter((a) => a.life > 0)
    if (this.hp > 0 && dist(map.exit, p) < 1.75) {
      if (!this.open) this.say('Geçit kilitli • Önce boss’u yen', 0.6)
      else {
        this.state = 'won'
        this.profile.completed = Math.max(this.profile.completed, this.index + 1)
        this.profile.unlocked = Math.min(chapters.length - 1, this.profile.completed)
        this.reward(350)
        this.sound('win')
      }
    }
  }
}
