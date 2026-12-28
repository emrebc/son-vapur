// node scripts/optimize-models.mjs [source-directory] [output-directory]
// Keep Blender exports separate. Copy the verified outputs to public/models to publish.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const [, , source = 'public/models', output = 'artifacts/models-compressed'] = process.argv
assert.notEqual(resolve(source), resolve(output), 'Choose a separate output directory')
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])

// TRIANGLES can cyclically rotate indices. Use INDICES for exact ordering and
// record the same codec in each buffer view, leaving the primitive type intact.
const codec = (mode) => (mode === 'TRIANGLES' ? 'INDICES' : mode)
class LosslessMeshopt extends EXTMeshoptCompression {
  write(context) {
    super.write(context)
    for (const view of context.jsonDoc.json.bufferViews) {
      const ext = view.extensions?.EXT_meshopt_compression
      if (ext) ext.mode = codec(ext.mode)
    }
    return this
  }
}

const io = new NodeIO().registerExtensions([LosslessMeshopt]).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': {
    ...MeshoptEncoder,
    encodeGltfBuffer(bytes, count, stride, mode) {
      // EXT_meshopt_compression uses version 0 of the vertex codec.
      return MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, codec(mode), 0)
    },
  },
})

// Normalize only glTF defaults and ignore physical accessor packing.
function metadata({ scene, scenes, nodes, meshes, materials, accessors }) {
  for (const mesh of meshes) {
    for (const primitive of mesh.primitives) primitive.mode ??= 4
  }
  for (const accessor of accessors) {
    accessor.normalized ??= false
    delete accessor.bufferView
    delete accessor.byteOffset
  }
  return { scene, scenes, nodes, meshes, materials, accessors }
}

await mkdir(output, { recursive: true })
for (const name of ['armory.glb', 'gloves.glb']) {
  const original = await readFile(join(source, name))
  const document = await io.readBinary(original)
  // Apply only the compression extension. No filters, quantization or reordering.
  document.createExtension(LosslessMeshopt).setRequired(true)
  const encoded = await io.writeBinary(document)
  const decoded = await io.readBinary(encoded)
  const before = (await io.binaryToJSON(original)).json
  const after = (await io.binaryToJSON(encoded)).json
  assert.deepEqual(after.extensionsRequired, ['EXT_meshopt_compression'])
  assert.deepEqual(metadata(after), metadata(before), name + ' metadata changed')

  const accessors = decoded.getRoot().listAccessors()
  for (const [i, accessor] of document.getRoot().listAccessors().entries()) {
    assert.deepEqual(accessors[i].getArray(), accessor.getArray(), name + ' accessor ' + i)
  }
  assert(encoded.length <= original.length, name + ' grew during compression')
  await writeFile(join(output, name), encoded)
  const saved = (100 * (1 - encoded.length / original.length)).toFixed(1)
  console.log(
    `${name} ${original.length} → ${encoded.length} bytes (${saved}% saved), ${accessors.length} accessors verified`
  )
}
