import { wallMesh } from './wallMesh'
import { bedding } from './linen'
import { plate } from './signage'
import { surface } from './surfaces'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createSeededRandom } from './random'
import type { Point } from './map'

const PI = Math.PI
const white = 0xffffff
type Bucket = {
  interior: boolean
  geo: T.BufferGeometry
  mat: T.Material
  matrices: T.Matrix4[]
  colors: T.Color[]
}
export type Lamp = { p: T.Vector3; color: number; power: number; range: number; flicker: boolean }
function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
function texture(ctx: CanvasRenderingContext2D) {
  const t = new T.CanvasTexture(ctx.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function halo() {
  const c = canvas(128, 128),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [i, a] of [
    [0, 1],
    [0.13, 0.53],
    [0.4, 0.19],
    [0.65, 0.067],
    [1, 0],
  ])
    g.addColorStop(i, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return texture(c)
}
// The lamp halo is peaked at its centre. Grounding decals instead retain a
// small solid umbra below the footprint before feathering out over the floor.
function contactTexture() {
  const c = canvas(96, 96),
    g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [r, a] of [
    [0, 0.96],
    [0.23, 0.87],
    [0.41, 0.64],
    [0.6, 0.29],
    [0.82, 0.06],
    [1, 0],
  ]) {
    g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  }
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
  return texture(c)
}
// A local coordinate system with +Z pointing into the street. Repeated pieces
// share a GPU buffer and material even across different architectural modules.
// Split chunks along a different fault per template. Equal vertices of the
// non-indexed hull move together so seams stay closed. Retain a little of
// the face normal at each edge for a chipped, rounded stone silhouette.
function aggregate(seed: number, mobile: boolean) {
  const g = new T.IcosahedronGeometry(0.5, mobile ? 1 : 3)
  g.userData.detail = true
  const vertex = g.attributes.position
  const rng = createSeededRandom(seed)
  const points = new Map<string, number[]>()
  for (let i = 0; i < vertex.count; i++) {
    const key = [vertex.getX(i), vertex.getY(i), vertex.getZ(i)].map((v) => Math.round(v * 1e4)).join()
    if (!points.has(key)) points.set(key, [])
    points.get(key)!.push(i)
  }
  const tilt = rng() * 0.7 - 0.35
  for (const indices of points.values()) {
    const i = indices[0],
      x = vertex.getX(i),
      y = vertex.getY(i),
      z = vertex.getZ(i)
    const facet = 0.895 + 0.17 * rng() + 0.117 * Math.sin(7 * x + (seed % 11) * z + 5 * y)
    const taper = 1 - 0.22 * y - 0.21 * Math.max(0, x + z)
    for (const j of indices)
      vertex.setXYZ(
        j,
        Math.min(0.43, x * facet * taper + 0.18 * z),
        Math.max(-0.29, Math.min(0.34 + x * tilt, y * facet)),
        z * facet + 0.15 * x
      )
  }
  g.computeVertexNormals()
  const n = g.attributes.normal,
    tmp = new T.Vector3(),
    avg = new T.Vector3()
  for (const indices of points.values()) {
    avg.set(0, 0, 0)
    for (const i of indices) avg.add(tmp.fromBufferAttribute(n, i))
    avg.normalize()
    for (const i of indices) {
      tmp.fromBufferAttribute(n, i).lerp(avg, 0.85).normalize()
      n.setXYZ(i, tmp.x, tmp.y, tmp.z)
    }
  }
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 0.32 + (seed % 21) * 0.043, uv.getY(i) * 0.18 + (seed % 17) * 0.062)
  return g
}
// Fixed scenery is batched by material across the district. In the single
// mobile pass, cull small spatial clusters without issuing extra draw calls.
// Keep full bounds for sorting and leave the vehicle raycast targets intact.
function cullClusters(mesh: T.InstancedMesh, transforms: T.Matrix4[]) {
  const geo = mesh.geometry
  const vertices = geo.index?.count ?? geo.attributes.position.count
  if (mesh.count < 8 || vertices * mesh.count < 6000 || geo.userData.vehicleSurface || !mesh.instanceColor)
    return
  if (!geo.boundingBox) geo.computeBoundingBox()
  const grid = new Map<string, { box: T.Box3; visible: boolean }>()
  const bounds = new T.Box3()
  const cells = transforms.map((m) => {
    const e = m.elements
    const key = Math.floor(e[12] / 3) + '/' + Math.floor(e[13] / 3) + '/' + Math.floor(e[14] / 3)
    let cell = grid.get(key)
    if (!cell) {
      cell = { box: new T.Box3(), visible: true }
      grid.set(key, cell)
    }
    cell.box.union(bounds.copy(geo.boundingBox!).applyMatrix4(m))
    return cell
  })
  if (grid.size < 2) return
  const clusters = Array.from(grid.values())
  const matrix = mesh.instanceMatrix,
    color = mesh.instanceColor
  const sourceMatrix = matrix.array.slice(),
    sourceColor = color.array.slice()
  matrix.setUsage(T.DynamicDrawUsage)
  color.setUsage(T.DynamicDrawUsage)
  mesh.computeBoundingSphere()
  mesh.intersectsFrustum = (frustum) => {
    let changed = false
    for (const cell of clusters) {
      const visible = frustum.intersectsBox(cell.box)
      if (visible !== cell.visible) {
        changed = true
        cell.visible = visible
      }
    }
    if (!changed) return mesh.count > 0
    // Preserve the original ordering. Copy whole runs of visible objects.
    let count = 0
    for (let i = 0; i < cells.length;) {
      if (!cells[i].visible) {
        i++
        continue
      }
      const first = i
      do i++
      while (i < cells.length && cells[i].visible)
      matrix.array.set(sourceMatrix.subarray(16 * first, 16 * i), 16 * count)
      color.array.set(sourceColor.subarray(3 * first, 3 * i), 3 * count)
      count += i - first
    }
    mesh.count = count
    if (count) {
      for (const attribute of [matrix, color]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, count * attribute.itemSize)
        attribute.needsUpdate = true
      }
    }
    return count > 0
  }
}

export class Kit {
  rng: () => number
  // Furniture inside solid cabins is hidden from the sun and water.
  // Keep it out of both auxiliary passes without fading it from the player.
  interior = false
  private buckets = new Map<string, Bucket>()
  private base = new T.Matrix4()
  private transform = new T.Object3D()
  private atlas = canvas(2048, 2048)
  private labels = new Map<string, T.PlaneGeometry>()
  private lettering = new T.MeshBasicMaterial({
    map: texture(this.atlas),
    alphaTest: 0.48,
    side: T.DoubleSide,
  })
  private cube = new T.BoxGeometry()
  private wallPanel?: T.BoxGeometry
  private jamb?: T.BoxGeometry
  wall(mat: T.Material, c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const geo =
      w < h * 0.25 && w < 1
        ? (this.jamb ??= wallMesh(this.quality, true))
        : (this.wallPanel ??= wallMesh(this.quality))
    this.part(geo, mat, c, x, y, z, w, h, d)
  }
  private plane = new T.PlaneGeometry()
  private pod = new T.SphereGeometry(0.5, 24, 12)
  private rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.11)
  readonly rod = new T.CylinderGeometry(0.5, 0.5, 1, 10)
  wheel = new T.CylinderGeometry(0.5, 0.5, 1, 32)
  private rocks: T.BufferGeometry[]
  private gravel?: T.MeshStandardMaterial
  private surfaces = new Map<string, T.MeshStandardMaterial>()
  private finish(name: string, size: number, type: Parameters<typeof surface>[2]) {
    const key = type + name
    if (!this.surfaces.has(key)) this.surfaces.set(key, surface(name, size, type, this.quality, this.manager))
    return this.surfaces.get(key)!
  }
  get flat() {
    return this.finish('rough_plaster_brick_04', 2.5, 'paint')
  }
  get metal() {
    return this.finish('metal_plate_02', 1.8, 'iron')
  }
  get aged() {
    return this.finish('rusty_metal_03', 2.43, 'paint')
  }
  get glass() {
    return this.finish('metal_plate_02', 1.3, 'glass')
  }
  get shutter() {
    return this.finish('rusty_metal_shutter', 3.22, 'shutter')
  }
  get alloy() {
    return this.finish('rusty_metal_03', 1.38, 'rust')
  }
  get wood() {
    return this.finish('weathered_planks', 2.33, 'planks')
  }
  get stone() {
    return this.finish('cracked_concrete', 2.8, 'masonry')
  }
  get coastalPlaster() {
    if (this.quality !== 2) return this.plaster
    return this.index === 1
      ? this.finish('peeling_painted_wall', 2.63, 'masonry')
      : this.finish('worn_mossy_plasterwall', 2.42, 'masonry')
  }
  get plaster() {
    return this.finish('damaged_plaster', 4.36, 'masonry')
  }
  get brick() {
    return this.finish('broken_brick_wall', 3.47, 'masonry')
  }
  light = new T.MeshBasicMaterial()
  flicker = new T.MeshBasicMaterial()
  private roadMat?: T.MeshStandardMaterial
  get road() {
    if (!this.roadMat) {
      this.roadMat =
        this.index === 2
          ? this.finish('dirty_tiles', 3.46, 'pavement')
          : this.finish('cobblestone_floor_08', 2.47, 'pavement')
      this.roadMat.roughness = this.index === 0 ? 0.44 : this.index === 2 ? 0.63 : 0.89
      this.roadMat.normalScale.setScalar(this.index === 0 ? 0.6 : 0.91)
      this.roadMat.metalness = this.index === 0 ? 0.035 : 0.023
    }
    return this.roadMat
  }
  glowMap = halo()
  shadow = new T.MeshBasicMaterial({
    map: contactTexture(),
    transparent: true,
    depthWrite: false,
    color: 0x030608,
    opacity: 0.85,
  })
  bloom = new T.MeshBasicMaterial({
    map: this.glowMap,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.45,
  })
  lamps: Lamp[] = []
  constructor(
    public scene: T.Scene,
    public index: number,
    public quality = 1,
    public manager?: T.LoadingManager
  ) {
    this.rocks = [91, 122, 141].map((seed) => aggregate(seed, quality === 0))
    this.rng = createSeededRandom(index + 43)
  }
  at(p: Point, angle = 0) {
    this.interior = false
    this.base.makeRotationY(angle).setPosition(p.x, 0, p.z)
  }
  part(
    geo: T.BufferGeometry,
    mat: T.Material,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    // Small architectural relief is culled by street segment. Structural
    // components stay in global batches, so distant buildings stay intact.
    const zone = geo.userData.detail ? Math.floor((this.base.elements[14] + 6) / 15) : 'all'
    const k = geo.id + '/' + mat.id + '/' + zone + (this.interior ? '/inside' : '')
    let b = this.buckets.get(k)
    if (!b) {
      b = { interior: this.interior, geo, mat, matrices: [], colors: [] }
      this.buckets.set(k, b)
    }
    const t = this.transform
    t.position.set(x, y, z)
    t.scale.set(w, h, d)
    t.rotation.set(rx, ry, rz, 'YXZ')
    t.updateMatrix()
    b.matrices.push(new T.Matrix4().multiplyMatrices(this.base, t.matrix))
    b.colors.push(new T.Color(color))
  }
  box(
    m: T.Material,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    this.part(this.cube, m, c, x, y, z, w, h, d, rx, ry, rz)
  }
  sheet(
    m: T.Material,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    // Ground scans sit over cobbles, sidewalk or planks. Scale short contact
    // shadows to the actual footprint rather than the radius of a light halo.
    if (m === this.shadow && rx === -PI / 2 && w < 1.15 && h > w * 1.2 && h < w * 1.31) {
      this.part(this.plane, m, c, x - 0.038, y, z + 0.052, w * 1.08, h * 0.88, 1, rx, ry, rz)
    }
    this.part(this.plane, m, c, x, y, z, w, h, 1, rx, ry, rz)
  }
  round(
    m: T.Material,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    this.part(this.rounded, m, c, x, y, z, w, h, d, rx, ry, rz)
  }
  oval(
    m: T.Material,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    this.part(this.pod, m, c, x, y, z, w, h, d, rx, ry, rz)
  }
  pipe(c: number, x: number, y: number, z: number, width: number, h: number, rx = 0, rz = 0) {
    this.part(this.rod, this.metal, c, x, y, z, width, h, width, rx, 0, rz)
  }
  rubble(x: number, y: number, z: number, size: number, shade: number, random = this.rng) {
    if (!this.gravel) {
      this.gravel = new T.MeshStandardMaterial({
        map: this.stone.map,
        normalMap: this.stone.normalMap,
        normalScale: new T.Vector2(1.18, 1.18),
        roughnessMap: this.stone.roughnessMap,
        aoMap: this.stone.aoMap,
        aoMapIntensity: 1.31,
        roughness: this.index === 3 ? 0.85 : 0.95,
        metalness: 0.012,
        envMapIntensity: 0.59,
      })
      if (this.index === 3) {
        this.gravel.onBeforeCompile = (shader) => {
          const wet = 'varying float stoneHeight;\n'
          shader.vertexShader =
            wet +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              `
            #include <project_vertex>
            vec4 rockPoint=vec4(transformed,1.);
            #ifdef USE_INSTANCING
              rockPoint=instanceMatrix*rockPoint;
            #endif
            stoneHeight=(modelMatrix*rockPoint).y+.012;
          `
            )
          shader.fragmentShader =
            wet +
            shader.fragmentShader.replace(
              '#include <roughnessmap_fragment>',
              `
            #include <roughnessmap_fragment>
            float wetRim=1.-smoothstep(.004,.038,stoneHeight+.006*sin(vMapUv.x*89.));
            diffuseColor.rgb*=mix(vec3(1.29,1.26,1.23),vec3(.29,.48,.41),wetRim);
            roughnessFactor=mix(roughnessFactor,.37,wetRim);
          `
            )
        }
      }
    }
    const geometry = this.rocks[Math.floor(size * 194) % this.rocks.length]
    const rx = random() * 0.41,
      ry = random() * 6,
      rz = random() * 0.55
    const height = size * (this.index === 3 ? 0.49 : 0.68),
      depth = size * 0.95
    // In the vault, y is a submerged centre. On dry land it is a support
    // plane. Project each point on world up after the instance's YXZ rotation.
    if (this.index !== 3) {
      const vertices = geometry.getAttribute('position')
      const upY = Math.cos(rx)
      const a = size * upY * Math.sin(rz),
        b = height * upY * Math.cos(rz),
        c = -depth * Math.sin(rx)
      let bottom = Infinity
      for (let i = 0; i < vertices.count; i++) {
        bottom = Math.min(bottom, vertices.getX(i) * a + vertices.getY(i) * b + vertices.getZ(i) * c)
      }
      if (size > 0.05) this.contact(x, y - 0.002, z, size * 1.63, size * 1.32)
      y -= bottom + 0.0018
    }
    this.part(geometry, this.gravel, shade, x, y, z, size, height, depth, rx, ry, rz)
  }
  contact(x: number, y: number, z: number, w: number, d: number, yaw = 0) {
    this.sheet(this.shadow, white, x, y + 0.004, z, w, d, -PI / 2, yaw)
  }
  lamp(x: number, y: number, z: number, color: number, power: number, range: number, flicker = false) {
    const p = new T.Vector3(x, y, z).applyMatrix4(this.base)
    this.lamps.push({ p, color, power, range, flicker })
  }
  label(
    name: string,
    bg: string,
    fg: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw = 0,
    roll = 0
  ) {
    const key = name + bg + fg
    let geo = this.labels.get(key)
    if (!geo) {
      const c = this.atlas,
        i = this.labels.size,
        cols = this.index === 2 ? 10 : this.index === 4 ? 8 : 5,
        tile = Math.floor(512 / cols),
        ax = (i % cols) * tile * 4,
        ay = Math.floor(i / cols) * tile
      if (ay + tile > 2048) throw Error('Sign atlas capacity exceeded')
      c.save()
      c.translate(ax, ay)
      c.scale(tile / 128, tile / 128)
      c.beginPath()
      c.rect(1, 1, 510, 126)
      c.clip()
      if (!plate(c, name)) {
        c.fillStyle = bg
        c.fillRect(0, 0, 512, 128)
        c.fillStyle = fg
        c.strokeStyle = fg
        c.lineWidth = 2
        c.strokeRect(6, 6, 500, 116)
        c.shadowColor = fg
        const luminous = name === 'E' || name === 'TAHLİYE'
        c.shadowBlur = luminous ? 7 : 0
        c.save()
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = 'bold 85px sans-serif'
        c.scale(450 / c.measureText(name).width, 1)
        c.fillText(name, (256 * c.measureText(name).width) / 450, 70)
        c.restore()
        if (!luminous) {
          const rng = createSeededRandom(470 + i)
          for (const x of [14, 498])
            for (const y of [14, 114]) {
              c.fillStyle = '#191c19'
              c.fillRect(x - 4, y - 4, 8, 9)
              c.fillStyle = '#aab0a3'
              c.fillRect(x - 3, y - 4, 6, 5)
            }
          for (let j = 0; j < 1820; j++) {
            c.fillStyle = j % 4 ? '#21180f57' : '#c0b2995f'
            c.fillRect(rng() * 512, rng() * 128, rng() ** 4 * 7 + 0.7, rng() * 3)
          }
          const shade = c.createLinearGradient(0, 0, 0, 128)
          shade.addColorStop(0, '#09090a68')
          shade.addColorStop(0.25, '#0c0a0b12')
          shade.addColorStop(1, '#05090954')
          c.fillStyle = shade
          c.fillRect(0, 0, 512, 128)
        }
      }
      c.restore()
      geo = new T.PlaneGeometry()
      const uv = geo.attributes.uv
      for (let j = 0; j < 4; j++)
        uv.setXY(
          j,
          (ax + 2 + uv.getX(j) * (tile * 4 - 4)) / 2048,
          1 - (ay + 2 + (1 - uv.getY(j)) * (tile - 4)) / 2048
        )
      this.labels.set(key, geo)
    }
    this.part(geo, this.lettering, white, x, y, z, w, h, 1, 0, yaw, roll)
  }
  private ornaments: T.InstancedMesh[] = []
  detailLevel(x: number, z: number, quality: number) {
    const distance = [8, 15, 29][quality]
    for (const mesh of this.ornaments) {
      const b = mesh.boundingBox!
      const dx = Math.max(0, b.min.x - x, x - b.max.x),
        dz = Math.max(0, b.min.z - z, z - b.max.z)
      mesh.visible = dx * dx + dz * dz < distance * distance
    }
  }
  bake() {
    // Keep the sign atlas to a single draw, despite each sign's unique UVs.
    const positions: number[] = [],
      uvs: number[] = [],
      indices: number[] = []
    for (const b of this.buckets.values()) {
      if (b.mat === this.lettering) {
        for (const m of b.matrices) {
          const v = new T.Vector3(),
            a = b.geo.attributes,
            n = positions.length / 3
          for (let i = 0; i < 4; i++) {
            v.fromBufferAttribute(a.position, i).applyMatrix4(m)
            positions.push(v.x, v.y, v.z)
            uvs.push(a.uv.getX(i), a.uv.getY(i))
          }
          indices.push(n, n + 2, n + 1, n + 2, n + 3, n + 1)
        }
        continue
      }
      const mesh = new T.InstancedMesh(b.geo, b.mat, b.matrices.length)
      b.matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, b.colors[i])
      })
      if (b.geo.userData.detail) {
        mesh.computeBoundingBox()
        mesh.computeBoundingSphere()
        this.ornaments.push(mesh)
      }
      if (b.interior) mesh.userData.interior = true
      mesh.receiveShadow = true
      if (b.mat === this.shadow) mesh.renderOrder = 2
      // The asynchronously filled scan slots have zero vertices at bake time.
      // Preserve their shadow pass while leaving tiny decorative relief out.
      const scan = b.geo.attributes.position.count === 0
      if (this.quality === 0 && !scan) cullClusters(mesh, b.matrices)
      const caster =
        !b.interior && (!b.geo.userData.detail || scan || b.geo.userData.solid) && b.geo !== this.plane
      mesh.castShadow =
        (this.index === 1 || this.index === 4) && !!caster && b.mat instanceof T.MeshStandardMaterial
      this.scene.add(mesh)
    }
    const signs = new T.BufferGeometry()
    signs.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    signs.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    signs.setIndex(indices)
    this.scene.add(new T.Mesh(signs, this.lettering))
    this.buckets.clear()
  }
}

export function gurney(k: Kit) {
  const c = 0xb5c6c2
  k.sheet(k.shadow, white, 0, 0.014, 0, 1.7, 3.6, -PI / 2)
  k.round(k.metal, 0x9da6a3, 0, 0.75, 0, 0.832, 0.089, 1.991)
  bedding(k)
  for (const a of [-1, 1]) {
    k.pipe(c, 0.376 * a, 0.439, 0, 0.039, 1.597, 1.21)
    k.pipe(c, 0.376 * a, 0.439, 0, 0.039, 1.597, -1.21)
    k.pipe(0x494f4a, 0.377 * a, 0.439, 0, 0.092, 0.063, 0, PI / 2)
    k.pipe(0xc7b099, 0.412 * a, 0.439, 0, 0.063, 0.016, 0, PI / 2)
    k.pipe(0x928976, 0.424 * a, 0.439, 0, 0.032, 0.013, 0, PI / 2)
    k.pipe(c, 0.392 * a, 1.041, 0.049, 0.031, 1.382, PI / 2)
    k.pipe(c, 0.392 * a, 0.916, 0.049, 0.023, 1.382, PI / 2)
    for (const b of [-1, 1]) {
      k.pipe(c, 0.392 * a, 0.886, b * 0.651 + 0.049, 0.028, 0.361)
      k.contact(a * 0.37, 0, b * 0.741, 0.347, 0.427)
      k.pipe(0x131718, a * 0.37, 0.111, b * 0.741, 0.218, 0.116, 0, PI / 2)
      k.pipe(c, a * 0.423, 0.111, b * 0.741, 0.11, 0.041, 0, PI / 2)
    }
  }
  k.pipe(c, -0.35, 1.456, -0.916, 0.026, 1.532)
  k.pipe(c, -0.35, 2.199, -0.916, 0.023, 0.42, 0, PI / 2)
  k.round(k.glass, 0xbec7af, -0.183, 1.97, -0.915, 0.124, 0.291, 0.057)
}

// A weathered produce cart, stationary in the first alley of Balat. One
// wheel pair sits on the 98 mm sidewalk, the other on the cobbles below.
export function market(k: Kit) {
  const sequence = createSeededRandom(281)
  const metal = 0x71685c,
    timber = 0xe7ba7e,
    tan = 0xcca56a
  const wood = k.wood
  const weave = canvas(256, 128)
  weave.fillStyle = '#e4d8ca'
  weave.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 3000; i++) {
    weave.fillStyle = 'rgba(47,32,21,' + sequence() * 0.15 + ')'
    weave.fillRect(sequence() * 256, sequence() * 128, sequence() * 4, sequence() * 13)
  }
  weave.fillStyle = '#42383266'
  weave.fillRect(0, 0, 256, 5)
  weave.fillRect(0, 0, 9, 128)
  for (let i = 0; i < 30; i++) {
    weave.fillStyle = '#e7d4a9'
    weave.fillRect(i * 9, 2, 5, 1)
  }
  const canvasMat = new T.MeshStandardMaterial({ map: texture(weave), roughness: 0.91, side: T.DoubleSide })
  const freckles = createSeededRandom(381)
  function skin(kind: number, weathered: boolean) {
    const c = canvas(192, 192)
    const band = c.createLinearGradient(0, 0, 0, 192)
    band.addColorStop(0, kind === 2 ? '#ecbf82' : '#f2ca9a')
    band.addColorStop(0.4, '#fdf4e2')
    band.addColorStop(1, '#e6ceae')
    c.fillStyle = band
    c.fillRect(0, 0, 192, 192)
    for (let i = 0; i < (kind === 1 ? 4600 : 1600); i++) {
      c.fillStyle = i % 3 ? '#753a1d38' : '#fff0c53e'
      const d = 0.3 + freckles() * 0.95
      c.fillRect(freckles() * 192, freckles() * 192, d, d)
    }
    if (weathered)
      for (let i = 0; i < 4; i++) {
        const x = 18 + freckles() * 155,
          y = 38 + freckles() * 122,
          r = 2 + freckles() * 4
        const bruise = c.createRadialGradient(x, y, 0, x, y, r)
        bruise.addColorStop(0, '#71351e97')
        bruise.addColorStop(1, '#652e1500')
        c.fillStyle = bruise
        c.fillRect(x - r, y - r, 2 * r, 2 * r)
      }
    const peel = texture(c)
    return new T.MeshStandardMaterial({
      map: peel,
      bumpMap: peel,
      bumpScale: kind === 1 ? 0.00052 : 0.00021,
      roughness: kind === 1 ? 0.57 : 0.46,
    })
  }
  // Radii and heights in millimetres. The pear's shoulder is narrower
  // than its belly, and apples have a recessed calyx at both ends.
  const pear = [
    [0, 0],
    [19, 0],
    [33, 5],
    [44, 14],
    [52, 27],
    [55, 42],
    [54, 56],
    [49, 70],
    [39, 83],
    [31, 95],
    [25, 112],
    [20, 121],
    [12, 126],
    [0, 124],
  ]
  const profiles = [
    [
      [0, 6],
      [17, 0],
      [31, 4],
      [43, 15],
      [53, 35],
      [57, 59],
      [54, 77],
      [44, 91],
      [29, 98],
      [18, 97],
      [8, 89],
      [0, 85],
    ],
    [
      [0, 1],
      [16, 0],
      [31, 6],
      [46, 19],
      [53, 32],
      [55, 49],
      [53, 66],
      [46, 80],
      [32, 92],
      [21, 96],
      [7, 98],
      [0, 95],
    ],
    pear,
  ]
  const shapes = profiles.map((profile, kind) => {
    const center = kind === 2 ? 63 : 49
    const g = new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r / 1000, (h - center) / 1000)),
      kind === 2 ? 24 : 16
    )
    if (kind === 0) {
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const scale = 1 + 0.029 * Math.sin(5 * Math.atan2(p.getX(i), p.getZ(i)))
        p.setXYZ(i, p.getX(i) * scale, p.getY(i), p.getZ(i) * scale)
      }
      g.computeVertexNormals()
    }
    return { g, center: center / 1000, skins: [skin(kind, false), skin(kind, true)] }
  })
  const sprig = new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(0, -0.003, 0),
      new T.Vector3(0.002, 0.009, -0.002),
      new T.Vector3(0.008, 0.022, -0.003),
    ]),
    5,
    0.0019,
    5
  )
  const calyx = new T.ConeGeometry(0.007, 0.004, 6)
  k.contact(0, 0, 0, 3.41, 5.78)
  k.contact(0.027, 0, 0.06, 2.872, 5.77)
  k.contact(-0.785, 0.098, 0, 1.017, 5.1)
  k.contact(-0.61, 0.098, 1.062, 1.147, 2.93)
  // Profiles are measured in metres, so small edge radii stay constant on long boards.
  const boards = new Map<string, T.BufferGeometry>()
  function board(
    mat: T.Material,
    shade: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    const key = [w, h, d].join()
    let geom = boards.get(key)
    if (!geom) {
      geom = new RoundedBoxGeometry(w, h, d, 1, Math.min(0.012, w * 0.23, h * 0.23, d * 0.23))
      boards.set(key, geom)
    }
    k.part(geom, mat, shade, x, y, z, 1, 1, 1, rx, ry, rz)
  }
  const wheel = new T.CylinderGeometry(0.5, 0.5, 1, 32)
  const tyre = new T.LatheGeometry(
    [
      [0.101, -0.067],
      [0.141, -0.069],
      [0.16, -0.057],
      [0.168, -0.045],
      [0.169, 0.042],
      [0.163, 0.057],
      [0.145, 0.067],
      [0.1, 0.069],
      [0.101, -0.067],
    ].map(([x, y]) => new T.Vector2(x, y)),
    36
  )
  const tyreRubber = new T.MeshStandardMaterial({ roughness: 0.71 })
  const rim = new T.TorusGeometry(0.097, 0.008, 7, 24).rotateY(PI / 2)
  const brass = new T.MeshStandardMaterial({ metalness: 0.54, roughness: 0.44 })
  const bolt = new T.CylinderGeometry(0.44, 0.5, 1, 6)
  const grab = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      [
        [-0.162, 0],
        [-0.16, 0.066],
        [-0.104, 0.081],
        [0.104, 0.081],
        [0.16, 0.066],
        [0.162, 0],
      ].map(([x, z]) => new T.Vector3(x, 0, z))
    ),
    20,
    0.012,
    9
  )
  const bracket = new RoundedBoxGeometry(1, 1, 1, 1, 0.13)
  board(k.metal, metal, 0, 0.368, 0, 1.598, 0.098, 3.51)
  board(wood, timber, 0, 0.592, 0, 1.588, 0.391, 3.486)
  board(wood, tan, 0, 0.828, 0, 1.73, 0.064, 3.644)
  for (const a of [-1, 1]) {
    const y = a < 0 ? 0.266 : 0.168
    k.part(grab, brass, 0xaa906f, 0, 0.644, a * 1.776, 1, 1, 1, 0, a > 0 ? 0 : PI)
    for (const b of [-1, 1]) {
      board(k.alloy, 0x867662, b * 0.162, 0.64, a * 1.79, 0.071, 0.127, 0.018)
      for (const h of [0.599, 0.683])
        k.part(bolt, brass, 0xc2ae81, b * 0.162, h, 1.8 * a, 0.021, 0.012, 0.021, PI / 2)
    }
    for (let i = 0; i < 3; i++) {
      board(wood, i === 1 ? tan : timber, 0, 0.455 + i * 0.135, 1.762 * a, 1.585, 0.127, 0.035)
      board(wood, i === 1 ? timber : tan, a * 0.807, 0.455 + i * 0.135, 0, 0.033, 0.127, 3.464)
    }
    board(k.metal, metal, 0, 0.814, a * 1.811, 1.745, 0.051, 0.032)
    board(k.metal, metal, a * 0.865, 0.813, 0, 0.029, 0.054, 3.598)
    for (const b of [-1, 1]) {
      const z = b * 1.585
      board(k.metal, metal, a * 0.819, 0.608, b * 1.702, 0.045, 0.444, 0.128)
      board(k.metal, metal, a * 0.72, 0.608, b * 1.781, 0.103, 0.444, 0.045)
      board(k.metal, metal, a * 0.706, 0.298, z, 0.087, 0.24, 0.104)
      k.pipe(0x807c6f, a * 0.731, y, z, 0.059, 0.306, 0, PI / 2)
      k.part(tyre, tyreRubber, 0x212321, a * 0.736, y, z, 1, 1, 1, 0, 0, PI / 2)
      k.part(wheel, k.alloy, 0x867464, a * 0.736, y, z, 0.224, 0.139, 0.224, 0, 0, PI / 2)
      k.part(rim, brass, 0xb19766, a * 0.842, y, z, 1, 1, 1)
      k.part(bolt, brass, 0xc7b08b, a * 0.893, y, z, 0.051, 0.054, 0.051, 0, 0, PI / 2)
      for (let i = 0; i < 6; i++) {
        const phase = (i * PI) / 3
        k.part(
          bolt,
          k.metal,
          0x3e3732,
          a * 0.843,
          y + 0.075 * Math.cos(phase),
          z + 0.075 * Math.sin(phase),
          0.024,
          0.017,
          0.024,
          0,
          0,
          PI / 2
        )
      }
      // Folded corner straps follow the end grain. Three bolts grip the horizontal slats.
      board(k.alloy, 0xab8b6a, a * 0.787, 0.592, b * 1.783, 0.102, 0.413, 0.04)
      board(k.alloy, 0xab8b6a, a * 0.828, 0.592, b * 1.735, 0.032, 0.41, 0.106)
      for (const h of [0.457, 0.59, 0.728]) {
        k.part(bolt, brass, 0xe0bd82, a * 0.765, h, b * 1.805, 0.037, 0.019, 0.037, PI / 2)
        k.part(bolt, brass, 0xe0bd82, a * 0.846, h, b * 1.725, 0.037, 0.019, 0.037, 0, 0, PI / 2)
      }
      k.pipe(0xbc9458, a * 0.75, 0.921, b * 1.635, 0.086, 0.151)
      k.pipe(0xc29a61, a * 0.75, 1.012, b * 1.635, 0.075, 0.022)
      k.part(wheel, k.aged, 0xbeb3a3, a * 0.813, y, z, 0.216, 0.055, 0.216, 0, 0, PI / 2)
      k.pipe(metal, a * 0.838, y, z, 0.1, 0.07, 0, PI / 2)
      k.contact(a * 0.73, a < 0 ? 0.099 : 0, z, 0.489, 0.577)
      for (const y of [0.464, 0.75]) k.pipe(0xadae9f, a * 0.846, y, b * 1.701, 0.036, 0.018, 0, PI / 2)
      // Posts meet the sloping canopy rather than piercing its top.
      const x = a * 0.75,
        top = 2.68 - x * 0.215
      k.pipe(metal, x, (top + 0.432) / 2, b * 1.635, 0.053, top - 0.432)
      k.pipe(metal, x, (top + top - 0.089) / 2, b * 1.635, 0.079, 0.075)
      k.pipe(metal, x, top - 0.05, 0, 0.047, 3.607, PI / 2)
      k.part(bracket, k.metal, metal, x, top - 0.255, b * 1.453, 0.036, 0.536, 0.036, b * -0.807)
    }
    // Kickstand on the curb. The front face would otherwise overhang a
    // recessed wheel and appear suspended at eye height in the lane.
    board(k.metal, metal, -0.729, 0.24, a * 1.743, 0.089, 0.329, 0.102)
    board(k.metal, 0x333534, -0.729, 0.114, a * 1.743, 0.188, 0.041, 0.174)
    k.contact(-0.729, 0.098, a * 1.743, 0.512, 0.431)
    board(k.alloy, 0x9d7352, -0.729, 0.171, a * 1.743, 0.115, 0.064, 0.13)
    k.part(bolt, brass, 0xc69365, -0.729, 0.174, a * 1.808, 0.038, 0.018, 0.038, PI / 2)
    k.pipe(metal, 0, 0.217, a * 1.585, 0.075, 1.476, 0, 1.638)
    board(k.metal, metal, 0, 2.625, 1.638 * a, 1.619, 0.043, 0.043, 0, 0, -0.212)
    // Sign chains and backing.
    const top = 2.651 - a * 0.54 * 0.215,
      end = 2.05 - 0.54 * a * 0.108
    k.pipe(0x48413c, 0.54 * a, (top + end) / 2, 1.784, 0.014, top - end)
  }
  board(wood, 0x775244, 0, 1.917, 1.785, 1.51, 0.291, 0.052, 0, 0, -0.108)
  k.label('BALAT  PAZARI', '#431511', '#e9c88d', 0, 1.917, 1.813, 1.466, 0.267, 0, -0.108)
  // Slightly sagged, torn canvas. Each alternating strip has a scalloped hem.
  const awning = new T.PlaneGeometry(1, 1, 5, 10),
    cloth = awning.attributes.position
  for (let i = 0; i < cloth.count; i++) {
    const x = cloth.getX(i),
      z = -cloth.getY(i)
    cloth.setXYZ(i, x, -0.046 * Math.cos(z * PI) + 0.004 * Math.cos(x * 6.283), z)
  }
  awning.computeVertexNormals()
  const hem = new T.PlaneGeometry(1, 1, 14, 7),
    edge = hem.attributes.position
  for (let i = 0; i < edge.count; i++) {
    const x = edge.getX(i),
      y = edge.getY(i)
    const drop = 0.5 - y
    edge.setXYZ(
      i,
      x,
      y - drop * (0.025 + 0.184 * Math.cos(x * 4.2)),
      drop * (0.28 * Math.cos(x * 4) + 0.089 * Math.sin(x * 12 + y * 4))
    )
  }
  hem.computeVertexNormals()
  for (let j = 0; j < 11; j++) {
    const c = j % 2 ? 0x912b1e : 0xdfcea9,
      x = (j - 5) * 0.179
    k.part(awning, canvasMat, c, x, 2.683 - x * 0.215, 0, 0.185, 1, 3.725, 0, 0, -0.212)
    for (const a of [-1, 1])
      k.part(hem, canvasMat, c, x, 2.597 - x * 0.215, a * 1.859, 0.185, 0.177, 0.052, 0, 0, -0.212)
  }
  // A stitched return at each end of the sloped canvas.
  for (const a of [-1, 1]) {
    for (let j = -9; j <= 9; j++) {
      const z = j * 0.196
      k.part(
        hem,
        canvasMat,
        a === 1 ? 0x852518 : 0x7f2219,
        a * 0.984,
        2.58 - a * 0.211 - 0.045 * Math.cos((z * PI) / 3.725),
        z,
        0.196,
        0.202,
        0.055,
        0,
        (a * PI) / 2
      )
    }
  }
  const hues = [
    [0xb92c12, 0x912418, 0xb33a19],
    [0xe17d26, 0xde6515, 0xd98123],
    [0x9aa039, 0xb8ad38, 0x98af4d],
  ]
  const pears: { x: number; y: number; z: number; s: number }[] = []
  const produce = (x: number, y: number, z: number, type: number, s: number) => {
    const shape = shapes[type],
      yaw = sequence() * PI * 2
    const hue = new T.Color(hues[type][Math.floor(sequence() * 3)]).multiplyScalar(0.66 + sequence() * 0.36)
    // Spilled fruit can roll onto either side. Find its support height
    // after rotation so the rind and the stem stay on the same body.
    const tilt =
      y === 0 ? 1.08 + Math.sin(x * 28 + z * 11) * 0.78 : type === 2 ? 0 : 0.46 * Math.sin(x * 44 + z * 32)
    const sin = Math.sin(tilt),
      cos = Math.cos(tilt)
    let base = y + shape.center * s
    if (tilt) {
      const vertices = shape.g.getAttribute('position')
      let low = Infinity
      for (let i = 0; i < vertices.count; i++)
        low = Math.min(low, vertices.getY(i) * cos - vertices.getZ(i) * sin)
      base = y - s * low - 0.0006
    }
    const origin = new T.Vector3(x, base, z)
    const tip = new T.Vector3(0, ([0.085, 0.098, 0.124][type] - shape.center) * s, 0)
      .applyEuler(new T.Euler(tilt, yaw, 0, 'YXZ'))
      .add(origin)
    k.part(
      shape.g,
      shape.skins[sequence() < (type === 1 ? 0.09 : 0.31) ? 1 : 0],
      hue.getHex(),
      x,
      base,
      z,
      s,
      s,
      s,
      tilt,
      yaw
    )
    if (type === 2) pears.push({ x, y, z, s })
    if (y < 0.92) k.contact(x, y, z, 0.209, 0.192)
    if (!y) k.contact(x - 0.023, y, z + 0.016, 0.236, 0.213, -0.3)
    if (type === 1) {
      if (sequence() < 0.39) k.part(calyx, wood, 0x827022, tip.x, tip.y, tip.z, s, s, s, tilt, yaw)
    } else if (type === 2 || sequence() < 0.43) {
      k.part(sprig, wood, 0x634523, tip.x, tip.y, tip.z, s, s * (0.53 + 0.72 * sequence()), s, tilt, yaw)
    }
  }
  for (let j = -1; j <= 1; j++) {
    const z = j * 1.073
    board(wood, 0x9a7855, 0, 0.884, z, 1.438, 0.053, 1.052)
    for (const a of [-1, 1]) {
      for (const row of [0, 1]) {
        board(wood, timber, 0, 0.958 + row * 0.124, z + a * 0.512, 1.436, 0.108, 0.031)
        board(wood, tan, a * 0.716, 0.958 + row * 0.124, z, 0.034, 0.108, 1.021)
      }
      for (const b of [-1, 1]) {
        board(k.alloy, 0x87664a, a * 0.683, 1.022, z + b * 0.534, 0.068, 0.221, 0.018)
        for (const h of [0.958, 1.082]) {
          k.part(bolt, brass, 0xd4b389, a * 0.685, h, z + b * 0.544, 0.021, 0.011, 0.021, PI / 2)
        }
        board(wood, 0xdbb581, a * 0.677, 1.014, z + b * 0.453, 0.056, 0.301, 0.078)
        k.pipe(0x666057, a * 0.737, 1.097, z + b * 0.457, 0.021, 0.018, 0, PI / 2)
      }
      k.part(grab, k.alloy, 0xc6aa72, a * 0.728, 1.068, z, 0.78, 0.94, 0.63, 0, (a * PI) / 2)
    }
    for (let a = -4; a <= 4; a++)
      for (let b = -3; b <= 3; b++) {
        const front = j === 1
        if (front || sequence() > 0.24)
          produce(
            0.126 * a + (sequence() - 0.5) * 0.018,
            0.9105,
            z + 0.126 * b + (sequence() - 0.5) * 0.021,
            j + 1,
            0.875 + sequence() * 0.142
          )
      }
  }
  // Settle each pear onto the actual shoulder of its neighbours. Project
  // both lathe profiles into their common vertical plane and test where
  // the piecewise-linear surfaces first touch.
  function support(d: number, lower: number, upper: number) {
    const gap = d * 1000
    if (gap >= 55 * (lower + upper)) return -Infinity
    let height = 0
    for (let i = 5; i < pear.length - 1; i++) {
      const [r, h] = pear[i],
        [r2, h2] = pear[i + 1]
      for (let j = 0; j < 5; j++) {
        const [u, v] = pear[j],
          [u2, v2] = pear[j + 1]
        const missing = gap - r * lower - u * upper
        if (missing < 0 && missing >= (r2 - r) * lower)
          height = Math.max(height, h * lower - v * upper + (missing * (h2 - h)) / (r2 - r))
        if (missing >= 0 && missing <= (u2 - u) * upper)
          height = Math.max(height, h * lower - v * upper - (missing * (v2 - v)) / (u2 - u))
      }
    }
    return height * 0.001
  }
  for (let layer = 1; layer <= 2; layer++) {
    const first = pears.length
    for (let a = -4; a <= 2; a++)
      for (let b = -3; b <= 2; b++) {
        if (layer === 2 && (a < -2 || a > 1 || b < -1 || b > 1)) continue
        if (sequence() < 0.17) continue
        const cx = (a + 0.5 * layer) * 0.126,
          cz = 1.073 + (b + 0.5 * layer) * 0.126
        const nearby = pears.slice(0, first).filter((p) => Math.hypot(cx - p.x, cz - p.z) < 0.154)
        const s = 0.889 + 0.118 * sequence()
        let best = Infinity,
          px = 0,
          pz = 0
        for (let ix = -9; ix <= 9; ix++)
          for (let iz = -9; iz <= 9; iz++) {
            const x = cx + ix * 0.002,
              z = cz + iz * 0.002
            let high = -Infinity,
              next = -Infinity
            for (const p of nearby) {
              const level = p.y + support(Math.hypot(x - p.x, z - p.z), p.s, s)
              if (level > high) {
                next = high
                high = level
              } else next = Math.max(next, level)
            }
            if (high < 0.945 || high >= best || high - next > 0.0016) continue
            if (pears.slice(first).some((p) => Math.hypot(p.x - x, p.z - z) < 0.055 * (p.s + s))) continue
            best = high
            px = x
            pz = z
          }
        // Allow for the sub-millimetre sagitta of each faceted cross-section.
        if (isFinite(best)) produce(px, best - 0.0035, pz, 2, s)
      }
  }
  const loose: number[][] = []
  for (let i = 0; i < 23; i++) {
    const x = 0.94 + sequence() * 0.862,
      z = sequence() * 2.584 - 1.197
    if (loose.some(([u, v]) => Math.hypot(x - u, z - v) < 0.127)) continue
    loose.push([x, z])
    produce(x, 0, z, i % 3 ? 0 : 1, 0.827 + 0.224 * sequence())
  }
}
