import { GameEntity, SeekBehavior, SeparationBehavior, Vector3, Vehicle } from 'yuka'
import type { Obstruction } from './impact'
import type { Enemy } from './game'
import { clamp, dist, type District, type Point } from './map'

// Yuka supplies preferred directions. Keep the game's collision solver in
// charge of the actual displacement, including during a runner's burst.
export class Crowd {
  private agent = new Vehicle()
  private seek = new SeekBehavior()
  private separate = new SeparationBehavior()
  private forward = new Vector3()
  private pressure = new Vector3()
  private nearby: GameEntity[] = []
  private lane = { x: 0, z: 0 }

  // The district graph has a waypoint per street cell. When a parked
  // vehicle splits that cell, detour via a visible corner of its collider.
  private waypoint(map: District, e: Enemy, player: Point, radius: number) {
    const goal = map.nextStep(e, player)
    const cell = map.at(e.x, e.z)
    if (cell && goal !== player && goal !== cell) {
      // Choose a stable lateral position per pursuer. Consecutive arrivals
      // take different lines through a bend without weaving on straight runs.
      const offset = e.boss ? 0 : (((e.id * 3) % 7) - 3) * 0.07
      if (!offset) return goal
      this.lane.x = goal.x - (goal.z - cell.z) * offset
      this.lane.z = goal.z + (goal.x - cell.x) * offset
      return map.clear(e, this.lane, e.wallRadius - 0.02) ? this.lane : goal
    }
    const hit: Obstruction = { nx: 0, nz: 0 }
    const d = dist(e, player) || 0.0001
    map.range(e, (player.x - e.x) / d, (player.z - e.z) / d, d, radius - 0.02, hit)
    const b = hit.block
    if (!b) return goal
    // A route around one rectangle needs at most two corners. Score the
    // full walkable detour: a near corner on its own may lead straight
    // back into the car. Skip the first leg as soon as the exit is visible.
    const corners: Point[] = []
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        corners.push({
          x: b.x + sx * (b.w / 2 + radius + 0.12),
          z: b.z + sz * (b.d / 2 + radius + 0.12),
        })
    const margin = radius - 0.03
    const visible = corners.filter((c) => map.clear(e, c, margin))
    let best = goal,
      cost = Infinity
    for (const exit of corners) {
      if (!map.clear(exit, player, margin)) continue
      for (const entry of visible) {
        if (visible.includes(exit) ? entry !== exit : !map.clear(entry, exit, margin)) continue
        const score = dist(e, entry) + dist(entry, exit) + dist(exit, player)
        if (score < cost) {
          best = entry
          cost = score
        }
      }
    }
    return best
  }

  approach(
    map: District,
    enemies: Enemy[],
    e: Enemy,
    player: Point,
    clear: boolean,
    step: number,
    dt: number
  ) {
    const radius = e.bodyRadius
    const reach = radius + 0.65
    const d = dist(e, player)
    const close = clear && d <= reach + 0.01
    const goal = clear ? player : this.waypoint(map, e, player, radius)
    const { agent, seek, forward, pressure } = this
    agent.position.set(e.x, 0, e.z)
    seek.target.set(goal.x, 0, goal.z)
    seek.calculate(agent, forward)
    let passing = 0
    let yieldWay = false
    const neighbors = agent.neighbors
    neighbors.length = 0
    for (const other of enemies) {
      if (other === e || other.hp <= 0) continue
      const dx = other.x - e.x,
        dz = other.z - e.z
      if (dx * dx + dz * dz > 3.1 ** 2) continue
      const i = neighbors.length
      const neighbor = (this.nearby[i] ??= new GameEntity())
      neighbor.position.set(other.x, 0, other.z)
      neighbor.boundingRadius = other.bodyRadius
      neighbors.push(neighbor)
      // A faster infected catches up with the one in front. Pick a side
      // before contact, even if their centers are exactly in line.
      const ahead = forward.x * dx + forward.z * dz
      const side = forward.z * dx - forward.x * dz
      const gap = radius + neighbor.boundingRadius
      // Two pursuers converging on the same narrow opening cannot both
      // sidestep through it. Let one queue behind the other for this turn.
      if (
        goal !== player &&
        e.id > other.id &&
        ahead > 0 &&
        ahead < gap + 0.16 &&
        Math.abs(side) < gap &&
        dist(e, goal) < 0.8 &&
        dist(other, goal) < 0.8
      )
        yieldWay = true
      if (ahead > 0 && ahead < gap + 0.85 && Math.abs(side) < gap) {
        const sign = Math.abs(side) > 0.04 ? -Math.sign(side) : e.id % 2 ? 1 : -1
        passing += sign * (1 - Math.abs(side) / gap) * (gap + 0.85 - ahead)
      }
    }
    // Project separation onto the lateral axis so a column never stalls
    // behind its leader. Ease the turn and yield to walls at tight bends.
    this.separate.calculate(agent, pressure.set(0, 0, 0))
    const side = clamp((pressure.x * forward.z - pressure.z * forward.x) * 0.41, -0.65, 0.65)
    const drift = side + passing * 1.8
    e.steer += (clamp(drift, -1.7, 1.7) - e.steer) * Math.min(1, dt * 9)
    const direct = Math.atan2(forward.x, forward.z)
    e.yaw = direct
    const x = e.x,
      z = e.z
    if (yieldWay) {
      const back = step / (d || 1)
      e.move(map, (x - player.x) * back, (z - player.z) * back)
    } else if (close) {
      // Front ranks move around the player to let the next row through.
      const shift = side * step
      const inward = Math.min(step, Math.max(0, d - reach))
      e.move(map, forward.z * shift + forward.x * inward, -forward.x * shift + forward.z * inward)
    } else {
      const yaw = direct + Math.atan(e.steer * (e.boss ? 0.2 : 1))
      if (
        Math.abs(e.steer) > 0.001 &&
        map.range(e, Math.sin(yaw), Math.cos(yaw), 0.75, e.wallRadius - 0.02) >= 0.75
      )
        e.yaw = yaw
      e.move(map, Math.sin(e.yaw) * step, Math.cos(e.yaw) * step)
    }
    // Resolve residual overlap at the end of the step, without a constant
    // shove that could push the front rank through the player.
    for (const { position: other, boundingRadius } of neighbors) {
      const d = dist(e, other)
      const limit = radius + boundingRadius
      if (d >= limit) continue
      const push = Math.min(limit - d, dt * 4)
      const dx = d ? (e.x - other.x) / d : e.id % 2 ? 1 : -1
      const dz = d ? (e.z - other.z) / d : 0
      e.move(map, dx * push, dz * push)
    }
    e.walk += Math.hypot(e.x - x, e.z - z) * 5.5
  }
}
