import { filterHighlights } from './specular'
import { camouflage } from './camouflage'
import * as T from 'three'
import { createModelLoader } from './modelLoader'
import { skins, weapons } from './data'

// Stable save slots. Five RetroFleshed models and ELIZION’s .44 in slot 3.
const files = [
  'pistol_sig_p226',
  'rev_colt_python_357',
  'pistol_glock_17',
  'pistol_desert_eagle_44',
  'rifle_m4a1_sopmod',
  'rifle_ak47_akm',
]
const library = await Promise.all(
  files.map(async (file) => {
    try {
      const { scene } = await createModelLoader().loadAsync('./equipment/' + file + '.glb')
      scene.updateMatrixWorld(true)
      const socket = (name: string) =>
        scene
          .getObjectByName('Socket_' + name)!
          .getWorldPosition(new T.Vector3())
          .multiplyScalar(1000)
      const grip = socket('Grip'),
        muzzle = socket('Muzzle')
      const parts: {
        name: string
        geometry: T.BufferGeometry
        material: T.MeshStandardMaterial
        origin: T.Vector3
      }[] = []
      scene.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        const name = o.name === 'gun_' + file ? 'Body' : o.name.slice(('gun_' + file + '_').length)
        const geometry = o.geometry.applyMatrix4(o.matrixWorld).scale(1000, 1000, 1000)
        parts.push({
          name,
          geometry,
          material: o.material,
          origin: o.getWorldPosition(new T.Vector3()).multiplyScalar(1000),
        })
      })
      if (!parts.some((p) => p.name === 'Body') || !muzzle.z) throw Error('Incomplete model')
      return { parts, grip, muzzle }
    } catch (e) {
      console.warn(file + ' yüklenemedi, yedek kullanılıyor', e)
      return null
    }
  })
)
export const needsBackup = library.some((m) => !m)

// Apply finishes to the painted metal. The local axes keep the pattern
// attached to each moving part throughout the reload.
function finish(mat: T.MeshStandardMaterial, skin: number) {
  mat.envMapIntensity = 1.22
  mat.metalness = 0.86
  mat.roughness = 0.9
  if (!skin) {
    mat.onBeforeCompile = filterHighlights
    return
  }
  const tile = skin >= 4 ? new T.CanvasTexture(camouflage(skin)) : null
  if (tile) {
    tile.wrapS = tile.wrapT = T.RepeatWrapping
    tile.colorSpace = T.SRGBColorSpace
    tile.anisotropy = 4
    mat.addEventListener('dispose', () => tile.dispose())
  }
  mat.customProgramCacheKey = () => 'vapur-finish-' + skin
  mat.onBeforeCompile = (s) => {
    filterHighlights(s)
    if (tile) s.uniforms.coatTex = { value: tile }
    s.uniforms.coatTone = { value: new T.Color(skins[skin].color) }
    s.vertexShader =
      'varying vec3 localCoat;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalCoat=position;')
    s.fragmentShader =
      (tile ? 'uniform sampler2D coatTex;' : '') +
      'varying vec3 localCoat;uniform vec3 coatTone;\n' +
      s.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        tile
          ? `
   #include <metalnessmap_fragment>
   vec2 uvCoat=vec2(localCoat.z+.17*localCoat.x,localCoat.y+.76*localCoat.x)/145.;
   vec3 paint=texture2D(coatTex,uvCoat).rgb;
   float lightness=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   float coverage=smoothstep(.003,.023,lightness)*.94;
   diffuseColor.rgb=mix(diffuseColor.rgb,paint*(.67+.55*sqrt(lightness)),coverage);
   metalnessFactor=mix(metalnessFactor,.12,coverage);
   roughnessFactor=mix(roughnessFactor,.58+roughnessFactor*.21,coverage);
   `
          : `
   #include <metalnessmap_fragment>
   vec2 p=localCoat.zy+vec2(localCoat.x*0.31,0.);
   float wave=sin(p.y*.45+sin(p.x*.13)*1.15+p.x*.052);
   float chips=fract(sin(dot(floor(p*vec2(.13,.24)),vec2(42.1,7.7)))*1434.86);
   float motif=${skin === 1 ? 'smoothstep(.42,.95,wave)' : skin === 2 ? 'step(.52,chips)' : 'smoothstep(.86,.99,cos(p.x*.34+sin(p.y*.32)*2.)*sin(p.y*.32))'};
   float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   float coverage=smoothstep(.08,.30,metalnessFactor+.18)*smoothstep(.006,.039,lum);
   diffuseColor.rgb=mix(diffuseColor.rgb,coatTone*(.34+lum*2.15)*mix(1.,.32,motif),coverage*.89);
   metalnessFactor=mix(metalnessFactor,${skin === 3 ? '.86' : '.51'},coverage);
   `
      )
  }
}

export function equipment(id: number, skin: number) {
  const kit = library[id]
  if (!kit) return null
  const rifle = id >= 4,
    rev = id === 1
  const root = new T.Group()
  root.name = weapons[id].name
  root.userData.source = files[id]
  root.scale.setScalar(0.001)
  function node(name: string) {
    const x = new T.Group()
    x.name = name
    root.add(x)
    return x
  }
  const frame = node('frame'),
    action = node(rev ? 'cylinder' : 'slide'),
    magazine = node('magazine'),
    hammer = rev ? node('hammer') : undefined,
    yoke = rev ? node('carrier') : null,
    chargingHandle = rifle ? node('chargingHandle') : undefined
  // Match the imported handhold and muzzle to the existing first-person rig.
  const offset = new T.Vector3(0, -kit.muzzle.y, -kit.grip.z)
  // The Eagle has independent UV layouts for the upper, lower and magazine.
  // Share texture clones across finishes within one rig, never between rigs.
  const maps = new Map<T.Texture, T.Texture>()
  const materials = new Map<string, T.MeshStandardMaterial>()
  function surface(srcMaterial: T.MeshStandardMaterial, name: string) {
    const painted = ['Body', 'Slide', 'Cylinder', 'Receiver'].includes(name)
    const sight = id === 3 && (name === 'FrontSight' || name === 'RearHardware')
    const slot = srcMaterial.uuid + (sight ? '-sight' : painted && skin ? '-coat' : '')
    const existing = materials.get(slot)
    if (existing) return existing
    const mat = srcMaterial.clone()
    for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'] as const) {
      const src = mat[key]
      if (!src) continue
      let copy = maps.get(src)
      if (!copy) {
        copy = src.clone()
        copy.anisotropy = 4
        maps.set(src, copy)
      }
      mat[key] = copy
    }
    finish(mat, painted ? skin : 0)
    if (id === 3) {
      // Blued sights stay legible against the polished slide in daylight.
      if (sight) mat.color.setHex(0x454a51)
      mat.metalness = sight ? 0.82 : 1
      mat.roughness = 1
      mat.envMapIntensity = sight ? 0.48 : 1.02
    }
    materials.set(slot, mat)
    return mat
  }
  if ((id === 1 || id === 5) && !skin) {
    const paint = surface(kit.parts[0].material, 'Body')
    // Preserve the scan's grain, but give pale hardwood a dark oil finish.
    paint.customProgramCacheKey = () => 'oiled-hardwood'
    paint.onBeforeCompile = (shader) => {
      filterHighlights(shader)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        float woodMask=smoothstep(.032,.15,diffuseColor.r-diffuseColor.b);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.35,.22),woodMask);
      `
      )
    }
  }
  for (const part of kit.parts) {
    const name = part.name
    if (name === 'Cylinder') action.position.copy(part.origin).add(offset)
    if (name === 'Hammer' && hammer) hammer.position.copy(part.origin).add(offset)
  }
  for (const part of kit.parts) {
    const name = part.name
    const parent =
      name === 'Slide' || name === 'RearHardware' || name === 'Cylinder'
        ? action
        : name === 'Hammer' && hammer
          ? hammer
          : name === 'Crane' && yoke
            ? yoke
            : name === 'Ammo_Visible' && rev
              ? action
              : name === 'Magazine' || name === 'Ammo_Visible'
                ? magazine
                : name === 'Charging_Handle' || name === 'Bolt'
                  ? chargingHandle!
                  : frame
    const g = part.geometry.clone().translate(offset.x, offset.y, offset.z)
    const m = new T.Mesh(g, surface(part.material, name))
    m.name = name
    m.position.copy(parent.position).negate()
    parent.add(m)
  }
  return {
    root,
    action,
    magazine,
    z: kit.muzzle.z + offset.z,
    sight: [23, 28, 19, 21, 73, 76][id],
    yoke,
    hammer,
    chargingHandle,
  }
}
