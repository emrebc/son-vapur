// Usage: node scripts/bake-equipment.mjs /path/to/RetroFleshed_Arsenal128_v2_GameReady_1024_Lossless
// Keep the LOD0 nodes, original pivots and sockets. Re-encode texture channels
// in the game's delivery format and pack the result for the Three.js loader.
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile, copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const base = process.argv[2]
const output = 'public/equipment'
const names = [
  'pistol_sig_p226',
  'rev_colt_python_357',
  'pistol_glock_17',
  null, // slot 3 uses bake-eagle.mjs
  'rifle_m4a1_sopmod',
  'rifle_ak47_akm',
]
await mkdir(output, { recursive: true })
await copyFile(join(base, 'LICENSE.txt'), 'public/licenses/retrofleshed.txt')
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
for (const [id, name] of names.entries()) {
  const family = id === 1 ? 'revolvers_magnums' : id >= 4 ? 'rifles_assault_iconic' : 'pistols_iconic_modern'
  const doc = await io.read(join(base, 'models', 'lod0', 'firearms_' + family, 'gun_' + name + '_LOD0.gltf'))
  const root = doc.getRoot()
  for (const tex of root.listTextures()) {
    if (tex.getName() === 'emissive') continue
    const size = tex.getName() === 'albedo' ? 1024 : tex.getName() === 'normal' ? 768 : 512
    const bytes = execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-i',
        'pipe:0',
        '-vf',
        'scale=' + size + ':' + size + ':flags=lanczos',
        '-pix_fmt',
        'yuvj444p',
        '-c:v',
        'mjpeg',
        '-q:v',
        '3',
        '-f',
        'image2pipe',
        'pipe:1',
      ],
      { input: tex.getImage(), maxBuffer: 4096 * 1024 }
    )
    tex.setImage(bytes).setMimeType('image/jpeg').setURI('')
  }
  root.getAsset().copyright =
    'Marc Macbain / RetroFleshed 2026. Son Vapur game asset. See licenses/retrofleshed.txt.'
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
  const encoded = await io.writeBinary(doc)
  const test = (await io.readBinary(encoded)).getRoot()
  assert.deepEqual(
    test.listNodes().map((n) => n.getName()),
    root.listNodes().map((n) => n.getName())
  )
  assert.equal(test.listTextures().length, root.listTextures().length)
  console.log(
    name,
    encoded.length,
    root.listTextures().map((t) => [t.getName(), t.getImage().byteLength])
  )
  await writeFile(join(output, name + '.glb'), encoded)
}
