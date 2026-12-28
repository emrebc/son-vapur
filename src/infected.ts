import { GauntCast } from './gaunt'
import * as T from 'three'
import { buildFor, loopTrack, segment, strikePose } from './bodyMotion'
import { Part, skull, wornFabric, infectedSkin, infectedHair } from './anatomy'
import { Wardrobe } from './wardrobe'
import { fineHair } from './faceHair'
import { falls, hits, stride } from './infectedMotion'
import type { Enemy, Run } from './game'
import { clamp, dist } from './map'

// Keep the fast runner, heavy and shambler readable while cycling outfits.
// The same silhouette never has to carry all four combat roles.
const variants = [
  [0, 3, 8, 6],
  [1, 4, 5],
  [2, 7],
  [8, 6, 0, 5],
]
const saturate = (x: number) => clamp(x, 0, 1)
const ease = (x: number) => x * x * (3 - 2 * x)
const ramp = (x: number, from: number, to: number) => ease(saturate((x - from) / (to - from)))

const walks = stride.map((clip) => ({
  pitch: loopTrack(clip.pitch),
  yaw: loopTrack(clip.yaw),
  neck: loopTrack(clip.neck),
  tilt: loopTrack(clip.tilt),
  left: loopTrack(clip.left),
  right: loopTrack(clip.right),
}))

// Baked Mesh2Motion tracks are signed thousandths. Phase is in [0, 1].
function sample(keys: number[], phase: number) {
  const cursor = phase * (keys.length - 1)
  const i = Math.min(keys.length - 2, Math.floor(cursor))
  return (keys[i] + (keys[i + 1] - keys[i]) * (cursor - i)) * 0.001
}

function clothing(outfit: Wardrobe, material: T.Material, skin: T.Material) {
  const torso = outfit.torso().mesh('coat', material)
  torso.scale.x = outfit.width
  const limbs = [-1, 1].map((s) => {
    const { upper, lower, short } = outfit.arm(s),
      { thigh, calf, foot } = outfit.leg(s)
    const ankle = foot.mesh('boot', material)
    ankle.geometry.translate(0, 0.352, 0)
    const hip = thigh.mesh('hip', material),
      knee = calf.mesh('knee', material)
    if (outfit.width > 1.15) {
      hip.geometry.scale(1.13, 1, 1.14)
      knee.geometry.scale(1.13, 1, 1.14)
    }
    return {
      ankle,
      shoulder: upper.mesh('shoulder', material),
      elbow: lower.mesh('elbow', short ? skin : material),
      hip,
      knee,
    }
  })
  return { torso, limbs }
}

const clothingLevels = [
  { density: 0.52, range: 3.25, compactHands: true },
  { density: 0.76, range: 4.35, compactHands: false },
  { density: 1, range: 5.4, compactHands: false },
]
type ClothingLevel = (typeof clothingLevels)[number]

function profile(
  style: number,
  material: T.Material,
  shine: T.Material,
  skin: T.Material,
  hair: T.Material,
  wisps: T.Material,
  brass: T.Material,
  { density, compactHands }: ClothingLevel
) {
  const boss = style - 9
  const outfit = new Wardrobe(style, boss < 0 ? -1 : boss)
  const neck = outfit.neck().mesh('neck', skin)
  const resting = outfit.neck(true).mesh('resting neck', skin)
  neck.geometry.morphAttributes.position = [resting.geometry.attributes.position]
  neck.geometry.morphAttributes.normal = [resting.geometry.attributes.normal]
  neck.updateMorphTargets()
  const near = skull(style, outfit.skin, boss)
  const { f, jaw, eyes } = near
  function attach(parent: T.Mesh, parts: typeof near) {
    if (parts.locks.populated) parent.add(parts.locks.mesh('hair', hair))
    if (parts.wisps.populated) {
      const fringe = parts.wisps.mesh('fine hair', wisps)
      fringe.castShadow = false
      parent.add(fringe)
    }
    if (parts === near && (style === 1 || style === 4)) {
      // Bind both hair layers to the same two offsets. Vertices above
      // the ear stay rigid. Only the ends hanging free can trail a turn.
      for (const child of parent.children) {
        if (!(child instanceof T.Mesh)) continue
        const g = child.geometry as T.BufferGeometry
        const pos = g.attributes.position
        const lateral = pos.clone(),
          forward = pos.clone()
        for (let i = 0; i < pos.count; i++) {
          const length = ramp(-pos.getY(i), -0.015, 0.109)
          const w = length * (0.88 + 0.12 * Math.cos(76 * pos.getZ(i)))
          lateral.setXYZ(i, 0.021 * w, 0.0018 * w, 0)
          forward.setXYZ(i, 0, 0.0022 * w, 0.017 * w)
        }
        g.morphTargetsRelative = true
        g.morphAttributes.position = [lateral, forward]
        child.updateMorphTargets()
      }
    }
    if (parts.hat.populated) parent.add(parts.hat.mesh('cap', material))
    if (parts.metal.populated) parent.add(parts.metal.mesh('badge', brass))
  }
  const face = f.mesh('face', skin)
  // Move the skin with the teeth. Feather the jaw into the cheek and
  // anchor the upper lip so the open mouth cannot detach from the face.
  const pos = face.geometry.getAttribute('position')
  const open = pos.clone()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    // Anchor upper teeth to the maxilla, even during a full snarl.
    const lip = i >= near.upperStart ? 0 : near.jawWeight(x, y)
    const cheek = ease(saturate((0.073 - Math.abs(x)) / 0.048))
    const front = ease(saturate((z + 0.019) / 0.091))
    const weight = lip * cheek * front
    const brow = Math.exp(-(((y - 0.037) / 0.011) ** 2 + ((Math.abs(x) - 0.02) / 0.017) ** 2)) * front
    open.setXYZ(i, x, y - 0.013 * weight - 0.003 * brow, z - 0.006 * weight + 0.0024 * brow)
  }
  face.geometry.morphAttributes.position = [open]
  face.updateMorphTargets()
  const mandible = jaw.mesh('jaw', skin)
  const glare = eyes.mesh('irises', shine)
  glare.castShadow = false
  glare.receiveShadow = false
  const distant = skull(style, outfit.skin, boss, true)
  const farFace = distant.f.mesh('distant face', skin)
  attach(face, near)
  attach(farFace, distant)
  const farEyes = distant.eyes.mesh('distant irises', shine)
  farEyes.castShadow = false
  farEyes.receiveShadow = false
  let veins: T.Mesh | undefined
  if (boss === 3) {
    const art = new Part()
    for (const s of [-1, 1])
      for (let j = 0; j < 6; j++) {
        const y = 0.422 - j * 0.046
        art.cord(
          0x4ba79f,
          0.0042,
          [
            [s * 0.011, y + 0.012, 0.162],
            [s * 0.109, y + 0.04, 0.144],
            [s * 0.162, y + 0.058, 0.079],
          ],
          0.16
        )
      }
    veins = art.mesh('bioluminescence', shine)
    veins.castShadow = false
    veins.receiveShadow = false
    veins.scale.x = outfit.width
  }
  const base = clothing(outfit, material, skin)
  const close = clothing(new Wardrobe(style, outfit.boss, density), material, skin)
  const wrists = [-1, 1].map((s) => {
    const wrist = outfit.hand(s, 0, compactHands).mesh('hand', skin)
    const closed = outfit.hand(s, 1, compactHands).mesh('grip', skin)
    wrist.geometry.morphAttributes.position = [closed.geometry.attributes.position]
    wrist.geometry.morphAttributes.normal = [closed.geometry.attributes.normal]
    wrist.updateMorphTargets()
    return wrist
  })
  return { base, close, wrists, neck, face, mandible, glare, farFace, farEyes, veins }
}
type Model = ReturnType<typeof profile>

// The render rigs clone these meshes but retain their geometry. Both the
// close and distant heads, including the hair layers, use the same lifetime.
function eachPart(model: Model, visit: (mesh: T.Mesh) => void) {
  for (const part of [
    model.base.torso,
    model.close.torso,
    ...model.wrists,
    model.neck,
    model.face,
    model.mandible,
    model.glare,
    model.farFace,
    model.farEyes,
    model.veins,
  ])
    part?.traverse((o) => {
      if (o instanceof T.Mesh) visit(o)
    })
  for (const set of [model.base, model.close])
    for (const limb of set.limbs) for (const part of Object.values(limb)) visit(part)
}

// compileAsync links the shaders but Three uploads mesh and morph buffers
// on the first draw. Use one clipped triangle from each shared geometry on
// the loading screen, restoring the draw range before the next actual actor.
function uploadPart(group: T.Group, part: T.Mesh) {
  const geometry = part.geometry
  if (!geometry.boundingSphere) geometry.computeBoundingSphere()
  const probe = new T.Mesh(geometry, part.material)
  probe.receiveShadow = part.receiveShadow
  probe.frustumCulled = false
  const { start, count } = geometry.drawRange
  probe.onBeforeRender = () => geometry.setDrawRange(start, Math.min(count, 3))
  probe.onAfterRender = () => {
    geometry.setDrawRange(start, count)
    probe.visible = false
  }
  group.add(probe)
}

function rig(m: Model, shadow: T.Mesh, role: number) {
  const fit = buildFor(role)
  const root = new T.Group(),
    pelvis = new T.Group(),
    spine = new T.Group(),
    head = new T.Group()
  const neck = m.neck.clone(),
    face = m.face.clone(),
    jaw = m.mandible.clone(),
    eyes = m.glare.clone()
  const farFace = m.farFace.clone(),
    farEyes = m.farEyes.clone(),
    veins = m.veins?.clone()
  if (veins) spine.add(veins)
  const shade = shadow.clone()
  root.add(pelvis, shade)
  pelvis.add(spine)
  // Only the indexed buffers change with distance. Keep all pivots, hand
  // morphs, the animated skull and the shadow casters on the original rig.
  const pieces: { mesh: T.Mesh; base: T.BufferGeometry; close: T.BufferGeometry }[] = []
  function garment(base: T.Mesh, close: T.Mesh) {
    const mesh = base.clone()
    pieces.push({ mesh, base: base.geometry, close: close.geometry })
    return mesh
  }
  const coat = garment(m.base.torso, m.close.torso)
  coat.scale.x *= fit.width
  coat.scale.z *= Math.sqrt(fit.girth)
  spine.add(coat, neck, head)
  head.add(face, eyes, jaw, farFace, farEyes)
  head.position.set(0, 0.707, 0.067)
  const limbs = m.base.limbs.map(({ shoulder, elbow, hip, knee, ankle }, i) => {
    const close = m.close.limbs[i]
    const s = i * 2 - 1,
      a = segment(
        garment(shoulder, close.shoulder),
        fit.upper / 0.321,
        fit.girth * (coat.scale.x > 1.15 ? 1.09 : 1)
      ),
      b = segment(garment(elbow, close.elbow), fit.lower / 0.266, fit.girth),
      c = segment(garment(hip, close.hip), fit.thigh / 0.439, Math.sqrt(fit.girth)),
      d = segment(garment(knee, close.knee), fit.shin / 0.352, Math.sqrt(fit.girth))
    spine.add(a)
    a.add(b)
    pelvis.add(c)
    c.add(d)
    const boot = garment(ankle, close.ankle)
    d.add(boot)
    boot.position.y = -fit.shin
    a.position.set(s * 0.187 * coat.scale.x, 0.452, 0.012)
    b.position.y = -fit.upper
    const hand = m.wrists[i].clone()
    b.add(hand)
    hand.position.y = -fit.lower
    hand.scale.setScalar(Math.sqrt(fit.girth))
    const stature = m.base.torso.scale.x
    c.position.set(s * fit.hip * Math.max(1, stature * 0.86), -0.006, 0)
    d.position.y = -fit.thigh
    const foot = {
      x: 0,
      z: 0,
      yaw: 0,
      fromX: 0,
      fromZ: 0,
      fromYaw: 0,
      landingX: 0,
      landingZ: 0,
      landingYaw: 0,
      planted: true,
      ankle: new T.Vector3(),
      lift: 0,
      pitch: 0,
    }
    return {
      s,
      shoulder: a,
      elbow: b,
      hip: c,
      knee: d,
      boot,
      hand,
      foot,
      priorBend: new T.Quaternion(),
      tracking: false,
    }
  })
  return {
    root,
    pelvis,
    spine,
    neck,
    head,
    movingHair: face.children.filter(
      (m): m is T.Mesh => m instanceof T.Mesh && !!m.morphTargetInfluences?.length
    ),
    hairOffset: new T.Vector2(),
    hairVelocity: new T.Vector2(),
    face,
    jaw,
    eyes,
    farFace,
    farEyes,
    veins,
    limbs,
    shade,
    x: 0,
    z: 0,
    heading: 0,
    look: 0,
    alert: 0,
    rushing: 0,
    phase: 0,
    pace: 0,
    bank: 0,
    swing: 0,
    sway: 0,
    weight: 0,
    lift: 0,
    near: false,
    tailored: false,
    pieces,
    ready: false,
    hitAt: -10,
    lastPain: 0,
    wound: 0,
    skullHit: false,
    dying: false,
    winding: false,
    slashSide: -1,
  }
}
type Rig = ReturnType<typeof rig>

type Step = Rig['limbs'][number]

const collapseTime = [0.89, 0.68, 0.97]
const cycle = Math.PI * 2
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const gaitTable = [
  // stride in body metres, foot clearance, stance duty, weak-leg bias, shoulder sway
  [0.956, 0.1, 0.565, 0.17, 0.087],
  [1.237, 0.173, 0.502, 0.037, 0.045],
  [0.918, 0.081, 0.624, 0.112, 0.101],
  [0.866, 0.074, 0.59, 0.228, 0.102],
  [1.082, 0.125, 0.554, 0.073, 0.062],
]
const desired = new T.Vector3(),
  rotation = new T.Quaternion(),
  targetQ = new T.Quaternion(),
  angles = new T.Euler()
const toeAxis = new T.Vector3(1, 0, 0)
const poseQ = (x: number, y: number, z: number) => targetQ.setFromEuler(angles.set(x, y, z))

// Derive each step from displacement, including pushes and cornering. The
// supporting sole is a fixed world-space point, not a sine carried by the hips.
function walkCycle(a: Rig, e: Enemy, dt: number, side: number) {
  if (!dt && a.ready && a.x === e.x && a.z === e.z && a.heading === a.root.rotation.y) return
  const [span, arc, stance, limp, sway] = gaitTable[e.boss ? 4 : e.type]
  const scale = e.scale,
    yaw = a.root.rotation.y
  const stride = (span + 0.034 * Math.sin(e.id * 8.02)) * (1 + 0.16 * a.rushing + 0.09 * e.burst)
  const dx = (e.x - a.x) / scale,
    dz = (e.z - a.z) / scale
  const moved = Math.hypot(dx, dz)
  const headingDelta = wrap(yaw - a.heading)
  const turn = Math.abs(headingDelta)
  const travelStep = moved + turn * 0.202
  // Sub-millimetre separation adjustments in a crowd should not switch
  // the entire upper body between walking and standing every other frame.
  const drive = ramp(travelStep / Math.max(dt, 0.001), 0.018, 0.62)
  const motion = drive > 0
  // Turning in place transfers weight between legs without projecting a
  // full forward stride into the wall beside a cornering infected.
  const advance = motion ? (drive * moved) / travelStep : 0
  a.x = e.x
  a.z = e.z
  a.heading = yaw
  const jump = !a.ready || moved > 0.81
  const impulse = dt ? clamp(headingDelta / (dt * 3), -1, 1) : 0
  a.bank += (impulse - a.bank) * (1 - Math.exp(-dt * 9))
  a.pace += (drive - a.pace) * (1 - Math.exp(-dt * (drive > a.pace ? 15 : 10)))
  let delta = Math.min(0.32, travelStep / stride)
  if (!motion) {
    // Complete only the airborne foot when a pursuit stops mid-stride.
    const half = a.phase % 0.5
    const airborne = !a.limbs[0].foot.planted || !a.limbs[1].foot.planted
    delta = airborne ? Math.min(0.5 - half, dt * 2.05) : 0
  }
  if (e.hp > 0 && !jump) a.phase = (a.phase + delta) % 1
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw)
  const pace = a.pace
  const first = a.phase * cycle
  const step = Math.cos(first) * pace,
    transfer = Math.sin(first) * pace
  const limpSide = side * (e.id % 3 === 2 ? -1 : 1)
  let loaded = 0
  for (const l of a.limbs) {
    const { s, foot } = l
    const weak = s === limpSide
    const t = (a.phase + (s < 0 ? 0.5 : 0)) % 1
    const plant = stance + (weak ? -0.15 : 0.13) * limp
    const sideX = s * (l.hip.position.x * s + 0.046 + (e.type === 2 ? 0.027 : 0))
    // Scatter the resting feet before the first stride. This offsets only
    // initial contact, never a loaded foot during locomotion.
    const rear = jump
      ? (t < 0.25 ? Math.min(0.28, plant * stride * 0.432) : -0.103) + 0.056 * Math.sin(7.36 * e.id + s * 2.4)
      : 0
    const forwardLead = stride * plant * 0.5 * (weak ? 1 - limp * 0.64 : 1) + 0.005
    const lead = 0.095 + (forwardLead - 0.095) * advance
    const desiredYaw = yaw + s * (0.066 + (weak ? 0.144 : 0.028))
    if (jump) {
      foot.x = e.x + scale * (cos * sideX + sin * rear)
      foot.z = e.z + scale * (cos * rear - sin * sideX)
      foot.yaw = desiredYaw
      foot.planted = true
    }
    const takeoff = motion && !jump && foot.planted && t >= plant
    if (takeoff) {
      foot.fromX = foot.x
      foot.fromZ = foot.z
      foot.fromYaw = foot.yaw
      foot.planted = false
    }
    // Flight follows the current travel direction. This lets a runner
    // re-aim its next step while banking without sliding the support foot.
    foot.lift = 0
    foot.pitch = 0
    if (!foot.planted) {
      const landed = t < plant
      const u = landed ? 1 : saturate((t - plant) / (1 - plant)),
        k = ease(u)
      const arcPhase = Math.sin(u * Math.PI)
      const climb = arcPhase * (0.46 + 0.54 * arcPhase)
      const travel = stride * (1 - plant) * (1 - u) * advance
      const travelX = moved > 1e-5 ? dx / moved : sin,
        travelZ = moved > 1e-5 ? dz / moved : cos
      const toe = lead - (landed ? Math.min(0.09, t * stride) : 0)
      const x = sideX + s * climb * 0.042
      const tx = e.x + scale * (cos * x + sin * toe + travelX * travel)
      const tz = e.z + scale * (cos * toe - sin * x + travelZ * travel)
      // Steer the predicted landing in world space. A stop or a one-frame
      // sideways push cannot teleport the airborne boot to a new endpoint.
      const steer = takeoff ? 1 : 1 - Math.exp(-dt * (e.type === 1 || e.boss ? 29 : 21))
      foot.landingX += (tx - foot.landingX) * steer
      foot.landingZ += (tz - foot.landingZ) * steer
      foot.landingYaw += wrap(desiredYaw - foot.landingYaw) * steer
      foot.x = foot.fromX + (foot.landingX - foot.fromX) * k
      foot.z = foot.fromZ + (foot.landingZ - foot.fromZ) * k
      foot.yaw = foot.fromYaw + wrap(foot.landingYaw - foot.fromYaw) * k
      foot.lift = arc * (1 + 0.22 * e.burst) * climb * (weak ? 1 - 2.61 * limp : 1)
      foot.pitch = (0.21 + 0.21 * (e.type === 1 ? 1 : 0)) * Math.sin(u * cycle) * climb
      foot.planted = landed
    }
    if (foot.planted && weak && t < plant) loaded = Math.sin((Math.PI * t) / plant) * limp * pace
    const localX = (foot.x - e.x) / scale,
      localZ = (foot.z - e.z) / scale
    foot.ankle.set(localX * cos - localZ * sin, 0.114 + foot.lift, localX * sin + localZ * cos)
    // A lateral shove may exceed the leg span. Recover locally and keep
    // the other leg locked; never let both legs stretch with the shove.
    const overreach = Math.hypot(foot.ankle.x - sideX, foot.ankle.z)
    if (overreach > 0.412) {
      const f = 0.412 / overreach
      foot.ankle.x = sideX + (foot.ankle.x - sideX) * f
      foot.ankle.z *= f
      foot.x = e.x + scale * (cos * foot.ankle.x + sin * foot.ankle.z)
      foot.z = e.z + scale * (cos * foot.ankle.z - sin * foot.ankle.x)
    }
  }
  a.ready = true
  a.swing = step
  a.sway = sway * transfer + loaded * limpSide * 0.31
  a.weight = loaded
  a.lift = (0.5 - 0.5 * Math.cos(first * 2)) * pace
}

// The longest leg limits the vertical travel of the pelvis. This is what
// keeps a planted heel from being dragged up on long strides.
function lowerHips(a: Rig) {
  const { pelvis, limbs } = a
  for (const { foot, hip } of limbs) {
    const p = desired.copy(hip.position).applyQuaternion(pelvis.quaternion)
    const x = foot.ankle.x - p.x - pelvis.position.x,
      z = foot.ankle.z - p.z - pelvis.position.z
    const limit = Math.sqrt(Math.max(0.192, 0.7905 ** 2 - x * x - z * z))
    pelvis.position.y = Math.min(pelvis.position.y, foot.ankle.y - p.y + limit)
  }
}

function placeLeg(a: Rig, l: Step, fall: number, side: number, collapse: number) {
  const { s, hip, knee, foot, boot } = l
  // Solve in the actor's upright frame while the pelvis rolls. Blending
  // fixed hip angles through a knee collapse can drive both shins below
  // the paving. Each heel releases separately and slides into its rest pose.
  const folded = s === side
  const loose = ramp(fall, folded ? 0.27 : 0.12, 1)
  const spread = s * (folded ? 0.43 : 0.18) * loose
  const reach = folded ? (collapse === 1 ? 0.723 : collapse === 2 ? 0.535 : 0.628) : 0.75
  const target = desired.copy(hip.position).applyQuaternion(a.pelvis.quaternion).negate()
  target.x += (foot.ankle.x - a.pelvis.position.x) * (1 - loose) + s * (folded ? 0.305 : 0.225) * loose
  target.y +=
    foot.ankle.y * (1 - loose) + 0.106 * loose + 0.042 * Math.sin(Math.PI * loose) - a.pelvis.position.y
  target.z += (foot.ankle.z - a.pelvis.position.z) * (1 - loose) + reach * loose
  // Align the bend plane with the outstretched toes before the legs
  // become horizontal, where atan2(x, -y) would otherwise flip the knee.
  const bendYaw = loose ? loose * Math.atan2(target.x, Math.max(target.z, 0.21)) : 0
  if (loose) target.applyQuaternion(poseQ(0, -bendYaw, 0))
  const upper = -knee.position.y,
    lower = -boot.position.y,
    len = clamp(target.length(), 0.126, upper + lower - 0.0001)
  const bend = Math.acos((upper * upper + len * len - lower * lower) / (2 * upper * len))
  const pitch = -Math.atan2(target.z, Math.hypot(target.x, target.y)) - bend
  const roll = Math.atan2(target.x, -target.y)
  hip.rotation.set(pitch, 0, roll, 'ZXY')
  if (loose) hip.quaternion.premultiply(poseQ(0, bendYaw, 0))
  hip.quaternion.premultiply(rotation.copy(a.pelvis.quaternion).invert())
  knee.rotation.set(Math.acos((len * len - upper * upper - lower * lower) / (2 * upper * lower)), 0, 0)
  boot.quaternion
    .copy(a.pelvis.quaternion)
    .multiply(hip.quaternion)
    .multiply(knee.quaternion)
    .invert()
    .multiply(poseQ(0, wrap(foot.yaw - a.heading) * (1 - loose) + spread, 0))
    .multiply(targetQ.setFromAxisAngle(toeAxis, foot.pitch * (1 - loose) - loose * 1.46))
}

function groundContact() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')!,
    grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  grad.addColorStop(0, 'rgba(0,0,0,.8)')
  grad.addColorStop(0.52, 'rgba(0,0,0,.5)')
  grad.addColorStop(1, 'transparent')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  const m = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })
  const obj = new T.Mesh(new T.PlaneGeometry(1.1, 1.35), m)
  obj.name = 'foot contact'
  obj.rotation.x = -Math.PI / 2
  obj.position.y = 0.014
  return obj
}

// Cool skylight catches the shadow-facing shoulder and cheek without
// lifting the entire street or consuming another light per actor. Fade the
// reflected contribution on the lit side and past the close combat area.
function reflectedLight(material: T.MeshStandardMaterial, strength: number) {
  material.customProgramCacheKey = () => 'infected-fill'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bounceStrength = { value: strength }
    shader.fragmentShader =
      'uniform float bounceStrength;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float shadeWeight = 1.-smoothstep(.055,.32,dot(outgoingLight,vec3(.2126,.7152,.0722)));
        vec3 facing = normalize(vViewPosition);
        float edge = 1.-clamp(dot(facing,normal),0.,1.);
        float skyFill = .18+.82*max(0.,dot(normal,vec3(-.46,.78,.42)));
        float wrapLight = skyFill*(.64+2.4*edge*edge);
        float nearWeight = 1.-smoothstep(4.,18.,length(vViewPosition));
        outgoingLight += diffuseColor.rgb*vec3(.60,.78,1.)*
                         (bounceStrength*nearWeight*shadeWeight*wrapLight);
        #include <opaque_fragment>
        `
      )
  }
}

export class Infected {
  private readonly clothingLevel: ClothingLevel
  private readonly models = new Map<number, Model>()
  private readonly actors = new Map<Enemy, Rig>()
  private uploads?: T.Group
  private readonly fabric: ReturnType<typeof wornFabric>
  private readonly skin = infectedSkin()
  private readonly hair = infectedHair()
  private readonly wisps = fineHair()
  private readonly brass = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.31,
    metalness: 0.64,
    envMapIntensity: 1.5,
  })
  private readonly shine = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  private readonly shadow = groundContact()
  private readonly gaunt: GauntCast
  private readonly contacts = new T.InstancedMesh(this.shadow.geometry, this.shadow.material, 64)
  private readonly stamp = new T.Object3D()
  constructor(
    private scene: T.Scene,
    run: Run,
    manager?: T.LoadingManager
  ) {
    this.gaunt = new GauntCast(this.scene, this.shadow, run.index, run.profile.quality === 2)
    this.clothingLevel = clothingLevels[run.profile.quality]
    this.fabric = wornFabric(manager, run.profile.quality === 2)
    if (run.theme === 0 || run.theme === 2 || run.theme === 3 || run.spec.key === 'tersane') {
      reflectedLight(this.skin, 0.235)
      reflectedLight(this.fabric, 0.131)
    }
    this.contacts.frustumCulled = false
    this.contacts.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(this.contacts)
    this.shine.color.setScalar(1.85)
    // Reloads after a graphics reset and direct fixtures have no loading stage.
    if (!manager) this.update(run, 0)
  }
  async prepare(run: Run) {
    const uploads = new T.Group()
    uploads.name = 'Infected buffer upload'
    uploads.position.y = -1000
    let start = performance.now()
    // Cover the full wardrobe, including outfits first used by reinforcements.
    for (const style of new Set([9 + run.theme, ...variants.flat()])) {
      eachPart(this.model(style), (part) => uploadPart(uploads, part))
      if (performance.now() - start > 6) {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        start = performance.now()
      }
    }
    await this.gaunt.ready()
    this.gaunt.warm((part) => uploadPart(uploads, part))
    this.update(run, 0)
    this.uploads = uploads
    this.scene.add(uploads)
  }
  private model(style: number) {
    let model = this.models.get(style)
    if (!model) {
      model = profile(
        style,
        this.fabric,
        this.shine,
        this.skin,
        this.hair,
        this.wisps,
        this.brass,
        this.clothingLevel
      )
      this.models.set(style, model)
    }
    return model
  }
  private add(e: Enemy, chapter: number) {
    const list = variants[e.type]
    const style = e.boss ? 9 + chapter : list[(Math.floor(e.id / 3) + chapter) % list.length]
    const actor = rig(this.model(style), this.shadow, e.boss ? 4 : e.type)
    actor.root.name = e.boss ? 'Bölüm sonu' : 'Enfekte ' + e.id
    actor.root.userData.infectedStyle = style
    actor.root.position.set(e.x, 0, e.z)
    actor.root.scale.setScalar(e.scale)
    actor.root.rotation.y = e.yaw
    actor.heading = e.yaw
    actor.slashSide = e.id % 2 ? 1 : -1
    actor.phase = e.id % 2 ? 0.5 : 0
    this.scene.add(actor.root)
    this.actors.set(e, actor)
    return actor
  }
  update(run: Run, dt: number) {
    if (this.uploads && (dt > 0 || !this.uploads.children.some((mesh) => mesh.visible))) {
      this.scene.remove(this.uploads)
      this.uploads = undefined
    }
    this.gaunt.prune(run.enemies)
    let contactCount = 0
    for (const [e, a] of this.actors)
      if (!run.enemies.includes(e)) {
        this.scene.remove(a.root)
        this.actors.delete(e)
      }
    for (const e of run.enemies) {
      const d = dist(run.player, e)
      if (
        e.gaunt &&
        !this.actors.has(e) &&
        this.gaunt.update(e, dt, run.time, d < run.sightDistance && e.dead < 2.94, d)
      )
        continue
      if (d > run.sightDistance && !e.boss && !run.escorts.includes(e) && !this.actors.has(e)) continue
      const actor = this.actors.get(e) ?? this.add(e, run.theme)
      const { root, pelvis, spine, head, face, eyes, jaw, farFace, farEyes, veins, limbs, shade } = actor
      root.visible = d < run.sightDistance && e.dead < 2.94
      if (!root.visible) {
        // Hitscan falls back to the standing pose beyond animation range.
        // Never leave a live hitbox at the last rendered position.
        e.head = undefined
        if (actor.ready) {
          actor.ready = false
          actor.pace = actor.bank = 0
          for (const limb of limbs) limb.tracking = false
        }
        continue
      }
      root.position.set(e.x, -ease(saturate((e.dead - 2.28) / 0.64)) * 0.51, e.z)
      const entering = !actor.ready
      const yaw = wrap(e.yaw - root.rotation.y)
      const response = e.boss ? 7.3 : e.type === 1 ? 15 : 10.3
      const maxTurn = dt * (e.strike || e.rush ? 12 : e.boss ? 5.8 : e.type === 1 ? 8.7 : 6.9)
      root.rotation.y += entering ? yaw : clamp(yaw * (1 - Math.exp(-dt * response)), -maxTurn, maxTurn)
      actor.alert += (Number(e.active) - actor.alert) * (entering ? 1 : 1 - Math.exp(-dt * 13))
      actor.rushing += (Number(e.rush > 0) - actor.rushing) * (entering ? 1 : 1 - Math.exp(-dt * 20))
      const side = e.id % 2 === 0 ? 1 : -1
      walkCycle(actor, e, dt, side)
      const { swing, sway, weight, bank, pace } = actor

      // Impact response has separate onset, overshoot and muscle recovery.
      // Preserve the direction and timing even after a lethal hit stops AI.
      if (e.pain > actor.lastPain + 0.0001 || (!actor.dying && e.hp === 0)) {
        actor.hitAt = run.time - Math.max(0, 0.13 - e.pain)
        actor.wound = e.wound || side * 0.31
        actor.skullHit = e.headHit
        actor.dying = e.hp === 0
      }
      actor.lastPain = e.pain
      const hitAge = run.time - actor.hitAt
      const strength = (e.boss ? 0.49 : 1) * (actor.skullHit ? 1.19 : 1)
      const pain =
        ease(saturate((hitAge + 0.011) / 0.057)) * Math.exp(-Math.max(0, hitAge - 0.049) * 7.8) * strength
      const recoil = pain * Math.cos(15.4 * Math.max(0, hitAge - 0.061))
      const flank = actor.wound
      const fallenSide = Math.sign(flank) || side

      // Hit clips begin at extension. Ease the first impulse in from the
      // current pose, then recover on the source clip, independent of AI pain.
      const hit = hits[actor.skullHit ? 1 : 0]
      const hitPhase = saturate((hitAge * 1000) / hit.duration)
      const hitWeight = hitPhase < 1 ? strength * ramp(hitAge, -0.008, actor.dying ? 0.067 : 0.041) : 0
      const chestKick = hitWeight * sample(hit.pitch, hitPhase)
      const neckKick = hitWeight * sample(hit.neck, hitPhase)
      const armLag = hitWeight * sample(hit.arm, hitPhase)

      // Track pelvis height separately from torso pitch. A runner crumples
      // while a headshot snaps back. Anchor both ends to this rig's ground
      // pose, limiting the source's airborne and below-ground excursions.
      const collapse = actor.skullHit ? 1 : e.boss || e.type === 1 || e.id % 2 !== 0 ? 2 : 0
      const death = falls[collapse]
      const fallTime = e.boss ? 1.09 : collapseTime[collapse]
      const progress = saturate(e.dead / fallTime)
      // The headshot clip starts with a fast full-body kick. Let the neck
      // absorb the hit before transferring that rotation to the hips.
      const release = collapse === 1 ? ramp(e.dead, 0.027, 0.31) : 1
      const fall = ease(progress) * 0.45 + 0.55 * saturate(sample(death.drop, progress)) * release
      const live = 1 - fall
      const tilt = ease(progress) * 0.43 + 0.57 * saturate(sample(death.tip, progress)) * release
      const buckle = Math.sin(Math.PI * fall)
      const settle = Math.max(0, e.dead - fallTime)
      const bounce = Math.sin(settle * 29) * Math.exp(-settle * 12)
      const twist = fallenSide * (0.103 + 0.032 * (e.id % 4))
      const roll = fallenSide * sample(death.roll, progress)
      shade.scale.set(1 - 0.21 * fall, 1 + 0.58 * fall, 1)
      shade.position.z = 0.04 - 0.13 * fall
      const clock = run.time + e.id * 1.716
      const breath = Math.sin(clock * (e.boss ? 2.41 : 3.21) + Math.sin(clock * 0.7) * 0.44)
      const idlePhase = Math.sin(clock * 1.72)
      const jerk = Math.sin(clock * 20.7) * Math.max(0, Math.sin(clock * 2.04)) ** 12 * (1 - 0.52 * pace)
      const wind = ramp(e.wind, 0, 0.25) * ramp(1.25 - e.wind, 0, 0.22)
      const rush = actor.rushing
      const charge = run.theme === 0 || run.theme === 4 ? wind : 0
      const call = run.theme === 1 || run.theme === 3 ? wind : 0
      const retch = run.theme === 2 ? wind : 0

      // The contact pose is keyed to the damage tick. Keep the recoil and
      // follow-through off the critical frame, including at low frame rates.
      if (e.strike > 0 && !actor.winding) actor.slashSide = -actor.slashSide
      actor.winding = e.strike > 0
      const t = e.strike > 0 ? -e.strike : 1.34 - e.attack
      const gather = ramp(t, -0.36, -0.134) * (1 - ramp(t, -0.134, -0.009))
      const contact = ramp(t, -0.14, 0) * (1 - ramp(t, 0.025, 0.208))
      const across = ramp(t, -0.046, 0.164) * (1 - ramp(t, 0.167, 0.567))
      const recover = ramp(t, 0.165, 0.282) * (1 - ramp(t, 0.313, 0.622))
      const reach = actor.alert * saturate((3.31 - d) * 0.51)
      const swipe = actor.slashSide
      const close = saturate((d / e.scale - 0.79) * 2.56)
      const sprint = e.type === 1 && !e.boss
      // Keep the planted feet and timing from walkCycle. The sampled
      // shoulders share its travel phase and yield to the strike pose.
      const gait = walks[sprint ? 3 : (e.id + e.type) % 3]
      const gaitWeight =
        pace * (1 - Math.max(gather, contact, across, wind)) * (1 - saturate(pain)) * (e.boss ? 0.42 : 1)
      const gaitPhase = actor.phase
      const stagger = gait.pitch(gaitPhase) * gaitWeight
      const base = e.boss ? [0.269, 0.322, 0.202, 0.249, 0.143][run.theme] : sprint ? 0.29 : 0.211
      // Resting tension, gait and the attack telegraph use separate weights.
      // Stop the secondary gesture before the keyed blow takes over.
      const free =
        (1 - pace) *
        (1 - Math.max(wind, contact, gather, across, recover, rush)) *
        (1 - saturate(pain)) *
        (1 - fall) *
        (e.boss ? 0 : 1)
      const lean = free * Math.sin(e.id * 4.32 + e.type + 0.24 * breath)
      const hunch =
        base +
        0.071 * lean +
        e.burst * 0.12 +
        breath * 0.032 +
        0.038 * idlePhase +
        0.034 * (e.id % 3) +
        0.074 * weight
      const lunge = contact * (0.089 + 0.162 * close) + across * 0.15 - gather * 0.141
      const tip = tilt * (Math.PI / 2) + buckle * (actor.skullHit ? 0.083 : -0.137)
      const standing =
        0.883 -
        0.05 * pace +
        0.044 * actor.lift -
        0.168 * weight -
        0.11 * charge -
        0.066 * retch -
        0.045 * gather -
        0.026 * across -
        0.033 * pain
      pelvis.position.set(
        (0.37 * sway + 0.017 * side - 0.034 * flank * pain - 0.038 * swipe * gather) * live +
          fallenSide * ((collapse === 0 ? 0.236 : 0.098) * fall + 0.127 * buckle),
        standing * live + 0.135 * fall - (actor.skullHit ? 0.038 : 0.137) * buckle + 0.044 * bounce,
        (-0.053 + 0.053 * contact * close - 0.078 * gather - 0.051 * pain) * live -
          0.174 * buckle -
          (collapse === 2 ? 0.336 : 0.116) * fall
      )
      pelvis.rotation.set(
        -tip,
        (0.105 * swing + 0.052 * side + 0.118 * swipe * (gather - across)) * live + twist * 0.46 * fall,
        0.057 * fallenSide * fall - roll * 0.63
      )
      if (fall < 0.02) lowerHips(actor)
      spine.rotation.set(
        (hunch +
          lunge +
          0.33 * charge +
          0.17 * rush -
          0.26 * call +
          0.35 * retch -
          recoil * (actor.skullHit ? 0.151 : 0.172) +
          chestKick * (actor.skullHit ? 0.67 : 1.19) +
          stagger * 0.84 +
          0.044 * jerk) *
          live -
          0.192 * buckle -
          0.024 * fall +
          0.086 * bounce,
        (-0.244 * swing +
          0.26 * gait.yaw(gaitPhase) * gaitWeight +
          swipe * (0.363 * gather - 0.093 * contact - 0.492 * across + 0.106 * recover) +
          0.12 * side +
          0.318 * flank * recoil +
          0.24 * bank) *
          live +
          fallenSide * (0.49 * buckle + 0.025 * fall) -
          roll * 0.78 -
          twist * 0.46 * fall,
        (-sway +
          side * (0.063 + 0.033 * idlePhase) +
          0.065 * lean -
          0.194 * bank +
          0.117 * swipe * (gather - across) +
          flank * recoil * 0.225) *
          live +
          fallenSide * (0.321 * buckle + 0.082 * fall)
      )
      const bearing =
        Math.atan2(run.player.x - e.x, run.player.z - e.z) -
        root.rotation.y -
        spine.rotation.y -
        pelvis.rotation.y
      const turn = clamp(wrap(bearing), -0.71, 0.71)
      const follow = Math.atan2(1.55 * e.scale - run.eye, Math.max(d, 0.84))
      const gaze = 0.13 + (follow - 0.13) * actor.alert
      const idleLook = 0.136 * Math.sin(clock * 1.5) + side * 0.186
      const look = idleLook + (turn - idleLook) * actor.alert
      actor.look += (look - actor.look) * (entering ? 1 : 1 - Math.exp(-dt * 19))
      actor.neck.morphTargetInfluences![0] = fall
      head.position.z = 0.067 - 0.064 * fall
      const flinch = actor.skullHit ? 0.573 : 0.106
      head.rotation.set(
        (gaze -
          hunch +
          0.064 * breath +
          0.055 * jerk -
          0.098 * contact -
          0.309 * wind -
          flinch * recoil -
          stagger * 0.43 +
          neckKick * (actor.skullHit ? 2.08 : 0.74) +
          gait.neck(gaitPhase) * gaitWeight * 0.62 -
          0.072 * actor.lift) *
          live +
          0.121 * bounce -
          0.173 * buckle,
        (actor.look + 0.102 * jerk + 0.38 * flank * recoil) * live +
          fallenSide * (0.693 * fall + 0.185 * bounce),
        (side * (0.083 + 0.083 * Math.sin(clock * 2.3)) +
          0.214 * flank * pain -
          0.077 * bank +
          gait.tilt(gaitPhase) * gaitWeight +
          0.094 * jerk) *
          live +
          twist * fall
      )
      // Feed the animated skull position to the hit test, including flinches and windups.
      head.updateWorldMatrix(true, false)
      const center = (e.head ??= { x: 0, y: 0, z: 0 })
      const world = head.matrixWorld.elements
      center.x = world[12]
      center.y = world[13]
      center.z = world[14]
      // Hold the near mesh slightly longer on retreat to avoid toggling
      // while the player strafes or the actor sways at the cutoff.
      const bodyRange = (this.clothingLevel.range + 1.5 * run.aim) * e.scale
      const tailored = d < bodyRange * (actor.tailored ? 1.16 : 1)
      if (tailored !== actor.tailored) {
        actor.tailored = tailored
        for (const piece of actor.pieces) piece.mesh.geometry = tailored ? piece.close : piece.base
      }
      // Facial detail has its own smaller on-screen threshold on phones.
      const detail = run.profile.quality === 0 ? 2.14 + 1.9 * run.aim : 6.8
      actor.near = d < (actor.near ? detail * 1.175 : detail) * e.scale
      face.visible = jaw.visible = actor.near
      farFace.visible = !actor.near
      eyes.visible = actor.near && e.hp > 0
      farEyes.visible = !actor.near && e.hp > 0
      if (veins) {
        veins.visible = e.hp > 0
        veins.scale.y = 1 + wind * 0.018
      }
      const snarl = saturate(
        0.18 +
          (0.104 * breath + 0.42 * contact + 0.56 * wind + 0.19 * reach + 0.11 * jerk) * live +
          0.35 * fall
      )
      if (actor.near && actor.movingHair.length) {
        // A damped spring for each axis keeps the free ends in motion
        // briefly after the head stops, without touching the skull pose.
        const step = Math.min(dt, 0.042)
        const targetX =
          live *
          clamp(
            -2.04 * (head.rotation.z + spine.rotation.z) -
              0.56 * bank +
              0.21 * swing +
              swipe * 0.51 * (gather - across),
            -1,
            1
          )
        const targetZ =
          live * clamp(0.17 * breath - 0.34 * pace + 0.82 * contact + 0.79 * recoil - 0.34 * gather, -1, 1)
        const { hairOffset: p, hairVelocity: v } = actor
        v.x = (v.x + step * 198 * (targetX - p.x)) / (1 + step * 16)
        v.y = (v.y + step * 179 * (targetZ - p.y)) / (1 + step * 15)
        p.addScaledVector(v, step)
        for (const part of actor.movingHair) {
          part.morphTargetInfluences![0] = p.x
          part.morphTargetInfluences![1] = p.y
        }
      }
      face.morphTargetInfluences![0] = snarl
      jaw.position.set(0, -0.013 * snarl, -0.006 * snarl)
      for (const l of limbs) {
        const { s, shoulder, elbow, hand, foot } = l
        const pushing = s === side,
          attacking = s === swipe
        const front = s * swing
        placeLeg(actor, l, fall, fallenSide, collapse)
        const occlusion = saturate(1 - foot.lift * 5.3 - fall * 2.2)
        if (occlusion > 0 && d < 13 && contactCount < 64) {
          const stamp = this.stamp,
            scale = e.scale
          stamp.position.set(
            foot.x + 0.032 * scale * Math.sin(foot.yaw),
            0.009,
            foot.z + 0.032 * scale * Math.cos(foot.yaw)
          )
          stamp.rotation.set(-Math.PI / 2, foot.yaw, 0, 'YXZ')
          stamp.scale.set(0.289 * scale * occlusion, 0.425 * scale * occlusion, 1)
          stamp.updateMatrix()
          this.contacts.setMatrixAt(contactCount++, stamp.matrix)
        }
        // Separate unloaded postures. The runner pumps both arms, the heavy
        // carries one arm low and the gaunt variant reaches with a dropped shoulder.
        const looseArm = !e.boss && !pushing ? [0.055, -0.14, -0.21, 0.22][e.type] * (1 - reach) : 0
        const grasp = pushing ? 0.81 + 0.55 * reach + 0.13 * idlePhase : 0.196 + 0.76 * reach - 0.11 * breath
        const pose = e.boss ? [0.08, 0.39, 0.19, 0.32, -0.08][run.theme] * (1 - reach) : 0
        const tension = free * (0.6 + 0.4 * Math.cos(clock * 1.8 + s))
        const reachBias = pushing
          ? (sprint ? -0.33 : e.type === 2 ? 0.21 : 0.16) * tension
          : (sprint ? 0.31 : e.type === 2 ? -0.36 : -0.16) * tension
        const injured = flank * s > 0 ? 1 : 0.28
        const armSwing = (s > 0 ? gait.left : gait.right)(gaitPhase) * gaitWeight
        const sprawl = sample(s === fallenSide ? death.left : death.right, progress)
        // Counter the shoulder roll as the lower arm reaches the ground.
        const brace = s === fallenSide && collapse !== 2 ? 0.061 + 0.137 * buckle : 0
        // Draw the elbow back, snap forward, then drag the wrist past the
        // target. The free arm counterbalances instead of mirroring the blow.
        const extension = attacking
          ? 0.83 * gather - (pushing ? 0.863 : 1.291) * contact - 0.45 * across + 0.276 * recover
          : -0.23 * gather + 0.36 * contact + 0.29 * across
        shoulder.rotation.order = 'YXZ'
        shoulder.rotation.x =
          (-grasp -
            pose +
            looseArm -
            reachBias +
            0.27 * lean * s +
            front * (sprint ? 0.72 : e.type === 2 ? 0.151 : 0.272) +
            0.71 * armSwing +
            extension -
            0.58 * rush -
            1.77 * call -
            0.82 * retch +
            0.24 * charge +
            0.052 * breath +
            (0.51 * recoil + 1.23 * armLag) * injured) *
            live +
          ((pushing ? 0.172 : 0.162) - 0.016 * s * fallenSide - brace) * fall -
          0.524 * buckle -
          0.087 * bounce
        shoulder.rotation.z =
          s *
          ((0.192 +
            0.107 * tension +
            0.078 * breath +
            0.059 * front +
            0.26 * charge +
            0.81 * call +
            0.27 * retch +
            (attacking ? 0.7 * gather - 0.158 * contact - 0.218 * across : 0.319 * contact) +
            0.21 * pain * injured) *
            live +
            0.61 * buckle +
            ((pushing ? 0.439 : 0.168) + 0.64 * sprawl) * fall)
        shoulder.rotation.y =
          (-s * (0.134 + 0.105 * reach + (attacking ? -0.142 * contact + 0.65 * across : -0.18 * contact)) +
            0.18 * bank) *
          live
        elbow.rotation.x =
          (-0.404 -
            (sprint ? 0.44 : 0.086) -
            0.24 * tension * (sprint ? 1 : -0.51) -
            0.091 * Math.sin(clock * 3 + s) -
            0.107 * reach -
            0.63 * charge +
            (attacking ? -0.732 * gather + 0.479 * contact + 0.215 * across : -0.096 * contact) +
            0.29 * injured * pain) *
            live -
          (pushing ? 0.036 : 0.068) * fall
        elbow.rotation.z = -s * ((0.132 + 0.151 * reach + 0.18 * rush) * live + 0.27 * fall)
        elbow.rotation.y = s * (pushing ? 0.332 : 0.56) * live
        if (attacking)
          strikePose(
            e.boss ? 4 : e.type,
            s,
            t * 1000,
            pelvis,
            spine,
            shoulder,
            elbow,
            live * (1 - saturate(pain))
          )
        // Let the forearm follow, instead of locking it to each shoulder
        // key. Preserve strike contact, injury frames and resting contacts.
        if (l.tracking && dt > 0 && dt < 0.12 && e.hp > 0 && pain < 0.01) {
          const freeBend = 1 - Math.max(contact, gather, across, wind)
          elbow.quaternion.slerp(l.priorBend, freeBend * Math.exp(-dt * (sprint ? 30 : 19)))
        }
        l.priorBend.copy(elbow.quaternion)
        l.tracking = true
        hand.rotation.set(
          (0.31 * lean * s +
            0.22 * tension +
            0.12 * breath -
            0.18 * jerk -
            0.143 * reach +
            (attacking ? 0.326 * gather - 0.25 * contact + 0.387 * across : 0)) *
            live,
          s * (0.147 + 0.063 * idlePhase + 0.27 * reach + 0.141 * jerk) * live,
          s * (0.039 + 0.109 * breath + 0.126 * bank) * live
        )
        hand.morphTargetInfluences![0] = saturate(
          0.27 +
            0.21 * tension +
            0.105 * lean * s +
            0.12 * Math.sin(clock * 2.06 + s) +
            0.116 * jerk +
            0.34 * pain +
            (attacking ? 0.479 * gather - 0.488 * contact + 0.61 * across : 0.067 * reach) +
            0.24 * fall
        )
      }
    }
    this.contacts.count = contactCount
    this.contacts.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.gaunt.dispose()
    if (this.uploads) this.scene.remove(this.uploads)
    this.scene.remove(this.contacts)
    this.contacts.dispose()
    for (const a of this.actors.values()) this.scene.remove(a.root)
    this.actors.clear()
    for (const m of this.models.values()) eachPart(m, (part) => part.geometry.dispose())
    this.models.clear()
    this.shadow.geometry.dispose()
    this.shadow.material.map?.dispose()
    this.shadow.material.dispose()
    this.skin.map?.dispose()
    this.skin.dispose()
    this.fabric.map?.dispose()
    this.fabric.normalMap?.dispose()
    this.fabric.dispose()
    this.shine.dispose()
    this.hair.map?.dispose()
    this.hair.dispose()
    this.wisps.map?.dispose()
    this.wisps.dispose()
    this.brass.dispose()
  }
}
