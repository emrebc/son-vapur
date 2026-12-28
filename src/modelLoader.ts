import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// The same loader accepts fresh Blender exports and packed release models.
// GLTFLoader invokes the decoder only for compressed buffer views.
export function createModelLoader() {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
}
