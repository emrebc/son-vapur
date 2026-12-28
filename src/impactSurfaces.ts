import * as T from 'three'
import type { Impact, SurfaceProbe } from './impact'
import type { District } from './map'

// Keep the original placements even when mobile frustum culling repacks the
// visible instances. The folded cloth is double-sided, including its ragged hem.
export function flagProtection(scene: T.Scene, map: District): District['flagProbe'] {
  const flags: { vertices: T.Vector3[]; bounds: T.Box3; indices: T.TypedArray }[] = []
  const padding = 0.05
  const matrix = new T.Matrix4()
  for (const mesh of scene.children) {
    if (!(mesh instanceof T.InstancedMesh) || !mesh.geometry.userData.turkishFlag) continue
    const geo = mesh.geometry
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      const position = geo.attributes.position
      const vertices = Array.from({ length: position.count }, (_, j) =>
        new T.Vector3().fromBufferAttribute(position, j).applyMatrix4(matrix)
      )
      const bounds = new T.Box3().setFromPoints(vertices).expandByScalar(padding)
      flags.push({ vertices, bounds, indices: geo.index!.array })
    }
  }
  if (!flags.length) return
  const ray = new T.Ray()
  const point = new T.Vector3()
  return (origin, eye, dx, slope, dz) => {
    ray.origin.set(origin.x, eye, origin.z)
    ray.direction.set(dx, slope, dz).normalize()
    for (const { vertices, bounds, indices } of flags) {
      if (!ray.intersectsBox(bounds)) continue
      let distance = Infinity
      for (let i = 0; i < indices.length; i += 3) {
        const a = vertices[indices[i]],
          b = vertices[indices[i + 1]],
          c = vertices[indices[i + 2]]
        if (ray.intersectTriangle(a, b, c, false, point))
          distance = Math.min(distance, ray.origin.distanceTo(point))
      }
      // At a grazing angle even an interior fold can form the silhouette.
      // Test edges only on misses, including pixels straddling two triangles.
      if (!Number.isFinite(distance)) {
        for (let i = 0; i < indices.length; i++) {
          const a = vertices[indices[i]],
            b = vertices[indices[i % 3 === 2 ? i - 2 : i + 1]]
          if (ray.distanceSqToPoint(a) > 2 * (a.distanceToSquared(b) + padding * padding)) continue
          const gap = ray.distanceSqToSegment(a, b, point)
          const d = ray.origin.distanceTo(point)
          if (gap <= Math.min(padding, d * 0.003) ** 2) distance = Math.min(distance, d)
        }
      }
      if (!Number.isFinite(distance)) continue
      const range = distance / Math.hypot(1, slope)
      if (map.range(origin, dx, dz, range, 0, undefined, { eye, slope }) >= range) return true
    }
    return false
  }
}

// Index substantial faces in the static batches. Only cars need triangle
// intersections, limited to their main panels with a bounds check first.
export function impactSurfaces(scene: T.Scene): SurfaceProbe {
  const panels: T.InstancedMesh[] = []
  const faces: { matrix: T.Matrix4; radius: number; kind: Impact['kind'] }[] = []
  const transform = new T.Matrix4()
  const scale = new T.Vector3()
  for (const mesh of scene.children) {
    if (!(mesh instanceof T.InstancedMesh)) continue
    if (mesh.geometry.userData.vehicleSurface) {
      mesh.geometry.computeBoundingBox()
      panels.push(mesh)
      continue
    }
    if (!(mesh.geometry instanceof T.BoxGeometry)) continue
    const name = mesh.material.name as string
    if (!name) continue
    const kind = name.startsWith('glass')
      ? 'glass'
      : name.startsWith('planks')
        ? 'wood'
        : /^(iron|rust|shutter)|rusty_metal/.test(name)
          ? 'metal'
          : 'stone'
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, transform)
      const { x, y, z } = scale.setFromMatrixScale(transform)
      if (Math.max(x * y, y * z, x * z) < 0.095 || Math.min(x, y, z) < 0.002) continue
      faces.push({ matrix: transform.clone(), radius: scale.length() / 2, kind })
    }
  }
  const box = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5))
  const ray = new T.Ray(),
    local = new T.Ray(),
    p = new T.Vector3(),
    n = new T.Vector3()
  const sphere = new T.Sphere()
  const caster = new T.Raycaster()
  const contacts: T.Intersection<T.InstancedMesh>[] = []
  return (origin, eye, dx, dy, dz, limit, weapon) => {
    ray.origin.set(origin.x, eye, origin.z)
    ray.direction.set(dx, dy, dz).normalize()
    let hit: Impact | undefined
    for (const { matrix, radius, kind } of faces) {
      sphere.center.setFromMatrixPosition(matrix)
      sphere.radius = radius
      if (!ray.intersectsSphere(sphere)) continue
      local.copy(ray).applyMatrix4(transform.copy(matrix).invert())
      if (!local.intersectBox(box, p)) continue
      // The local coordinate nearest ±0.5 identifies the struck face.
      const x = Math.abs(p.x),
        y = Math.abs(p.y),
        z = Math.abs(p.z)
      if (x >= y && x >= z) n.set(Math.sign(p.x), 0, 0)
      else if (y >= z) n.set(0, Math.sign(p.y), 0)
      else n.set(0, 0, Math.sign(p.z))
      p.applyMatrix4(matrix)
      const d = (p.x - origin.x) * dx + (p.z - origin.z) * dz
      if (d < 0.042 || d > limit) continue
      scale.setFromMatrixScale(matrix)
      const clearance = Math.min(
        n.x ? Infinity : (0.5 - x) * scale.x,
        n.y ? Infinity : (0.5 - y) * scale.y,
        n.z ? Infinity : (0.5 - z) * scale.z
      )
      n.transformDirection(matrix)
      if (n.dot(ray.direction) > 0) n.negate()
      limit = d
      hit = { x: p.x, y: p.y, z: p.z, nx: n.x, ny: n.y, nz: n.z, kind, clearance, lethal: false, weapon }
    }
    if (panels.length) {
      caster.ray.copy(ray)
      caster.near = 0.042
      caster.far = limit * Math.hypot(1, dy)
      contacts.length = 0
      const first = caster.intersectObjects(panels, false, contacts)[0]
      if (first?.face && first.instanceId !== undefined) {
        const { object, point, face, instanceId } = first
        object.getMatrixAt(instanceId, transform)
        n.copy(face.normal).transformDirection(transform)
        if (n.dot(ray.direction) > 0) n.negate()
        const kind = object.geometry.userData.vehicleSurface
        return { x: point.x, y: point.y, z: point.z, nx: n.x, ny: n.y, nz: n.z, kind, lethal: false, weapon }
      }
    }
    return hit
  }
}
