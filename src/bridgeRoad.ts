import * as T from 'three'
import { directions, type District, type Point } from './map'
import { createSeededRandom } from './random'
import type { Kit } from './props'
import { filterHighlights } from './specular'

// The bridge snakes across a sparse grid. Pack just its occupied cells into
// a small mask, keeping the asphalt scan continuous in world metres. Red is
// rubber/tar, green holds moisture and blue is worn ochre or white enamel.
type Pen = CanvasRenderingContext2D
const white = '#0000ff',
  ochre = '#000092'

function markings(c: Pen, map: District, p: Point) {
  const s = map.side,
    radius = s / 2
  const ways = directions.filter(([x, z]) => {
    if (map.at(p.x + x * s, p.z + z * s)) return true
    // Accumulated grit and a damp strip run along the rail, including
    // shoulders at bends. No markings cut across an open junction.
    c.save()
    c.rotate(Math.atan2(z, x))
    const apron = c.createLinearGradient(radius - 1.13, 0, radius, 0)
    apron.addColorStop(0, '#000000')
    apron.addColorStop(0.64, '#284500')
    apron.addColorStop(1, '#a3ad00')
    c.fillStyle = apron
    c.fillRect(radius - 1.13, -radius - 0.3, 1.5, s + 0.6)
    c.fillStyle = ochre
    c.fillRect(radius - 0.555, -radius - 0.3, 0.15, s + 0.6)
    c.restore()
    return false
  })
  // Stop bar and hatched buffers at the final checkpoint.
  if (Math.abs(p.z - map.arena.z) <= s + 0.01 && Math.abs(p.x - map.arena.x) <= s + 0.01) {
    if (p.z > map.arena.z && p.x === map.arena.x) {
      c.fillStyle = white
      c.fillRect(-2.905, 2.57, 5.81, 0.34)
      for (let j = -2; j <= 2; j++) c.fillRect(j * 1.18 - 0.38, 2.14, 0.76, 0.146)
    } else if (p.x !== map.arena.x && p.z <= map.arena.z) {
      const sign = Math.sign(p.x - map.arena.x)
      c.fillStyle = ochre
      for (let j = -3; j <= 3; j++) {
        c.save()
        c.translate(sign * 2.16, j * 0.94)
        c.rotate(-sign * 0.912)
        c.fillRect(-0.061, -0.72, 0.122, 1.44)
        c.restore()
      }
    }
    return
  }
  if (ways.length < 1 || ways.length > 2) return
  const [ax, az] = ways[0],
    [bx, bz] = ways[1] ?? [-ax, -az]
  const turn = ax * bz - az * bx
  function line(offset: number, width: number, color: string, dash = false) {
    c.lineWidth = width
    c.strokeStyle = color
    c.beginPath()
    if (turn) {
      const start = Math.atan2(-az, -ax),
        sweep = (turn * Math.PI) / 2
      const trim = dash ? 0.21 : -0.055
      c.arc(
        (ax + bx) * radius,
        (az + bz) * radius,
        radius + offset,
        start + sweep * trim,
        start + sweep * (1 - trim),
        turn < 0
      )
    } else {
      const half = dash ? 1.635 : radius + 0.3
      c.moveTo(az * offset - ax * half, -ax * offset - az * half)
      c.lineTo(az * offset + ax * half, -ax * offset + az * half)
    }
    c.stroke()
  }
  // A pair of wheel paths in each lane. Soft shoulders and thin tread ribs
  // replace the old raised strips, following the radius of the actual turn.
  for (const sign of [-1, 1]) {
    for (const lane of [0.91, 2.34]) {
      const offset = sign * lane
      line(offset, 0.53, '#1c0c00')
      line(offset, 0.296, '#281800')
      for (const rib of [-0.074, 0.014, 0.092]) line(offset + rib, 0.049, '#260400')
    }
  }
  line(0, 0.137, white, true)
}

function damage(c: Pen, p: Point, side: number) {
  const r = createSeededRandom(3107 + Math.round(p.x * 617 + p.z * 1411))
  const entry = p.x === 0 && p.z === 0
  // Saw-cut repairs with ragged seams. Keep each repair inside its cell.
  if (entry || r() < 0.32) {
    c.save()
    c.translate(entry ? 1.12 : r() * 3.2 - 1.6, entry ? -2.37 : r() * 3.4 - 1.7)
    c.rotate(0.22 * (r() - 0.5))
    const w = 0.48 + 0.69 * r(),
      d = 0.34 + 0.41 * r()
    c.beginPath()
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 20; i++) {
        const t = i / 10 - 1,
          burr = r() * 0.065
        const x = [w * t, w + burr, -w * t, -w - burr][k]
        const z = [-d - burr, d * t, d + burr, -d * t][k]
        c.lineTo(x, z)
      }
    }
    c.closePath()
    c.fillStyle = '#7a3100'
    c.fill()
    c.lineWidth = 0.051
    c.strokeStyle = '#d24500'
    c.stroke()
    c.restore()
  }
  if (entry || r() < 0.61) {
    const z = entry ? -2.86 : (r() - 0.5) * 3
    const reach = side * (0.25 + 0.2 * r())
    const slope = entry ? 0.42 : (r() - 0.5) * 1.62
    const phase = Math.PI * 2 * r()
    let at = 0,
      height = 0
    c.beginPath()
    for (let i = 0; i <= 50; i++) {
      const u = i / 25 - 1
      const v = z + slope * u + 0.105 * Math.sin(9 * u + phase) + 0.14 * r()
      c.lineTo(reach * u, v)
      if (i === 18) {
        at = reach * u
        height = v
      }
    }
    c.lineWidth = 0.089
    c.strokeStyle = '#3b2400'
    c.stroke()
    c.lineWidth = 0.029
    c.strokeStyle = '#ec2100'
    c.stroke()
    if (entry || r() < 0.5) {
      c.beginPath()
      c.moveTo(at, height)
      for (let j = 1; j <= 11; j++) c.lineTo(at - 0.067 * j + 0.13 * r(), height + 0.081 * j)
      c.lineWidth = 0.022
      c.strokeStyle = '#ba2200'
      c.stroke()
    }
  }
  // Localised wet hollows, varying in length and depth. A dry crown remains
  // between them so that low sun never lights the deck as a single mirror.
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate((r() - 0.5) * 4.74, (r() - 0.5) * 3.35)
    c.rotate((r() - 0.5) * 0.5)
    c.scale(0.29 + r() * 0.53, 0.62 + r() * 0.81)
    const falloff = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    falloff.addColorStop(0, i ? '#00a900' : '#00ed00')
    falloff.addColorStop(1, '#000000')
    c.fillStyle = falloff
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
}

// The texture uses canvas coordinates (+Z down). Tangent-space normals use
// their own continuous OpenGL UVs (-Z up) at the measured 3 m capture size.
function bridgeLayout(map: District, quality: number, c: Pen) {
  const cols = Math.ceil(Math.sqrt(map.cells.size))
  const tile = [128, 192, 256][quality],
    gap = 5
  const width = cols * tile,
    height = Math.ceil(map.cells.size / cols) * tile
  c.canvas.width = width
  c.canvas.height = height
  c.fillStyle = '#000'
  c.fillRect(0, 0, width, height)
  c.globalCompositeOperation = 'screen'
  const positions: number[] = [],
    uv: number[] = [],
    wear: number[] = [],
    indices: number[] = []
  const s = map.side,
    scale = (tile - 2 * gap) / s
  let i = 0
  for (const p of map.cells.values()) {
    const x = (i % cols) * tile,
      y = Math.floor(i / cols) * tile
    c.save()
    c.beginPath()
    c.rect(x, y, tile, tile)
    c.clip()
    c.translate(x + tile / 2, y + tile / 2)
    c.scale(scale, scale)
    markings(c, map, p)
    damage(c, p, s)
    c.restore()
    const first = i++ * 4
    for (const [a, b] of [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
    ]) {
      const u = p.x + (a - 0.5) * s,
        v = p.z + (b - 0.5) * s
      positions.push(u, 0, v)
      uv.push(u / 3, -v / 3)
      wear.push((x + gap + a * scale * s) / width, (y + gap + b * scale * s) / height)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('bridgeUv', new T.Float32BufferAttribute(wear, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// A rotated second reading breaks up the long fissure in Asphalt 02. Turn
// its tangent-space normal back with the inverse rotation before blending.
const aggregate = `
  vec2 asphaltUV = vMapUv;
  vec2 altUV = vec2(asphaltUV.y,-asphaltUV.x)*.813 + vec2(.157,.44);
  float band = sin(2.57*asphaltUV.x + sin(3.73*asphaltUV.y))
             + sin(1.97*asphaltUV.y - 1.13*asphaltUV.x);
  float rotationMix = smoothstep(-.49,.49,band);
  vec3 stone = mix(texture2D(map,asphaltUV).rgb,texture2D(map,altUV).rgb,rotationMix);
  vec2 arm = mix(texture2D(roughnessMap,asphaltUV).rg,
                 texture2D(roughnessMap,altUV).rg,rotationMix);
  float grain = smoothstep(.025,.23,stone.g);
  float mottle = smoothstep(.071,.146,texture2D(map,asphaltUV*.176+.42,3.).g);
  vec3 marks = texture2D(roadWear,vBridge).rgb;
  float tar = smoothstep(.53,.88,marks.r);
  float damp = smoothstep(.21,.88,marks.g + .29*(mottle-.5) + .15*(.5-grain));
  float chip = smoothstep(.22,.56,grain*.51 + mottle*.32 + arm.r*.28);
  float paint = smoothstep(.12,.53,marks.b) * (.18+.82*chip) * (1.-.91*tar);
  vec3 enamel = mix(vec3(.52,.273,.067),vec3(.615,.593,.483),smoothstep(.65,.92,marks.b));
  // Dark aggregate, new bitumen repairs and tyre rubber take on different
  // values without replacing the embedded grain with constant-colour bands.
  vec3 tarmac = stone * vec3(.737,.771,.863) * (.79+.25*arm.r) * (.83+.32*mottle);
  tarmac *= 1.-min(.88,marks.r*.93*(1.07-.16*grain));
  diffuseColor.rgb *= mix(tarmac,enamel*(.45+.49*grain),paint) * (1.-.32*damp);
`

const roughness = `
  float roadRough = clamp(.375+.573*arm.g+.069*(grain-.5),.58,.97);
  roadRough = mix(roadRough,.59,tar);
  roadRough = mix(roadRough,.72,paint);
  float roughnessFactor = mix(roadRough,.315+.10*grain,damp);
`

const normals = `
  vec3 turned = texture2D(normalMap,altUV).xyz * 2.-1.;
  vec3 grit = texture2D(normalMap,vNormalMapUv).xyz * 2.-1.;
  grit = mix(grit,vec3(-turned.y,turned.x,turned.z),rotationMix);
  grit.xy *= normalScale * (1.-.53*damp) * (1.-.29*paint) * (1.-.38*tar);
  normal = normalize(tbn*grit);
`

export function bridgeRoad(k: Kit, map: District) {
  const ctx = document.createElement('canvas').getContext('2d', { alpha: false })!
  const geometry = bridgeLayout(map, k.quality, ctx)
  const wear = new T.CanvasTexture(ctx.canvas)
  wear.flipY = false
  wear.anisotropy = k.quality ? 4 : 2
  const loader = new T.TextureLoader(k.manager)
  function scan(channel: 'diff' | 'nor_gl' | 'arm') {
    const res = channel !== 'arm' && k.quality === 2 ? 2 : 1
    const texture = loader.load(`./textures/asphalt_02_${channel}_${res}k.jpg`)
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.anisotropy = [2, 6, 12][k.quality]
    if (channel === 'diff') texture.colorSpace = T.SRGBColorSpace
    return texture
  }
  const material = new T.MeshStandardMaterial({
    map: scan('diff'),
    normalMap: scan('nor_gl'),
    normalScale: new T.Vector2(0.85, 0.85),
    roughnessMap: scan('arm'),
    envMapIntensity: 0.8,
  })
  material.name = 'pavement • asphalt_02'
  material.addEventListener('dispose', () => wear.dispose())
  material.customProgramCacheKey = () => 'kopru-asphalt-02'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.roadWear = { value: wear }
    shader.vertexShader =
      'attribute vec2 bridgeUv; varying vec2 vBridge;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvBridge = bridgeUv;')
    shader.fragmentShader =
      'uniform sampler2D roadWear; varying vec2 vBridge;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', aggregate)
        .replace('#include <roughnessmap_fragment>', roughness)
        .replace('#include <normal_fragment_maps>', normals)
    if (k.quality === 2) filterHighlights(shader)
  }
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Unkapanı Köprüsü • asfalt'
  mesh.receiveShadow = true
  k.scene.add(mesh)
}
