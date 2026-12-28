import * as T from 'three'
import type { Impact } from './impact'
import { createSeededRandom } from './random'

// A ragged exposed rim around the puncture, with fine chips and a soot halo.
// The texture, material and instance buffer belong to the level's disposeGroup.
function chipMap() {
  const random = createSeededRandom(98)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d')!
  const halo = c.createRadialGradient(48, 48, 9, 48, 48, 47)
  halo.addColorStop(0, 'rgba(9,6,4,.96)')
  halo.addColorStop(0.5, 'rgba(25,17,12,.48)')
  halo.addColorStop(1, 'rgba(36,22,16,0)')
  c.fillStyle = halo
  c.fillRect(0, 0, 96, 96)
  c.translate(48, 48)
  for (const [size, color] of [
    [20, '#322c26'],
    [16, '#c5bcae'],
    [11, '#0d0907'],
  ] as const) {
    c.beginPath()
    for (let i = 0; i < 25; i++) {
      const a = (i * Math.PI * 2) / 25
      const r = size * (0.76 + random() ** 2 * 0.48)
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

const axis = new T.Vector3(0, 0, 1)
const capacity = 48
export class ImpactMarks {
  private readonly marks = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      map: chipMap(),
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    capacity
  )
  private readonly stamp = new T.Object3D()
  private readonly normal = new T.Vector3()
  private readonly tint = new T.Color()
  private next = 0
  constructor(scene: T.Scene) {
    this.marks.name = 'Impact marks'
    this.marks.count = 0
    this.marks.visible = false
    this.marks.frustumCulled = false
    scene.add(this.marks)
  }
  add(p: Impact) {
    // Only static, measured faces can carry a decal. A navigation box may enclose air.
    if (!p.clearance || p.clearance < 0.022 || p.kind === 'flesh' || p.kind === 'head') return
    const size = Math.min(p.clearance * 2, p.weapon === 0 ? 0.098 : 0.124)
    this.normal.set(p.nx, p.ny, p.nz)
    const stamp = this.stamp
    stamp.quaternion.setFromUnitVectors(axis, this.normal)
    stamp.rotateZ(this.next * 2.4)
    stamp.position.set(p.x, p.y, p.z).addScaledVector(this.normal, 0.001)
    stamp.scale.setScalar(size)
    stamp.updateMatrix()
    const m = this.marks
    m.setMatrixAt(this.next, stamp.matrix)
    m.setColorAt(
      this.next,
      this.tint.set(p.kind === 'wood' ? 0xe5ac71 : p.kind === 'glass' ? 0xabe7ff : 0xe6e6e6)
    )
    m.count = Math.min(capacity, m.count + 1)
    m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true
    m.visible = true
    this.next = (this.next + 1) % capacity
  }
}
