import * as T from 'three'

// Low quality has no live shadow map. Project static harbour hardware on the
// deck once at load time. Only the direct sun uses this single-channel mask.
export const dawn = new T.Vector3(-7, 9, -22)
export function pierShade(scene: T.Scene, wood: T.MeshStandardMaterial) {
  const canvas = document.createElement('canvas')
  const width = (canvas.width = 1024),
    height = (canvas.height = 2048)
  const g = canvas.getContext('2d')!
  g.setTransform(width / 96, 0, 0, height / 192, width / 2, (height * 180) / 192)
  g.fillStyle = 'white'
  const m = new T.Matrix4()
  const a = new T.Vector3()
  const hull = Array.from({ length: 8 }, () => new T.Vector2())
  // Opposing faces project to the same silhouette. A convex box has at
  // most six boundary edges after projection, regardless of its rotation.
  const cross = (u: T.Vector2, v: T.Vector2, w: T.Vector2) =>
    (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x)
  const path: T.Vector2[] = []
  for (const group of scene.children) {
    if (
      !(group instanceof T.InstancedMesh) ||
      !(group.geometry instanceof T.BoxGeometry) ||
      !group.castShadow
    )
      continue
    for (let i = 0; i < group.count; i++) {
      group.getMatrixAt(i, m)
      if (m.elements[13] < 0.05 || Math.abs(m.elements[12]) > 49) continue
      for (let j = 0; j < 8; j++) {
        a.set((j & 1) - 0.5, ((j >> 1) & 1) - 0.5, ((j >> 2) & 1) - 0.5).applyMatrix4(m)
        a.addScaledVector(dawn, -a.y / dawn.y)
        hull[j].set(a.x, a.z)
      }
      hull.sort((a, b) => a.x - b.x || a.y - b.y)
      path.length = 0
      for (let j = 0; j < 2; j++) {
        const base = path.length
        for (let n = 0; n < 8; n++) {
          const point = hull[j ? 7 - n : n]
          while (path.length > base + 1 && cross(path[path.length - 2], path[path.length - 1], point) <= 0)
            path.pop()
          path.push(point)
        }
        path.pop()
      }
      g.beginPath()
      for (const point of path) g.lineTo(point.x, point.y)
      g.fill()
    }
  }
  const rgba = g.getImageData(0, 0, width, height).data
  const mask = new Uint8Array(width * height)
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4 + 3]
  const map = new T.DataTexture(mask, width, height, T.RedFormat)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const render = wood.onBeforeCompile
  const key = wood.customProgramCacheKey()
  wood.customProgramCacheKey = () => key + '-quay'
  wood.addEventListener('dispose', () => map.dispose())
  wood.onBeforeCompile = (program, renderer) => {
    render.call(wood, program, renderer)
    program.uniforms.quayShadow = { value: map }
    program.fragmentShader =
      'uniform sampler2D quayShadow;\n' +
      program.fragmentShader
        .replace(
          '#include <lights_fragment_begin>',
          T.ShaderChunk.lights_fragment_begin.replace(
            'getDirectionalLightInfo( directionalLight, directLight );',
            `getDirectionalLightInfo( directionalLight, directLight );
        if (deckLocal.w>.11) {
          float blocked=texture2D(quayShadow,(surfacePoint.xz+vec2(48.,180.))/vec2(96.,192.)).r;
          directLight.color*=1.-blocked;
        }`
          )
        )
        .replace(
          '#include <opaque_fragment>',
          `
        if(deckLocal.w>.11){
          // Balance the warm sunlight without colouring the weapon or sky.
          float beam=smoothstep(.10,.375,outgoingLight.r);
          outgoingLight*=mix(vec3(.895,1.,1.18),vec3(1.125,1.192,1.406),beam);
        }
        #include <opaque_fragment>
      `
        )
  }
}
