import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Run } from './game'
import type { Kit } from './props'
import { createSeededRandom } from './random'

// A cutout twig for EZ Tree's crossed cards. The upper edge of a card
// carries the growing tip. Its transparent pixels never write depth.
function leafSpray() {
  const c = document.createElement('canvas')
  c.width = c.height = 384
  const g = c.getContext('2d')!,
    rng = createSeededRandom(601)
  const branch = (x: number, y: number, angle: number, length: number, width: number) => {
    const u = x + Math.sin(angle) * length,
      v = y - Math.cos(angle) * length
    g.lineWidth = width
    g.strokeStyle = '#665339'
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(u, v)
    g.stroke()
    return [u, v]
  }
  const leaf = (x: number, y: number, angle: number) => {
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    const scale = 0.58 + 0.65 * rng()
    g.scale(scale, scale)
    const shade = 375 + Math.floor(rng() * 280)
    g.fillStyle = 'hsl(' + Math.floor(52 + rng() * 28) + ' 46% ' + shade / 10 + '%)'
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(-17, -10)
    g.lineTo(-10, -13)
    g.lineTo(-23, -30)
    g.lineTo(-8, -26)
    g.lineTo(-11, -39)
    g.lineTo(-6, -36)
    g.lineTo(0, -55)
    g.lineTo(8, -32)
    g.lineTo(12, -36)
    g.lineTo(9, -23)
    g.lineTo(23, -29)
    g.lineTo(12, -14)
    g.lineTo(16, -10)
    g.closePath()
    g.fill()
    g.lineWidth = 1.3
    g.strokeStyle = '#f9f6b87a'
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(0, -46)
    for (const dir of [-1, 1]) {
      g.moveTo(0, -8)
      g.lineTo(dir * 16, -24)
      g.moveTo(0, -17)
      g.lineTo(dir * 7, -31)
    }
    g.stroke()
    g.restore()
  }
  let x = 192,
    y = 383
  for (let j = 0; j < 8; j++) {
    ;[x, y] = branch(x, y, (rng() - 0.5) * 0.26, 39, 5.4 - j * 0.48)
    for (const s of [-1, 1]) {
      let u = x,
        v = y
      const a = s * (1.32 - 0.1 * j + rng() * 0.23)
      for (let i = 0; i < 4 - j * 0.29; i++) {
        ;[u, v] = branch(u, v, a, 32, 2.4 - i * 0.38)
        for (const sign of [-1, 1]) leaf(u, v, a + sign * (0.38 + rng() * 0.82))
      }
      leaf(u, v, a)
    }
  }
  leaf(x, y, 0)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function grove(k: Kit, r: Run, clock: T.Uniform<number>) {
  const { trees } = r.map
  const quality = r.profile.quality
  const loader = new T.TextureLoader(k.manager)
  const channel = (key: string) => {
    const t = loader.load('./trees/bark_platanus_' + key + '_1k.jpg')
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.flipY = false
    t.anisotropy = quality === 2 ? 4 : 1
    if (key === 'diff') t.colorSpace = T.SRGBColorSpace
    return t
  }
  const bark = new T.MeshStandardMaterial({ map: channel('diff'), roughness: 1 })
  if (quality === 2) {
    bark.normalMap = channel('nor_gl')
    bark.roughnessMap = channel('arm')
  }
  const foliage = new T.MeshStandardMaterial({
    map: leafSpray(),
    side: T.DoubleSide,
    alphaTest: 0.39,
    roughness: 0.87,
    emissive: 0x161606,
  })
  if (quality > 0) {
    const sway = !r.profile.reduced
    foliage.customProgramCacheKey = () => 'plane-canopy-' + Number(sway)
    foliage.onBeforeCompile = (shader) => {
      shader.uniforms.gust = clock
      shader.vertexShader =
        'uniform float gust;varying float leafTip;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      leafTip=uv.y*smoothstep(1.,5.3,position.y);
      ${
        sway
          ? `
      float phase=gust*1.4 + instanceMatrix[3].x*.57 + position.y*.36;
      float flutter=sin(gust*4.2+position.z*5.+position.x*2.3);
      transformed.x+=.047*uv.y*sin(phase+position.z*.8);
      transformed.z+=.036*uv.y*sin(phase*1.45+position.x);
      transformed.y+=.017*leafTip*flutter;
      `
          : ''
      }
    `
        )
      // Add transmission only inside the directional-light pass, after
      // the shadow lookup. Keep shade between overlapping leaf clusters.
      const chunk = T.ShaderChunk.lights_fragment_begin
      const at = chunk.indexOf('RE_Direct(', chunk.indexOf('getDirectionalLightInfo('))
      if (at < 0) return
      const transmission = `
        reflectedLight.directDiffuse += diffuseColor.rgb*directLight.color
          *(.09+.22*leafTip)*max(0.,-dot(geometryNormal,directLight.direction))
          *(.33+.67*pow(max(0.,dot(-geometryViewDir,directLight.direction)),3.));
      `
      shader.fragmentShader =
        'varying float leafTip;\n' +
        shader.fragmentShader.replace(
          '#include <lights_fragment_begin>',
          chunk.slice(0, at) + transmission + chunk.slice(at)
        )
    }
  }
  const slots = [bark, foliage].map((mat, j) => {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute([], 3))
    const batch = new T.InstancedMesh(geo, mat, trees.length)
    batch.name = j ? 'Çınar yaprakları' : 'Çınar gövdeleri'
    batch.visible = false
    batch.castShadow = quality > 0
    batch.receiveShadow = true
    k.scene.add(batch)
    const pivot = new T.Object3D()
    for (const [i, t] of trees.entries()) {
      pivot.position.set(t.x, 0.02, t.z)
      pivot.rotation.y = t.rotation
      pivot.scale.set(t.size, t.size, t.size)
      if (t.size === 0.84) {
        pivot.scale.x = 0.66
        pivot.scale.z = 0.67
      }
      pivot.updateMatrix()
      batch.setMatrixAt(i, pivot.matrix)
      if (j)
        batch.setColorAt(
          i,
          new T.Color(
            r.theme === 1 ? [0xffbc61, 0xf5a844, 0xedce7a][i % 3] : [0x8ca08a, 0x99a577, 0x8b9360][i % 3]
          )
        )
    }
    return batch
  })
  const rng = createSeededRandom(990 + r.index)
  for (const t of trees) {
    k.at(t, t.rotation)
    k.contact(0, 0.016, 0, 2.16, 1.94)
    k.pipe(0x37291f, 0, 0.021, 0, 1.23, 0.045)
    // Low iron surrounds and a thin scatter of dry leaves.
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      k.box(k.aged, 0x393e39, 0.62 * Math.sin(a), 0.062, 0.62 * Math.cos(a), 0.34, 0.114, 0.111, 0, a)
    }
    for (let j = 0; j < (quality ? 35 : 10); j++) {
      const a = rng() * 6.28,
        d = 0.55 + rng() * (t.size === 0.84 ? 1.03 : 1.78)
      k.box(
        k.flat,
        j % 3 ? 0x9a612d : 0xce9448,
        Math.sin(a) * d,
        0.029,
        Math.cos(a) * d,
        0.064,
        0.009,
        0.107,
        0.11,
        rng() * 6,
        0.2
      )
    }
  }
  let live = true
  new GLTFLoader(k.manager).load('./trees/plane' + (quality === 2 ? '' : '-low') + '.glb', (gltf) => {
    gltf.scene.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      o.material.dispose()
      if (!live) {
        o.geometry.dispose()
        return
      }
      const batch = slots[o.name === 'bark' ? 0 : 1]
      batch.geometry.dispose()
      batch.geometry = o.geometry
      batch.computeBoundingSphere()
      batch.visible = true
      if (o.name === 'bark') {
        bark.roughness = o.userData.roughness
        bark.normalScale.setScalar(o.userData.normalScale)
      }
    })
  })
  return () => {
    live = false
  }
}
