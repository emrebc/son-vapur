import * as T from 'three'
import { needsBackup } from './equipment'
import { createModelLoader } from './modelLoader'

const slots = ['paint', 'edge', 'steel', 'dark', 'rubber', 'black', 'tritium', 'dot'] as const
type Slot = (typeof slots)[number]
type Family =
  | 'Cap'
  | 'Spur'
  | 'Crown'
  | 'Post'
  | 'Window'
  | 'Dial'
  | 'Bridge'
  | 'Collar'
  | 'Heel'
  | 'Vane'
  | 'Vernier'
  | 'Bracket'
  | 'Bastion'
  | 'BastionSlide'
  | 'Ferry'
  | 'FerrySlide'
  | 'Beacon'
  | 'Arc'
  | 'Oriole'
  | 'Slate'
  | 'SlateGrip'
  | 'Talon'
  | 'Plume'
type Relief = { slot: Slot; geo: T.BufferGeometry }
type Batch = { put: (m: T.Material, g: T.BufferGeometry, x: number, y: number, z: number) => void }

// A single local GLB, shared CPU geometry. The imported meshes never enter
// the scene. Each assembly receives copies that can be batched and disposed
// by the same code as the rest of its animated parts.
async function loadRelief() {
  const source = await createModelLoader().loadAsync('./models/armory.glb')
  const families = new Map<string, Relief[]>()
  for (const family of source.scene.children) {
    const pieces: Relief[] = []
    family.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh)) return
      const slot = mesh.material.name as Slot
      if (!slots.includes(slot)) throw Error('Unknown armory finish ' + slot)
      pieces.push({ slot, geo: mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone() })
      mesh.geometry.dispose()
      mesh.material.dispose()
    })
    families.set(family.name, pieces)
  }
  return families
}

const parts = !needsBackup
  ? new Map<string, Relief[]>()
  : await loadRelief().catch(() => {
      console.warn('Silah detayları yüklenemedi. Temel modeller kullanılacak.')
      return new Map<string, Relief[]>()
    })

export function ornament(
  batch: Batch,
  materials: Record<Slot, T.Material>,
  name: Family,
  x: number,
  y: number,
  z: number,
  scaleX = 1,
  scaleY = 1
) {
  const pieces = parts.get(name)
  if (!pieces?.length) return false
  for (const part of pieces) {
    const g = part.geo.clone()
    if (scaleX !== 1 || scaleY !== 1) g.scale(scaleX, scaleY, 1)
    batch.put(materials[part.slot], g, x, y, z)
  }
  return true
}
