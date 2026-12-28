import { banks } from './bosphorus'
import { checkerPlate, deckWear, pierEdge, scuppers, yardNotice } from './marineDeck'
import { chapters } from './campaign'
import * as T from 'three'
import { createSeededRandom } from './random'
import type { District } from './map'
import type { Kit } from './props'

const PI = Math.PI
const ferryOffset = 7.123
const iron = 0x17232b,
  ivory = 0xdbd5b8

// Perturb normals in world space to avoid seams at each cell. Leave all
// specular light transport to Three's standard material, including the torch.
export function water(k: Kit, time: T.Uniform<number>, underground: boolean, rings?: T.Uniform<T.Vector3[]>) {
  const surface = new T.MeshStandardMaterial({
    color: underground ? 0x1c3832 : 0x20566b,
    roughness: underground ? 0.213 : 0.265,
    metalness: 0.47,
    envMapIntensity: underground ? 0.38 : 0.313,
  })
  surface.onBeforeCompile = (shader) => {
    shader.uniforms.elapsed = time
    if (rings) shader.uniforms.wakes = rings
    shader.vertexShader =
      'varying vec3 waterPosition;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        #include <project_vertex>
        waterPosition = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;
      `
      )
    shader.fragmentShader =
      (rings ? 'uniform vec3 wakes[5];\n' : '') +
      'varying vec3 waterPosition; uniform float elapsed;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
        #include <normal_fragment_maps>
        vec2 st=waterPosition.xz;
        vec2 v=st*2.1;
        float t=elapsed;
        float w=sin(v.x*4.13+v.y*1.25+t*.652)+.23*cos(v.x*7.93-v.y*8.2+t*1.43);
        float r=sin(v.y*8.3+v.x*.49+t*1.213+w)+.36*cos(v.y*21.7+v.x*1.13+t*.953);
        ${
          underground
            ? `
        // Vary the orientation of wave fronts under each vault. Aperiodic
        // drips and individual footfalls perturb the same reflection normal.
        vec2 bend=st+vec2(.21*sin(st.y*1.19+t*.24),.16*cos(st.x*1.57-t*.35));
        w=.49*w+.37*sin(dot(bend,vec2(4.53,-6.18))-t*.64);
        r=.47*r+.53*sin(dot(bend,vec2(-4.78,7.14))+t*.93);
        vec2 grid=st*.63;
        vec3 rnd=fract(floor(grid).xyx*vec3(.1431,.1827,.1677));
        rnd+=dot(rnd,rnd.yzx+23.76);
        rnd=fract((rnd.xxy+rnd.yzz)*rnd.zyx);
        vec2 radial=fract(grid)-.5+.29*(rnd.xy-.5);
        float age=fract(t*(.32+.13*rnd.x)+rnd.z)*2.86;
        float front=length(radial)-age*.27;
        vec2 wave=radial*sin(front*117.)*exp(-205.*front*front)*2.3*(1.-smoothstep(.54,1.22,age));
        for(int i=0;i<5;i++){
          vec2 delta=st-wakes[i].xy;
          float secs=t-wakes[i].z;
          float phase=length(delta)-secs*1.53;
          float amp=(1.-smoothstep(.06,1.48,secs))*smoothstep(0.,.096,secs);
          wave+=delta/max(length(delta),.06)*sin(phase*45.)*exp(-27.*phase*phase)*amp*1.9;
        }
        w+=wave.x;r+=wave.y;
        `
            : `
        float swell=sin(st.y*3.65+st.x*.97+t*1.6+.19*w);
        float closeSea=1.-smoothstep(5.,34.,length(vViewPosition));
        float interference=sin(dot(st,vec2(3.9,-4.8))+t*.81+sin(st.x*1.37+t*.24));
        float crossChop=sin(dot(st,vec2(-7.2,3.83))+t*1.126+.5*r);
        w=(w*.48+.42*swell+.66*interference+.29*crossChop)*(.44+.56*closeSea);
        r=(r*.51+.36*swell-.48*interference+.45*crossChop)*(.49+.51*closeSea);
        diffuseColor.rgb*=.86+.08*swell+.064*crossChop;
        float seam=abs(mod(st.x+3.5,7.)-3.5);
        float foam=(1.-smoothstep(.03,.25,abs(seam-3.32)))*closeSea*
          smoothstep(.53,1.4,interference+crossChop);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.42,.4),foam*.58);
        `
        }
        normal=normalize(normal+mat3(viewMatrix)*vec3(.043*w,.0,.071*r));
        float rim=1.-clamp(dot(normal,normalize(vViewPosition)),.0,1.);
        totalEmissiveRadiance+=pow(rim,4.)*${underground ? 'vec3(.019,.032,.024)' : 'vec3(.083,.122,.148)'};
      `
      )
  }
  surface.customProgramCacheKey = () => (underground ? 'vault-water' : 'strait-water')
  k.at({ x: 0, z: -48 })
  k.sheet(surface, 0xffffff, 0, underground ? -0.012 : -0.724, -104, 360, 530, -PI / 2)
  return surface
}

export function cistern(k: Kit, map: District, time: T.Uniform<number>, rings: T.Uniform<T.Vector3[]>) {
  const s = map.side,
    base = 0x916f54,
    green = 0x647145
  // Water rises unevenly in porous stone. Use the same world-space
  // moisture band on arches, columns and walls, with distinct fine grain.
  for (const mat of [k.brick, k.stone]) {
    const prepare = mat.onBeforeCompile.bind(mat),
      old = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => old + '-vault'
    mat.onBeforeCompile = (shader, renderer) => {
      prepare(shader, renderer)
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'diffuseColor.rgb*=albedo',
          `
        vec2 plane=vec2(surfacePoint.x+.92*surfacePoint.z,surfacePoint.y);
        float capillary=texture2D(roughnessMap,plane*vec2(.38,.21)).g;
        float spreading=texture2D(roughnessMap,plane*vec2(1.42,.25)+.45).g;
        float saltLine=.58+sin(plane.x*1.46)*.145+.62*(capillary-.5)
          +.42*(spreading-.44)+.22*(micro-.5)+.28*(grime-.52);
        float moss=1.-smoothstep(-.22,.15,plane.y-saltLine);
        float wetBase=1.-smoothstep(.025,.68,plane.y-.14*capillary);
        float salt=1.-smoothstep(.012,.09,abs(plane.y-saltLine-.08));
        albedo*=mix(vec3(1.),vec3(.35,.73,.41)*(.77+.6*micro),moss);
        albedo+=vec3(.052,.045,.031)*salt*micro;
        albedo*=mix(vec3(1.),vec3(.55,.66,.66),wetBase);
        diffuseColor.rgb*=albedo`
        )
        .replace(
          '#include <metalnessmap_fragment>',
          `
        roughnessFactor=mix(roughnessFactor,.21,wetBase*.83);
        #include <metalnessmap_fragment>`
        )
    }
  }
  const column = new T.CylinderGeometry(0.38, 0.47, 4.79, 28)
  const ring = new T.CylinderGeometry(0.53, 0.53, 0.112, 24)
  const cup = new T.CylinderGeometry(0.371, 0.148, 0.373, 16)
  const lamp = new T.SphereGeometry(1, 24, 12)
  const bronzeBand = new T.TorusGeometry(0.368, 0.014, 6, 32)
  const cage = new T.TorusGeometry(0.224, 0.009, 5, 16, Math.PI)
  const arch = (z: number, depth: number, stones: number) => {
    const radius = s * 0.5 - 0.249
    for (let i = 0; i < stones; i++) {
      const a = ((i + 0.5) * PI) / stones
      const x = Math.cos(a),
        y = Math.sin(a)
      k.box(
        k.stone,
        i % 3 ? 0x9e755a : 0xb78e65,
        radius * x,
        4.42 + radius * y,
        z,
        0.519,
        2 * radius * Math.tan(PI / 2 / stones) - 0.022,
        depth,
        0,
        0,
        a
      )
    }
  }
  const sconces: T.Vector3[] = []
  const lake = water(k, time, true, rings)
  const wheel = new T.TorusGeometry(0.81, 0.066, 7, 32)
  const medallion = new T.CylinderGeometry(0.944, 0.981, 0.153, 20).rotateX(PI / 2)
  map.walls.forEach((wall, i) => {
    k.at(wall, (-wall.dir * PI) / 2)
    const rear =
      wall.dir === 0 && Math.abs(map.exit.x - wall.x) < 0.2 && Math.abs(map.exit.z - wall.z) < s * 0.44
    k.wall(k.brick, 0x987151, 0, 4, -0.435, s + 0.064, 8.62, 0.866)

    arch(0.115, 0.61, 21)
    const x = s * 0.5
    k.part(column, k.stone, i % 3 === 1 ? 0xb59061 : 0x94754b, x, 2.294, 0, 1, 1, 1)
    for (const y of [0.15, 0.674, 4.107, 4.289, 4.495]) k.part(ring, k.stone, base, x, y, 0, 1, 1, 1)
    k.contact(x, -0.011, 0.168, 2.16, 1.921)
    // Dressed limestone sits between two weathered courses. The wetness
    // mask is evaluated in world space, continuous across the bevels.
    k.round(k.stone, i % 3 ? 0xdac89a : 0xc4b99e, x, 0.366, 0, 0.99, 0.423, 0.998, 0, 0.021 * Math.sin(i))
    k.round(k.stone, 0xada184, x, 0.068, 0, 1.133, 0.198, 1.138)
    k.round(k.stone, 0xb4a27f, x, 0.18, 0, 1.059, 0.057, 1.055)
    k.round(k.stone, 0xbda77e, x, 0.566, 0, 1.087, 0.106, 1.08)
    k.box(k.brick, 0xb0946b, x, 4.623, 0, 1.133, 0.235, 1.141)
    const arena = Math.hypot(map.arena.x - wall.x, map.arena.z - wall.z) < s * 1.96
    const sluice = arena && wall.dir % 2 === 1 && Math.abs(wall.z - map.arena.z) < 0.25
    if (sluice) {
      k.box(k.shutter, 0x274039, 0, 2.115, 0.07, 3.31, 4.393, 0.126)
      for (const a of [-1, 1]) {
        k.pipe(0x674534, a * 1.565, 2.493, 0.16, 0.253, 5.021)
        for (let j = 0; j < 5; j++) k.pipe(0xa7794c, a * 1.565, j + 0.411, 0.159, 0.335, 0.109)
        k.box(k.aged, 0x866649, 0, 2.025 + a * 1.09, 0.176, 3.414, 0.149, 0.076)
      }
      k.part(wheel, k.alloy, 0xcc5125, 0, 2.024, 0.296, 1, 1, 1)
      k.pipe(0xbd8257, 0, 2.024, 0.259, 0.344, 0.253, PI / 2)
      for (let j = 0; j < 4; j++)
        k.box(k.alloy, 0x99572d, 0, 2.024, 0.277, 0.079, 1.632, 0.086, 0, 0, (j * PI) / 4)
      k.label(wall.dir === 1 ? 'SAVAK   II' : 'SAVAK   I', '#172a24', '#ccad71', 0, 3.591, 0.16, 1.423, 0.334)
      k.lamp(0, 0.442, 0.839, 0x5deac6, 24, 6.7)
      k.box(k.light, 0x84e6c7, 0, 0.092, 0.149, 2.842, 0.072, 0.041)
    } else if (arena && wall.dir === 0 && !rear) {
      // Carved, chipped sun disks set into the two terminal blind arches.
      k.part(medallion, k.stone, 0x80593b, 0, 2.993, 0.104, 1.48, 1.48, 1)
      k.part(wheel, k.stone, 0xb9915b, 0, 2.993, 0.189, 1.587, 1.587, 1)
      k.part(medallion, k.stone, 0xc78e52, 0, 2.993, 0.236, 0.372, 0.372, 1)
      for (let j = 0; j < 18; j++) {
        const a = (j * PI) / 9
        if ((j + Math.sign(wall.x - map.arena.x)) % 13 === 0) continue
        k.box(
          k.stone,
          j % 3 ? 0xc89657 : 0x966f4a,
          0.767 * Math.cos(a),
          2.993 + 0.767 * Math.sin(a),
          0.219,
          0.78,
          0.154,
          0.123,
          0,
          0,
          a
        )
      }
      k.lamp(0, 0.426, 0.821, 0xff8f38, 47, 7.9)
      k.sheet(k.bloom, 0xff8543, 0, 0.329, 0.717, 2.1, 1.8)
      k.box(k.light, 0xffb560, 0, 0.172, 0.158, 1.565, 0.066, 0.099)
    } else if (i % 3 === 0 && !rear) {
      k.box(k.flat, 0x121e1c, 0, 1.961, 0.082, 2.572, 4.095, 0.154)
      for (let j = -4; j <= 4; j++) {
        k.pipe(iron, j * 0.29, 1.96, 0.212, 0.062, 4.082)
        k.box(k.aged, 0x797761, j * 0.29, 2.415, 0.247, 0.144, 0.15, 0.058)
      }
      for (const y of [0.362, 2.377, 3.824]) k.box(k.metal, 0x2b2f29, 0, y, 0.249, 2.69, 0.085, 0.078)
      for (const side of [-1, 1]) k.box(k.stone, 0x8e6943, side * 1.464, 1.924, 0.217, 0.317, 4.067, 0.409)
      k.box(k.stone, 0x996d42, 0, 4.132, 0.209, 3.293, 0.435, 0.473)
    }
    const bracket = i % 2 ? -1.81 : 1.81
    const location = new T.Vector3(bracket, 0, 0.676).applyAxisAngle(
      new T.Vector3(0, 1, 0),
      (-wall.dir * PI) / 2
    )
    location.x += wall.x
    location.z += wall.z
    if (i % 3 !== 2 && !rear && !sconces.some((other) => other.distanceToSquared(location) < 9.15)) {
      sconces.push(location)
      const x = bracket,
        blue = i % 7 === 1
      const c = blue ? 0x68d9c5 : 0xff9b39
      k.box(k.metal, iron, x, 1.308, 0.375, 0.11, 0.109, 0.694)
      k.part(cup, k.alloy, 0xaa8750, x, 1.445, 0.676, 1, 1, 1)
      k.part(bronzeBand, k.alloy, 0xc79f65, x, 1.622, 0.676, 1, 1, 1, PI / 2)
      k.part(bronzeBand, k.metal, 0x4e3925, x, 1.479, 0.676, 0.791, 0.791, 0.79, PI / 2)
      for (let j = 0; j < 4; j++)
        k.part(cage, k.metal, 0x593c23, x, 1.61, 0.676, 1.13, 1.28, 1, 0, (j * PI) / 4)
      k.pipe(0x7c5d36, x, 1.915, 0.677, 0.069, 0.045)
      k.box(k.alloy, 0x765331, x, 1.308, 0.06, 0.233, 0.391, 0.097)
      k.part(lamp, k.light, blue ? 0xc4ffd9 : 0xffd074, x, 1.693, 0.678, 0.215, 0.171, 0.216)
      k.sheet(k.bloom, c, x, 1.781, 0.924, 1.762, 2.277)
      k.lamp(x, 1.916, 0.87, c, blue ? 31 : 25, 8.54, i % 4 === 0)
    }
    if (!arena && i % 11 === 0)
      k.label('HAZNE  ' + (1 + Math.floor(i / 11)), '#302015', '#c69e66', 0, 4.655, 0.426, 1.22, 0.273)
    for (let j = 0; j < 7; j++)
      k.rubble(
        k.rng() * s - s * 0.5,
        -0.012 - 0.007 * Math.sin(j * 2.31 + i) ** 2,
        k.rng() * 0.441,
        0.112 + k.rng() * 0.368,
        k.rng() > 0.5 ? base : green
      )
    for (let j = 0; j < 13; j++) {
      const h = 0.23 + k.rng() ** 3 * 1.913,
        x = k.rng() * s - s * 0.5
      k.box(
        k.aged,
        green,
        x,
        5.697 - h * 0.5,
        0.29,
        0.041 + k.rng() * 0.147,
        h,
        0.054,
        0.134,
        0,
        k.rng() * 0.173
      )
    }
  })
  // One continuous elliptical stone rib for the full open span, from
  // springer to springer. Short arches in each cell used to terminate in
  // mid-air wherever four walkable cells met.
  function span(x: number, z: number, dx: number, dz: number) {
    const joins = (t: number) =>
      map.at(x - dz * t, z + dx * t) && map.at(x + dx * s - dz * t, z + dz * s + dx * t)
    if (!joins(0) || joins(-s)) return
    let count = 1
    while (joins(count * s)) count++
    const centre = ((count - 1) * s) / 2
    k.at({ x: x - dz * centre, z: z + dx * centre }, dx ? -PI / 2 : 0)
    if (count === 1) return arch(-s / 2, 0.671, 18)
    const n = count * 13
    const point = (j: number) => [
      Math.cos((j * PI) / n) * ((count * s) / 2 - 0.225),
      4.43 + Math.sin((j * PI) / n) * 2.986,
    ]
    for (let j = 0; j < n; j++) {
      const [x1, y1] = point(j),
        [x2, y2] = point(j + 1)
      k.box(
        k.stone,
        j % 5 ? 0xa97f5b : 0xc39468,
        (x1 + x2) / 2,
        (y1 + y2) / 2,
        -s / 2,
        Math.hypot(x2 - x1, y2 - y1) + 0.009,
        0.62,
        0.721,
        0,
        0,
        Math.atan2(y2 - y1, x2 - x1)
      )
    }
  }
  k.at(map.arena)
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const x = (a * s) / 2,
        z = (b * s) / 2
      k.pipe(iron, x, 5.51, z, 0.046, 3.86)
      for (const y of [3.93, 4.17, 6.68]) k.pipe(0x99754d, x, y, z, 0.103, 0.128)
      k.part(cup, k.metal, 0xa66a34, x, 3.568, z, 0.815, 1, 0.815, PI)
      k.part(lamp, k.light, 0xffaa59, x, 3.394, z, 0.142, 0.117, 0.142)
      k.sheet(k.bloom, 0xff993c, x, 3.339, z + 0.159, 1.48, 1.32)
      k.lamp(x, 3.165, z, 0xffa85c, 35, 8.1)
    }
    line(k, [(a * s) / 2, 4.17, -s / 2], [(a * s) / 2, 4.17, s / 2], 0.51, 0.023, iron)
  }
  let i = 0
  for (const p of map.cells.values()) {
    k.at(p)
    k.box(k.brick, 0x70523b, 0, 7.782, 0, s, 0.658, s)
    span(p.x, p.z, 0, -1)
    span(p.x, p.z, 1, 0)
    if (i % 6 === 1) {
      // Cold service grilles alternate with the warm suspended lamps.
      k.at(p)
      k.box(k.metal, iron, 0.41, 7.411, 0, 1.821, 0.193, 1.244)
      k.box(k.light, 0x90d5da, 0.41, 7.31, 0, 1.672, 0.029, 1.147)
      for (let j = -3; j <= 3; j++) k.box(k.metal, iron, 0.41 + j * 0.235, 7.249, 0, 0.066, 0.115, 1.213)
      k.lamp(0.41, 5.17, 0, 0x82d9e3, 54, 10.8)
      k.sheet(k.bloom, 0x53868a, 0.41, 0.012, 0, s * 0.63, s * 0.8, -PI / 2)
    }
    if (++i % 3 === 0) {
      k.at(p)
      const y = 4.493 + k.rng() * 0.667
      k.pipe(iron, 0, (y + 7.521) / 2, 0, 0.028, 7.521 - y)
      k.part(cup, k.metal, 0x806243, 0, y, 0, 1.55, 1, 1.55)
      k.part(lamp, k.light, 0xffbd65, 0, y + 0.239, 0, 0.271, 0.193, 0.271)
      k.lamp(0, y - 0.376, 0, 0xffaf50, 32, 10.5)
    }
  }
  return lake
}
export function skyline(k: Kit, map: District) {
  // Preserve the independent scenery stream formerly consumed by the skyline.
  for (let i = 0; i < 86 * 6; i++) k.rng()
  banks(k, map)
}

// A parabolic catenary approximation for stays, halyards and dock lines.
function line(k: Kit, a: number[], b: number[], sag: number, width: number, color: number) {
  let [x, y, z] = a
  for (let i = 1; i <= 7; i++) {
    const u = i / 7,
      v = 1 - u,
      nx = a[0] * v + b[0] * u,
      ny = a[1] * v + b[1] * u - 4 * sag * u * v,
      nz = a[2] * v + b[2] * u
    const dx = nx - x,
      dy = ny - y,
      dz = nz - z
    k.pipe(
      color,
      (x + nx) / 2,
      (y + ny) / 2,
      (z + nz) / 2,
      width,
      Math.hypot(dx, dy, dz) + 0.009,
      Math.atan2(dz, dy),
      -Math.atan2(dx, Math.hypot(dy, dz))
    )
    x = nx
    y = ny
    z = nz
  }
}

function ferry(k: Kit, map: District) {
  k.at({ x: map.exit.x, z: map.exit.z - ferryOffset })
  const hull = new T.Shape()
  hull.moveTo(-13.899, 1.427)
  hull.lineTo(-11.433, -1.168)
  hull.lineTo(10.845, -1.168)
  hull.lineTo(13.469, 1.427)
  hull.lineTo(-13.899, 1.427)
  k.part(
    new T.ExtrudeGeometry(hull, { depth: 5.63, bevelEnabled: false }),
    k.aged,
    iron,
    0,
    0,
    -2.813,
    1,
    1,
    1
  )
  k.box(k.metal, 0xac5724, 0, 1.37, 0, 27.994, 0.153, 5.82)
  // Split the main saloon around a recessed boarding lobby. The gangway
  // reaches the timber sill between two painted steel jambs.
  k.box(k.wood, 0xa77c48, 0, 1.411, 0.72, 2.962, 0.104, 4.65)
  k.box(k.aged, 0x284243, 0, 2.405, -1.492, 2.883, 1.924, 0.114)
  k.box(k.light, 0xffc079, 0, 3.284, 1.42, 1.132, 0.06, 0.212)
  k.lamp(0, 2.931, 1.42, 0xffb050, 11, 4.4)
  for (const a of [-1, 1]) {
    k.box(k.flat, ivory, a * 6.353, 2.421, 0, 9.928, 1.978, 5.287)
    k.box(k.aged, 0x39574e, a * 1.38, 2.412, 2.706, 0.164, 1.961, 0.24)
    k.box(k.wood, 0x8f5638, a * 0.581, 2.412, -1.411, 1.135, 1.968, 0.12)
    k.round(k.light, 0xf4af68, a * 0.581, 2.699, -1.336, 0.771, 0.758, 0.034)
    k.pipe(0xd7a768, a * 0.136, 2.28, -1.286, 0.046, 0.36)
    line(k, [8.54 * a, 8.59, 0], [0.973, 8.6, 0], 0.472, 0.026, iron)
    line(k, [8.54 * a, 8.59, 0], [13.72 * a, 1.454, 1.84], 0.12, 0.026, iron)
    line(k, [8.54 * a, 7.37, 0], [10.96 * a, 3.521, 2.51], 0.053, 0.023, iron)
    k.box(k.light, a === 1 ? 0x60ffd7 : 0xff6142, 8.54 * a, 7.392, 0.058, 0.186, 0.141, 0.167)
    for (let j = 0; j < 4; j++) {
      const x = a * (3.16 + j * 2.72)
      k.box(k.alloy, 0x80452a, x, 0.811, 2.822, 0.115, 0.974, 0.012)
      k.box(k.alloy, 0x99502e, x + 0.109, 1.104, 2.827, 0.062, 0.473, 0.013)
    }
  }
  k.box(k.aged, 0x92371f, 0, -0.541, 2.817, 23.87, 0.373, 0.032)
  k.box(k.alloy, 0xb5b19d, 0, -0.319, 2.847, 24.377, 0.063, 0.025)
  const rim = new T.TorusGeometry(0.302, 0.052, 6, 20),
    pane = new T.CircleGeometry(0.279, 22)
  const fender = new T.TorusGeometry(0.412, 0.148, 8, 22)
  for (const x of [-10.61, -6.54, -3.28, 3.28, 6.54, 10.61]) {
    k.part(fender, k.aged, 0x151a1b, x, 0.052, 3.007, 1, 0.994, 1.2)
    for (const a of [-1, 1])
      line(k, [x + a * 0.255, 0.408, 3.019], [x + a * 0.415, 1.45, 2.903], 0.02, 0.041, iron)
  }
  k.box(k.flat, ivory, -0.572, 4.323, 0, 17.219, 1.785, 4.375)
  for (let layer = 0; layer < 2; layer++) {
    const y = layer * 1.914 + 2.543,
      z = layer ? -2.242 : -2.712
    k.box(k.metal, iron, -layer * 0.572, y + 0.89, 0, layer ? 18.625 : 24.147, 0.198, layer ? 4.904 : 5.982)
    for (let j = -11 + layer * 3; j <= 11 - layer * 3; j++) {
      const x = j * 0.956 - layer * 0.572
      if (layer ? Math.abs(x - 0.217) < 2.608 : Math.abs(x) < 1.89) continue
      const lit = [-10, -9, -4, 3, 4, 8, 9].includes(j + layer)
      const shade = lit ? (j % 2 ? 0xf6c176 : 0xffe4b9) : j % 3 ? 0x143044 : 0x376169
      if (Math.abs(j) >= (layer ? 7 : 10) || (!layer && Math.abs(j) === 2)) {
        k.part(rim, k.metal, 0xb38853, x, y, -z, 1, 1, 1)
        k.part(pane, lit ? k.light : k.glass, shade, x, y, -z + 0.004, 1, 1, 1)
      } else {
        k.round(k.aged, iron, x, y, -z, 0.798, 1.013, 0.153)
        k.round(lit ? k.light : k.glass, shade, x, y, -z + 0.076, 0.654, 0.873, 0.049)
        k.box(k.metal, iron, x, y + 0.179, -z + 0.115, 0.674, 0.047, 0.041)
        if ((j + layer) % 3 === 0) k.box(k.wood, 0xad9474, x, y + 0.286, -z + 0.13, 0.666, 0.331, 0.032)
      }
    }
  }
  const ring = new T.TorusGeometry(0.428, 0.121, 8, 20)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const x = side * (4.894 + j * 3.612)
      k.part(ring, k.flat, 0xe25726, x, 1.357, 3.103, 1, 1, 1)
      k.box(k.alloy, iron, x, 1.808, 2.936, 0.187, 0.138, 0.386)
      for (let n = 0; n < 4; n++)
        k.box(
          k.flat,
          ivory,
          x + 0.429 * Math.cos((n * PI) / 2),
          1.357 + 0.429 * Math.sin((n * PI) / 2),
          3.106,
          0.26,
          0.138,
          0.254,
          0,
          0,
          (n * PI) / 2
        )
      k.box(k.light, 0xff973f, x, 3.581, 2.967, 0.266, 0.126, 0.119)
    }
    k.pipe(iron, side * 8.54, 6.156, 0, 0.123, 5.293)
    k.pipe(iron, side * 8.54, 8.633, 0, 0.06, 1.016, 0, PI / 2)
    k.box(k.light, 0xffa33d, side * 8.54, 8.921, 0, 0.089, 0.235, 0.092)
    k.oval(k.aged, ivory, side * 6.512, 5.711, 1.086, 3.205, 0.779, 1.227)
    k.oval(k.flat, 0xe88d43, side * 6.512, 5.805, 1.087, 3.231, 0.402, 1.237)
    for (const a of [-1, 1]) {
      k.pipe(iron, side * 6.512 + a, 5.711, 1.29, 0.084, 0.954)
      k.pipe(iron, side * 6.512 + a, 5.927, 1.174, 0.055, 1.401, PI / 2)
    }
    k.pipe(iron, side * 8.54, 7.341, 0, 0.092, 2.38, 0, PI / 2)
    k.pipe(0xa78c65, side * 5.819, 7.074, 0, 0.026, 6.271, 0, -side * 1.051)
    k.pipe(iron, side * 3.107, 5.889, 0, 0.064, 1.135)
    for (let j = 0; j < 19; j++) {
      const x = side * (2.753 + j * 0.437)
      k.pipe(iron, x, 3.768, 2.769, 0.044, 0.637)
      k.pipe(iron, x, 1.911, 2.853, 0.038, 0.933)
    }
    for (const h of [1.849, 2.119, 3.981, 3.772])
      k.pipe(iron, side * 6.664, h, 2.887, 0.042, 8.343, 0, PI / 2)
    for (const j of [-1, 1]) k.pipe(iron, side * 6.739, j * 0.244 + 3.811, 2.716, 0.019, 8.169, 0, PI / 2)
    k.pipe(iron, side * 3.164, 3.478, 2.652, 0.058, 1.123, PI / 2)
    k.pipe(iron, side * 2.327, 4.182, 2.481, 0.056, 1.167, PI / 2)
    k.pipe(iron, side * 2.327, 4.941, 2.481, 0.056, 1.167, PI / 2)
  }
  for (const a of [-1, 1]) {
    // Mooring hawsers are paired with the two outer steel bitts below.
    line(
      k,
      [a * 9.63, 1.465, 2.919],
      [a * 5.489, 0.428, ferryOffset - map.side * 0.19 + 0.047],
      0.447,
      0.082,
      0xc7aa79
    )
  }
  k.box(k.flat, ivory, 0.923, 5.86, 0, 5.791, 1.421, 3.145)
  k.box(k.glass, 0x173648, 0.923, 6.125, 1.596, 5.665, 0.778, 0.154)
  for (let i = -3; i <= 3; i++) k.box(k.flat, ivory, 0.923 + i * 0.821, 6.1, 1.685, 0.071, 0.881, 0.082)
  k.box(k.metal, iron, 0.923, 6.694, 0, 6.302, 0.165, 3.81)
  k.pipe(iron, 0.973, 7.697, 0, 0.136, 1.896)
  k.pipe(iron, 0.973, 8.604, 0, 0.085, 1.423, 0, PI / 2)
  k.oval(k.flat, ivory, 2.713, 7.028, 0, 0.666, 0.712, 0.666)
  k.pipe(iron, 2.713, 6.821, 0, 0.569, 0.248)
  for (let i = -2; i <= 3; i++)
    k.box(k.metal, iron, 0.59 + i * 0.892, 6.027, 1.703, 0.038, 0.491, 0.033, 0, 0, 0.732)
  k.pipe(0xd7a425, -4.715, 6.671, 0, 1.654, 2.621)
  k.pipe(iron, -4.715, 7.917, 0, 1.794, 0.662)
  k.pipe(0x151d23, -4.715, 7.232, 0, 1.667, 0.135)
  k.box(k.alloy, iron, 0.217, 4.791, 2.561, 4.941, 0.682, 0.214)
  k.label('SON VAPUR', '#152435', '#ffdf9b', 0.217, 4.798, 2.676, 4.794, 0.612)
  k.lamp(0, 3.331, 3.666, 0xffd598, 57, 9.75)
}
// Folded shipping-container wall. Continuous trapezoids give alternating
// sunlit ridges and shadowed gullies without doubled, intersecting boxes.
function corrugation() {
  const points: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const outline = [
    [0, 0],
    [0.17, 0],
    [0.29, 0.053],
    [0.71, 0.053],
    [0.83, 0],
    [1, 0],
  ]
  for (let n = 0; n < 25; n++) {
    for (let j = 1; j < outline.length; j++) {
      const first = points.length / 3
      for (const [u, z] of [outline[j - 1], outline[j]]) {
        const x = (u + n) / 25
        points.push(x - 0.5, -0.5, z, x - 0.5, 0.5, z)
        uv.push(x, 0, x, 1)
      }
      indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Cargo paint follows the folds exactly. A sparse oxide/salt pass lets the
// shared metal normal and roughness textures show through the worn areas.
function portWear() {
  let seed = 71753
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  function coating(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const c = canvas.getContext('2d')!
    paint(c)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    return new T.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.84,
      metalness: 0.09,
    })
  }
  const enamel = [0, 1].map((variant) =>
    coating(1536, 576, (c) => {
      for (const j of [0, 1]) {
        const y = j ? 576 : 0
        const gradient = c.createLinearGradient(0, y, 0, y + (j ? -1 : 1) * 94)
        gradient.addColorStop(0, '#221208de')
        gradient.addColorStop(1, '#35200b00')
        c.fillStyle = gradient
        c.fillRect(0, 0, 1536, 576)
        for (let i = 0; i < 98; i++) {
          const x = rand() * 1536,
            dy = j ? -1 : 1
          const len = (22 + 224 * rand() ** 4) * dy
          const streak = c.createLinearGradient(0, y, 0, y + len)
          streak.addColorStop(0, '#431904ce')
          streak.addColorStop(0.24, '#702a1182')
          streak.addColorStop(1, '#61250d00')
          c.fillStyle = streak
          c.fillRect(x, y, 2 + 19 * rand() ** 4, len)
          for (let n = 0; n < 40; n++) {
            c.fillStyle = n % 5 ? '#5c230b8c' : '#cb704084'
            c.beginPath()
            c.ellipse(
              x + 18 * (rand() - 0.5),
              y + len * rand() ** 4,
              rand() * 1.3 + 0.12,
              rand() * 4 + 0.12,
              rand() * 0.32,
              0,
              2 * PI
            )
            c.fill()
          }
        }
      }
      c.fillStyle = '#eadfb9ce'
      c.font = 'bold 18px monospace'
      c.fillText('22G1', 112, 142)
      c.font = 'bold 14px monospace'
      c.fillText('MAX. GROSS   30 480 KG', 112, 168)
      c.fillText('TARE          2 260 KG', 112, 188)
      c.fillText('NET          28 220 KG', 112, 208)
      c.fillText('CU. CAP.      33.2 M3', 112, 228)
      c.save()
      c.translate(795, 260)
      c.rotate(Math.PI / 4)
      c.fillStyle = variant ? '#d8aa39' : '#d8dae1'
      c.fillRect(-42, -42, 84, 84)
      c.strokeStyle = '#312d2d'
      c.lineWidth = 3
      c.strokeRect(-38, -38, 76, 76)
      c.rotate(-Math.PI / 4)
      c.fillStyle = '#312d2d'
      c.font = 'bold 32px Arial'
      c.fillText(variant ? '!' : '9', -9, 8)
      c.restore()
      for (let i = 0; i < 150; i++) {
        const x = rand() * 1536,
          y = rand() * 576
        c.fillStyle = i % 2 ? '#0907044d' : '#eed8b444'
        c.fillRect(x, y, 7 + rand() ** 3 * 140, 0.4 + rand() * 1.7)
      }
      c.globalCompositeOperation = 'destination-out'
      c.fillStyle = '#000c'
      for (let i = 0; i < 12000; i++) c.fillRect(rand() * 1536, rand() * 576, rand() * 8, rand() * 4)
    })
  )
  const corrosion = coating(512, 512, (c) => {
    for (let i = 0; i < 11800; i++) {
      const a = rand() * 2 * PI
      const d = rand() ** 1.74 * 194
      const r = (1 - d / 204) * rand() ** 2 * 24 + 1
      const x = 256 + d * Math.cos(a),
        y = 256 + d * Math.sin(a)
      c.fillStyle = ['#38201160', '#180e0454', '#8a421b49', '#272c124e', '#67774047', '#f3cf7f24'][i % 6]
      c.fillRect(x, y, r * 2, r * 0.51)
    }
    for (let i = 0; i < 42; i++) {
      c.fillStyle = '#25130c6b'
      c.fillRect(100 + rand() * 201, 168 + rand() * 170, 42 + rand() * 116, rand() * 4)
    }
  })
  // Fibre lay follows the catenary via the tube's longitudinal UV.
  const fibres = coating(1024, 64, (c) => {
    c.fillStyle = '#b1a490'
    c.fillRect(0, 0, 1024, 64)
    for (let i = -128; i < 1024; i += 16) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i + 64, 64)
      c.strokeStyle = '#73614e'
      c.lineWidth = 6
      c.stroke()
      c.strokeStyle = '#493525'
      c.lineWidth = 2.5
      c.stroke()
      c.beginPath()
      c.moveTo(i + 4, 0)
      c.lineTo(i + 68, 64)
      c.strokeStyle = '#daceba'
      c.lineWidth = 3
      c.stroke()
    }
    for (let j = 0; j < 8500; j++) {
      c.fillStyle = j % 2 ? '#362a2250' : '#f6e9d345'
      c.fillRect(rand() * 1024, rand() * 64, 2.5, 0.86)
    }
  })
  fibres.transparent = false
  fibres.depthWrite = true
  fibres.bumpMap = fibres.map
  fibres.bumpScale = 0.0029
  const sign = coating(1024, 192, (c) => {
    c.fillStyle = '#223f48'
    c.fillRect(0, 0, 1024, 192)
    c.strokeStyle = '#dcddc2'
    c.lineWidth = 4
    c.strokeRect(12, 12, 1000, 168)
    c.lineCap = 'round'
    c.lineWidth = 12
    c.beginPath()
    c.arc(103, 48, 13, 0, PI * 2)
    c.stroke()
    c.beginPath()
    c.moveTo(103, 63)
    c.lineTo(103, 146)
    c.moveTo(75, 80)
    c.lineTo(131, 80)
    c.moveTo(48, 104)
    c.bezierCurveTo(51, 150, 155, 172, 158, 104)
    c.stroke()
    c.fillStyle = '#f5edd3'
    c.font = 'bold 90px Arial'
    c.textAlign = 'center'
    c.fillText('İSTANBUL LİMANI', 584, 134, 768)
    for (let i = 0; i < 28000; i++) {
      c.fillStyle = i % 4 ? '#7c77622a' : '#34221855'
      c.fillRect(rand() * 1024, rand() * 192, rand() * 4, rand() * 3)
    }
    for (const x of [29, 995])
      for (const y of [28, 164]) {
        c.fillStyle = '#a38e70'
        c.beginPath()
        c.arc(x, y, 6, 0, 2 * PI)
        c.fill()
      }
  })
  sign.transparent = false
  sign.depthWrite = true
  // A forged crank clears the cam rod and curves down to the keeper. Both
  // handed versions share their hardware across all the cargo doors.
  const crank = [-1, 1].map(
    (side) =>
      new T.TubeGeometry(
        new T.CatmullRomCurve3([
          new T.Vector3(0, 0, 0),
          new T.Vector3(0.042, 0.002, side * 0.026),
          new T.Vector3(0.073, 0.003, side * 0.075),
          new T.Vector3(0.071, -0.003, side * 0.21),
          new T.Vector3(0.065, -0.009, side * 0.288),
          new T.Vector3(0.049, -0.006, side * 0.306),
        ]),
        13,
        0.014,
        8
      )
  )
  const shackle = new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(0, 0, -0.024),
      new T.Vector3(0, 0.038, -0.024),
      new T.Vector3(0, 0.057, -0.015),
      new T.Vector3(0, 0.061, 0),
      new T.Vector3(0, 0.057, 0.015),
      new T.Vector3(0, 0.038, 0.024),
      new T.Vector3(0, 0, 0.024),
    ]),
    14,
    0.0065,
    7
  )
  const fastener = new T.CylinderGeometry(0.5, 0.5, 1, 8).rotateZ(PI / 2)
  const body = new T.CylinderGeometry(0.5, 0.5, 1, 14).scale(0.94, 1, 0.82)
  for (const g of [...crank, shackle, fastener, body]) g.userData.detail = true
  return { enamel, corrosion, fibres, sign, crank, shackle, fastener, body }
}

function container(
  k: Kit,
  folds: T.BufferGeometry,
  wear: ReturnType<typeof portWear>,
  x: number,
  y: number,
  color: number,
  id: number
) {
  const top = y > 2,
    zinc = 0x979da0,
    shadow = 0x191e22
  k.box(k.aged, color, x, y, -1.291, 6.736, 2.61, 2.549)
  k.part(folds, k.aged, color, x, y, 0.003, 6.52, 2.455, 1)
  if (k.quality > 0)
    k.part(folds, wear.enamel[(id + (top ? 1 : 0)) % 2], 0xffffff, x, y, 0.007, 6.52, 2.455, 1)
  if (!top) k.contact(x, 0, 0.055, 8.56, 0.695)
  const prefix = 'SVLU',
    serial = String(376000 + ((7391 + id * 719 + (top ? 522 : 0)) % 10000))
  const check =
    ([30, 34, 23, 32, ...serial.split('').map(Number)].reduce((sum, n, i) => sum + n * 2 ** i, 0) % 11) % 10
  const code = prefix + ' ' + serial + ' ' + check
  k.label(code, '#242928', '#e8e4cd', x - 2.193, y + 0.91, 0.071, 1.341, 0.17)
  // Two recessed air vents and salt-stained edge fasteners.
  for (const side of [-1, 1]) {
    const tx = x + side * 2.918
    k.box(k.alloy, color, tx, y + 0.908, 0.074, 0.354, 0.207, 0.073)
    for (let j = 0; j < 4; j++)
      k.box(k.metal, 0x262c2b, tx, y + 0.844 + j * 0.042, 0.115, 0.242, 0.021, 0.027, 0.34)
  }
  for (const sign of [-1, 1]) {
    k.box(k.metal, iron, x, y + sign * 1.25, 0.04, 6.751, 0.128, 0.131)
    k.box(k.aged, 0x6e7883, x + sign * 3.297, y, 0.058, 0.129, 2.527, 0.152)
    for (const height of [-1, 1]) {
      // ISO corner castings and the recessed pockets of their twist locks.
      k.box(k.metal, zinc, x + sign * 3.294, y + height * 1.229, 0.064, 0.181, 0.156, 0.17)
      k.box(k.flat, shadow, x + sign * 3.294, y + height * 1.229, 0.153, 0.092, 0.051, 0.011)
      k.box(k.flat, shadow, x + sign * 3.386, y + height * 1.229, 0.06, 0.011, 0.052, 0.092)
    }
    // Two cargo leaves at each narrow end with cam rods and hinge straps.
    const u = x + sign * 3.379
    for (const t of [-1, 1]) {
      const z = -1.277 + t * 0.626
      k.box(k.metal, shadow, u, y, z, 0.04, 2.54, 1.235)
      k.box(k.aged, color, u + 0.025 * sign, y, z, 0.051, 2.449, 1.178)
      if (sign === t) {
        k.label(code, '#202623', '#eee8d0', u + 0.132 * sign, y + 0.877, z, 1.102, 0.158, (sign * PI) / 2)
        k.label('22G1', '#303537', '#efdba9', u + 0.132 * sign, y + 0.676, z, 0.422, 0.139, (sign * PI) / 2)
      }
      for (const h of [-1, 0, 1]) {
        k.box(k.metal, zinc, u + 0.064 * sign, y + h * 0.898, z + t * 0.491, 0.032, 0.086, 0.287)
        k.box(k.metal, shadow, u + 0.076 * sign, y + h * 0.898, z + t * 0.613, 0.061, 0.147, 0.045)
      }
      for (const a of [-1, 1]) {
        const v = z + a * 0.315
        k.pipe(zinc, u + 0.096 * sign, y, v, 0.042, 2.521)
        for (const h of [-0.55, 0.19, 0.59])
          k.box(k.alloy, zinc, u + 0.096 * sign, y + h, v, 0.104, 0.071, 0.147)
        const pivot = u + 0.104 * sign,
          lock = v - a * 0.214
        k.pipe(0x616971, pivot, y - 0.48, v, 0.071, 0.093)
        k.part(
          wear.crank[sign === a ? 0 : 1],
          k.metal,
          0xd9d7ca,
          pivot,
          y - 0.487,
          v,
          1,
          1,
          1,
          0,
          sign === 1 ? 0 : PI
        )
        k.box(k.alloy, 0x474f52, u + 0.101 * sign, y - 0.509, lock, 0.093, 0.109, 0.071)
        k.pipe(0x929997, u + 0.181 * sign, y - 0.497, lock, 0.051, 0.086)
        for (const w of [v, lock])
          k.part(
            wear.fastener,
            k.metal,
            0xe4d9ba,
            u + sign * (w === v ? 0.145 : 0.211),
            y - 0.48,
            w,
            0.021,
            0.021,
            0.021
          )
        if (a === t) {
          k.part(wear.shackle, k.metal, 0xcdcac0, u + 0.208 * sign, y - 0.565, lock, 1, 1, 1)
          k.part(
            wear.body,
            k.alloy,
            id % 2 ? 0xe5b04c : 0xb79647,
            u + 0.208 * sign,
            y - 0.602,
            lock,
            0.054,
            0.091,
            0.114,
            sign * 0.086
          )
          k.part(wear.fastener, k.metal, 0x231813, u + 0.233 * sign, y - 0.601, lock, 0.004, 0.019, 0.019)
        }
        for (const h of [-1, 1]) k.box(k.metal, iron, u + 0.093 * sign, y + h * 1.157, v, 0.081, 0.12, 0.092)
      }
    }
  }
  if (!top && id % 3 === 1) {
    k.box(k.alloy, 0x48555c, x - 1.368, y - 0.128, 0.06, 2.113, 0.403, 0.019)
    k.sheet(wear.sign, 0xffffff, x - 1.368, y - 0.128, 0.076, 2.061, 0.352)
  }
  if (id % 2 === 0) {
    // Emergency access hatch, locking bar, hinge blocks and padlock.
    const u = x + 1.97
    k.box(k.metal, shadow, u, y - 0.09, 0.055, 1.3, 2.264, 0.105)
    k.box(k.aged, color, u, y - 0.09, 0.118, 1.213, 2.157, 0.082)
    for (const h of [-1, 0, 1]) {
      k.box(k.metal, zinc, u + 0.529, y + h * 0.812, 0.177, 0.245, 0.096, 0.031)
      k.pipe(iron, u + 0.607, y + h * 0.812, 0.195, 0.057, 0.146)
    }
    const rod = u - 0.404
    k.pipe(zinc, rod, y - 0.082, 0.213, 0.045, 2.087)
    for (const h of [-1, 0, 1]) k.box(k.metal, zinc, rod, y + h * 0.883 - 0.104, 0.212, 0.112, 0.075, 0.096)
    k.pipe(0x777876, rod, y - 0.307, 0.213, 0.078, 0.091)
    k.part(wear.crank[0], k.metal, zinc, rod, y - 0.318, 0.213, 1, 1, 1, 0, -PI / 2)
    k.pipe(0xb59f7a, rod + 0.214, y - 0.324, 0.239, 0.056, 0.109, PI / 2)
    k.part(wear.shackle, k.metal, 0xd0d5ca, rod + 0.214, y - 0.387, 0.302, 1, 1, 1, 0, -PI / 2)
    k.part(wear.body, k.alloy, 0xd59f50, rod + 0.214, y - 0.426, 0.302, 0.054, 0.089, 0.117, 0, -PI / 2)
    k.part(wear.fastener, k.metal, 0x3c2819, rod + 0.214, y - 0.426, 0.328, 0.006, 0.021, 0.021, 0, PI / 2)
    k.label('DİKKAT', '#d2a243', '#191e24', u + 0.055, y + 0.495, 0.167, 0.609, 0.169)
  }
  for (let i = 0; i < 6; i++)
    k.box(
      k.flat,
      i % 2 ? 0xe8b548 : 0x16191a,
      x - 3.055 + i * 0.125,
      y - 0.988,
      0.067,
      0.128,
      0.146,
      0.014,
      0,
      0,
      0.271
    )
}
// The harbour turns east into the Golden Horn. The near wharf and the
// neighbourhood climbing behind it also occlude the sky in reflections.
export function oppositeBank(k: Kit) {
  const rand = createSeededRandom(2772)
  for (const side of [-1, 1]) {
    k.at({ x: side > 0 ? 60 : -51, z: -41 }, (-side * PI) / 2)
    // Workboats are moored beyond the playable quay.
    for (let j = 0; j < 3; j++) {
      const x = -49 + 44 * j + rand() * 14,
        z = 10 + rand() * 2
      k.box(k.flat, 0x293c4c, x, -0.398, z, 5.01, 0.761, 1.56)
      k.box(k.flat, 0xb4a291, x - 0.71, 0.54, z, 1.79, 1.125, 1.22)
      k.box(k.flat, 0x182731, x - 0.71, 0.78, z + 0.632, 1.46, 0.391, 0.061)
      k.pipe(0x292d36, x + 0.56, 1.54, z, 0.055, 3.4)
      line(k, [x - 2, 0.18, z], [x + 0.56, 3.22, z], 0.11, 0.026, 0x242f41)
      line(k, [x + 0.56, 3.22, z], [x + 2.28, 0.04, z], 0.15, 0.027, 0x343c41)
    }
  }
}

function dryDock(k: Kit, map: District) {
  const rust = 0xb34b25,
    paint = 0xdba63e
  // The service ramp terminates on an apron backed by a repair shed.
  k.at({ x: map.exit.x, z: map.exit.z - ferryOffset })
  k.box(k.aged, 0x423f38, 0, 0.16, -1, 26, 2.53, 9.75)
  k.box(k.metal, 0x50605c, 0, 5.36, -3.64, 23, 7.92, 6)
  k.box(k.shutter, 0x686754, 0, 4.283, -0.579, 6.46, 5.76, 0.131)
  k.box(k.aged, 0x272c29, 0, 7.95, -0.289, 8.926, 1.107, 0.156)
  k.label('HALİÇ  /  BAKIM ATÖLYESİ', '#20483e', '#efe3c9', 0, 7.95, -0.19, 8.735, 0.921)
  k.box(k.aged, 0x303b40, 0, 9.45, -3.32, 24, 0.472, 7.71)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = side * (3.54 + 3.816 * j)
      k.box(k.aged, rust, x, 5.3, -0.5, 0.365, 7.845, 0.35)
      if (j < 2)
        for (let a = -1; a <= 1; a++) {
          const px = x + side * 1.9 + a * 1.11
          k.box(k.glass, 0x213137, px, 5.646, -0.572, 1.02, 1.853, 0.175)
          k.box(k.metal, 0x677a76, px, 5.696, -0.452, 1.061, 0.071, 0.081)
        }
    }
    k.box(k.light, 0xffc36b, side * 3.49, 6.371, -0.259, 0.196, 0.552, 0.184)
    k.lamp(side * 3.49, 6.225, 0.07, 0xffb056, 31, 8.04)
  }
  // Cantilever hoist outside the walkable width. The hook never enters
  // the player's headroom, even at the edge of the service lane.
  k.at({ x: 0, z: -9.18 })
  for (const a of [-1, 1]) {
    const x = a * 4.01
    k.box(k.aged, 0x444443, x, -0.284, 0, 1.186, 1.24, 2.12)
    for (const z of [-0.51, 0.51]) {
      k.box(k.aged, rust, x, 3.286, z, 0.455, 6.248, 0.47)
      k.box(k.aged, rust, a * 3.154, 5.304, z, 0.249, 2.81, 0.318, 0, 0, a * 0.677)
      k.box(k.metal, 0x4b3731, x, 1.005, z, 0.526, 1.453, 0.521)
    }
    k.box(k.aged, rust, 0, 6.56, a * 0.539, 9.69, 0.763, 0.47)
    k.box(k.alloy, 0x9f673b, 0, 6.167, a * 0.539, 9.81, 0.105, 0.626)
    k.box(k.light, 0xffd99a, a * 2.226, 6.014, 0.576, 1.175, 0.083, 0.281)
    k.lamp(a * 2.226, 5.667, 0.627, 0xffb76e, 38, 8)
    k.box(k.aged, 0x24282a, 0, 7.07, a * 0.756, 9.678, 0.071, 0.079)
    for (let i = -4; i <= 4; i++) k.pipe(iron, i * 1.14, 7.369, a * 0.756, 0.051, 0.835)
    k.box(k.aged, iron, 0, 7.792, a * 0.756, 9.677, 0.074, 0.086)
  }
  k.label('KURU HAVUZ   02', '#6e2717', '#ffe7b3', -2.29, 6.56, 0.793, 2.94, 0.51)
  yardNotice(k)
  k.box(k.aged, 0x3b3835, 2.41, 5.965, 0, 1.49, 0.524, 1.341)
  for (const a of [-1, 1]) k.pipe(iron, 2.41 + a * 0.294, 4.856, 0.061, 0.048, 1.95)
  k.round(k.aged, paint, 2.41, 3.71, 0, 1.062, 0.588, 0.45)
  for (let j = -2; j <= 2; j++)
    k.box(k.metal, iron, 2.41 + j * 0.193, 3.72, 0.232, 0.102, 0.53, 0.021, 0, 0, -0.341)
  const hook = new T.TorusGeometry(0.225, 0.066, 7, 17, 4.49)
  k.part(hook, k.alloy, 0x62514a, 2.41, 3.218, 0, 1, 1, 1, 0, 0, 1.519)
}

// Riveted machine shop on the landward side of the dock. Leave the crane
// legs between the foundations and the edge of the collision lane.
function machineShop(k: Kit, bay: number, span: number) {
  const frame = 0x303a3a,
    rust = 0x8a4930
  k.box(k.stone, 0x55534d, 0, -0.42, -2.95, span, 0.84, 6.12)
  k.box(k.aged, 0x4f6061, 0, 3.18, -3.45, span, 6.37, 4.54)
  k.wall(k.stone, 0x69665b, 0, 0.45, -1.12, span, 0.92, 0.28)
  k.box(k.aged, frame, 0, 6.37, -3.25, span, 0.22, 5.53)
  for (const x of [-3.32, 3.32]) {
    k.box(k.alloy, rust, x, 3.02, -0.97, 0.28, 6.1, 0.42)
    k.box(k.metal, frame, x, 0.49, -0.97, 0.43, 0.98, 0.56)
    k.box(k.aged, rust, x, 5.71, -0.55, 0.125, 1.39, 0.16, 0.72)
  }
  // Soot-dark panes, broken lighting and a roller door in the central bay.
  if (bay === 1) {
    k.box(k.shutter, 0x66716e, 0, 2.52, -0.92, 5.82, 5.06, 0.21)
    k.box(k.aged, frame, 0, 5.16, -0.83, 6.19, 0.39, 0.53)
    k.label('MAKİNE ATÖLYESİ', '#163840', '#fff1cf', -0.65, 4.33, -0.79, 3.61, 0.52)
    // Serial and inspection cover belong to the door, not the gantry.
    k.box(k.aged, frame, 2.08, 2.01, -0.78, 1.12, 0.53, 0.096)
    k.label('M • 02', '#e9bc53', '#211b17', 2.08, 2.01, -0.725, 1.04, 0.44)
  } else {
    for (let j = -3; j <= 3; j++) {
      const x = j * 0.86
      for (let i = 0; i < 4; i++) {
        const lit = (j + bay * 3 + 9) % 5 < 2 && i > 0
        k.box(
          lit ? k.light : k.glass,
          lit ? (i === 3 ? 0x826447 : 0xbf8653) : 0x192b32,
          x,
          1.49 + i * 0.946,
          -1.138,
          0.82,
          0.89,
          0.082
        )
      }
      k.box(k.metal, frame, x - 0.432, 2.91, -1.029, 0.076, 3.91, 0.103)
    }
    for (let j = 0; j <= 4; j++) k.box(k.aged, frame, 0, 1.013 + j * 0.946, -1.032, 6.27, 0.082, 0.141)
    if (bay === 0) k.lamp(0.28, 2.66, -0.54, 0xffa260, 16, 6)
  }
  for (const h of [5.61, 5.94]) {
    k.pipe(h > 5.9 ? 0x966335 : 0x61554d, 0, h, -0.554, 0.179, span, 0, PI / 2)
    for (const side of [-1, 1]) k.pipe(frame, side * 2.04, h, -0.554, 0.236, 0.134, 0, PI / 2)
  }
  k.box(k.metal, frame, 0, 0.144, -0.18, span, 0.287, 0.26)
  for (let j = -7; j <= 7; j++)
    k.box(k.aged, 0xeeae31, j * 0.44, 0.15, -0.043, 0.22, 0.325, 0.018, 0, 0, -0.53)
}

// Rigid safety rails and welded toe boards distinguish the working dock
// from the passenger pier's cast bollards, rope and life rings.
function dockRail(k: Kit, span: number, index: number) {
  const ochre = 0xd09332,
    blue = 0x374c50
  k.box(k.aged, blue, 0, 0.079, 0.02, span, 0.15, 0.124)
  for (const h of [0.55, 1.05]) k.pipe(ochre, 0, h, 0, 0.077, span, 0, PI / 2)
  for (let i = -2; i <= 2; i++) {
    const x = (i * span) / 4
    k.pipe(ochre, x, 0.53, 0, 0.082, 1.07)
    k.box(k.alloy, blue, x, 0.083, 0, 0.209, 0.161, 0.287)
    k.box(k.aged, blue, x, 0.298, 0, 0.126, 0.25, 0.116)
    k.contact(x, 0, 0.051, 0.38, 0.36)
  }
  if (index % 4 === 0) {
    k.box(k.aged, blue, 0, 0.73, 0.053, 1.77, 0.449, 0.075)
    k.label('YÜK SAHASI', '#bf7920', '#171b1e', 0, 0.733, 0.095, 1.654, 0.369)
  }
}

// Double-sided enamel clock just outside the passage. Its hands read the
// chapter opening time, like the stopped clocks inside the city.
function pierClock(k: Kit) {
  k.at({ x: 3.52, z: -6.32 }, -0.24)
  const paint = 0x174c4f,
    brass = 0xb5833b,
    face = 0xffedc1
  k.pipe(paint, 0, 1.694, 0, 0.168, 3.388)
  k.pipe(paint, 0, 0.39, 0, 0.343, 0.78)
  for (const y of [0.09, 0.66, 0.815, 2.25, 2.63]) k.pipe(brass, 0, y, 0, y < 1 ? 0.381 : 0.211, 0.076)
  k.part(k.wheel, k.aged, paint, 0, 3.385, 0, 1.49, 0.294, 1.49, PI / 2)
  for (const side of [-1, 1]) {
    k.part(k.wheel, k.alloy, brass, 0, 3.385, side * 0.163, 1.38, 0.052, 1.38, PI / 2)
    k.part(k.wheel, k.light, face, 0, 3.385, side * 0.192, 1.27, 0.028, 1.27, PI / 2)
    for (let j = 0; j < 12; j++) {
      const angle = (side * j * PI) / 6
      k.box(
        k.metal,
        iron,
        0.542 * Math.sin(angle),
        3.385 + 0.542 * Math.cos(angle),
        side * 0.213,
        0.038,
        j % 3 ? 0.089 : 0.143,
        0.011,
        0,
        0,
        -angle
      )
    }
    for (const [turn, length, width] of [
      [6.2 / 12, 0.354, 0.061],
      [12 / 60, 0.478, 0.04],
    ]) {
      const angle = side * turn * PI * 2
      k.box(
        k.metal,
        iron,
        0.5 * length * Math.sin(angle),
        3.385 + 0.5 * length * Math.cos(angle),
        side * 0.235,
        width,
        length,
        0.034,
        0,
        0,
        -angle
      )
    }
    k.pipe(iron, 0, 3.385, side * 0.261, 0.114, 0.082, PI / 2)
  }
  k.pipe(brass, 0, 4.181, 0, 0.141, 0.213)
  k.oval(k.alloy, brass, 0, 4.33, 0, 0.148, 0.202, 0.148)
  k.box(k.aged, paint, 0, 2.041, 0, 1.82, 0.433, 0.136)
  k.label('SON İSKELE', '#164447', '#fff4cb', 0, 2.042, 0.078, 1.764, 0.39)
  k.label('SON İSKELE', '#164447', '#fff4cb', 0, 2.042, -0.078, 1.764, 0.39, PI)
  // The ticket counter is ahead, along the first straight. Keep the
  // return face clear so a player walking back isn't pointed out to sea.
  k.box(k.metal, brass, 0, 1.584, 0.074, 1.246, 0.344, 0.115)
  k.label('GİŞE   ↑', '#f0dcac', '#134044', 0, 1.584, 0.139, 1.174, 0.287)
  for (const a of [-1, 1]) k.box(k.aged, paint, a * 0.289, 1.27, 0.066, 0.652, 0.048, 0.063, 0, 0, a * 0.47)
}

export function harbour(k: Kit, map: District, time: T.Uniform<number>) {
  const lake = water(k, time, false)
  skyline(k, map)
  oppositeBank(k)
  const repair = chapters[map.chapter].key === 'tersane'
  if (repair) dryDock(k, map)
  else {
    ferry(k, map)
    pierClock(k)
  }
  const s = map.side,
    wood = k.wood,
    wear = portWear()
  const tread = repair ? checkerPlate(k) : null
  const drain = scuppers(k)
  if (!repair) deckWear(wood, false)
  // These nail heads are only 36 mm across. The surrounding timber covers
  // their entire shank, so do not send hidden cylinder walls to three passes.
  const nail = new T.CircleGeometry(0.018, 8).rotateX(-PI * 0.5)
  nail.userData.detail = true
  for (const p of map.cells.values()) {
    k.at(p)
    if (repair) {
      k.box(k.aged, 0x2b3439, 0, -0.516, 0, s, 0.946, s)
      // Recessed service rails with fishplates, rivets and a safe lane.
      for (let i = -2; i <= 2; i++) {
        const z = (i * s) / 5
        for (let j = -1; j <= 1; j++) {
          const x = (j * s) / 3
          k.box(
            j === 0 ? tread! : k.metal,
            j === 0 ? 0xd2dadc : (Math.round(p.z / s) + i + j) % 3 ? 0x727a7b : 0x656663,
            x,
            -0.031,
            z,
            s / 3 - 0.014,
            0.059,
            s / 5 - 0.013
          )
          for (const a of [-1, 1])
            k.part(nail, k.alloy, 0x938271, x + a * 1.078, 0.001, z - 0.582, 1.29, 1, 1.29)
        }
      }
      for (const a of [-1, 1]) {
        k.box(k.aged, 0x403936, a * 2.381, 0.007, 0, 0.211, 0.023, s)
        k.box(k.alloy, 0x91857e, a * 2.381, 0.027, 0, 0.101, 0.024, s)
        k.box(k.aged, 0xd19835, a * 2.066, 0.002, 0, 0.128, 0.008, s - 0.018)
        for (let j = 0; j < 3; j++) {
          k.box(k.alloy, 0x756053, a * 2.38, 0.014, (j - 1) * 2.338, 0.328, 0.028, 0.143)
          k.sheet(wear.corrosion, 0x926142, a * 2.53, 0.003, (j - 1) * 2.338, 0.618, 0.617, -PI / 2)
        }
      }
      continue
    }
    k.box(k.flat, 0x1b2227, 0, -0.527, 0, s, 0.901, s)
    for (let i = 0; i < 23; i++) {
      const z = ((i - 11) * s) / 23
      const offset = k.rng() * 3.078 - 1.563
      // Oxide seeps out of the fastener pair, following the seam.
      if (k.quality > 0 && (i + Math.floor(p.z)) % 4 === 0) {
        const side = offset < 0 ? 1 : -1
        k.sheet(
          wear.corrosion,
          0xc59162,
          offset + side * 0.078,
          0.002,
          z + (i % 3 ? 0.104 : -0.104),
          0.23 + 0.051 * Math.abs(offset),
          0.177,
          -PI / 2
        )
      }
      for (const side of [-1, 1]) {
        const color = [0x968772, 0x998776, 0x8c8070, 0xa1907b][Math.floor(k.rng() * 4)]
        k.box(
          wood,
          color,
          offset * 0.5 + side * s * 0.25,
          -0.067,
          z,
          s * 0.5 - 0.018 - side * offset,
          0.132,
          s / 23 - 0.011
        )
      }
      for (const a of [-1, 1]) k.part(nail, k.metal, iron, a * (s / 2 - 0.186), 0.002, z, 1, 1, 1)
    }
    for (const j of [-1, 1]) {
      k.box(k.alloy, 0x676467, j * 2.659, 0.008, 0, 0.069, 0.016, s)
      for (let i = -1; i <= 1; i++) {
        const z = i * 2.374 + 0.26 * j
        k.box(k.alloy, 0x685448, j * 2.659, 0.012, z, 0.17, 0.016, 0.276)
        for (const d of [-1, 1])
          k.part(nail, k.metal, 0x99846c, j * 2.659, 0.022, z + d * 0.087, 0.79, 0.79, 0.79)
        k.sheet(wear.corrosion, 0xdeb98e, j * 2.659, 0.003, z, 0.716, 0.704, -PI / 2, (j * PI) / 2)
      }
    }
  }
  const buoy = new T.TorusGeometry(0.387, 0.082, 16, 56),
    folds = corrugation()
  const band = new T.TorusGeometry(0.387, 0.085, 16, 7, 0.303).rotateZ(-0.1515)
  const lifeline = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      Array.from({ length: 13 }, (_, i) => {
        const a = (i * PI) / 24,
          r = 0.458 + 0.066 * Math.sin(a * 2)
        return new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)
      })
    ),
    12,
    0.012,
    7,
    false
  )
  for (const detail of [buoy, band, lifeline]) detail.userData.detail = true
  const base = new T.CylinderGeometry(0.5, 0.5, 1, 14)
  // Per-bollard hardware is visible at street scale. Keep the structural
  // post in the full-level pass and cull small relief by street segment.
  const socket = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  socket.userData.detail = true
  const eye = new T.TorusGeometry(0.04, 0.009, 6, 14).rotateY(PI / 2)
  const hook = new T.TubeGeometry(
    new T.CatmullRomCurve3([
      new T.Vector3(0, 0.991, 0.06),
      new T.Vector3(0, 1.053, 0.085),
      new T.Vector3(0, 1.085, 0.164),
      new T.Vector3(0, 1.046, 0.241),
      new T.Vector3(0, 0.928, 0.253),
      new T.Vector3(0, 0.878, 0.189),
      new T.Vector3(0, 0.879, 0.117),
      new T.Vector3(0, 0.926, 0.076),
    ]),
    24,
    0.013,
    8
  )
  for (const g of [eye, hook]) g.userData.detail = true
  const ropeCurve = new T.CatmullRomCurve3(
    Array.from({ length: 8 }, (_, j) => {
      const u = j / 7
      return new T.Vector3((u * s) / 4, -0.145 * Math.sin(u * PI), 0)
    })
  )
  const rope = new T.TubeGeometry(ropeCurve, 8, 0.023, 5, false)
  const hemp = wear.fibres
  const posts = new Set<string>()
  map.walls.forEach((p, i) => {
    k.at(p, (-p.dir * PI) / 2)
    const arena = Math.hypot(p.x - map.arena.x, p.z - map.arena.z) < s * 1.96
    const exit = p.dir === 0 && Math.abs(p.x - map.exit.x) < 0.124 && arena
    if (exit) {
      // A ramp actually meets the ferry deck; the emergency gate stands
      // on the pier rather than appearing to balance on open water.
      k.box(k.aged, 0x675a44, 0, 0.61, -1.28, 2.449, 0.141, 3.579, 0.396)
      for (let j = 0; j < 13; j++)
        k.box(k.metal, 0xb2a583, 0, 1.357 - j * 0.098, -2.817 + j * 0.235, 2.297, 0.037, 0.053, 0.396)
      for (const side of [-1, 1]) {
        k.pipe(iron, side * 1.401, 1.657, 0.324, 0.137, 3.39)
        k.contact(side * 1.401, 0, 0.324, 0.536, 0.642)
        for (const j of [0, 1, 2, 3]) k.pipe(iron, side * 1.17, 1.882 - j * 0.419, -2.869 + j, 0.054, 1.211)
        k.pipe(0xc2ae82, side * 1.17, 1.846, -1.397, 0.056, 3.441, PI / 2 + 0.396)
      }
      k.box(k.alloy, 0x49524f, 0, 3.547, 0.271, 2.951, 0.573, 0.216)
      k.label(repair ? 'RIHTIM' : 'TAHLİYE', '#064436', '#b3ffb4', 0, 3.548, 0.388, 2.521, 0.428)
      return
    }
    if (arena && p.dir === 0) {
      const side = Math.sign(p.x - map.arena.x),
        x = side * (5.489 - s)
      k.box(k.alloy, 0x543b27, x, 0.054, 0.034, 0.663, 0.117, 0.533)
      k.pipe(0x342d22, x, 0.358, 0.047, 0.345, 0.56)
      k.pipe(0xdda045, x, 0.66, 0.047, 0.507, 0.104)
      for (let j = 0; j < 3; j++) k.pipe(0xc4a169, x, 0.281 + j * 0.068, 0.047, 0.441, 0.067)
      k.contact(x, 0, 0.102, 1.142, 0.926)
      k.sheet(wear.corrosion, 0xb9916c, x, 0.007, 0.253, 1.71, 1.024, -PI / 2)
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          k.part(socket, k.metal, 0x996942, x + a * 0.238, 0.119, 0.034 + b * 0.176, 0.061, 0.03, 0.061)
      for (let j = 0; j < 16; j++)
        k.box(k.aged, j % 2 ? 0xdca745 : iron, (j - 7.5) * 0.41, 0.005, 0.547, 0.404, 0.011, 0.209, 0, 0.128)
    }
    if (arena && p.dir % 2 === 1 && p.z <= map.arena.z) {
      // Freight rests on the service ledge outside the rope barrier.
      k.box(wood, 0x8e725b, 0, -0.125, -1.122, s, 0.227, 2.264)
      for (const a of [-1, 1]) {
        k.pipe(iron, 2.282 * a, -0.613, -1.865, 0.367, 0.986)
        k.box(k.metal, iron, 2.282 * a, -0.281, -1.108, 0.189, 0.143, 2.244)
      }
      if ((p.dir === 1) === p.z < map.arena.z) {
        for (let j = 0; j < 3; j++) {
          const x = (j - 1) * 1.532,
            h = 1.016 + ((j + p.dir) % 3) * 0.294
          k.box(wood, j === 1 ? 0x92694a : 0xab8558, x, h * 0.5, -1.176, 1.456, h, 1.434)
          for (const a of [-1, 1]) {
            k.box(wood, 0xbd925f, x, h * 0.5 + a * (h * 0.5 - 0.082), -0.429, 1.483, 0.135, 0.092)
            k.box(k.aged, iron, x + a * 0.524, h * 0.5, -1.176, 0.06, h + 0.035, 1.616)
          }
          k.box(
            wood,
            0xb69669,
            x,
            h * 0.5,
            -0.393,
            Math.hypot(1.322, h - 0.199),
            0.114,
            0.065,
            0,
            0,
            Math.atan2(h - 0.199, 1.322)
          )
        }
      } else {
        for (const a of [-1, 1]) {
          const x = a * 1.417
          k.box(k.alloy, 0x474845, x, 0.133, -1.137, 2.151, 0.305, 1.151)
          k.round(k.aged, ivory, x, 0.728, -1.137, 2.598, 1.02, 1.115)
          k.round(k.aged, 0xd24d23, x, 0.932, -1.137, 2.641, 0.443, 1.157)
          for (const t of [-1, 1]) k.round(k.metal, iron, x + t * 0.811, 0.725, -1.137, 0.096, 1.085, 1.213)
          k.label('CAN SALI  /  12', '#bd461c', '#ffefcc', x, 0.927, -0.551, 1.176, 0.244)
        }
      }
    }
    if (repair && !arena && p.dir === 3 && p.x === -s / 2 && p.z <= 0 && p.z >= -2 * s) {
      machineShop(k, Math.round(-p.z / s), s)
      return
    }
    const cargo = !arena && !p.rail
    if (cargo) {
      k.box(k.stone, 0x4c555b, 0, -0.56, -1.342, s, 1.114, 2.956)
      for (const a of [-1, 1]) k.pipe(0x414c51, a * 2.93, -0.594, -2.615, 0.416, 1.363)
      const colors = repair ? [0x415555, 0xb57934, 0x536361] : [0xb85631, 0x286676, 0x8e3735]
      const serial = repair ? i + 151 : i
      container(k, folds, wear, 0, 1.311, colors[i % 3], serial)
      if (i % 3 === (repair ? 0 : 1))
        container(k, folds, wear, 0.088, 3.944, repair ? 0x6e3626 : 0xa57636, serial)
    } else {
      if (repair && !arena) {
        dockRail(k, s, i)
        drain(1.31, 0.383)
        if (i % 4 === 0) {
          k.pipe(iron, -2.61, 1.865, 0.055, 0.105, 3.73)
          k.box(k.aged, iron, -2.61, 3.72, 0.144, 0.632, 0.261, 0.328, -0.46)
          k.box(k.light, 0xffda88, -2.61, 3.655, 0.304, 0.502, 0.184, 0.063, 0.46)
          k.lamp(-2.61, 3.47, 0.553, 0xffb775, 16, 7)
        }
        return
      }
      if (!repair && !arena) {
        pierEdge(k, s)
        drain(-1.05, 0.385)
      }
      for (let j = -2; j <= 2; j++) {
        const x = (j * s) / 4
        const a = (-p.dir * PI) / 2
        const key = (p.x + x * Math.cos(a)).toFixed(2) + '/' + (p.z - x * Math.sin(a)).toFixed(2)
        if (!posts.has(key)) {
          posts.add(key)
          k.pipe(0x45454a, x, 0.214, 0, 0.164, 1.721)
          k.part(base, k.metal, 0xcca04a, x, 1.019, 0, 0.185, 0.117, 0.185)
          k.part(socket, k.metal, iron, x, 0.087, 0, 0.194, 0.174, 0.194)
          k.box(k.aged, 0x485453, x, 0.023, 0.019, 0.265, 0.044, 0.281)
          k.contact(x, 0, 0.098, 0.542, 0.522)
          k.sheet(wear.corrosion, 0xa1ac71, x, 0.005, 0.136, 0.89, 0.842, -PI / 2, j % 2 ? PI : 0)
          for (const v of [-1, 1]) k.part(nail, k.metal, 0xbe9768, x + 0.089 * v, 0.047, 0.101, 1, 1, 1)
          for (const y of [0.578, 0.973]) {
            k.part(socket, k.metal, 0xd7a95d, x, y, 0, 0.182, 0.073, 0.182)
            for (const a of [-1, 1])
              k.part(eye, k.alloy, 0xc58046, x + a * 0.094, y - 0.021, 0, 1, 1, 1, 0, 0, -a * 0.24)
          }
        }
        if (j < 2) for (const y of [0.578, 0.972]) k.part(rope, hemp, 0xebe3d0, x, y, 0, 1, 1, 1)
      }
      if (i % 3 === 0) {
        k.part(socket, k.alloy, 0x89613d, 1.75, 1.012, 0, 0.206, 0.055, 0.206)
        for (const a of [-1, 1]) {
          k.part(hook, k.alloy, 0xd1ae7d, 1.75 + a * 0.039, 0, 0, 1, 1, 1)
          k.part(nail, k.metal, 0xf7d78e, 1.75 + a * 0.077, 1.013, 0.081, 0.96, 0.93, 0.96, PI / 2)
        }
        k.part(buoy, k.aged, 0xf85019, 1.748, 0.578, 0.143, 1, 1, 1)
        for (let j = 0; j < 4; j++) {
          const angle = (j * PI) / 2 + 0.139
          k.part(band, k.aged, 0xfffbe5, 1.748, 0.578, 0.143, 1, 1, 1, 0, 0, angle)
          k.part(lifeline, hemp, ivory, 1.748, 0.578, 0.143, 1, 1, 1, 0, 0, angle)
          k.box(
            k.aged,
            0xffedc3,
            1.748 + 0.464 * Math.cos(angle),
            0.578 + 0.464 * Math.sin(angle),
            0.143,
            0.052,
            0.061,
            0.04,
            0,
            0,
            angle
          )
        }
      }
    }
    if (i % 3 === 1 || p.z === 0) {
      k.pipe(iron, -2.964, 2.299, 0.262, 0.121, 4.716)
      k.pipe(iron, -2.964, 4.596, 0.721, 0.087, 1.041, PI / 2)
      k.pipe(iron, -2.964, 4.481, 1.214, 0.521, 0.177)
      k.pipe(0xe7ac52, -2.964, 4.316, 1.214, 0.248, 0.182)
      k.lamp(-2.964, 4.049, 1.214, 0xffb957, 37, 9.24)
    }
  })
  return lake
}
