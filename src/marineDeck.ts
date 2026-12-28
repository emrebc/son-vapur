import * as T from 'three'
import type { Kit } from './props'
import { filterHighlights } from './specular'

// The working strip down the middle of the dry dock is checker plate.
// Use the half-metre survey at actual size, with a different origin on
// each replaceable panel. One packed lookup drives all three PBR channels.
export function checkerPlate(k: Kit) {
  const loader = new T.TextureLoader(k.manager)
  function load(kind: string) {
    const map = loader.load('./textures/metal_plate_' + kind + '_1k.jpg')
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = [2, 4, 8][k.quality]
    if (kind === 'diff') map.colorSpace = T.SRGBColorSpace
    return map
  }
  const steel = new T.MeshStandardMaterial({
    map: load('diff'),
    normalMap: load('nor_gl'),
    roughnessMap: load('arm'),
    normalScale: new T.Vector2(0.87, 0.87),
    envMapIntensity: 0.76,
  })
  steel.name = 'iron • dry dock tread'
  steel.customProgramCacheKey = () => 'dock-checker-' + k.quality
  steel.onBeforeCompile = (shader) => {
    const vars = 'varying vec4 plateLocal; varying float plateVariation;\n'
    shader.vertexShader =
      vars +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      vec2 plateSpan=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
      float offset=fract(dot(instanceMatrix[3].xz,vec2(.137,.739)));
      plateLocal=vec4(position.xz*plateSpan,.5*plateSpan);
      plateVariation=offset;
      vMapUv=position.xz*plateSpan*vec2(2.,-2.)+vec2(offset,fract(offset*31.));
      vNormalMapUv=vRoughnessMapUv=vMapUv;
    `
      )
    shader.fragmentShader =
      vars +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec3 tread=texture2D(map,vMapUv).rgb;
        vec3 finishDock=texture2D(roughnessMap,vMapUv).rgb;
        float gritDock=texture2D(roughnessMap,vMapUv*.14+.47).b;
        vec2 plateMargin=plateLocal.zw-abs(plateLocal.xy);
        float rimDock=min(plateMargin.x,plateMargin.y);
        float rustDock=(1.-smoothstep(.001,.02+.112*gritDock,rimDock))*(1.-.32*finishDock.b);
        float brightDock=1.-smoothstep(.002,.011,rimDock);
        float steelValue=dot(tread,vec3(.4,.54,.06));
        vec3 bodyDock=vec3(.81,.93,1.04)*steelValue*(2.8+plateVariation*.79);
        bodyDock*=.74+.32*gritDock+.29*finishDock.r;
        bodyDock=mix(bodyDock,vec3(.191,.062,.018)*(.38+gritDock),rustDock);
        bodyDock+=brightDock*vec3(.114,.098,.071);
        diffuseColor.rgb*=bodyDock;
      `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        float roughnessFactor=clamp(.226+.79*finishDock.g+.18*rustDock-.23*brightDock,.32,.91);
      `
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
        float metalnessFactor=(.17+.62*finishDock.b)*(1.-.72*rustDock);
      `
        )
    if (k.quality === 2) filterHighlights(shader)
  }
  return steel
}

// Restrict the capillary seams and salt to real floorboards. The same
// scanned wood is also used for the handrails, benches and window sills.
export function deckWear(wood: T.MeshStandardMaterial, passenger: boolean) {
  const previous = wood.onBeforeCompile,
    key = wood.customProgramCacheKey()
  wood.customProgramCacheKey = () => key + '-deck-' + passenger
  wood.onBeforeCompile = (shader, renderer) => {
    previous.call(wood, shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `
      #include <metalnessmap_fragment>
      vec2 plankEdge=deckLocal.zw-abs(deckLocal.xy);
      float bandDeck=step(.11,deckLocal.w);
      float saltsDeck=texture2D(roughnessMap,vMapUv*vec2(1.61,.34)+.061).g;
      float seamDeck=bandDeck*(1.-smoothstep(.003,.014+.017*saltsDeck,min(plankEdge.x,plankEdge.y)));
      float endDeck=bandDeck*(1.-smoothstep(0.,.094+.081*saltsDeck,plankEdge.x));
      float sprayDeck=bandDeck*smoothstep(2.3,3.4,abs(mod(surfacePoint.x+3.5,7.)-3.5)+.3*saltsDeck);
      diffuseColor.rgb*=1.-.31*seamDeck-.15*endDeck;
      diffuseColor.rgb+=sprayDeck*vec3(.009,.013,.015)*saltsDeck;
      roughnessFactor=mix(roughnessFactor,.46,.44*sprayDeck+.19*endDeck);
      ${
        passenger
          ? `
        // Water carried into the saloon wears the varnish in the aisle.
        float aisleDeck=bandDeck*(1.-smoothstep(.52,1.62,abs(mod(surfacePoint.x+3.5,7.)-3.5)));
        float cabinDeck=step(-115.5,surfacePoint.z)*step(surfacePoint.z,-31.5);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.83,.93,1.04),bandDeck*(1.-cabinDeck)*.65);
        diffuseColor.rgb+=aisleDeck*vec3(.012,.009,.006)*(.36+saltsDeck);
        roughnessFactor=mix(roughnessFactor,.51,.42*aisleDeck*cabinDeck);
      `
          : ''
      }
    `
    )
  }
}

// Flush scuppers use real spaced crossbars over a black recess. Reuse a
// single detail geometry per depth band. Each plate sits below the rail.
export function scuppers(k: Kit) {
  const part = new T.BoxGeometry()
  part.userData.detail = true
  return (x: number, z: number) => {
    const bar = (tint: number, u: number, v: number, h: number, width: number, depth: number) =>
      k.part(part, k.alloy, tint, u, h, v, width, 0.006, depth)
    bar(0x161d1e, x, z, 0.002, 0.666, 0.216)
    for (const side of [-1, 1]) {
      bar(0x927755, x, z + side * 0.104, 0.007, 0.69, 0.022)
      bar(0x6d6659, x + side * 0.33, z, 0.007, 0.036, 0.201)
    }
    for (let j = -5; j <= 5; j++) bar(0x777062, x + j * 0.056, z, 0.006, 0.024, 0.189)
  }
}

// Working edge viewed from a neighbouring pier. A continuous rubbing
// strake rests against the end grain and is through-bolted to the piles.
export function pierEdge(k: Kit, span: number) {
  k.box(k.wood, 0x6e5943, 0, -0.164, -0.082, span - 0.02, 0.251, 0.186)
  k.box(k.alloy, 0x514740, 0, -0.044, -0.187, span - 0.02, 0.068, 0.035)
  for (const sign of [-1, 1]) {
    const x = (sign * span) / 4
    k.pipe(0x483527, x, -0.682, -0.074, 0.331, 0.986)
    k.box(k.wood, 0x876844, x - sign * 0.327, -0.517, -0.093, 0.91, 0.14, 0.14, 0, 0, -sign * 0.72)
    k.box(k.aged, 0x625744, x, -0.179, -0.197, 0.19, 0.277, 0.041)
    k.pipe(0xaf926c, x, -0.141, -0.235, 0.064, 0.06, Math.PI / 2)
  }
}

export function yardNotice(k: Kit) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const c = canvas.getContext('2d')!
  c.fillStyle = '#e3ded1'
  c.fillRect(0, 0, 512, 192)
  c.strokeStyle = '#252e2e'
  c.lineWidth = 7
  c.strokeRect(6, 6, 500, 180)
  c.fillStyle = '#155578'
  c.beginPath()
  c.arc(96, 96, 71, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = '#f6eede'
  c.beginPath()
  c.arc(96, 103, 44, Math.PI, 2 * Math.PI)
  c.fill()
  c.fillRect(40, 106, 112, 10)
  c.fillRect(89, 50, 14, 43)
  c.fillStyle = '#202829'
  c.font = '900 54px sans-serif'
  c.fillText('BARET TAK', 183, 93, 294)
  c.fillStyle = '#a34725'
  c.font = 'bold 34px monospace'
  c.fillText('SERVİS • 02', 187, 144, 285)
  const decal = new T.CanvasTexture(canvas)
  decal.colorSpace = T.SRGBColorSpace
  decal.anisotropy = 4
  const enamel = new T.MeshStandardMaterial({ map: decal, roughness: 0.58, metalness: 0.14 })
  // Crane coordinates. Two hangers carry the sheet from the front flange.
  for (const s of [-1, 1]) k.pipe(0x353934, -2.76 + s * 0.63, 5.81, 0.732, 0.039, 0.718)
  k.box(k.aged, 0x303536, -2.76, 5.21, 0.727, 2.05, 0.806, 0.071)
  k.sheet(enamel, 0xffffff, -2.76, 5.21, 0.766, 1.994, 0.748)
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      k.pipe(0x444342, -2.76 + a * 0.93, 5.21 + b * 0.316, 0.774, 0.043, 0.029, Math.PI / 2)
}
