import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createSeededRandom } from './random'
import type { Kit } from './props'
import type { District } from './map'
import { facades } from './architecture'

const pi = Math.PI,
  white = 0xffffff
const names = ['trashbag', 'can_rusted', 'cardboard_box_01'] as const
type Prop = (typeof names)[number]

// All three CC0 Poly Haven scans are single meshes, reduced offline to
// 512 px WebP materials. Reserve their instance batches before the async
// load, so they obey the same distance culling as nearby facade details.
function objects(k: Kit) {
  const tie = new T.TorusGeometry(0.066, 0.007, 6, 17).rotateX(pi / 2)
  tie.userData.detail = true
  const slots = new Map<string, { geometry: T.BufferGeometry; material: T.MeshStandardMaterial }>()
  const loader = new GLTFLoader(k.manager)
  return (
    name: Prop,
    x: number,
    y: number,
    z: number,
    s: number,
    yaw: number,
    down = false,
    folded = false
  ) => {
    const key = folded ? name + '-folded' : name
    let obj = slots.get(key)
    if (!obj) {
      const geometry = new T.BufferGeometry(),
        material = new T.MeshStandardMaterial()
      geometry.userData.detail = true
      // Bounds are captured by the Kit at bake time, before data arrives.
      geometry.boundingSphere = new T.Sphere(new T.Vector3(), 0.82)
      geometry.boundingBox = new T.Box3(new T.Vector3(-0.31, -0.015, -0.31), new T.Vector3(0.31, 0.59, 0.31))
      geometry.setAttribute('position', new T.Float32BufferAttribute([], 3))
      let alive = true
      material.addEventListener('dispose', () => {
        alive = false
      })
      loader.load(
        './ruins/' + name + '.glb',
        (asset) => {
          const source = asset.scene.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
          if (!alive) {
            for (const v of Object.values(source.material)) if (v instanceof T.Texture) v.dispose()
            source.material.dispose()
            source.geometry.dispose()
            return
          }
          geometry.dispose()
          source.updateMatrix()
          geometry.copy(source.geometry).applyMatrix4(source.matrix)
          geometry.userData.detail = true
          material.copy(source.material)
          material.envMapIntensity = name === 'trashbag' ? 0.38 : 0.68
          if (name === 'trashbag') {
            // The wet highlights in the scan shouldn't turn into a white disk under the torch.
            material.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                '#include <roughnessmap_fragment>',
                '#include <roughnessmap_fragment>\nroughnessFactor = .38 + roughnessFactor*.62;'
              )
            }
            // Fold one side inward, pinching the opening. Keep the scan's UV seams.
            const pos = geometry.getAttribute('position')
            for (let i = 0; i < pos.count; i++) {
              const a = pos.getX(i),
                b = pos.getY(i),
                c = pos.getZ(i)
              const waist = 1 - 0.49 * Math.exp(-Math.pow((b - 0.489) * 38, 2))
              const crease =
                Math.exp(-Math.pow((a + 0.04 - b * 0.19) * 53, 2)) * Math.sin(Math.min(1, b * 2) * pi)
              pos.setXYZ(
                i,
                (a - 0.026) * waist + 0.026 + (folded ? 0.69 * b * b : 0),
                b * (folded ? 0.66 - 0.2 * a : 1),
                (c + 0.029) * waist - 0.029 + Math.sign(c) * 0.016 * crease
              )
            }
            geometry.computeBoundingSphere()
            geometry.computeBoundingBox()
            geometry.computeVertexNormals()
          }
          material.needsUpdate = true
          source.geometry.dispose()
          source.material.dispose()
        },
        undefined,
        () => console.warn('Dekor yüklenemedi', name)
      )
      obj = { geometry, material }
      slots.set(key, obj)
    }
    const r = s * (name === 'can_rusted' ? 0.295 : 1.24)
    k.sheet(k.shadow, white, x, y + 0.002, z, r * 0.66, r * 0.77, -pi / 2)
    k.sheet(k.shadow, white, x, y + 0.003, z, r, r * 1.25, -pi / 2)
    if (name === 'trashbag') {
      const tx = (0.026 + (folded ? 0.69 * 0.489 ** 2 : 0)) * s,
        tz = -0.029 * s
      k.part(
        tie,
        k.aged,
        folded ? 0x8e713e : 0x616465,
        x + tx * Math.cos(yaw) + tz * Math.sin(yaw),
        y + 0.489 * (folded ? 0.655 : 1) * s,
        z + tz * Math.cos(yaw) - tx * Math.sin(yaw),
        s,
        s,
        s,
        0,
        yaw,
        folded ? -0.14 : 0
      )
    }
    k.part(
      obj.geometry,
      obj.material,
      folded ? 0x928c80 : white,
      x,
      y + (down ? 0.062 * s : 0),
      z,
      s,
      s,
      s,
      down ? pi / 2 : 0,
      yaw
    )
  }
}

type Draw = (c: CanvasRenderingContext2D, r: () => number) => void
function grain(c: CanvasRenderingContext2D, r: () => number, n: number) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = i % 2 ? 'rgba(11,8,5,.34)' : 'rgba(223,213,186,.28)'
    c.fillRect(r() * 512, r() * 512, r() * 4, r() * 3)
  }
}
function print(draw: Draw, seed: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  draw(c.getContext('2d')!, createSeededRandom(seed))
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function news(hospital: boolean) {
  const front = print((c, r) => {
    c.fillStyle = '#c9c3ae'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = hospital ? '#285453' : '#802825'
    c.fillRect(14, 16, 484, 68)
    c.fillStyle = '#ede4cb'
    c.textAlign = 'center'
    c.font = 'bold 54px Georgia'
    c.fillText(hospital ? 'HALİÇ  +  ACİL' : 'HALİÇ POSTASI', 256, 70, 464)
    c.fillStyle = '#2a2725'
    c.font = 'bold 39px Arial'
    c.fillText(hospital ? 'VAKA TAKİP FORMU' : 'SEFERLER DURDU', 256, 132, 470)
    c.fillRect(18, 142, 476, 4)
    if (!hospital) {
      const g = c.createLinearGradient(0, 159, 0, 273)
      g.addColorStop(0, '#797e81')
      g.addColorStop(1, '#bfb6a8')
      c.fillStyle = g
      c.fillRect(17, 159, 300, 143)
      c.fillStyle = '#363539'
      for (let i = 0; i < 35; i++) {
        const h = r() * 36 + 21
        c.fillRect(17 + 8.6 * i, 302 - h, 9, h)
      }
      c.fillRect(152, 206, 35, 85)
      c.fillRect(148, 211, 43, 11)
      c.beginPath()
      c.moveTo(148, 206)
      c.lineTo(169, 164)
      c.lineTo(191, 206)
      c.fill()
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#ddc5a5'
        c.fillRect(155 + j * 8, 214, 4, 8)
      }
    }
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 42; j++) {
        if (!hospital && j < 20 && i < 3) continue
        c.fillStyle = j % 8 === 0 ? '#2a231f' : '#4e4841'
        c.fillRect(18 + i * 121, 155 + j * 8, 60 + r() * 51, j % 8 ? 3 : 5)
      }
    grain(c, r, 13000)
  }, 11)
  const back = print((c, r) => {
    c.fillStyle = '#b5b5a9'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#2f2e30'
    c.fillRect(19, 15, 474, 3)
    c.font = 'bold 21px Georgia'
    c.textAlign = 'center'
    c.fillText(
      hospital ? 'HALİÇ HASTANESİ  •  LABORATUVAR' : 'HALİÇ POSTASI     /     7. SAYFA',
      256,
      46,
      443
    )
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 52; j++) {
        c.fillStyle = j % 16 ? '#6b6860' : '#2e2a28'
        c.fillRect(19 + i * 158, 58 + j * 8, 95 + r() * 54, j % 16 ? 3 : 6)
      }
    c.fillStyle = '#8d887e'
    c.fillRect(170, 179, 164, 155)
    c.fillStyle = '#37352e'
    c.fillRect(185, 192, 134, 121)
    grain(c, r, 18000)
  }, 73)
  const sheet = document.createElement('canvas')
  sheet.width = 2048
  sheet.height = 1024
  const c = sheet.getContext('2d')!
  c.drawImage(front.image, 0, 0)
  c.drawImage(back.image, 512, 0)
  front.dispose()
  back.dispose()
  const labels = hospital
    ? ['HEMŞİRE GÖZLEM', 'ACİL TRİYAJ', 'KARDİYOLOJİ', 'KAN TETKİKİ', 'SEVK BELGESİ', 'NÖBET ÇİZELGESİ']
    : ['İSKELE BOŞALTILDI', 'KAYIP', 'SEFER SAATLERİ', 'HALİÇ GÜNLÜĞÜ', 'MESAİ BİTTİ', 'SON BASKI']
  for (let page = 0; page < 8; page++) {
    const rng = createSeededRandom(824 + page * 53)
    c.save()
    c.translate((page % 4) * 512, Math.floor(page / 4) * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    if (page >= 2) {
      c.fillStyle = ['#c6cabc', '#c9b49c', '#d0c5a7', '#b4c5ba'][page % 4]
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = ['#70413c', '#294954', '#39383e'][page % 3]
      c.fillRect(20, 12, 472, 5)
      c.fillRect(20, 86, 472, 3)
      c.font = hospital ? 'bold 35px Arial' : 'bold 46px Georgia'
      c.fillText(labels[page - 2], 23, 67, 453)
      c.strokeStyle = '#384341a3'
      c.lineWidth = 1.5
      if (hospital || page % 2 === 0) {
        for (let i = 0; i < 15; i++) c.fillRect(20, 104 + i * 24, 471, 1.5)
        for (let i = 0; i <= 7; i++) c.fillRect(20 + i * 67, 104, 1, 337)
        if (page === 4) {
          c.beginPath()
          c.moveTo(20, 278)
          for (let i = 0; i < 465; i++)
            c.lineTo(
              i + 20,
              278 + 4 * Math.sin(i * 0.23) + Math.exp(-((((i % 68) - 34) / 6) ** 2)) * Math.sin(i * 0.37) * 61
            )
          c.stroke()
        } else
          for (let i = 0; i < 20; i++) {
            const x = 24 + Math.floor(rng() * 7) * 67,
              y = 110 + Math.floor(rng() * 14) * 24
            c.fillRect(x, y, 30 + 24 * rng(), 5)
          }
        c.lineWidth = 6
        c.strokeStyle = page % 3 ? '#26426890' : '#78382e90'
        c.beginPath()
        c.arc(376, 382, 49, 0, 2 * pi)
        c.stroke()
        c.beginPath()
        c.moveTo(241, 395)
        c.bezierCurveTo(430, 283, 267, 490, 472, 390)
        c.stroke()
      } else {
        const columns = page === 3 ? 2 : 3,
          w = 460 / columns
        for (let col = 0; col < columns; col++)
          for (let line = 0; line < 34; line++) {
            c.fillStyle = line % 9 ? '#534637' : '#26232b'
            c.fillRect(26 + col * w, 110 + line * 11, w * (0.45 + 0.48 * rng()), line % 9 ? 3 : 6)
          }
        if (page === 3) {
          c.fillStyle = '#726863'
          c.fillRect(29, 117, 192, 211)
          c.fillStyle = '#282a25'
          c.beginPath()
          c.arc(122, 198, 54, 0, pi * 2)
          c.fill()
          c.fillRect(43, 265, 153, 54)
        }
      }
      grain(c, rng, 7900)
    }
    // Soaked edges, a tide line, torn corners and the broken fibre at a fold.
    const x = rng() * 512,
      y = rng() < 0.5 ? 2 : 510,
      radius = 152 + 211 * rng()
    const tide = c.createRadialGradient(x, y, 0, x, y, radius)
    tide.addColorStop(0, '#46331b85')
    tide.addColorStop(0.81, '#352e2056')
    tide.addColorStop(0.94, '#432b1a88')
    tide.addColorStop(1, '#54372900')
    c.fillStyle = tide
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#32261936'
    c.fillRect(251, 0, 3, 512)
    c.fillStyle = '#f1e3c84a'
    c.fillRect(254, 0, 6, 512)
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = '#000'
    for (let i = 0; i < 4; i++) {
      c.translate(512, 0)
      c.rotate(pi / 2)
      c.beginPath()
      c.moveTo(0, 0)
      const torn = page > 1 && rng() < 0.38 ? 80 : 14
      for (let j = 0; j <= 512; j += 4)
        c.lineTo(j, 2 + rng() * 8 + torn * (1 - j / 512) ** 8 * (0.62 + 0.38 * rng()))
      c.lineTo(512, 0)
      c.fill()
    }
    c.restore()
  }
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function flyer(warning: boolean, hospital: boolean) {
  return print(
    (c, r) => {
      const bg = warning ? '#963224' : '#cbbe9e',
        ink = warning ? '#e4d2a4' : '#261e1c'
      c.fillStyle = bg
      c.fillRect(0, 0, 512, 512)
      c.strokeStyle = ink
      c.lineWidth = 5
      c.strokeRect(13, 14, 486, 484)
      c.fillStyle = ink
      c.textAlign = 'center'
      c.font = '900 94px Arial'
      c.fillText(warning ? (hospital ? 'İZOLASYON' : 'YASAK BÖLGE') : 'KAYIP', 256, 105, 444)
      if (warning) {
        c.lineWidth = 23
        c.lineJoin = 'round'
        c.beginPath()
        c.moveTo(256, 147)
        c.lineTo(123, 339)
        c.lineTo(389, 339)
        c.closePath()
        c.stroke()
        c.font = '900 146px Arial'
        c.fillText('!', 256, 316)
      } else {
        c.fillStyle = '#817466'
        c.fillRect(123, 125, 266, 220)
        c.fillStyle = '#242222'
        c.beginPath()
        c.ellipse(256, 214, 61, 78, 0, 0, pi * 2)
        c.fill()
        c.beginPath()
        c.ellipse(256, 345, 117, 69, 0, pi, 2 * pi)
        c.fill()
      }
      c.fillStyle = ink
      c.font = 'bold 43px Arial'
      c.fillText(warning ? 'GİRİŞ YASAKTIR' : 'SON GÖRÜLDÜĞÜ YER', 256, 403, 447)
      c.font = 'bold 36px Arial'
      c.fillText(warning ? 'KARANTİNA' : 'KARAKÖY İSKELESİ', 256, 458, 444)
      grain(c, r, 18600)
      c.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 73; i++) {
        const x = 512 * r()
        c.beginPath()
        c.moveTo(x - 24, 512)
        c.lineTo(x, 512 - (5 + 38 * r() + x * x * 0.00017))
        c.lineTo(x + 11, 512)
        c.fill()
      }
      for (let i = 0; i < 133; i++) c.fillRect(r() * 512, r() * 512, 1 + r() * 13, r() * 4)
    },
    warning ? 9 : 7
  )
}

// A lifted corner, a creased spine and a distorted silhouette keep the
// printed matter readable against both glancing flashlight and sidelight.
function paper(loose: boolean, page = 0) {
  const geo = new T.PlaneGeometry(1, 1, 7, 6),
    a = geo.attributes.position
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i)
    const curl = Math.max(0, x - y - 0.47) ** 2
    if (loose) {
      const uv = geo.attributes.uv
      uv.setXY(i, (uv.getX(i) + (page % 4)) * 0.25, (uv.getY(i) + 1 - Math.floor(page / 4)) * 0.5)
    }
    const lift = loose
      ? 0.016 + 0.056 * Math.abs(x) + 0.038 * Math.exp(-Math.abs(x * 23)) + 0.017 * Math.sin(x * 14 + y * 8)
      : 0.002 + 0.006 * Math.cos(y * 62 + x * 3)
    a.setXYZ(
      i,
      x + 0.011 * Math.sin(y * 27),
      y + 0.012 * Math.sin(x * 14),
      lift + curl * (loose ? 0.47 : 0.23)
    )
  }
  geo.computeVertexNormals()
  return geo
}

function spill(c: CanvasRenderingContext2D, r: () => number) {
  for (let i = 0; i < 1000; i++) {
    const a = 2 * pi * r(),
      d = r() ** 2 * 0.94
    const x = 256 + Math.cos(a) * 219 * d,
      y = 256 + Math.sin(a) * 198 * d
    c.fillStyle = 'rgba(238,232,221,' + (0.21 + r() * 0.77) + ')'
    c.beginPath()
    const rad = (1 - d) ** 2 * r() * 54 + 1
    c.ellipse(x, y, rad * 0.7, rad * 1.3, a, 0, 2 * pi)
    c.fill()
  }
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 2300; i++) c.fillRect(512 * r(), 512 * r(), r() * 8, r() * 6)
}
function handprint(c: CanvasRenderingContext2D, r: () => number) {
  c.fillStyle = '#f0dbcf'
  c.beginPath()
  c.ellipse(249, 262, 78, 98, -0.16, 0, pi * 2)
  c.fill()
  for (let i = 0; i < 5; i++) {
    const x = 132 + i * 52,
      y = [221, 128, 102, 126, 167][i]
    c.beginPath()
    c.ellipse(x, y, i === 0 ? 28 : 20, 74 + r() * 24, (i - 2) * 0.253, 0, pi * 2)
    c.fill()
  }
  for (let j = 0; j < 320; j++) {
    const x = 168 + r() * 161
    c.fillStyle = 'rgba(193,163,134,' + r() * 0.37 + ')'
    c.fillRect(x, 246 + r() * 63, 1 + r() * 5, 33 + r() ** 3 * 174)
  }
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 4400; i++) {
    c.fillStyle = 'rgba(0,0,0,' + r() + ')'
    c.fillRect(r() * 512, r() * 512, r() * 7, r() * 14)
  }
}
function scrawl(c: CanvasRenderingContext2D, r: () => number) {
  c.fillStyle = '#f9edce'
  c.font = 'italic 900 162px Arial'
  c.save()
  c.translate(42, 284)
  c.rotate(-0.15)
  c.fillText('KAÇ', 0, 0, 425)
  c.restore()
  c.strokeStyle = '#fff3dc'
  c.lineWidth = 12
  c.beginPath()
  c.moveTo(62, 313)
  c.lineTo(439, 249)
  c.lineTo(148, 317)
  c.stroke()
  for (let i = 0; i < 39; i++) {
    c.fillStyle = 'rgba(246,225,204,.75)'
    c.fillRect(69 + r() * 342, 280 + r() * 35, 1 + r() * 3, r() ** 3 * 116)
  }
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 7500; i++) c.fillRect(r() * 512, r() * 512, r() * 6, r() * 4)
}

// Fracture the corners of each chunk, leaving broad, worn flat planes
// for lamplight and exposing the aggregate underneath the painted face.
function shard(seed: number) {
  const g = new T.DodecahedronGeometry(0.5),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const t = Math.sin(87 * x + 124 * y + 129 * z + seed)
    p.setXYZ(i, x * (0.9 + t * 0.26), y * (0.76 + t * 0.24), z * (0.89 - t * 0.27))
  }
  g.computeVertexNormals()
  g.userData.detail = true
  return g
}

export function ruins(k: Kit, map: District) {
  const r = createSeededRandom(230 + k.index),
    street = k.index < 2,
    hospital = k.index === 2,
    vault = k.index === 3,
    dock = k.index === 4
  const place = objects(k),
    s = map.side,
    slab = shard(12)
  const chips = new T.TetrahedronGeometry(0.5)
  const signs = !vault && !dock
  const pages = Array.from({ length: 8 }, (_, i) => paper(true, i)),
    pasted = paper(false)
  let nextPage = k.index * 2
  const ink = (map: T.Texture) =>
    new T.MeshStandardMaterial({ map, roughness: 0.81, alphaTest: 0.42, side: T.DoubleSide })
  const paperMat = vault ? null : ink(news(hospital)),
    missing = signs ? ink(flyer(false, hospital)) : null
  const quarantine = signs ? ink(flyer(true, hospital)) : null
  const decal = (map: T.Texture) =>
    new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.39, depthWrite: false, opacity: 0.87 })
  const stain = decal(print(spill, 32)),
    red = 0x56180f
  const palm = signs ? decal(print(handprint, 546)) : null
  const paint = signs ? decal(print(scrawl, 6)) : null
  const papers = (x: number, z: number, count: number, span: number) => {
    if (!paperMat) return
    for (let i = 0; i < count; i++) {
      const scale = (hospital ? 0.207 : 0.244) + r() * (hospital ? 0.079 : 0.161),
        dx = x + span * (r() - 0.5),
        dz = z + span * (r() - 0.5)
      k.part(
        pages[nextPage++ % 8],
        paperMat,
        [0x998f79, 0xcecab9, 0xb2b7a7][i % 3],
        dx,
        0.002 + i * 0.002,
        dz,
        scale,
        scale * 1.31,
        scale,
        -pi / 2,
        pi * r()
      )
      k.sheet(k.shadow, white, dx, 0.003, dz, scale * 1.6, scale * 1.9, -pi / 2)
    }
  }
  const fragments = (x: number, z: number, n: number, sidewalk = false) => {
    const y = sidewalk ? 0.104 : vault ? -0.026 : 0
    for (let i = 0; i < n; i++) {
      const t = r(),
        angle = r() * pi * 2,
        dx = x + Math.cos(angle) * t * 0.91,
        dz = z + Math.sin(angle) * t * (sidewalk ? 0.34 : 0.72)
      const size = (0.21 + r() * 0.37) * (1 - 0.76 * t)
      const height = size * (0.38 + r() * 0.55)
      const tone = [0x876c5c, 0x5d584d, 0xa19381, 0x756f66][i % 4]
      if (vault) {
        k.rubble(dx, y + 0.009, dz, size, tone, r)
        continue
      }
      k.part(
        slab,
        k.stone,
        tone,
        dx,
        y + height * 0.17,
        dz,
        size,
        height,
        size * 0.85,
        r() * 0.55,
        r() * pi,
        r() * 0.51
      )
    }
    k.sheet(k.shadow, white, x, y + 0.003, z, 2.49, 1.63, -pi / 2)
  }

  const posters = createSeededRandom(137 + k.index + map.chapter * 71)
  const used: { x: number; z: number; type: string }[] = []
  map.walls.forEach((wall, i) => {
    k.at(wall, (-wall.dir * pi) / 2)
    const early = Math.abs(wall.z) < s * 1.1
    const start = map.chapter === 0 && wall.z === 0 && wall.dir === 1
    const next = wall.z === -s && wall.dir === 1
    const side = wall.dir === 1 ? 1 : -1
    const canUse = (type: string, range = 2.1) =>
      !used.some((o) => o.type === type && Math.hypot(wall.x - o.x, wall.z - o.z) < range * s)
    const mark = (type: string) => used.push({ x: wall.x, z: wall.z, type })
    if (street) {
      const face = facades.get(wall)
      if (face === 'gate') return
      const angle = (posters() - 0.5) * 0.3
      if (face === 'residence') {
        if (canUse('missing', 2.6) && (posters() < 0.37 || start)) {
          k.part(
            pasted,
            missing!,
            0xd3c29e,
            -2.29,
            1.76 + posters() * 0.24,
            0.178,
            0.457,
            0.613,
            0.349,
            0,
            0,
            angle
          )
          mark('missing')
        }
      } else if (face === 'closed') {
        // Put different stories on successive street fronts. Even a pair
        // of corners facing one another share the same exclusion radius.
        const x = next ? 1.84 : start ? -1.58 : (posters() - 0.5) * 3.91
        if (start) {
          k.sheet(palm!, red, x, 1.331, 0.304, 0.473, 0.571, 0, 0, -0.17)
          k.sheet(stain, 0x492314, x - 0.26, 1.055, 0.302, 0.646, 0.897, 0, 0, 0.07)
          mark('palm')
        } else if (next || (canUse('warning') && posters() < 0.35)) {
          k.part(
            pasted,
            quarantine!,
            0xeadcc8,
            x,
            1.673 + posters() * 0.24,
            0.305,
            0.546,
            0.769,
            0.373,
            0,
            0,
            angle
          )
          mark('warning')
        } else if (canUse('missing', 2.6) && posters() < 0.4) {
          k.part(
            pasted,
            missing!,
            0xc2baa4,
            x,
            1.141 + posters() * 0.48,
            0.305,
            0.441,
            0.602,
            0.399,
            0,
            0,
            angle
          )
          mark('missing')
        } else if (canUse('palm') && posters() < 0.27) {
          k.sheet(palm!, red, x, 1.16 + posters() * 0.536, 0.303, 0.497, 0.61, 0, 0, angle)
          mark('palm')
        }
        if (next || (canUse('scrawl', 3.2) && posters() < 0.18)) {
          k.sheet(
            paint!,
            0xa9341d,
            x > 0 ? -0.15 : -1.42,
            1.043 + posters() * 0.27,
            0.309,
            1.404,
            1.223,
            0,
            0,
            0.021
          )
          mark('scrawl')
        }
      }
      if ((next || (!early && posters() < 0.31)) && canUse('bags', 1.91)) {
        const x = next ? 1.46 : posters() * 2 - 0.99
        const n = next ? 2 : 1 + Math.floor(posters() * 3)
        for (let j = 0; j < n; j++) {
          const scale = 0.7 + r() * 0.431
          place('trashbag', x + 0.484 * j, 0.099, 0.67 + r() * 0.117, scale, r() * pi * 2, false, j === 1)
        }
        place('can_rusted', x - 0.12, 0.003, 1.376, 1.04, r() * pi, true)
        papers(x + 0.49, 1.63, 1 + Math.floor(posters() * 2), 0.71)
        mark('bags')
      } else if ((start || (!early && posters() < 0.17)) && canUse('box', 1.85)) {
        const left = start ? -1.195 : posters() * 2.7 - 1.35
        place('cardboard_box_01', left, 0.104, 0.71, 0.889 + r() * 0.16, r() * pi)
        if (!start && r() < 0.55) place('cardboard_box_01', left + 0.572, 0.106, 0.71, 0.715, r() * pi)
        mark('box')
      }
      // Rubble clusters are localized to fractured thresholds and gutters.
      if (i % 3 === 0 || early) {
        fragments(start ? -0.76 : next ? -1.92 : side * 1.65, 0.685, 9, true)
        k.sheet(stain, 0x241d18, 0, 0.105, 0.755, s * 1.25, 0.91, -pi / 2)
      }
      if (i % 4 === 0 || next) {
        fragments(next ? 1.12 : 0.367, 1.41, 15)
        k.sheet(stain, 0x211b17, 0.253, 0.006, 1.49, 4.8, 1.06, -pi / 2)
      }
      if (i % 3 === 1 || early) {
        for (let j = 0; j < 16; j++) {
          const x = s * (r() - 0.5),
            z = 1.155 + r() ** 3 * 0.941,
            w = 0.015 + r() * 0.118
          k.part(
            chips,
            k.glass,
            j % 3 ? 0x8fb0ae : 0x4d6057,
            x,
            0.017,
            z,
            w,
            0.02,
            w * 1.6,
            r() * 0.12,
            r() * pi
          )
        }
      }
    } else if (hospital) {
      if ((i % 4 === 1 || start) && i % 3 !== 0) {
        const x = i % 2 ? 1.34 : -1.83
        if (i % 3 === 1) k.part(pasted, quarantine!, white, x, 1.993, 0.14, 0.52, 0.678, 0.35, 0, 0, -0.08)
        else k.part(pasted, missing!, 0xd1ccb9, x, 1.794, 0.142, 0.398, 0.556, 0.42, 0, 0, 0.117)
      }
      if (i % 3 === 0 || next) {
        const dx = i % 2 ? -0.907 : 0.287
        k.sheet(palm!, red, dx + 0.191, 1.672, 0.33, 0.517, 0.683, 0, 0, 0.344)
        k.sheet(stain, red, dx - 0.268, 0.672, 0.3, 0.884, 1.652)
        k.sheet(stain, red, dx, 0.009, 0.457, 1.61, 1.23, -pi / 2)
      }
      if (i % 5 === 2 || start) papers(start ? -1.77 : 1.264, 0.761, 4, 0.78)
    } else if (vault) {
      if (i % 3 === 0 || early) fragments(2.34, 0.56, 12)
      // The vault material handles patina and capillary rise in world space.
    } else if (dock) {
      if ((i % 6 === 0 || early) && canUse('cargo', 1.83)) {
        const x = posters() * 3 - 1.91,
          count = 1 + Math.floor(posters() * 3)
        for (let j = 0; j < count; j++)
          place('cardboard_box_01', x + j * 0.472, 0.004, 0.536, 0.57 + r() * 0.4, r() * 0.6)
        place('can_rusted', x + 0.76, 0.003, 1.041, 0.9, r() * pi, true)
        mark('cargo')
      }
      if (i % 4 === 1) papers(-0.847, 1.591, 2, 1.227)
    }
  })
  if (k.index < 3) {
    // Windblown paperwork, a ruptured glass trail and dried streaks mark
    // where the perimeter failed, without occupying any movement volume.
    k.at(map.arena)
    for (const sign of [-1, 1]) {
      const x = sign * s * (sign === 1 ? 0.8 : 1.03),
        z = -s * (sign === 1 ? 1.11 : 0.73)
      papers(x, z, sign === 1 ? 4 : 8, 2.72)
      k.sheet(stain, hospital ? 0x732015 : 0x32201b, x, 0.009, z, 1.73, 3.183, -pi / 2, sign * 0.641)
      for (let j = 0; j < 4; j++) {
        k.sheet(stain, red, x - sign * j * 0.58, 0.01, z + j * 0.61, 0.403, 0.781, -pi / 2, r() * pi)
        const size = 0.028 + r() * 0.101
        k.part(
          chips,
          k.glass,
          0x8dbfb3,
          x + 0.335 * r(),
          0.013,
          z + j * 0.28,
          size,
          0.015,
          size * 1.4,
          0,
          r() * pi
        )
      }
    }
  }
  if (vault) return
  for (const [i, p] of map.props.entries()) {
    k.at(p)
    const x = p.x > 0 ? -1 : 1
    if (hospital) {
      papers(x * 0.649, 0.894, 6, 1.295)
      k.sheet(stain, red, x * 0.414, 0.007, 1.264, 1.183, 2.193, -pi / 2, -0.36)
      k.sheet(stain, red, x * 0.759, 0.007, 1.774, 0.43, 1.926, -pi / 2, 0.124)
    } else {
      papers(x * 1.21, 2.37, 3, 1.46)
      place('can_rusted', x * 0.731, 0.003, 2.349, 0.93, r() * pi, true)
      k.sheet(stain, 0x241e19, x * 0.437, 0.006, 2.197, 1.994, 1.463, -pi / 2)
      if (!i)
        for (let j = 0; j < 16; j++) {
          const w = 0.015 + r() * 0.051
          k.part(
            chips,
            k.glass,
            0x8aa7ab,
            x * (r() * 0.84 + 0.384),
            0.013,
            2.094 + r() * 0.654,
            w,
            0.006,
            w * 1.69,
            0,
            r() * pi
          )
        }
    }
  }
  k.at({ x: 0, z: 0 })
  if (!dock) {
    papers(hospital ? 0.845 : -0.616, -2.847, 2, 1.15)
    k.sheet(
      stain,
      hospital ? red : 0x231e1c,
      hospital ? -0.866 : 1.38,
      0.008,
      -3.825,
      hospital ? 1.13 : 2.7,
      1.627,
      -pi / 2,
      0.376
    )
  }
}
