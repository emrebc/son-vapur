// node scripts/bake-eagle.mjs path/to/cabde59f5cf24effaf80536e35d04e95.glb
// Original CC BY 4.0 model and provenance are listed in public/licenses/elizion.txt.
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'
import { Vector3, Matrix4, Matrix3 } from 'three'
import { writeFile } from 'node:fs/promises'
import sharp from '../tools/sky/node_modules/sharp/lib/index.js'
import assert from 'node:assert/strict'

const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const source = (await io.read(process.argv[2])).getRoot()
const attribution = source.getAsset().extras
assert.ok(attribution.license.startsWith('CC-BY-4.0 '))
assert.ok(attribution.source.endsWith('cabde59f5cf24effaf80536e35d04e95'))
const doc = new Document()
doc.createBuffer()
doc.getRoot().getAsset().copyright =
  'Desert Eagle by ELIZION, CC BY 4.0. Adapted for Son Vapur. See licenses/elizion.txt'
doc.getRoot().getAsset().extras = attribution
const scene = doc.createScene()
const name = 'pistol_desert_eagle_44'
const materials = new Map()
const batches = new Map()
const vec = new Vector3()
for (const n of source.listNodes()) {
  if (!n.getMesh()) continue
  const id = n.getName().split('_low')[0]
  if (id === 'Bullet' || id === 'BulletCase') continue
  const matrix = new Matrix4()
    .makeScale(-0.01, 0.01, -0.01)
    .multiply(new Matrix4().fromArray(n.getWorldMatrix()))
  const normalMatrix = new Matrix3().getNormalMatrix(matrix)
  for (const prim of n.getMesh().listPrimitives()) {
    const material = prim.getMaterial()
    const slot = material.getName()
    const group =
      slot === 'Magazine'
        ? 'Magazine'
        : id === 'Barrel'
          ? 'Body'
          : id === 'FrontSight'
            ? 'FrontSight'
            : id === 'RearSight' || id === 'Safety'
              ? 'RearHardware'
              : slot === 'Slide'
                ? 'Slide'
                : id === 'Frame'
                  ? 'Receiver'
                  : 'Hardware'
    let batch = batches.get(group)
    if (!batch) {
      batch = { pos: [], norm: [], uv: [], indices: [], slot }
      batches.set(group, batch)
    }
    assert.equal(batch.slot, slot)
    const offset = batch.pos.length / 3
    const positions = prim.getAttribute('POSITION')
    const normals = prim.getAttribute('NORMAL')
    const uv = prim.getAttribute('TEXCOORD_0')
    for (let i = 0; i < positions.getCount(); i++) {
      batch.pos.push(...vec.fromArray(positions.getElement(i, [])).applyMatrix4(matrix).toArray())
      batch.norm.push(...vec.fromArray(normals.getElement(i, [])).applyNormalMatrix(normalMatrix).toArray())
      batch.uv.push(...uv.getElement(i, []))
    }
    for (const i of prim.getIndices().getArray()) batch.indices.push(i + offset)
    if (!materials.has(slot)) {
      const mat = doc.createMaterial(slot)
      const size = slot === 'Magazine' ? 512 : slot === 'Slide' ? 2048 : 1536
      for (const key of ['BaseColor', 'Normal', 'MetallicRoughness']) {
        const src = material['get' + key + 'Texture']()
        const width =
          key === 'MetallicRoughness' ? Math.min(size, 768) : key === 'Normal' ? Math.min(size, 1536) : size
        const img = await sharp(src.getImage())
          .resize({ width, withoutEnlargement: true })
          .removeAlpha()
          .jpeg({ quality: key === 'BaseColor' ? 90 : 93, chromaSubsampling: '4:4:4' })
          .toBuffer()
        const t = doc
          .createTexture(slot + key)
          .setImage(img)
          .setMimeType('image/jpeg')
        mat['set' + key + 'Texture'](t)
      }
      materials.set(slot, mat)
    }
  }
}
function attr(type, arr) {
  return doc.createAccessor().setType(type).setArray(arr)
}
for (const [key, b] of batches) {
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', attr('VEC3', new Float32Array(b.pos)))
    .setAttribute('NORMAL', attr('VEC3', new Float32Array(b.norm)))
    .setAttribute('TEXCOORD_0', attr('VEC2', new Float32Array(b.uv)))
    .setIndices(attr('SCALAR', new Uint16Array(b.indices)))
    .setMaterial(materials.get(b.slot))
  const node = doc.createNode('gun_' + name + (key === 'Body' ? '' : '_' + key))
  scene.addChild(node.setMesh(doc.createMesh(key).addPrimitive(prim)))
}
scene.addChild(doc.createNode('Socket_Grip').setTranslation([0, 0.166, 0.103]))
scene.addChild(doc.createNode('Socket_Muzzle').setTranslation([0, 0.241, -0.1084]))
await MeshoptEncoder.ready
doc.createExtension(EXTMeshoptCompression).setRequired(true)
const data = await io.writeBinary(doc)
await writeFile('public/equipment/' + name + '.glb', data)
console.log(
  name,
  data.byteLength,
  [...batches.values()].reduce((n, b) => n + b.indices.length / 3, 0)
)
