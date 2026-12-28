import * as T from 'three'
import type { Kit } from './props'
import { sizes } from './signage'

const brass = 0xc49755
const trim = 0x42372c
const dark = 0x222226
const pi = Math.PI
// Tiny hardware shares one instanced material per visible street section.
const fitting = new T.BoxGeometry()
fitting.userData.detail = true
const ring = new T.TorusGeometry(0.384, 0.116, 6, 18)
ring.userData.detail = true

// Join narrow strips of cloth with a rolled front and a scalloped drop.
function cloth() {
  const points: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  // A separate inside surface keeps the correct normals under the canopy.
  for (const side of [1, -1]) {
    const base = points.length / 3
    for (let i = 0; i < 7; i++) {
      const t = i / 6
      const sag = Math.sin(pi * t)
      const x = (t - 0.5) * 0.502
      points.push(
        x,
        2.616,
        0.259,
        x,
        2.427 - sag * 0.023,
        0.871,
        x,
        2.328,
        1.358,
        x,
        2.286,
        1.399,
        x,
        2.157 - 0.079 * sag,
        1.406 + 0.014 * sag
      )
      for (const v of [1, 0.58, 0.218, 0.179, 0]) uv.push(t, v)
      if (!i) continue
      for (let j = 0; j < 4; j++) {
        const a = base + (i - 1) * 5 + j
        if (side > 0) indices.push(a, a + 1, a + 5, a + 1, a + 6, a + 5)
        else indices.push(a, a + 5, a + 1, a + 1, a + 5, a + 6)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
const stripe = cloth()
export function awning(k: Kit, id: number) {
  const darkStripe = id === 1 ? 0x24636b : id === 4 ? 0x24513e : id === 7 ? 0x8e2e21 : 0x303e54
  for (let i = -5; i <= 5; i++) {
    const shade = i % 2 ? 0xc8b68e : darkStripe
    k.part(stripe, k.flat, shade, i * 0.502, 0, 0, 1, 1, 1)
  }
  k.pipe(trim, 0, 2.284, 1.352, 0.041, 5.584, 0, pi / 2)
  for (const side of [-1, 1]) {
    const x = side * 2.676
    k.pipe(trim, x, 2.121, 0.835, 0.037, 1.095, 1.272)
    k.box(k.metal, trim, x, 1.971, 0.327, 0.105, 0.275, 0.076)
  }
}

// Each quarter-cylinder twists twice around the pole. Adjacent ribbons
// share their edges, so the helix stays continuous from every direction.
function poleRibbon() {
  const geo = new T.PlaneGeometry(1, 1, 4, 23)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const theta = (pos.getX(i) * pi) / 2 + y * 4 * pi
    pos.setXYZ(i, Math.sin(theta) * 0.5, y, Math.cos(theta) * 0.5)
  }
  geo.computeVertexNormals()
  return geo
}
const ribbon = poleRibbon()
export function barberPole(k: Kit, x: number) {
  const colours = [0xd73128, 0xffebc4, 0x205385, 0xffebc4]
  for (const [i, colour] of colours.entries())
    k.part(ribbon, k.alloy, colour, x, 2.241, 0.538, 0.187, 0.776, 0.187, 0, (i * pi) / 2)
  for (const side of [-1, 1]) {
    k.part(k.rod, k.metal, brass, x, 2.241 + side * 0.39, 0.538, 0.202, 0.034, 0.202)
    k.part(k.rod, k.light, 0xf7c77a, x, 2.241 + side * 0.35, 0.538, 0.194, 0.013, 0.194)
  }
}

export function casing(k: Kit, id: number, angle: number) {
  const [w, h, x, y] = sizes[id]
  const lacquer = id === 7 || id === 2 || id === 8
  const colour = lacquer ? 0x774a28 : id === 6 || id === 9 ? 0x8f805c : 0x505c62
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const frame = lacquer ? k.wood : k.metal
  // Folded metal returns or stepped stained wood. The lit face is between
  // the front lip and the case, including on the two crooked signs.
  for (const side of [-1, 1]) {
    const v = side * (h * 0.5 + 0.018)
    const u = side * (w * 0.5 + 0.02)
    k.box(frame, colour, x - v * s, y + v * c, 0.412, w + 0.1, 0.045, 0.096, 0, 0, angle)
    k.box(frame, colour, x + u * c, y + u * s, 0.412, 0.053, h, 0.096, 0, 0, angle)
    k.part(
      fitting,
      k.metal,
      lacquer ? brass : 0xa1a99d,
      x - v * s,
      y + v * c,
      0.466,
      w,
      0.009,
      0.013,
      0,
      0,
      angle
    )
    for (const sign of [-1, 1]) {
      const a = side * (w / 2 - 0.045)
      const b = sign * (h / 2 - 0.042)
      k.part(
        fitting,
        k.metal,
        brass,
        x + a * c - b * s,
        y + a * s + b * c,
        0.418,
        0.025,
        0.025,
        0.018,
        0,
        0,
        angle + 0.36
      )
    }
  }
}

// The glass front remains on its original collision plane. Sink the rear
// panel into the building parcel, leaving room for cabinets, stock and rails.
export function recess(k: Kit, span: number, id: number) {
  const bakery = id === 7
  const paint = bakery ? 0x5c3928 : id === 4 ? 0x384d31 : 0x203d41
  const shelf = bakery ? 0x96603d : 0x725139
  const half = (span - 0.86) / 2
  // Keep an actual front pane between the player and the recessed goods.
  // The shared thin box also supplies the impact normal and glass sound.
  k.box(glazing(k), 0x879da0, 0, 1.328, 0.344, half * 2, 2.156, 0.008)
  k.box(k.wood, paint, 0, 1.39, -0.371, half * 2 + 0.03, 2.59, 0.085)
  for (const side of [-1, 1]) {
    const x = side * (half + 0.194)
    k.wall(k.coastalPlaster, 0xb29b7b, x, 1.375, -0.069, 0.457, 2.69, 0.55)
    k.box(k.wood, shelf, x - side * 0.239, 1.29, -0.018, 0.07, 2.38, 0.631)
  }
  k.wall(k.stone, 0x958878, 0, 3.018, -0.048, span, 0.914, 0.491)
  k.box(k.wood, paint, 0, 0.186, -0.006, span - 0.72, 0.229, 0.615)
  k.box(k.metal, trim, 0, 2.427, -0.004, span - 0.72, 0.306, 0.605)
  for (const x of [-1.255, 0.08, 1.615]) k.box(k.wood, shelf, x, 1.318, -0.013, 0.065, 2.12, 0.597)
  for (const sign of [-1, 1]) {
    const x = sign * 2.048
    k.box(k.light, bakery ? 0xffac4f : 0xd4ce95, x, 2.241, 0.145, 1.06, 0.032, 0.055)
    k.sheet(k.bloom, bakery ? 0xd67528 : 0xa37d3f, x, 1.919, -0.192, 1.38, 1.54)
    for (const y of [0.638, 1.11, 1.533]) {
      k.box(k.wood, shelf, x, y, -0.023, 1.217, 0.045, 0.568)
      k.part(fitting, k.metal, brass, x, y - 0.016, 0.349, 1.217, 0.012, 0.014)
      for (const side of [-1, 1])
        k.part(fitting, k.metal, trim, x + 0.397 * side, y - 0.125, -0.112, 0.034, 0.033, 0.438, -0.49)
    }
  }
  const food = bakery || id === 1
  if (!food) return
  const counter = bakery ? -0.565 : 0.812
  k.box(k.wood, shelf, counter, 0.562, -0.04, 1.19, 0.7, 0.511)
  k.box(k.stone, 0xb8a381, counter, 0.935, 0.002, 1.23, 0.059, 0.599)
  k.box(k.metal, brass, counter, 0.881, 0.233, 1.189, 0.03, 0.033)
  if (bakery) {
    // Sloping pastry tray and two stacks of simit. The stepped profile
    // gives the window a different silhouette from the bread shelves.
    k.box(k.metal, 0x9e7b56, counter, 1.015, 0.11, 0.945, 0.041, 0.338, 0.18)
    for (let i = -1; i <= 1; i++) {
      for (let j = 0; j < (i === 1 ? 1 : 3); j++)
        k.part(
          ring,
          k.flat,
          j % 2 ? 0xe3ad60 : 0xbe7838,
          counter + i * 0.286,
          1.067 + j * 0.058,
          0.085 + j * 0.012,
          0.248,
          0.241,
          0.199,
          1.725,
          0,
          i * 0.4
        )
    }
  } else {
    // Tinned copper tea urn, stepped foot, lid, sight glass and spout.
    const x = counter - 0.355
    for (const [h, d, y, c] of [
      [0.063, 0.335, 1.001, dark],
      [0.135, 0.263, 1.094, brass],
      [0.359, 0.323, 1.335, 0xb96a31],
      [0.044, 0.358, 1.535, brass],
      [0.064, 0.211, 1.58, trim],
      [0.047, 0.062, 1.633, dark],
    ])
      k.part(k.rod, k.metal, c, x, y, 0.055, d, h, d)
    k.pipe(brass, x, 1.212, 0.25, 0.036, 0.138, pi / 2)
    k.pipe(brass, x, 1.183, 0.314, 0.034, 0.09)
    k.box(k.glass, 0xbed9c7, x - 0.084, 1.36, 0.207, 0.028, 0.249, 0.021)
    for (let i = 0; i < 3; i++) {
      const sx = counter + 0.032 + i * 0.139
      k.part(k.rod, k.metal, 0xd5d4c2, sx, 0.973, 0.114, 0.137, 0.017, 0.137)
      k.part(k.rod, k.glass, 0x984122, sx, 1.038, 0.114, 0.078, 0.119, 0.078)
    }
  }
  const board = bakery ? 0.824 : -0.56
  k.box(k.wood, 0x9a6c3c, board, 1.446, -0.195, 0.907, 0.698, 0.079)
  for (const a of [-1, 1])
    k.part(fitting, k.metal, brass, board + a * 0.264, 2.01, -0.191, 0.012, 0.478, 0.017)
}

// Keep cases within 45 cm of the wall centre. The closest standing camera
// sits at 50 cm, with a 4.2 cm near plane.
const covers = new WeakMap<Kit, T.MeshStandardMaterial>()
function glazing(k: Kit) {
  let glass = covers.get(k)
  if (!glass) {
    glass = new T.MeshStandardMaterial({
      name: 'glass-shopfront',
      transparent: true,
      opacity: 0.158,
      depthWrite: false,
      roughness: 0.16,
      envMapIntensity: 1.4,
    })
    covers.set(k, glass)
  }
  return glass
}

export function showcase(k: Kit, photo: boolean) {
  const x = photo ? 1.896 : 1.922
  const frame = photo ? 0x41464b : 0x6d4428
  k.box(k.wood, frame, x, 1.368, 0.306, 1.127, 0.883, 0.034)
  for (const side of [-1, 1]) {
    k.box(k.metal, frame, x + side * 0.552, 1.368, 0.374, 0.051, 0.895, 0.137)
    k.box(k.metal, frame, x, 1.368 + side * 0.434, 0.374, 1.145, 0.059, 0.137)
    k.part(fitting, k.metal, brass, x, 1.368 + side * 0.414, 0.445, 1.107, 0.017, 0.01)
    k.part(fitting, k.metal, brass, x + side * 0.542, 1.368, 0.445, 0.015, 0.821, 0.01)
  }
  k.box(k.light, photo ? 0xe1deb4 : 0xffca76, x, 1.749, 0.397, 0.881, 0.024, 0.046)
  k.sheet(k.bloom, 0xb4773d, x, 1.714, 0.371, 1.12, 0.459)
  if (photo) {
    const cx = x - 0.182
    k.box(k.metal, dark, cx, 1.122, 0.36, 0.44, 0.288, 0.059)
    k.box(k.metal, 0xaa9d88, cx, 1.265, 0.36, 0.45, 0.068, 0.059)
    k.box(k.metal, dark, cx, 1.317, 0.362, 0.138, 0.061, 0.054)
    for (const [d, z, c] of [
      [0.227, 0.396, dark],
      [0.208, 0.41, brass],
      [0.171, 0.424, 0x192532],
    ]) {
      k.part(k.wheel, k.metal, c, cx, 1.13, z, d, 0.014, d, pi / 2)
    }
    for (let i = 0; i < 3; i++) {
      const fx = x + 0.157 + i * 0.119
      k.part(k.rod, k.flat, i === 1 ? 0x57977f : 0xf0b32e, fx, 1.073, 0.38, 0.103, 0.192, 0.084)
      k.part(k.rod, k.metal, dark, fx, 1.182, 0.38, 0.11, 0.026, 0.09)
      k.part(fitting, k.metal, 0x9c241a, fx, 1.096, 0.422, 0.081, 0.031, 0.014)
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      const bx = x + i * 0.184
      const h = 0.22 + 0.033 * ((i + 3) % 3)
      k.part(k.rod, k.glass, i % 2 ? 0x477970 : 0x987038, bx, 0.975 + h / 2, 0.377, 0.128, h, 0.088)
      k.part(k.rod, k.metal, brass, bx, 0.996 + h, 0.377, 0.08, 0.052, 0.08)
      k.part(fitting, k.metal, 0xe4cdae, bx, 1.071, 0.42, 0.093, 0.103, 0.011)
      k.part(fitting, k.metal, 0x6a251f, bx, 1.084, 0.427, 0.059, 0.026, 0.007)
    }
  }
  if (k.quality) {
    k.box(glazing(k), 0x849fa4, x, 1.368, 0.438, 1.082, 0.843, 0.007)
  }
  return x
}
