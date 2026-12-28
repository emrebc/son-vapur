import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  BatteryCharging,
  Bolt,
  Cable,
  CircleGauge,
  ClipboardList,
  Cross,
  KeyRound,
  Radio,
  ToggleRight,
  createElement,
} from 'lucide'
import type { Run } from './game'
import { rates } from './economy'
import { dist, type Point } from './map'
import './loot.css'

const items = {
  kit: ['İlk yardım', Cross],
  fuse: ['Sigorta', Bolt],
  power: ['Güç paneli', Cable],
  cell: ['Akü', BatteryCharging],
  radio: ['Telsiz', Radio],
  lever: ['Şalter', ToggleRight],
  key: ['Anahtar', KeyRound],
  paper: ['Sevk kaydı', ClipboardList],
  valve: ['Vana', CircleGauge],
  remote: ['Kumanda', Radio],
} as const
type Kind = keyof typeof items
const stops: [Kind, Kind][] = [
  ['fuse', 'power'],
  ['cell', 'radio'],
  ['radio', 'lever'],
  ['key', 'paper'],
  ['power', 'radio'],
  ['lever', 'key'],
  ['valve', 'valve'],
  ['remote', 'lever'],
  ['power', 'radio'],
  ['lever', 'power'],
]

// Combine the painted parts into one mesh per interactable. Only the active
// assignment and remaining aid bags are drawn. Each sits on its own soft shadow.
function prop(kind: Kind) {
  const parts: T.BufferGeometry[] = []
  const ink = 0x19252a,
    black = 0x0d1317,
    brass = 0xffbd57,
    steel = 0x8a9b9e,
    ivory = 0xe5e2cc,
    mint = 0x83ffe2
  function piece(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    if (g.index) g = g.toNonIndexed()
    g.rotateX(rx)
    g.rotateZ(rz)
    g.rotateY(ry)
    g.translate(x, y, z)
    const rgb = new Float32Array(g.attributes.position.count * 3),
      c = new T.Color(color)
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(g)
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.005,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    piece(r > 0 ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz)
  }
  function bar(c: number, x: number, y: number, z: number, r: number, h: number, rx = 0, rz = 0) {
    piece(new T.CylinderGeometry(r, r, h, 16), c, x, y, z, rx, 0, rz)
  }
  function wire(c: number, r: number, ...path: number[][]) {
    piece(
      new T.TubeGeometry(new T.CatmullRomCurve3(path.map((v) => new T.Vector3(...v))), 18, r, 6, false),
      c,
      0,
      0,
      0
    )
  }
  const half = Math.PI / 2
  const sides = [-1, 1]
  if (kind === 'kit') {
    // Soft shell, compression straps, separate first-aid pouches and grab loops.
    box(0xbf4129, 0, 0.162, 0, 0.575, 0.3, 0.33, 0.074)
    box(0x343a35, 0, 0.056, 0, 0.586, 0.096, 0.348, 0.044)
    box(0xeb6940, 0, 0.267, 0, 0.555, 0.115, 0.328, 0.048)
    for (const s of sides) {
      box(0x923324, s * 0.286, 0.156, 0, 0.094, 0.226, 0.282, 0.042)
      box(ink, s * 0.304, 0.225, 0, 0.047, 0.034, 0.268, 0.012)
      box(0xb13921, 0, 0.153, s * 0.17, 0.382, 0.183, 0.086, 0.035)
      box(0x251c18, 0, 0.207, s * 0.211, 0.326, 0.012, 0.006, 0.002)
      box(0xeae7c6, 0, 0.15, s * 0.214, 0.129, 0.033, 0.005, 0.001)
      box(0xeae7c6, 0, 0.15, s * 0.214, 0.034, 0.104, 0.006, 0.001)
      box(ink, s * 0.194, 0.185, 0, 0.053, 0.303, 0.372, 0.021)
      box(0x91a29a, s * 0.194, 0.27, 0, 0.056, 0.126, 0.376, 0.018)
      box(ink, s * 0.194, 0.269, 0, 0.04, 0.132, 0.381, 0.017)
      for (const t of sides) {
        box(black, s * 0.195, 0.145, t * 0.19, 0.072, 0.059, 0.021, 0.006)
        box(steel, s * 0.195, 0.15, t * 0.202, 0.045, 0.006, 0.006, 0.001)
        box(0xeed29a, s * 0.264, 0.145, t * 0.16, 0.035, 0.097, 0.012, 0.003)
      }
      wire(
        ink,
        0.014,
        [-0.157, 0.307, s * 0.068],
        [-0.108, 0.381, s * 0.061],
        [0.087, 0.383, s * 0.051],
        [0.157, 0.307, s * 0.068]
      )
    }
    bar(black, 0, 0.381, 0, 0.026, 0.181, 0, half)
  } else {
    const tray = ['key', 'fuse', 'paper'].includes(kind)
    const valve = kind === 'valve',
      cell = kind === 'cell'
    const w = cell ? 0.44 : 0.55,
      h = tray ? 0.096 : cell ? 0.292 : valve ? 0.15 : 0.24
    box(black, 0, 0.029, 0, w + 0.024, 0.049, 0.412, 0.019)
    box(cell ? 0x32595e : 0x414a42, 0, h / 2 + 0.02, 0, w, h, 0.386, 0.021)
    box(ink, 0, h + 0.018, 0, w + 0.012, 0.042, 0.391, 0.012)
    for (const s of sides) {
      box(0x292e2a, s * (w / 2 - 0.042), h / 2, 0, 0.056, h + 0.066, 0.411, 0.009)
      box(brass, s * (w / 2 - 0.049), h * 0.57, 0.213, 0.053, 0.04, 0.012, 0.003)
      box(steel, s * (w / 2 - 0.053), h + 0.05, 0.127, 0.043, 0.014, 0.038)
    }
    const y = h + 0.054
    if (tray) {
      box(0x9c733f, 0, y - 0.009, -0.018, 0.393, 0.018, 0.304, 0.008, 0, -0.09)
      box(ivory, 0, y, -0.01, 0.342, 0.007, 0.248, 0.003, 0, -0.09)
      for (let j = 0; j < 9; j++)
        box(
          0x53605f,
          -0.035,
          y + 0.006,
          -0.095 + j * 0.021,
          0.207 + (j % 3) * 0.021,
          0.002,
          0.004,
          0,
          0,
          -0.09
        )
      if (kind === 'paper') {
        box(0xc04d2c, 0.108, y + 0.013, 0.078, 0.076, 0.012, 0.044, 0.001, 0, 0.15)
        box(steel, 0, y + 0.011, -0.128, 0.12, 0.02, 0.037)
      } else if (kind === 'key') {
        piece(new T.TorusGeometry(0.047, 0.01, 8, 28), brass, -0.076, y + 0.02, 0, half)
        box(brass, 0.051, y + 0.02, 0, 0.194, 0.017, 0.022)
        for (const x of [0.076, 0.115, 0.139]) box(brass, x, y + 0.02, 0.024, 0.017, 0.017, 0.045)
        box(0xd33115, -0.1, y + 0.039, 0.061, 0.093, 0.012, 0.142, 0.006, 0, -0.34)
      } else {
        for (const s of sides) bar(brass, 0.102 * s, y + 0.048, 0, 0.044, 0.06, 0, half)
        bar(0xd6e3cc, 0, y + 0.048, 0, 0.037, 0.154, 0, half)
        bar(0xdc3526, 0.01, y + 0.048, 0, 0.038, 0.032, 0, half)
      }
    } else if (valve) {
      bar(steel, 0, y + 0.059, 0, 0.052, 0.127)
      piece(new T.TorusGeometry(0.184, 0.02, 9, 36), 0xb82916, 0, y + 0.125, 0, half)
      for (let j = 0; j < 3; j++)
        box(0xdc4223, 0, y + 0.12, 0, 0.358, 0.023, 0.026, 0.009, 0, (Math.PI * j) / 3)
      bar(brass, 0, y + 0.124, 0, 0.034, 0.05)
    } else if (cell) {
      for (const s of sides) bar(s < 0 ? 0xe14318 : steel, 0.14 * s, y + 0.012, 0, 0.04, 0.052)
      wire(ink, 0.016, [-0.092, y, 0], [-0.075, y + 0.085, 0], [0.065, y + 0.085, 0], [0.092, y, 0])
      box(ivory, 0, 0.169, 0.196, 0.247, 0.115, 0.009)
      for (let i = -1; i < 2; i++) box(0xe45221, i * 0.062, 0.176, 0.204, 0.033, 0.058, 0.008)
    } else {
      box(0x0f201d, -0.07, y, -0.022, 0.211, 0.028, 0.211)
      box(mint, -0.068, y + 0.017, -0.05, 0.171, 0.014, 0.062)
      for (let j = 0; j < 5; j++)
        box(0x51605d, -0.137 + j * 0.035, y + 0.019, 0.037, 0.018, 0.01, 0.035, 0.002)
      if (kind === 'radio' || kind === 'remote') {
        bar(ink, -0.202, y + 0.197, -0.158, 0.01, 0.421)
        for (let j = -1; j < 2; j++) bar(j === 0 ? brass : steel, 0.112, y + 0.014, j * 0.088, 0.03, 0.046)
        wire(
          black,
          0.013,
          [0.16, y, 0.132],
          [0.257, y + 0.05, 0.161],
          [0.304, 0.153, 0.116],
          [0.231, 0.223, 0.048]
        )
      } else {
        for (const s of sides) box(steel, 0.118 + s * 0.043, y + 0.048, 0, 0.018, 0.163, 0.022, 0.006, 0.44)
        bar(brass, 0.118, y + 0.124, 0.037, 0.027, 0.154, 0, half)
        for (let j = 0; j < 5; j++)
          box(brass, -0.096 + j * 0.047, 0.145, 0.198, 0.025, 0.067, 0.008, 0, 0, 0, -0.33)
      }
    }
  }
  const geometry = mergeGeometries(parts)
  const obj = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: kind === 'kit' ? 0.79 : 0.5,
      metalness: kind === 'kit' ? 0.04 : 0.24,
      emissive: kind === 'kit' ? 0x270a05 : 0x140e04,
    })
  )
  obj.castShadow = obj.receiveShadow = true
  obj.name = items[kind][0]
  // Project the static triangles once, from below, as in a single-frame
  // contact-shadow pass. The raised parts cast a softer, lighter silhouette.
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const base = document.createElement('canvas')
  base.width = canvas.width
  base.height = canvas.height
  const mask = base.getContext('2d')!
  const vertex = geometry.getAttribute('position')
  for (const [limit, blur, alpha] of [
    [0.41, 7, 0.44],
    [0.09, 2.6, 0.71],
  ]) {
    mask.clearRect(0, 0, 128, 96)
    for (let n = 0; n < vertex.count; n += 3) {
      if (Math.min(vertex.getY(n), vertex.getY(n + 1), vertex.getY(n + 2)) > limit) continue
      mask.beginPath()
      for (let j = n; j < n + 3; j++)
        mask.lineTo(64 + (vertex.getX(j) * 128) / 1.17, 48 + (vertex.getZ(j) * 96) / 0.85)
      mask.fill()
    }
    ctx.globalAlpha = alpha
    ctx.filter = 'blur(' + blur + 'px)'
    ctx.drawImage(base, 0, 0)
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.17, 0.85),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false })
  )
  shadow.rotation.x = -half
  shadow.position.y = 0.009
  obj.add(shadow)
  return obj
}

export class Finds {
  private layer = document.createElement('aside')
  private point = new T.Vector3()
  private pins: {
    point: Point
    stage: number
    mesh: T.Mesh
    el: HTMLElement
    text: HTMLElement
    fill: SVGCircleElement
  }[] = []
  constructor(scene: T.Scene, r: Run) {
    this.layer.className = 'finds'
    document.getElementById('hud')!.appendChild(this.layer)
    const bag = prop('kit')
    const add = (point: Point, kind: Kind, stage: number) => {
      const mesh = kind === 'kit' ? bag.clone() : prop(kind)
      mesh.position.set(point.x, 0.017, point.z)
      if (stage >= 0) {
        const e = r.map.route[r.spec.stops[stage] - 1]
        mesh.rotation.y = Math.atan2(e.x - point.x, e.z - point.z)
      } else mesh.rotation.y = 0.36 + Math.sin(point.z * 0.42) * 0.7
      scene.add(mesh)
      const el = document.createElement('div')
      el.className = 'find' + (stage < 0 ? ' medical' : '')
      const [name, icon] = items[kind]
      el.innerHTML =
        '<i>' +
        createElement(icon, { 'stroke-width': 2.2 }).outerHTML +
        '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" pathLength="100"/></svg></i><span><small></small><b>' +
        name +
        '</b></span>'
      el.hidden = true
      this.layer.appendChild(el)
      this.pins.push({
        point,
        stage,
        mesh,
        el,
        text: el.querySelector('small')!,
        fill: el.querySelector('circle[pathLength]')!,
      })
    }
    r.map.stops.forEach((p, i) => add(p, stops[r.index][i], i))
    r.map.caches.forEach((p) => add(p, 'kit', -1))
  }
  update(r: Run, c: T.PerspectiveCamera) {
    c.updateMatrixWorld()
    // Project using the same view as the world labels, including zoom and pitch.
    r.observe((q) => {
      const point = this.point.set(q.x, 0.58, q.z).project(c)
      return point.z >= 0 && point.z <= 1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1
    })
    for (const { point: p, mesh, el, stage, text, fill } of this.pins) {
      const kit = stage < 0
      mesh.visible = kit ? r.map.caches.includes(p) : r.stage === stage
      const d = dist(r.player, p)
      const inside = !kit && d <= 2.18
      if (
        !mesh.visible ||
        d > (kit ? 11 : 16) ||
        (!inside && (!r.exploration.survey.has(p) || !r.map.clear(r.player, p)))
      ) {
        el.hidden = true
        continue
      }
      this.point.set(p.x, 0.58, p.z).project(c)
      let x = ((1 + this.point.x) * innerWidth) / 2,
        y = ((1 - this.point.y) * innerHeight) / 2
      if (
        inside &&
        (d < 1.3 || this.point.z > 1 || y > innerHeight * 0.72 || x < 85 || x > innerWidth - 85)
      ) {
        x = innerWidth / 2
        y = innerHeight * 0.5 + Math.min(104, innerHeight * 0.21)
      } else if (
        this.point.z > 1 ||
        this.point.z < 0 ||
        y < 68 ||
        y > innerHeight - 40 ||
        x < 27 ||
        x > innerWidth - 27
      ) {
        el.hidden = true
        continue
      }
      if (Math.abs(x - innerWidth / 2) < 62 && Math.abs(y - innerHeight / 2) < 57) y = innerHeight / 2 - 56
      el.hidden = false
      el.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)'
      el.classList.toggle('detail', d < 6.1 && r.aim < 0.45 && x > 95 && x < innerWidth - 95)
      el.classList.toggle('far', d > 10 || r.aim > 0.45)
      el.classList.toggle('right', x > innerWidth * 0.72)
      const paid = r.profile.paid[r.spec.key + '/kit' + p.x + ',' + p.z] ?? 0
      const heal = Math.min(40, 100 - r.hp)
      const line = kit
        ? [
            heal ? '+' + heal + ' CAN' : 'CAN TAM',
            ...(paid < rates.kit ? ['+' + (rates.kit - paid) + ' P'] : []),
          ].join(' · ')
        : inside
          ? 'BEKLE  ' + Math.ceil(Math.max(0, r.hold - r.transfer)) + ' sn'
          : (stage ? 'B' : 'A') + '  ·  ' + Math.round(d) + ' m'
      if (text.textContent !== line) text.textContent = line
      fill.style.strokeDasharray = (!kit ? (100 * r.transfer) / r.hold : 0) + ' 100'
    }
  }
  dispose() {
    this.layer.remove()
  }
}
