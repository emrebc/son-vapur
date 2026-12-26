import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createSeededRandom } from './random'

// Geometry remains on the CPU until the first weapon is drawn. Every rig
// owns its GPU copies so dropping a scene never invalidates another pose.
const library = new Map<string, T.BufferGeometry>()
if (typeof document !== 'undefined') {
  try {
    const file = await new GLTFLoader().loadAsync('./models/gloves.glb')
    file.scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      library.set(o.name, o.geometry.scale(1000, 1000, 1000))
      o.material.dispose()
    })
  } catch {
    // The parametric hand in hands.ts can also run without the detail asset.
    console.warn('Eldiven ayrıntıları yüklenemedi')
  }
}

function grainMap() {
  const size = 256,
    pixels = new Uint8Array(4 * size * size)
  const rng = createSeededRandom(471)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const offset = (x + y * size) * 4
      const ridge = Math.sin((x * Math.PI) / 4 + 0.53 * Math.cos(y * 0.4)) * 0.5 + 0.5
      const wear = Math.cos(y * 0.11 + Math.sin(x * 0.16)) * 0.5 + 0.5
      const v = 128 + 13 * ridge + 17 * wear + Math.floor(rng() * 96)
      pixels.fill(v, offset, offset + 3)
      pixels[offset + 3] = 255
    }
  const tex = new T.DataTexture(pixels, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.anisotropy = 6
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

export function gloveSet(front: boolean, right: boolean, weave: T.Texture) {
  const pose = right ? 'Trigger' : front ? 'SupportLong' : 'Support'
  const pieces = ['fabric', 'grain', 'guard'].map((finish) => library.get(pose + '_' + finish))
  if (pieces.some((g) => !g)) return
  const hide = grainMap()
  return pieces.map((source, index) => {
    const map = index === 0 ? weave : hide
    const m = new T.MeshStandardMaterial({
      vertexColors: true,
      map,
      bumpMap: map,
      bumpScale: [0.00056, 0.00036, 0.00017][index],
      roughness: [0.81, 0.64, 0.48][index],
      side: T.DoubleSide,
    })
    const geo = source!.clone()
    if (right && front) geo.translate(0, -31, 0)
    const part = new T.Mesh(geo, m)
    part.name = pose + '_' + ['fabric', 'grain', 'guard'][index]
    return part
  })
}
