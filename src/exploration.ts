import { dist, type District, type Point } from './map'

const key = (p: Point) => p.x + ',' + p.z
const bearings = ['Kuzey', 'Kuzeydoğu', 'Doğu', 'Güneydoğu', 'Güney', 'Güneybatı', 'Batı', 'Kuzeybatı']

// Store the surveyed positions, not pixels or references to a previous level.
// The local and district maps share this memory across a checkpoint retry.
export class Survey {
  readonly scans: Point[] = []
  private tiles = new Set<number>()
  private landmarks = new Set<string>()
  has(p: Point) {
    return this.landmarks.has(key(p))
  }
  visit(p: Point) {
    const tile = Math.round(p.x / 1.25) + 4096 * Math.round(p.z / 1.25)
    if (this.tiles.has(tile)) return
    this.tiles.add(tile)
    this.scans.push({ x: p.x, z: p.z })
  }
  mark(p: Point) {
    this.landmarks.add(key(p))
  }
}

// Close enough to interact, or visible in front of the player. Do not
// identify a supply bag through a building, even from the adjacent street.
export type InFrame = (q: Point) => boolean
export function inView(map: District, p: Point, yaw: number, q: Point, range: number, inFrame?: InFrame) {
  const d = dist(p, q)
  if (d > range) return false
  const along = (p.x - q.x) * Math.sin(yaw) + (p.z - q.z) * Math.cos(yaw)
  return (d <= 2.18 || (inFrame ? inFrame(q) : along >= d * 0.5)) && map.clear(p, q)
}

export class Exploration {
  survey = new Survey()
  hint = ''
  private previous?: Point
  private goal?: Point
  private best = Infinity
  private nextHint = 0
  private until = 0
  private lastScan = -1
  private yaw = 0
  private origin = { x: Infinity, z: Infinity }

  update(map: District, p: Point, yaw: number, time: number, goal?: Point, inFrame?: InFrame) {
    const changed = goal !== this.goal
    if (
      !changed &&
      time - this.lastScan < 0.1 &&
      Math.abs(yaw - this.yaw) < 0.12 &&
      dist(p, this.origin) < 0.5
    )
      return
    this.lastScan = time
    this.yaw = yaw
    this.origin.x = p.x
    this.origin.z = p.z
    const survey = this.survey
    survey.visit(p)
    for (const bag of map.caches)
      if (!survey.has(bag) && inView(map, p, yaw, bag, 11, inFrame)) survey.mark(bag)
    if (changed) {
      this.goal = goal
      this.previous = undefined
      this.best = Infinity
      this.until = 0
      this.nextHint = time + 75
    }
    if (goal && !survey.has(goal) && inView(map, p, yaw, goal, 16, inFrame)) survey.mark(goal)
    if (!goal || survey.has(goal)) {
      this.hint = ''
      return
    }
    // Only meaningful progress resets the timer. Walking in circles should
    // eventually elicit a bearing, without drawing a route into unseen space.
    const cell = map.at(p.x, p.z)
    if (cell !== this.previous || time >= this.nextHint) {
      this.previous = cell
      const route = map.path(p, goal)
      if (route.length < this.best) {
        this.best = route.length
        this.nextHint = time + 75
        this.until = 0
      } else if (time >= this.nextHint) {
        const next = route[0]
        const bearing = Math.atan2(next.x - p.x, p.z - next.z)
        this.hint = 'Telsiz · ' + bearings[(8 + Math.round((bearing * 4) / Math.PI)) % 8] + ' yönüne bak'
        this.until = time + 9
        this.nextHint = time + 75
      }
    }
    if (time >= this.until) this.hint = ''
  }
}
