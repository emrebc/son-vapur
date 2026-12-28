// Offline only. Use EZ Tree's mesh generator, with no DOM or texture downloads.
// Bark channels are supplied by the Poly Haven Blender step, leaves by the game.
import { Document, NodeIO } from '@gltf-transform/core'
import fs from 'node:fs/promises'
globalThis.document = {
  createElementNS() {
    return { addEventListener() {}, removeEventListener() {} }
  },
}
const { Tree } = await import('@dgreenheck/ez-tree')
const output = new URL('../../public/trees/', import.meta.url)
const surface = JSON.parse(await fs.readFile(new URL('plane.json', output), 'utf8'))
const io = new NodeIO()
for (const small of [false, true]) {
  const tree = new Tree()
  tree.loadPreset('Ash Small')
  const o = tree.options
  o.seed = 73
  Object.assign(o.branch, {
    children: { 0: 10, 1: 4, 2: 2 },
    length: { 0: 26, 1: 15, 2: 7 },
    angle: { 1: 58, 2: 48 },
    sections: { 0: 12, 1: small ? 4 : 7, 2: small ? 2 : 4 },
    segments: { 0: small ? 7 : 10, 1: small ? 4 : 6, 2: small ? 3 : 4 },
    radius: { 0: 1.06, 1: 0.48, 2: 0.55 },
    gnarliness: { 0: 0.032, 1: 0.12, 2: 0.14 },
    start: { 1: 0.54, 2: 0.42 },
  })
  Object.assign(o.leaves, { count: small ? 6 : 13, size: small ? 5.75 : 4.45, sizeVariance: 0.45, angle: 54 })
  tree.generate()
  const doc = new Document(),
    buffer = doc.createBuffer(),
    scene = doc.createScene()
  doc.getRoot().setDefaultScene(scene)
  const scale = 0.213
  for (const [name, g] of [
    ['bark', tree.branchesMesh.geometry],
    ['crown', tree.leavesMesh.geometry],
  ]) {
    const v = g.attributes.position,
      uv = g.attributes.uv
    g.scale(scale, scale, scale)
    // Street clearance: lift the crown and extend only the clear part of
    // the trunk. Leave branch junctions and leaf attachment points together.
    const trunkEnd = (o.branch.segments[0] + 1) * (o.branch.sections[0] + 1)
    for (let i = 0; i < v.count; i++) {
      const y = v.getY(i)
      const trunk = name === 'bark' && i < trunkEnd
      const root = trunk ? Math.min(1, y / 2.4) : 1
      v.setY(i, 0.8 * y + 2.16 * root)
      if (trunk) {
        const a = 2 * Math.PI * uv.getX(i),
          t = root ** 3
        v.setX(i, v.getX(i) * t + 0.222 * Math.cos(a) * (1 - t))
        v.setZ(i, v.getZ(i) * t + 0.222 * Math.sin(a) * (1 - t))
      }
    }
    if (name === 'bark') g.computeVertexNormals()
    if (name === 'bark') {
      // Unwrap ring rows by physical distance instead of alternating UVs.
      let start = 0,
        height = 0
      for (let i = 0; i < v.count; i++) {
        if (uv.getX(i) === 0) {
          if (i) {
            const delta = Math.hypot(
              v.getX(i) - v.getX(start),
              v.getY(i) - v.getY(start),
              v.getZ(i) - v.getZ(start)
            )
            height = delta > 1 ? 0 : height + delta
          }
          start = i
        }
        uv.setY(i, height / surface.width)
      }
    }
    const attr = (arr, type) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer)
    const primitive = doc.createPrimitive()
    for (const [att, key] of [
      ['position', 'POSITION'],
      ['normal', 'NORMAL'],
      ['uv', 'TEXCOORD_0'],
    ]) {
      const a = g.attributes[att]
      if (!a.array.every(Number.isFinite)) throw Error('Invalid ' + att)
      primitive.setAttribute(key, attr(a.array, a.itemSize === 2 ? 'VEC2' : 'VEC3'))
    }
    primitive.setIndices(attr(new Uint16Array(g.index.array), 'SCALAR'))
    scene.addChild(
      doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)).setExtras(surface)
    )
    g.computeBoundingBox()
    console.log(
      name,
      v.count,
      g.index.count / 3,
      'triangles',
      g.boundingBox.min.toArray().map((x) => x.toFixed(2)),
      g.boundingBox.max.toArray().map((x) => x.toFixed(2))
    )
  }
  const bytes = await io.writeBinary(doc)
  const file = small ? 'plane-low.glb' : 'plane.glb'
  await fs.writeFile(new URL(file, output), bytes)
  console.log(file, bytes.length)
}
