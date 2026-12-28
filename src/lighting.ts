import {
  PMREMGenerator,
  type LoadingManager,
  type Scene,
  type WebGLRenderer,
  type WebGLCubeRenderTarget,
} from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

const environments: Partial<Record<number, string>> = {
  0: './lighting/cobblestone_street_night_1k.hdr',
  4: './lighting/festival_island_dusk_1k.hdr',
}

// Only the world borrows the display's room lighting while its local HDR loads.
// The sky, chapter intensity and final tone mapping stay with World and Film.
export function levelLighting(
  scene: Scene,
  renderer: WebGLRenderer,
  index: number,
  quality: number,
  manager?: LoadingManager
) {
  const url = environments[index]
  if (quality !== 2 || !url) return

  const fallback = scene.environment
  const controller = new AbortController()
  let target: WebGLCubeRenderTarget | undefined

  async function load(path: string) {
    // Join the initial shader warmup barrier without making optional HDR files
    // fatal to ChapterLoad. Synchronous view rebuilds have no loading manager.
    manager?.itemStart(path)
    const timeout = setTimeout(() => controller.abort(), 5000)
    try {
      const response = await fetch(path, { signal: controller.signal })
      if (!response.ok) return
      const bytes = await response.arrayBuffer()
      if (controller.signal.aborted) return

      const hdr = new HDRLoader().createDataTexture(bytes)
      const generator = new PMREMGenerator(renderer)
      try {
        target = generator.fromEquirectangular(hdr)
        scene.environment = target.texture
      } finally {
        hdr.dispose()
        generator.dispose()
      }
    } catch {
      // Missing, cancelled or undecodable lighting leaves the shared room in place.
    } finally {
      clearTimeout(timeout)
      manager?.itemEnd(path)
    }
  }

  void load(url)
  return () => {
    controller.abort()
    if (scene.environment === target?.texture) scene.environment = fallback
    target?.dispose()
    target = undefined
  }
}
