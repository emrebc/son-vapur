import { expect, test } from '@playwright/test'
import type { BufferGeometry, MeshStandardMaterial } from 'three'
import { chapters } from '../src/campaign'
import { District, type Point } from '../src/map'
import type { Kit } from '../src/props'
import { weathering } from '../src/weathering'

function capture(map: District, quality: number) {
  const parts: { origin: Point; geometry: BufferGeometry; material: MeshStandardMaterial }[] = []
  let origin: Point
  const kit = {
    quality,
    rng() {
      throw Error('Weathering used the shared scenery random stream')
    },
    at(point: Point) {
      origin = point
    },
    part(geometry: BufferGeometry, material: MeshStandardMaterial) {
      parts.push({ origin, geometry, material })
    },
  }
  weathering(kit as unknown as Kit, map)
  return parts
}

test('Weathering has one nearby batch per band and leaves navigation unchanged', () => {
  for (const chapter of chapters.keys()) {
    const map = new District(chapter)
    const before = JSON.stringify([map.blocks, map.route, map.walls, map.props, ...map.cells])
    for (const tier of [0, 1, 2]) {
      const parts = capture(map, tier)
      expect(parts.length).toBeGreaterThan(0)
      expect(new Set(parts.map((p) => p.material)).size).toBe(1)
      expect(new Set(parts.map((p) => p.origin.z)).size).toBe(parts.length)
      for (const { geometry, material } of parts) {
        const { position, normal, color, uv } = geometry.attributes
        expect(geometry.userData.detail).toBe(true)
        expect(geometry.userData.vehicleSurface).toBeUndefined()
        expect(material.transparent).toBe(false)
        expect(position.count / 3).toBeLessThanOrEqual([350, 600, 920][tier])
        expect([normal.count, color.count, uv.count]).toEqual(Array(3).fill(position.count))
        expect(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite)).toBe(true)
      }
    }
    expect(JSON.stringify([map.blocks, map.route, map.walls, map.props, ...map.cells])).toBe(before)
  }
})

test('Broken train glazing stays on the door and the shards clear the raised warning strip', () => {
  const map = new District(chapters.findIndex((c) => c.key === 'metro'))
  const wall = map.walls.find((w) => w.dir === 1 && w.x === map.side / 2 && w.z === -map.side)!
  map.walls = [wall]
  const points = () => capture(map, 2)[0].geometry.attributes.position
  const pos = points()
  expect(pos.array).toEqual(points().array)
  let pane = 0,
    floor = 0
  for (let i = 0; i < pos.count; i++) {
    const depth = wall.x - pos.getX(i)
    if (pos.getY(i) > 1) {
      expect(depth).toBeCloseTo(0.189, 4)
      expect(Math.abs(Math.abs(pos.getZ(i) - wall.z) - 0.415)).toBeLessThan(0.305)
      pane++
    } else {
      expect(depth).toBeGreaterThan(0.88)
      floor++
    }
  }
  expect(pane).toBeGreaterThan(0)
  expect(floor).toBeGreaterThan(0)
})
