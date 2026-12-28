// node scripts/bake-gaunt.mjs /path/to/093d4624339c43afb277a2abab9b4735.glb
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from '../tools/sky/node_modules/sharp/lib/index.js'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(process.argv[2])
const root = doc.getRoot(),
  credit = root.getAsset().extras
assert.ok(credit.license.startsWith('CC-BY-4.0 '))
assert.ok(credit.source.endsWith('093d4624339c43afb277a2abab9b4735'))
root.getAsset().copyright =
  'ZOMBIE. Animation test for the game by stasbelyk13, CC BY 4.0. Son Vapur adaptation. See licenses/gaunt.txt'
const keep = ['step', 'run', 'STATIK', 'ATACK1', 'DEAD1', 'DEAD2']
for (const action of root.listAnimations())
  if (!keep.includes(action.getName())) {
    const samplers = action.listSamplers()
    for (const channel of action.listChannels()) channel.dispose()
    for (const sampler of samplers) sampler.dispose()
    action.dispose()
  }
for (const a of root.listAccessors()) if (a.listParents().length === 1) a.dispose()
const material = root.listMaterials()[0]
material.setDoubleSided(false).setMetallicFactor(0).setRoughnessFactor(0.89)
const orm = material.getMetallicRoughnessTexture()
material.setMetallicRoughnessTexture(null)
orm?.dispose()
for (const t of root.listTextures()) {
  const normal = t === material.getNormalTexture()
  const bytes = await sharp(t.getImage())
    .resize({ width: normal ? 1024 : 1536, withoutEnlargement: true })
    .removeAlpha()
    .jpeg({ quality: normal ? 95 : 92, chromaSubsampling: '4:4:4' })
    .toBuffer()
  t.setImage(bytes).setMimeType('image/jpeg')
}
const prim = root.listMeshes()[0].listPrimitives()[0]
for (const n of [1, 2, 3]) prim.setAttribute('TEXCOORD_' + n, null)
// Tailor the work trousers and torn overshirt in bind space so the silhouette
// and cloth surface follow the same skin weights and bone transforms.
const pos = prim.getAttribute('POSITION')
for (let i = 0; i < pos.getCount(); i++) {
  let [x, y, z] = pos.getElement(i, [])
  if (y < 0.41 || y > 7.19 || Math.abs(x) > 1.97) continue
  const hem = 0.5 + 0.06 * Math.sin(x * 31 + z * 17)
  const wt = Math.min(
    1,
    Math.max(0, (y - hem) * 14),
    Math.max(0, (7.18 - y) * 4),
    Math.max(0, (1.95 - Math.abs(x)) * 8)
  )
  const k = wt * (0.081 + 0.021 * Math.sin(18 * y + x * 4 + z * 2) + 0.008 * Math.sin(42 * y + x * 10))
  const cx = y < 3.45 ? Math.sign(x) * (0.82 - y * 0.12) * Math.max(0, Math.min(1, (3.45 - y) * 2)) : 0
  const cz = y < 3.4 ? 0.34 : 0.16
  const expand = (t) => Math.tanh(4.4 * t) * k
  if (y > 5.6 && Math.abs(x) > 1.14) y += expand(y - (6.67 - (Math.abs(x) - 1.14) * 0.38))
  else x += expand(x - cx) * Math.min(Math.abs(x) * 6, 1)
  z += expand(z - cz)
  pos.setElement(i, [x, y, z])
}
await MeshoptEncoder.ready
doc.createExtension(EXTMeshoptCompression).setRequired(true)
const file = await io.writeBinary(doc)
await mkdir('public/cast', { recursive: true })
await writeFile('public/cast/gaunt.glb', file)
console.log(
  prim.getIndices().getCount() / 3,
  file.byteLength,
  root.listAnimations().map((a) => a.getName())
)

// A separate geometry-only GLB for high quality close-ups. Round the edges
// along the tangent planes instead of splitting each flat triangle in four.
// Original vertices are retained, so the head and extremities stay registered.
for (const a of root.listAnimations()) {
  const samplers = a.listSamplers()
  for (const channel of a.listChannels()) channel.dispose()
  for (const sampler of samplers) sampler.dispose()
  a.dispose()
}
prim.setMaterial(null)
material.dispose()
for (const t of root.listTextures()) t.dispose()
for (const a of root.listAccessors()) if (a.listParents().length === 1) a.dispose()
const data = Object.fromEntries(
  prim.listSemantics().map((key) => [key, Array.from(prim.getAttribute(key).getArray())])
)
const { POSITION, NORMAL, TANGENT, TEXCOORD_0, JOINTS_0, WEIGHTS_0 } = data
const unit = ([x, y, z]) => {
  const d = Math.hypot(x, y, z) || 1
  return [x / d, y / d, z / d]
}
const add = (a, b) => a.map((x, i) => x + b[i])
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
const vec = (a, i) => a.slice(3 * i, 3 * i + 3)
const count = pos.getCount()
const normals = new Map(),
  byVertex = []
// Use the same displacement on both sides of a texture seam.
for (let i = 0; i < count; i++) {
  const key = vec(POSITION, i).join(',')
  byVertex.push(key)
  normals.set(key, add(normals.get(key) ?? [0, 0, 0], vec(NORMAL, i)))
}
const mid = new Map()
function split(a, b) {
  if (a > b) return split(b, a)
  const key = a * count + b
  if (mid.has(key)) return mid.get(key)
  const id = POSITION.length / 3
  mid.set(key, id)
  const p = vec(POSITION, a),
    q = vec(POSITION, b)
  const u = unit(normals.get(byVertex[a])),
    v = unit(normals.get(byVertex[b]))
  const d = q.map((x, j) => x - p[j])
  const du = dot(u, d),
    dv = dot(v, d)
  // Keep sharp boundaries (mouth, eye sockets and nails) intact.
  const weight = 0.125 * Math.min(1, Math.max(0, 2 * dot(u, v)))
  for (let i = 0; i < 3; i++) POSITION.push((p[i] + q[i]) * 0.5 + weight * (dv * v[i] - du * u[i]))
  const normal = unit(add(vec(NORMAL, a), vec(NORMAL, b)))
  NORMAL.push(...normal)
  const sum = add(TANGENT.slice(4 * a, 4 * a + 3), TANGENT.slice(4 * b, 4 * b + 3))
  const orthogonal = dot(normal, sum)
  TANGENT.push(...unit(sum.map((v, j) => v - normal[j] * orthogonal)), TANGENT[4 * a + 3])
  for (let i = 0; i < 2; i++) TEXCOORD_0.push((TEXCOORD_0[2 * a + i] + TEXCOORD_0[2 * b + i]) * 0.5)
  const bones = new Map()
  for (const index of [a, b])
    for (let i = 4 * index; i < 4 * index + 4; i++) {
      const bone = JOINTS_0[i]
      bones.set(bone, (bones.get(bone) ?? 0) + WEIGHTS_0[i])
    }
  const chosen = [...bones].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4)
  const total = chosen.reduce((s, k) => s + k[1], 0)
  assert(total > 0)
  for (let j = 0; j < 4; j++) {
    const [bone, w] = chosen[j] ?? [0, 0]
    JOINTS_0.push(bone)
    WEIGHTS_0.push(w / total)
  }
  return id
}
const src = prim.getIndices().getArray(),
  triangles = []
for (let i = 0; i < src.length; i += 3) {
  const a = src[i],
    b = src[i + 1],
    c = src[i + 2],
    ab = split(a, b),
    bc = split(b, c),
    ca = split(c, a)
  triangles.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
}
for (const [key, values] of Object.entries(data)) {
  const attr = prim.getAttribute(key)
  assert(values.every(Number.isFinite))
  attr.setArray(new (attr.getArray().constructor)(values))
  assert.equal(attr.getCount(), POSITION.length / 3)
}
prim.getIndices().setArray(new Uint32Array(triangles))
const close = await io.writeBinary(doc)
await writeFile('public/cast/gaunt-close.glb', close)
console.log('Close', triangles.length / 3, POSITION.length / 3, close.length)
