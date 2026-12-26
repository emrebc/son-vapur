import { weatherFloor } from './traces'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { cistern, harbour } from './waterfront'
import { buildings } from './architecture'
import { Kit, gurney, market, type Lamp } from './props'
import { taxi } from './taxi'
import { ruins } from './ruins'
import type { Run } from './game'
import type { District } from './map'

const PI = Math.PI
function passage(k: Kit, map: District) {
  const s = map.side,
    inside = k.index === 2
  let i = 0
  for (const p of map.cells.values()) {
    k.at(p)
    k.sheet(k.road, inside ? 0xb4c2bd : k.index === 1 ? 0xb69c88 : 0x889298, 0, 0, 0, s, s, -PI / 2)
    if (inside) {
      k.box(k.stone, 0x5f6e70, 0, 3.543, 0, s, 0.128, s)
      for (let j = -3; j <= 3; j++) {
        k.box(k.flat, 0x252b2a, (j * s) / 7, 3.46, 0, 0.021, 0.033, s)
        k.box(k.flat, 0x252b2a, 0, 3.46, (j * s) / 7, s, 0.033, 0.021)
      }
      for (let j = 0; j < 3; j++)
        k.pipe(j === 0 ? 0x763032 : 0x515859, 1.55 + j * 0.184, 3.243, 0, 0.107, s, PI / 2)
      const faulty = i % 3 === 1
      const y = i % 4 === 2 ? 3.13 : 3.372,
        tilt = i % 4 === 2 ? 0.227 : 0
      k.box(k.metal, 0x3b4a48, 0, y, 0, 0.685, 0.087, 1.699, tilt)
      for (const x of [-0.196, 0, 0.196])
        k.box(faulty ? k.flicker : k.light, 0xc0f6ee, x, y - 0.05, 0, 0.111, 0.029, 1.587, tilt)
      k.lamp(0, y - 0.228, 0, 0x8bcac8, i % 4 === 0 ? 3.5 : 13, 6.8, faulty)
      k.sheet(k.bloom, 0x99ffed, 0, y - 0.085, 0, 1.56, 3.305, PI / 2 + tilt)
      const forward = map.at(p.x, p.z - s)
      const turn = map.at(p.x + s, p.z) ? '→' : map.at(p.x - s, p.z) ? '←' : ''
      if ((i === 1 || (turn && i % 2 === 0)) && !map.caches.includes(p) && i < map.route.length - 1) {
        const next = map.route[i + 1]
        const arrow = next.x > p.x ? '→' : next.x < p.x ? '←' : '↑'
        const destination = i < 6 ? 'Radyoloji' : i < 12 ? 'Yoğun Bakım' : 'Ameliyathane'
        const alt = turn && turn !== arrow ? turn : forward ? '↑' : '↓'
        const label =
          'way|' + arrow + '~' + destination + '|' + alt + '~' + (i < 7 ? 'Hasta Odaları' : 'Hemşire Bankosu')
        k.box(k.metal, 0x39474a, -0.23, 2.798, -1.72, 1.323, 0.336, 0.063)
        k.label(label, '', '', -0.23, 2.798, -1.684, 1.304, 0.316)
        k.label('way|↑~Hasta Odaları|↓~Danışma', '', '', -0.23, 2.798, -1.758, 1.304, 0.316, Math.PI)
        for (const side of [-1, 1]) k.pipe(0x656c6d, -0.23 + side * 0.534, 3.206, -1.72, 0.016, 0.49)
      }
      if (i % 5 === 1 || i === 0) {
        const x = i === 0 ? -1.517 : 0.732
        for (let j = 0; j < 6; j++) {
          const u = x + k.rng() * 0.438,
            z = -1.923 + k.rng() * 0.657
          k.pipe(0x7b7166, u, 0.048, z, 0.098, 0.168, 1.34)
          k.pipe(0x914442, u, 0.048, z + 0.092, 0.051, 0.049, 1.34)
          k.box(k.flat, 0xc8c3af, u, 0.019, z - 0.318, 0.116, 0.014, 0.087, 0, k.rng() * 3)
        }
      }
      if (i % 3 === 2) {
        k.sheet(k.shadow, 0x9f130e, 0.744, 0.009, 0.178, 1.432, 2.642, -PI / 2, 0.612)
        for (let j = 0; j < 7; j++)
          k.sheet(
            k.flat,
            0x471111,
            0.744 + k.rng() * 0.365,
            0.014,
            j * 0.31 - 0.578,
            0.116,
            0.184,
            -PI / 2,
            k.rng()
          )
      }
    } else {
      const z = 0.85 - k.rng() * 2,
        xoff = map.at(p.x + s, p.z) && !map.at(p.x, p.z - s)
      if (i % 2 === 1 || i === 2) {
        k.at(p, xoff ? PI / 2 : 0)
        for (let j = 0; j < 4; j++) {
          const y = 4.94 + j * 0.274 + k.rng() * 1.375,
            sag = 0.686 + k.rng() * 1.1
          for (let l = -6; l < 6; l++) {
            const u = (l + 0.5) / 6,
              angle = Math.atan((u * sag * 4) / s)
            k.box(
              k.flat,
              0x0d1618,
              (u * s) / 2,
              y + sag * u * u,
              z + j * 0.15,
              s / 12 / Math.cos(angle) + 0.025,
              0.023,
              0.023,
              0,
              0,
              angle
            )
          }
        }
      }
      if (i % 3 === 1) {
        k.pipe(0x3c4240, 0.571, 0.006, -0.81, 0.652, 0.011)
        for (let j = -4; j <= 4; j++)
          k.box(k.flat, 0x141816, 0.571, 0.015, -0.81 + j * 0.053, 0.49, 0.009, 0.021)
      }
      if (k.index === 1 && i % 3 === 1) {
        for (let j = 0; j < 4; j++)
          k.sheet(
            k.bloom,
            0xffae56,
            -0.164 + j * 0.427,
            4.77,
            -0.76 + j * 0.201,
            j ? 0.372 : 2.32,
            22,
            0,
            0.217,
            -0.658
          )
        k.lamp(-0.389, 3.21, -0.448, 0xffab58, 17, 8.2)
        k.sheet(k.bloom, 0xc37e33, -1.435, 0.012, -1.662, 2.81, 5.644, -PI / 2)
      }
    }
    k.at(p)
    for (let j = 0; j < (inside ? 10 : 26); j++) {
      const x = (k.rng() - 0.5) * (s - 1),
        z = (k.rng() - 0.5) * s,
        rad = 0.027 + k.rng() * 0.124
      // Loose documents are placed at story locations by ruins(). Keep the
      // old draw in the scenery seed so moving paper never moves a lamp.
      if (j % 4 === 0) k.rng()
      else if (!inside) k.rubble(x, 0, z, rad, j % 2 === 0 ? 0x907969 : 0x4b4744)
      else k.box(k.flat, 0x615b55, x, 0.016, z, 0.029, 0.014, 0.113, 0, k.rng() * PI)
    }
    i++
  }
  map.props.forEach((car, n) => {
    k.at(car, n === 0 && !inside && k.index === 0 ? 0.142 : n === 1 ? 3.123 : -0.047)
    if (!inside && (n > 0 || k.index === 0)) {
      // Wheels on the elevated side need a second contact layer over the curb.
      const curb = (n === 1 ? -car.x : car.x) > 0 ? 1 : -1
      for (const z of [-1.272, 1.272]) k.contact(curb * 0.758, 0.099, z, 0.679, 0.791)
    }
    if (inside) gurney(k)
    else if (n === 0 && k.index === 1) market(k)
    else taxi(k, k.index === 1 ? n + 1 : n)
  })
}
function tower(k: Kit) {
  k.at({ x: 0.539, z: -31.71 })
  const shaft = new T.CylinderGeometry(0.5, 0.5, 1, 48)
  // Warm floodlights on the lower masonry, shadow bands below the gallery.
  // Bake this fixed architecture illumination in UVs instead of consuming
  // another dynamic street lamp slot.
  const stone = new T.MeshStandardMaterial({
    map: k.brick.map,
    color: 0xb5a289,
    emissive: 0xffb771,
    emissiveMap: k.brick.map,
  })
  stone.customProgramCacheKey = () => 'galata-masonry'
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      vMapUv *= vec2(5.5,3.7);
      vEmissiveMapUv *= vec2(5.5,3.7);
    `
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      float beam=pow(max(.0,cos(vEmissiveMapUv.x*18.278)),1.8);
      float falloff=.24+.98*beam;
      totalEmissiveRadiance*=falloff;
    `
    )
  }
  const gallery = new T.MeshStandardMaterial({ map: k.stone.map, color: 0x656459, emissive: 0x523e27 })
  k.part(shaft, stone, 0xe4d4b3, 0, 6.35, 0, 5.84, 12.7, 5.84)
  for (const y of [9.35, 11.87, 12.29, 14.569, 14.775]) {
    k.part(shaft, gallery, 0xfce6ca, 0, y, 0, 6.25, 0.184, 6.25)
    k.part(shaft, k.aged, 0x54473c, 0, y - 0.144, 0, 6.089, 0.062, 6.089)
  }
  for (const y of [12.699, 12.794, 12.977]) k.part(shaft, k.metal, 0x32251a, 0, y, 0, 6.157, 0.035, 6.157)
  k.part(shaft, stone, 0xce9f6b, 0, 13.456, 0, 5.46, 2.311, 5.46)
  for (let i = 0; i < 20; i++) {
    const a = (i * PI) / 10,
      x = Math.sin(a),
      z = Math.cos(a)
    k.box(k.flat, 0x44352b, x * 2.749, 13.284, z * 2.749, 0.602, 1.251, 0.062, 0, a)
    k.box(k.light, 0xffcf77, x * 2.768, 13.284, z * 2.768, 0.443, 1.157, 0.057, 0, a)
    k.box(k.metal, 0x332e26, x * 2.805, 13.403, z * 2.805, 0.036, 1.166, 0.058, 0, a)
    for (let j = 0; j < 6; j++) {
      const b = ((j + 0.5) * PI) / 6
      k.box(
        gallery,
        0xd9b684,
        x * 2.786 + z * Math.cos(b) * 0.334,
        13.836 + Math.sin(b) * 0.359,
        z * 2.786 - x * Math.cos(b) * 0.334,
        0.156,
        0.181,
        0.18,
        0,
        a,
        b
      )
    }
    k.oval(k.light, 0xffcb85, x * 2.746, 13.798, z * 2.746, 0.448, 0.454, 0.055, 0, a)
    k.pipe(0x745139, x * 2.923, 13.304, z * 2.923, 0.112, 1.746)
    k.box(k.metal, 0x223839, x * 1.577, 17.657, z * 1.577, 0.092, 6.307, 0.06, -0.508, a)
    k.box(k.light, 0xff9f40, x * 2.922, 10.651, z * 2.922, 0.29, 0.47, 0.048, 0, a)
    k.pipe(0x422a17, x * 2.999, 12.737, z * 2.999, 0.061, 0.797)
  }
  k.part(new T.ConeGeometry(3.114, 5.644, 48), k.metal, 0x45616c, 0, 17.646, 0, 1, 1, 1)
  k.pipe(0xad8b52, 0, 20.621, 0, 0.099, 1.375)
  k.oval(k.light, 0xffbe64, 0, 21.222, 0, 0.269, 0.332, 0.269)
  for (let i = 0; i < 60; i++) {
    const a = (i * PI) / 30,
      x = Math.sin(a),
      z = Math.cos(a)
    k.box(gallery, 0xb7946e, x * 2.964, 11.697, z * 2.964, 0.151, 0.331, 0.23, 0, a)
    k.box(k.metal, 0x433826, x * 3.076, 12.712, z * 3.076, 0.034, 0.612, 0.034, 0, a)
    if (i % 3 === 1) k.box(k.light, 0xff9f32, x * 2.811, 14.453, z * 2.811, 0.159, 0.078, 0.204, 0, a)
  }
  k.lamp(0, 12.754, 3.66, 0xffb447, 36, 7.56)
}
function atmosphere(k: Kit) {
  const night = k.index === 0
  const sky = new T.Mesh(
    new T.SphereGeometry(117, 32, 28),
    new T.ShaderMaterial({
      uniforms: { night: { value: night ? 1 : 0 }, harbour: { value: k.index === 4 ? 1 : 0 } },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 ray;
      uniform float night; uniform float harbour;
      float hash(vec2 uv){
        vec3 p=fract(vec3(uv.xyx)*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec2 v){
        vec2 i=floor(v),a=fract(v);
        a=a*a*(3.-2.*a);
        return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);
      }
      void main(){
        vec3 d=normalize(ray);
        float a=smoothstep(0.,.92,d.y);
        vec3 bottom=mix(vec3(1.3,.56,.23),vec3(.057,.15,.21),night);
        vec3 top=mix(vec3(.078,.14,.29),vec3(.003,.014,.029),night);
        bottom=mix(bottom,vec3(1.024,.683,.412),harbour);
        top=mix(top,vec3(.026,.123,.274),harbour);
        vec3 sky=mix(bottom,top,mix(a,smoothstep(.04,.47,d.y),harbour));
        vec2 st=d.xz*6./(max(d.y,.001)+.1);
        float cloud=noise(st)*.48+noise(st*1.91)*.28+noise(st*4.03)*.14+noise(st*8.1)*.07+noise(st*16.27)*.03;
        float rad=length(d-normalize(vec3(-.052,.544-.365*harbour,-1.)));
        vec3 moon=mix(vec3(2.2,1.06,.46),vec3(.52,.92,1.),night);
        sky*=.27+1.3*cloud;
        sky+=moon*(.4*exp(-6.*rad)*cloud+(1.-smoothstep(.022,.024,rad))*1.6);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
      side: T.BackSide,
      depthWrite: false,
    })
  )
  sky.renderOrder = -3
  k.scene.add(sky)
  if (night) tower(k)
  return sky
}

function weather(k: Kit) {
  const inside = k.index === 2,
    rain = k.index === 0
  const points = new T.BufferGeometry(),
    count = rain ? 1700 : 440
  const v = new Float32Array(count * 3 * (rain ? 2 : 1))
  for (let i = 0; i < count; i++) {
    const j = i * (rain ? 6 : 3)
    v[j] = k.rng() * 26 - 13
    v[j + 1] = k.rng() * (inside ? 3.5 : 13)
    v[j + 2] = k.rng() * 26 - 13
    if (rain) {
      v[j + 3] = v[j]
      v[j + 4] = v[j + 1]
      v[j + 5] = v[j + 2]
    }
  }
  points.setAttribute('position', new T.BufferAttribute(v, 3))
  const mat = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      speed: { value: rain ? 10.2 : 0.112 },
      ceiling: { value: inside ? 3.51 : 13 },
      rain: { value: rain ? 1 : 0 },
    },
    vertexShader: `
      uniform float clock, speed, ceiling, rain;
      varying float alpha;
      void main(){
        vec3 p=position;
        p.xz=mod(p.xz-cameraPosition.xz+13.,26.)-13.+cameraPosition.xz;
        p.y=mod(p.y-clock*speed,ceiling);
        if(rain>.5 && gl_VertexID%2==1)p.xy+=vec2(.017,.19+.11*fract(position.x));
        vec4 v=modelViewMatrix*vec4(p,1.);
        float l=length(v.xyz);
        alpha=mix(.54,.18,rain)*smoothstep(.34,2.,l)*(1.-smoothstep(7.,13.,l))*smoothstep(0.,.66,p.y)*(1.-smoothstep(ceiling-.5,ceiling,p.y));
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(11./max(l,.5),1.,4.);
      }`,
    fragmentShader: `
      varying float alpha;
      uniform float rain;
      void main(){
        gl_FragColor=vec4(mix(vec3(1.,.81,.45),vec3(.64,.86,.93),rain),alpha);
      }`,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const mesh = rain ? new T.LineSegments(points, mat) : new T.Points(points, mat)
  mesh.frustumCulled = false
  k.scene.add(mesh)
  return mat
}
export class World {
  private kit: Kit
  private sun: T.DirectionalLight
  private mirror?: Reflector
  private clock = new T.Uniform(0)
  private rings = new T.Uniform(Array.from({ length: 5 }, () => new T.Vector3(0, 0, -20)))
  private lastFoot = 0
  private rippleIndex = 0
  private sky?: T.Mesh
  private weather: T.ShaderMaterial
  private lights: { point: T.PointLight; glow: T.Sprite }[] = []
  private candidates: { lamp: Lamp; score: number }[] = []
  constructor(scene: T.Scene, run: Run, manager?: T.LoadingManager) {
    const index = run.index,
      vault = index === 3,
      port = index === 4,
      inside = index === 2 || vault,
      day = index === 1
    const k = (this.kit = new Kit(scene, index, run.profile.quality, manager))
    scene.background = new T.Color(inside ? 0x071817 : day ? 0xf1bd8f : 0x183849)
    scene.fog = new T.FogExp2(
      vault ? 0x102723 : port ? 0x9babaf : inside ? 0x0a1e20 : day ? 0xffb689 : 0x204455,
      vault ? 0.05 : port ? 0.0162 : inside ? 0.066 : day ? 0.024 : 0.026
    )
    scene.environmentIntensity = inside ? 0.084 : port ? 0.296 : day ? 0.316 : 0.113
    scene.add(
      new T.HemisphereLight(
        inside ? 0x7badae : day ? 0xffede0 : 0x8dbce2,
        inside ? 0x091113 : day ? 0xc79e8d : 0x25384a,
        inside ? 0.322 : port ? 1.18 : day ? 0.752 : 0.457
      )
    )
    const sun = (this.sun = new T.DirectionalLight(
      day || port ? 0xffad5d : 0xb2d7ef,
      inside ? 0.142 : day ? 3.26 : port ? 2.162 : 0.72
    ))
    if (!day && !port) {
      // A permanent pool of light at the gate makes the waiting silhouettes
      // readable from the approach even when nearby street lamps take priority.
      const beam = new T.PointLight(
        vault ? 0xffb667 : inside ? 0x89faff : 0xffba77,
        vault ? 86 : inside ? 59 : 31,
        10,
        1.8
      )
      beam.position.set(run.map.arena.x - 1.6, inside && !vault ? 3.18 : 4.18, run.map.arena.z + 0.08)
      scene.add(beam)
      // The illuminated mist is behind the waiting group, so depth testing
      // keeps their contours dark and the route to the door legible.
      const mist = new T.Mesh(
        new T.PlaneGeometry(inside ? 12 : 10, inside ? 6 : 5),
        new T.MeshBasicMaterial({
          color: vault ? 0xffac65 : inside ? 0x90e9ed : 0xff9167,
          map: k.glowMap,
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          fog: false,
          opacity: vault ? 0.35 : inside ? 0.23 : 0.12,
        })
      )
      mist.position.set(run.map.arena.x, 1.65, run.map.exit.z + 0.53)
      scene.add(mist)
    }
    sun.castShadow = day || port
    sun.shadow.mapSize.setScalar(run.profile.quality === 2 ? 2048 : 1024)
    Object.assign(sun.shadow.camera, { near: 0.5, far: 80, left: -22, right: 22, top: 22, bottom: -22 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.014
    sun.shadow.bias = -0.000065
    sun.shadow.radius = 1.4
    scene.add(sun, sun.target)
    let reflective: T.MeshStandardMaterial
    if (vault) reflective = cistern(k, run.map, this.clock, this.rings)
    else if (port) reflective = harbour(k, run.map, this.clock)
    else {
      reflective = k.road
      if (run.profile.quality === 2) weatherFloor(reflective, run.map)
      buildings(k, run.map)
      passage(k, run.map)
    }
    if (index < 3)
      for (const wall of run.map.walls) {
        k.at(wall, (-wall.dir * PI) / 2)
        if (!inside) {
          k.contact(0, 0.098, 0.362, run.map.side * 1.53, 0.526)
          k.contact(0, 0.001, 1.096, run.map.side * 1.53, 0.205)
        } else k.contact(0, 0.001, 0.129, run.map.side * 1.4, 0.488)
      }
    if (!inside) this.sky = atmosphere(k)
    this.weather = weather(k)
    ruins(k, run.map)
    k.bake()
    if (!day && run.profile.quality > 0) this.mirror = reflections(scene, reflective, run)
    for (let i = 0; i < 5; i++) {
      const point = new T.PointLight(0xffffff, 0, 8, 1.85)
      const glow = new T.Sprite(
        new T.SpriteMaterial({
          map: k.glowMap,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          opacity: 0.57,
        })
      )
      scene.add(point, glow)
      this.lights.push({ point, glow })
    }
    this.candidates = k.lamps.map((lamp) => ({ lamp, score: 0 }))
    this.update(run, 0)
  }
  update(run: Run, _dt: number) {
    const { x, z } = run.player,
      t = run.time,
      reduced = run.profile.reduced
    this.kit.detailLevel(x, z, run.profile.quality)
    this.sky?.position.set(x, 0, z)
    // World-space snap keeps fine hardware shadows stable while strafing.
    const step = 44 / this.sun.shadow.mapSize.x
    const sx = Math.round(x / step) * step,
      sz = Math.round(z / step) * step
    this.sun.target.position.set(sx, 0, sz)
    this.sun.position.set(
      sx + (run.index === 4 ? -7 : 1.8),
      run.index === 1 ? 16 : run.index === 4 ? 9 : 29,
      sz - 22
    )
    this.clock.value = this.weather.uniforms.clock.value = t
    if (run.index === 3) {
      if (run.step > this.lastFoot + 0.05) {
        const side = this.rippleIndex % 2 ? 0.142 : -0.142
        this.rings.value[this.rippleIndex++ % 5].set(
          x + side * Math.cos(run.yaw),
          z - side * Math.sin(run.yaw),
          t
        )
      }
      this.lastFoot = run.step
    }
    const pulse = t % 5.91
    const factor =
      !reduced && ((pulse > 2.53 && pulse < 2.604) || (pulse > 2.69 && pulse < 2.911)) ? 0.035 : 1
    this.kit.flicker.color.setScalar(factor)
    for (const c of this.candidates) {
      const p = c.lamp.p
      const behind = Math.max(0, (p.x - x) * Math.sin(run.yaw) + (p.z - z) * Math.cos(run.yaw))
      const d = (p.x - x) ** 2 + (p.z - z) ** 2 + (p.y - 1.6) ** 2 + behind * behind * 1.5
      c.score = d / (1 + c.lamp.power * 0.016)
    }
    this.candidates.sort((a, b) => a.score - b.score)
    for (let i = 0; i < this.lights.length; i++) {
      const { glow, point } = this.lights[i],
        a = this.candidates[i].lamp
      point.color.set(a.color)
      point.position.copy(a.p)
      point.distance = a.range
      const edge = this.candidates[this.lights.length]?.score ?? 1e5
      const gain = T.MathUtils.smoothstep(edge - this.candidates[i].score, 0, 0.215 * edge)
      point.intensity = a.power * (a.flicker ? factor : 1) * gain
      glow.position.copy(a.p)
      glow.material.color.copy(point.color)
      glow.scale.setScalar(Math.min(3.1, a.power * 0.083 + 0.51))
      glow.material.opacity = (a.flicker ? factor : 1) * 0.38 * gain
    }
  }
  dispose() {
    this.sun.shadow.dispose()
    this.mirror?.dispose()
  }
}

// Use one hidden Reflector per horizontal plane, projecting its linear HDR
// texture into the actual rippling PBR surface. Exclude the receiver from the
// nested render to prevent sampling the active framebuffer.
function reflections(scene: T.Scene, mat: T.MeshStandardMaterial, run: Run) {
  const index = run.index,
    high = run.profile.quality === 2
  const receiver = scene.children.filter(
    (o) => o instanceof T.Mesh && (o.material === mat || o.geometry.userData.detail)
  )
  const visible = new Set<T.Object3D>()
  const mirror = new Reflector(new T.PlaneGeometry(0.001, 0.001), {
    textureWidth: high ? 960 : 576,
    textureHeight: high ? 540 : 324,
    multisample: 0,
    clipBias: 0.001,
  })
  mirror.position.y = index === 4 ? -0.724 : index === 3 ? -0.012 : 0
  mirror.rotation.x = -PI / 2
  mirror.frustumCulled = false
  mirror.renderOrder = -10
  const params = mirror.material as T.ShaderMaterial
  params.colorWrite = false
  params.depthWrite = false
  const draw = mirror.onBeforeRender.bind(mirror)
  mirror.onBeforeRender = (...args) => {
    // At half resolution the ornamental submeshes are sub-pixel. Keep
    // structural geometry and all actors; restore distance-culling flags.
    for (const m of receiver)
      if (m.visible) {
        visible.add(m)
        m.visible = false
      }
    try {
      draw(...args)
    } finally {
      for (const m of visible) m.visible = true
      visible.clear()
    }
  }
  const before = mat.onBeforeCompile.bind(mat)
  mat.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer)
    const moisture = high && (index === 0 || index === 2) && /float\s+wet\s*=/.test(shader.fragmentShader)
    shader.uniforms.mirrorColor = params.uniforms.tDiffuse
    shader.uniforms.mirrorProjection = params.uniforms.textureMatrix
    shader.uniforms.reflectivityGain = { value: index === 0 ? 0.53 : index === 2 ? 0.25 : 0.78 }
    shader.vertexShader =
      'uniform mat4 mirrorProjection; varying vec4 groundUV;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        #include <project_vertex>
        vec3 positionWS=(modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;
        groundUV=mirrorProjection * vec4(positionWS.x,-positionWS.z,0.,1.);
      `
      )
    shader.fragmentShader =
      'uniform sampler2D mirrorColor; uniform float reflectivityGain; varying vec4 groundUV;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 rippleNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
        vec2 uvMirror=groundUV.xy/max(.001,groundUV.w)+rippleNormal.xz*vec2(.046,.134);
        float fresnel=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        vec3 reflected=texture2D(mirrorColor,clamp(uvMirror,.002,.998)).rgb;
        float weight=(.26+.73*fresnel)*reflectivityGain;
        ${
          moisture
            ? `
          // Spread the reflection lobe on rough, damp crowns. Keep the
          // stained grout dark, accepting sharp reflections only in pools.
          vec2 blur=vec2(.005,.016)*${index === 2 ? '.65' : '1.'}*roughnessFactor*(1.-.84*wet);
          vec2 u=vec2(blur.x,blur.y*.41);
          vec2 v=vec2(-blur.x*.41,blur.y);
          reflected=.28*reflected+.18*(
            texture2D(mirrorColor,clamp(uvMirror+u,.002,.998)).rgb+
            texture2D(mirrorColor,clamp(uvMirror-u,.002,.998)).rgb+
            texture2D(mirrorColor,clamp(uvMirror+v,.002,.998)).rgb+
            texture2D(mirrorColor,clamp(uvMirror-v,.002,.998)).rgb);
          weight*=${index === 2 ? '(.42+.58*wet)*(1.-.43*roughnessFactor)' : '(.18+.82*wet)*(1.-.6*roughnessFactor)'};
        `
            : ''
        }
        outgoingLight=mix(outgoingLight,reflected+outgoingLight*.46,weight);
        #include <opaque_fragment>
      `
      )
  }
  mat.customProgramCacheKey = () => 'planar-wet-' + index + '-' + high
  scene.add(mirror)
  return mirror
}
