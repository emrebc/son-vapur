import type { Run } from './game'
import type { Survey } from './exploration'
import { clamp, dist, type District, type Point } from './map'

const tau = 2 * Math.PI
const resolution = 5
const charts = new WeakMap<Survey, Chart>()

// Paint each sight line just once per surveyed tile. Both maps sample the
// same transparent atlas, so zooming out cannot disclose an unvisited alley.
class Chart {
  readonly paper = document.createElement('canvas')
  private readonly ink = this.paper.getContext('2d')!
  private readonly streets = document.createElement('canvas')
  private scanned = 0
  private left = Infinity
  private right = -Infinity
  private top = Infinity
  private bottom = -Infinity
  readonly west: number
  readonly north: number
  nextFrame = 0

  constructor(map: District) {
    const cells = [...map.cells.values()]
    const xs = cells.map((p) => p.x),
      zs = cells.map((p) => p.z)
    const s = map.side
    this.west = Math.min(...xs) - s
    this.north = Math.min(...zs) - s
    this.paper.width = this.streets.width = Math.ceil((Math.max(...xs) + s - this.west) * resolution)
    this.paper.height = this.streets.height = Math.ceil((Math.max(...zs) + s - this.north) * resolution)
    const g = this.streets.getContext('2d')!
    for (const ctx of [g, this.ink]) {
      ctx.scale(resolution, resolution)
      ctx.translate(-this.west, -this.north)
    }
    g.fillStyle = '#536462'
    for (const p of cells) g.fillRect(p.x - s / 2, p.z - s / 2, s + 0.12, s + 0.12)
    g.fillStyle = '#b4c3c1'
    for (const b of map.blocks) g.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
  }

  reveal(r: Run) {
    const { scans } = r.exploration.survey
    const g = this.ink
    while (this.scanned < scans.length) {
      const p = scans[this.scanned++]
      g.save()
      g.beginPath()
      for (let i = 0; i < 128; i++) {
        const dx = Math.sin((i * tau) / 128),
          dz = Math.cos((i * tau) / 128)
        const d = r.map.range(p, dx, dz, 18, 0, undefined, 'sight') + 0.45
        const x = p.x + dx * d,
          z = p.z + dz * d
        this.left = Math.min(this.left, x)
        this.right = Math.max(this.right, x)
        this.top = Math.min(this.top, z)
        this.bottom = Math.max(this.bottom, z)
        g.lineTo(x, z)
      }
      g.clip()
      const fade = g.createRadialGradient(p.x, p.z, 13, p.x, p.z, 18.5)
      fade.addColorStop(0, '#fff')
      fade.addColorStop(1, '#fff0')
      g.fillStyle = fade
      g.fillRect(p.x - 19, p.z - 19, 38, 38)
      g.globalCompositeOperation = 'source-in'
      g.resetTransform()
      g.drawImage(this.streets, 0, 0)
      g.restore()
    }
  }

  draw(r: Run, canvas: HTMLCanvasElement, large: boolean) {
    const g = canvas.getContext('2d')!,
      { width: w, height: h } = canvas
    const {
      map,
      player: p,
      exploration: { survey },
    } = r
    const atlas = this.paper
    // Fit the surveyed bounds. Whole-district bounds would hint at the
    // position of unexplored streets and make the early map needlessly tiny.
    const scale = large
      ? Math.min(10, (w - 52) / (this.right - this.left), (h - 160) / (this.bottom - this.top))
      : w / 46
    const centreX = large ? (this.left + this.right) / 2 : p.x
    const centreZ = large ? (this.top + this.bottom) / 2 : p.z - 7
    const left = w / 2 + (this.west - centreX) * scale
    const top = h / 2 + (this.north - centreZ) * scale
    const x = (q: Point) => left + (q.x - this.west) * scale
    const y = (q: Point) => top + (q.z - this.north) * scale
    g.clearRect(0, 0, w, h)
    g.drawImage(atlas, left, top, (atlas.width * scale) / resolution, (atlas.height * scale) / resolution)
    if (!large) {
      const grid = map.side * scale
      g.fillStyle = '#b1c9c519'
      for (let i = left % grid; i < w; i += grid) g.fillRect(i, 0, 1.5, h)
      for (let i = top % grid; i < h; i += grid) g.fillRect(0, i, w, 1.5)
    }
    g.strokeStyle = '#9ce3ceaa'
    g.lineWidth = large ? 2.2 : 4
    g.lineCap = 'round'
    g.beginPath()
    const path = survey.scans
    for (let i = 0; i < path.length; i++) {
      const q = path[i]
      if (i && dist(path[i - 1], q) < 2.5) g.lineTo(x(q), y(q))
      else g.moveTo(x(q), y(q))
    }
    g.stroke()
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const compact = large && canvas.clientWidth < 210
    if (large) {
      g.fillStyle = '#e7f0ed'
      g.font = '700 29px "Barlow Condensed", sans-serif'
      g.fillText(r.spec.name.toLocaleUpperCase('tr-TR'), 180, 30, 324)
      g.font = '600 ' + (compact ? 29 : 22) + 'px "Barlow Condensed", sans-serif'
      g.fillStyle = '#8aeac4'
      g.fillText('+ İkmal', 70, 588)
      g.fillStyle = '#ffc06a'
      g.fillText('◆ Görev', 180, 588)
      g.fillStyle = '#dae3de'
      g.fillText('✓ Bitti', 292, 588)
    }
    const mark = (q: Point, label: string, color: string) => {
      if (!survey.has(q)) return
      const active = q === r.mapGoal
      const size = large ? (compact ? 13 : 10) : active ? 22 : 17
      const u = active && !large ? clamp(x(q), 32, w - 32) : x(q)
      const v = active && !large ? clamp(y(q), 55, h - 32) : y(q)
      g.save()
      g.translate(u, v)
      g.rotate(Math.PI / 4)
      g.fillStyle = color
      g.fillRect(-size, -size, 2 * size, 2 * size)
      g.strokeStyle = '#0e1419'
      g.lineWidth = large ? 2 : 3
      g.strokeRect(-size, -size, 2 * size, 2 * size)
      g.rotate(-Math.PI / 4)
      g.fillStyle = '#0e181a'
      g.font = 'bold ' + Math.round(size * 1.65) + 'px sans-serif'
      g.fillText(label, 0, 1)
      g.restore()
    }
    for (const q of map.caches) mark(q, '+', '#8aeac4')
    map.stops.forEach((q, i) =>
      mark(q, i < r.stage ? '✓' : i ? 'B' : 'A', i < r.stage ? '#bac9c7' : '#ffbc68')
    )
    if (r.mapGoal === map.arena) mark(map.arena, '!', '#ffbc68')
    if (r.open) mark(map.exit, '↑', '#8aeac4')
    g.save()
    g.translate(x(p), y(p))
    g.rotate(-r.yaw)
    if (large) g.scale(0.72, 0.72)
    g.fillStyle = '#95f9e553'
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(-49, -84)
    g.lineTo(49, -84)
    g.fill()
    g.fillStyle = '#fff'
    g.strokeStyle = '#071419'
    g.lineWidth = 3.5
    g.beginPath()
    g.moveTo(0, -22)
    g.lineTo(18, 17)
    g.lineTo(0, 8)
    g.lineTo(-18, 17)
    g.closePath()
    g.fill()
    g.stroke()
    g.restore()
  }
}

function compass(yaw: number) {
  const canvas = document.querySelector<HTMLCanvasElement>('#direction')!
  const g = canvas.getContext('2d')!
  const bearing = (-yaw * 360) / tau
  g.clearRect(0, 0, 900, 56)
  g.font = '500 26px "IBM Plex Mono", monospace'
  g.textAlign = 'center'
  g.shadowBlur = 6
  g.shadowColor = 'black'
  for (let i = Math.ceil((bearing - 65) / 5) * 5; i < bearing + 65; i += 5) {
    const deg = ((i % 360) + 360) % 360,
      x = 450 + (i - bearing) * 7
    g.fillStyle = deg % 90 ? '#f4f5ec' : '#ffc47c'
    if (deg % 30 === 0) g.fillText(['K', 'D', 'G', 'B'][deg / 90] ?? String(deg), x, 31)
    else g.fillRect(x, 14, 2, deg % 15 ? 7 : 13)
  }
  g.fillStyle = '#ffbf72'
  g.fillRect(448, 41, 4, 11)
}

export function drawRoute(r: Run) {
  let chart = charts.get(r.exploration.survey)
  if (!chart) {
    chart = new Chart(r.map)
    charts.set(r.exploration.survey, chart)
  }
  const full = document.querySelector<HTMLCanvasElement>('#routeMap')!
  const now = performance.now()
  if (full.hidden !== r.showMap && now < chart.nextFrame) return
  full.hidden = !r.showMap
  chart.nextFrame = now + 1000 / 30
  chart.reveal(r)
  const radar = document.querySelector<HTMLCanvasElement>('#radar')!
  chart.draw(r, r.showMap ? full : radar, r.showMap)
  if (!r.fighting && !document.body.classList.contains('mobile')) compass(r.yaw)
}
