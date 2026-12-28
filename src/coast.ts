import * as T from 'three'
import { createSeededRandom } from './random'

// A continuous azimuth strip for the distant shore, seen through dirty
// saloon windows. It is baked once per crossing and sampled by view ray.
export function coastGlass() {
  const c = document.createElement('canvas')
  const w = (c.width = 3072),
    h = (c.height = 384),
    horizon = 204
  const g = c.getContext('2d')!,
    rand = createSeededRandom(1844)
  const sky = g.createLinearGradient(0, 0, 0, h)
  for (const [offset, colour] of [
    [0, '#779bb2'],
    [0.29, '#c6c8bd'],
    [0.47, '#ffd6a1'],
    [0.52, '#e5c39c'],
    [0.535, '#8e9a9b'],
    [0.65, '#5c737d'],
    [1, '#1f424e'],
  ] as const)
    sky.addColorStop(offset, colour)
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  function roof(x: number, y: number, width: number, height: number) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + width * 0.44, y - height)
    g.lineTo(x + width, y)
    g.fill()
  }
  for (const far of [true, false]) {
    const palette = far
      ? ['#acaaa0', '#b2aea3', '#ada699']
      : ['#5e686b', '#637075', '#6e7473', '#747572', '#736b64']
    let x = 0
    while (x < w) {
      const a = (x / w) * Math.PI * 2,
        width = 5 + Math.floor(rand() * 11)
      // The sea stays visible between layers of ochre and grey buildings.
      const ridge = far ? 34 + 12 * Math.sin(11 * a) + 6 * Math.cos(27 * a) : 14 + 5 * Math.sin(22 * a)
      const y = Math.round(horizon - ridge - 13 * rand())
      const tone = palette[Math.floor(rand() * palette.length)]
      g.fillStyle = tone
      g.fillRect(x, y, width + 1, horizon - y)
      if (rand() < 0.75) {
        g.fillStyle = far ? '#aba198' : '#785f53'
        roof(x - 1, y, width + 2, 2 + rand() * 3)
        g.fillRect(x + width - 3, y - 4, 1, 3)
      }
      if (!far)
        for (let j = x + 1; j < x + width - 1; j += 3)
          for (let row = y + 2; row < horizon - 2; row += 4) {
            g.fillStyle = rand() < 0.12 ? '#ffda96' : '#475159'
            g.fillRect(j, row, 1.35, 1.89)
          }
      x += width
    }
    if (far) {
      for (let i = 0; i < 7; i++) {
        const x = i * 433 + 106 + rand() * 136,
          y = 151 + rand() * 15
        g.fillStyle = '#8f9391'
        g.fillRect(x - 13, y, 26, 30)
        g.beginPath()
        g.arc(x, y, 11, Math.PI, 2 * Math.PI)
        g.fill()
        for (const sign of [-1, 1]) {
          const base = x + sign * 17
          g.fillRect(base - 1, y - 19, 2, 47)
          g.fillRect(base - 2, y - 11, 4, 2)
          roof(base - 1.4, y - 19, 2.8, 9)
        }
      }
    }
    const fog = g.createLinearGradient(0, horizon - 64, 0, horizon + 10)
    fog.addColorStop(0, '#eed8b900')
    fog.addColorStop(1, far ? '#efd3b3b9' : '#d5c3ac70')
    g.fillStyle = fog
    g.fillRect(0, horizon - 64, w, 74)
  }
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = i % 4 ? '#c0cfd11f' : '#314a5525'
    g.fillRect(rand() * w, horizon + rand() ** 2 * 118, 2 + rand() * 19, 0.75)
  }
  // Soften the far shore behind sea spray. Supply wrapped edge samples
  // for the blur so the strip stays continuous across the azimuth seam.
  const blurred = document.createElement('canvas')
  blurred.width = w
  blurred.height = h
  const target = blurred.getContext('2d')!
  target.filter = 'blur(0.86px)'
  for (const x of [-w, 0, w]) target.drawImage(c, x, 0)
  const shore = new T.CanvasTexture(blurred)
  shore.colorSpace = T.SRGBColorSpace
  shore.wrapS = T.RepeatWrapping
  const panes = new T.MeshStandardMaterial({ metalness: 0.23, roughness: 0.29 })
  panes.name = 'glass • salon'
  panes.addEventListener('dispose', () => shore.dispose())
  panes.onBeforeCompile = (shader) => {
    shader.uniforms.shore = { value: shore }
    shader.fragmentShader =
      'uniform sampler2D shore;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 ray=inverseTransformDirection(-vViewPosition,viewMatrix);
      vec2 coord=vec2(atan(ray.x,ray.z)*.15915494+.5,.488+1.27*ray.y);
      // Differentiate before wrapping to avoid a low-mip line due south.
      vec2 grad=vec2(length(dFdx(ray.xz)),length(dFdy(ray.xz)))*.15915494;
      vec3 bay=textureGrad(shore,coord,vec2(grad.x,dFdx(coord.y)),vec2(grad.y,dFdy(coord.y))).rgb;
      float fresnel=pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),3.);
      outgoingLight=mix(outgoingLight,bay,.48-.32*fresnel);
      #include <opaque_fragment>
    `
      )
  }
  return panes
}
