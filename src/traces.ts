import * as T from 'three'
import type { District } from './map'
import { createSeededRandom } from './random'

// Low-frequency ground marks must stay anchored to the actual parked
// vehicles and walls. Store dirt, moisture and spills in separate channels.
// A 2.5 cm texel resolves a shoe print. Scanned grain supplies the micro detail.
export function weatherFloor(mat: T.MeshStandardMaterial, map: District) {
  const rng = createSeededRandom(2668 + map.index)
  const c = document.createElement('canvas'),
    k = c.getContext('2d')!
  const px = 40,
    left = -32,
    top = -76,
    w = 56,
    h = 88
  c.width = w * px
  c.height = h * px
  k.fillStyle = '#000'
  k.fillRect(0, 0, c.width, c.height)
  k.scale(px, px)
  k.translate(-left, -top)
  k.globalCompositeOperation = 'screen'
  function wash(x: number, z: number, a: number, b: number, tone: string, angle = 0) {
    k.save()
    k.translate(x, z)
    k.rotate(angle)
    k.scale(a, b)
    const gradient = k.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, tone)
    gradient.addColorStop(0.6, tone + '73')
    gradient.addColorStop(1, tone + '00')
    k.fillStyle = gradient
    k.fillRect(-1, -1, 2, 2)
    k.restore()
  }
  const ward = map.index === 2,
    rain = map.index === 0
  for (const wall of map.walls) {
    k.save()
    k.translate(wall.x, wall.z)
    k.rotate((wall.dir * Math.PI) / 2)
    const edge = ward ? 0.17 : 0.92
    if (rain) {
      // Dark channels sit beside the real curb, even along route turns.
      // Keep this out of the shared random stream used by the footprints.
      const flow = createSeededRandom(1027 + Math.round(wall.x * 173 + wall.z * 43))
      for (let j = 0; j < 5; j++) {
        wash(
          (flow() - 0.5) * map.side,
          1.24 + 0.26 * flow(),
          0.7 + flow(),
          0.22 + flow() * 0.33,
          '#009f00',
          0.16 * flow() - 0.08
        )
      }
    }
    for (let j = 0; j < 16; j++) {
      const x = (rng() - 0.5) * map.side
      wash(
        x,
        edge + (rng() - 0.5) * 0.28,
        0.4 + 0.5 * rng(),
        0.17 + 0.25 * rng(),
        rain ? '#345202' : '#471104'
      )
      for (let i = 0; i < 7; i++) {
        const u = 0.025 + rng() * 0.062
        wash(x + rng() * 0.41, edge + rng() * 0.38, u, u * 0.78, '#5f290b')
      }
    }
    k.restore()
  }
  map.props.forEach((p, i) => {
    k.save()
    k.translate(p.x, p.z)
    k.rotate(-(i === 0 && rain ? 0.142 : i === 1 ? 3.123 : -0.047))
    const cart = !i && map.index === 1
    if (!cart)
      for (const side of [-1, 1]) {
        const x = side * (ward ? 0.323 : 0.721),
          span = ward ? 0.032 : 0.161
        const slope = (rng() - 0.5) * 0.035
        for (let j = 0; j < 77; j++) {
          const z = ward ? -0.77 + j * 0.042 : 1.19 + j * 0.056
          const path = x + z * z * slope
          k.save()
          k.translate(path, z)
          k.rotate(-Math.atan(2 * z * slope))
          k.globalAlpha = (1 - j / 77) * (0.45 + rng() * 0.54)
          k.fillStyle = ward ? '#713555' : '#653819'
          k.fillRect(-span * 0.5, -0.032, span, 0.061)
          if (!ward)
            for (const flank of [-1, 1]) {
              k.rotate(0.31 * flank)
              k.fillStyle = '#5f2b14'
              k.fillRect(flank * span * 0.32 - 0.04, -0.006, 0.08, 0.032)
            }
          k.restore()
        }
        for (const z of [-1, 1]) wash(x, z * (ward ? 0.69 : 1.28), 0.26, 0.43, '#985727')
      }
    const leak = ward ? '#7339bd' : cart ? '#77176a' : '#737f4a'
    for (let j = 0; j < 29; j++) {
      const x = (rng() - 0.5) * 1.8,
        z = (rng() - 0.5) * 1.06 + 1.21,
        u = 0.046 + 0.162 * rng() ** 2
      wash(x, z, u * 1.4, u, leak, 2 * rng())
    }
    if (ward || i === 1) {
      // A fading trail of alternating heels and broken treads.
      const dir = p.x > 0 ? -1 : 1
      for (let j = 0; j < 10; j++) {
        const side = j % 2 ? 1 : -1
        k.save()
        k.translate(dir * (0.62 + j * 0.17) + side * 0.116, 1.06 - j * 0.41)
        k.rotate(0.25 * dir - 0.115 * side)
        k.globalAlpha = (1 - j * 0.078) * 0.83
        k.fillStyle = ward ? '#ae3fcb' : '#934939'
        k.fillRect(-0.038, 0.062, 0.076, 0.072)
        for (let t = 0; t < 4; t++) k.fillRect(-0.053, -0.112 + t * 0.034, 0.106, 0.026)
        k.restore()
      }
    }
    k.restore()
  })
  const mapTexture = new T.CanvasTexture(c)
  mapTexture.flipY = false
  mapTexture.anisotropy = 4
  mat.addEventListener('dispose', () => mapTexture.dispose())
  const prepare = mat.onBeforeCompile.bind(mat),
    cacheKey = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => cacheKey + '-wear' + map.index
  mat.onBeforeCompile = (shader, renderer) => {
    prepare(shader, renderer)
    shader.uniforms.trafficMap = { value: mapTexture }
    shader.fragmentShader =
      'uniform sampler2D trafficMap;\n' +
      shader.fragmentShader.replace(
        'float wet=waterFilm*poolCoverage;',
        `
      vec2 traceUv=(surfacePoint.xz+vec2(32.,76.))/vec2(56.,88.);
      vec3 trace=texture2D(trafficMap,traceUv).rgb*(1.-smoothstep(.07,.18,surfacePoint.y));
      float tracks=smoothstep(.02,.79,trace.r*(.42+.81*arm.r+.34*micro));
      float wet=waterFilm*clamp(poolCoverage+trace.g*(.29+.44*micro),0.,1.);
      albedo*=mix(vec3(1.),vec3(.53,.47,.409),tracks);
      albedo*=mix(vec3(1.),vec3(.63,.29,.242),trace.b);
      `
      )
  }
}
