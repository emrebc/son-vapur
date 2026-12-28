import { routePanel } from './interiorDetails'
import * as T from 'three'
import type { District } from './map'
import { bridgeRoad } from './bridgeRoad'
import type { Kit } from './props'
import { skyline, water, oppositeBank } from './waterfront'
import { cabinWall, handStraps, hatch, saloon, upperDeck, windows } from './ferry'
import { deckWear, scuppers } from './marineDeck'
import { taxi } from './taxi'

const pi = Math.PI,
  cream = 0xe8dfb9,
  orange = 0xe65923,
  navy = 0x17333b,
  hazard = 0xf7b33c
function strip(k: Kit, x: number, z: number, width: number, color: number) {
  k.box(k.flat, color, x, 0.012, z, width, 0.015, 0.15)
}

// The platform's red line follows the tracks. Island tiles have room
// for a second door in either direction at each crossing.
export function platform(k: Kit, m: District) {
  const s = m.side
  for (const [i, p] of [...m.cells.values()].entries()) {
    k.at(p)
    k.sheet(k.road, 0x9aa3a2, 0, 0, 0, s, s, -pi / 2)
    k.box(k.stone, 0x364043, 0, 4.06, 0, s, 0.17, s)
    for (const side of [-1, 1]) {
      k.box(k.metal, 0x222729, side * 1.45, 3.8, 0, 0.16, 0.34, s)
      k.pipe(side < 0 ? 0x9c3222 : 0x524640, side * 1.79, 3.64, 0, 0.122, s, pi / 2)
    }
    k.box(k.aged, 0x202c2f, 0, 3.71, 0, s, 0.19, 0.22)
    const red = i % 4 !== 2
    const tint = red ? 0xff3a22 : 0x80ebff
    k.box(k.metal, navy, 0, 3.46, 0, 1.83, 0.23, 0.29)
    k.box(i % 5 === 2 ? k.flicker : k.light, tint, 0, 3.35, 0, 1.64, 0.11, 0.19)
    k.sheet(k.bloom, tint, 0, 3.2, 0, 3, 2, pi / 2)
    k.lamp(0, 3.06, 0, tint, red ? 17 : 22, 8, i % 5 === 2)
    if (i % 4 === 1) {
      k.box(k.metal, navy, 0, 2.83, -1, 2.97, 0.52, 0.12)
      k.label('M2    /    SERVİS', '#103241', '#ffffcb', 0, 2.84, -0.93, 2.92, 0.47)
      for (const side of [-1, 1]) k.pipe(navy, side, 3.43, -1, 0.04, 0.7)
    }
  }
  for (const [i, p] of m.walls.entries()) {
    k.at(p, (-p.dir * pi) / 2)
    const train = p.dir === 1 || (p.dir === 3 && p.z < -s * 11)
    if (train) {
      k.box(k.aged, 0x939e98, 0, 1.43, -0.39, s, 2.95, 0.87)
      k.box(k.metal, 0x90251e, 0, 0.79, 0.07, s, 0.22, 0.06)
      k.box(k.metal, 0x1c2b34, 0, 2.89, -0.15, s, 0.26, 0.35)
      for (const side of [-1, 1]) {
        k.box(k.metal, navy, 1.62 * side, 1.72, 0.06, 1.35, 1.13, 0.07)
        k.box(k.glass, 0x284556, 1.62 * side, 1.72, 0.11, 1.21, 1, 0.05)
        k.box(k.metal, 0x275a61, 0.415 * side, 1.35, 0.1, 0.81, 2.44, 0.1)
        k.box(k.glass, 0x0e171b, 0.415 * side, 1.77, 0.16, 0.61, 0.97, 0.055)
        k.box(k.metal, 0x8d9c9d, 0.415 * side, 1.16, 0.17, 0.55, 0.05, 0.044)
      }
      const diagram = p.dir === 1 && p.x === s / 2 && p.z === -s
      if (diagram) routePanel(k)
      if (i % 3 === 0) {
        k.box(k.light, 0x86ccbd, 0, 2.424, 0.163, 1.17, 0.07, 0.025)
        // Share the diagram light at the first door so the five active
        // lamps still include the opposite platform at the spawn point.
        if (!diagram) k.lamp(0, 2.238, 0.519, 0x8ec4bd, 4.4, 5.76)
      }
      strip(k, 0, 0.56, s, hazard)
      for (let j = -8; j <= 8; j++) k.box(k.flat, 0xd6ac55, (j * s) / 17, 0.015, 0.8, 0.22, 0.028, 0.16)
    } else {
      k.wall(k.stone, 0x8a9696, 0, 1.94, 0, s, 4, 0.32)
      k.box(k.metal, 0x057d88, 0, 1.84, 0.17, s, 0.62, 0.05)
      k.box(k.aged, 0x101e21, 0, 0.24, 0.18, s, 0.48, 0.08)
      // Wall-mounted service lighting fills the gaps between ceiling tubes.
      if (p.dir === 3 && Math.round(-p.z / s) % 4 === 2) {
        k.box(k.metal, navy, -1.77, 2.84, 0.258, 1.21, 0.238, 0.234)
        k.box(k.light, 0x88c2d0, -1.77, 2.774, 0.385, 1.05, 0.091, 0.062)
        k.lamp(-1.77, 2.51, 0.78, 0x92d7ee, 23, 7.1)
      }
      if (i % 2) k.label('HALİÇ', '#003f45', '#fff5df', 0, 1.85, 0.205, 1.97, 0.49)
      k.box(k.metal, 0x365659, -s / 2 + 0.2, 2, 0.16, 0.36, 4, 0.34)
    }
  }
  return k.road
}

function rail(k: Kit, s: number, vessel: boolean, buoy: T.TorusGeometry, mark: boolean) {
  const paint = vessel ? cream : 0x738988
  k.box(k.aged, navy, 0, 0.12, 0, s, 0.24, 0.28)
  for (let i = -2; i <= 2; i++) k.box(k.metal, paint, (i * s) / 5, 0.64, 0, 0.069, 1.12, 0.085)
  for (const h of [0.44, 0.75, 1.19])
    k.box(h > 1 && vessel ? k.wood : k.metal, h > 1 && vessel ? 0x78482e : paint, 0, h, 0, s, 0.064, 0.1)
  if (vessel && mark) {
    k.part(buoy, k.flat, orange, 0, 0.75, 0.13, 1, 1, 1)
    for (let i = 0; i < 4; i++)
      k.box(
        k.flat,
        cream,
        Math.sin((i * pi) / 2) * 0.298,
        0.75 + Math.cos((i * pi) / 2) * 0.298,
        0.135,
        0.107,
        0.145,
        0.154,
        0,
        0,
        (-i * pi) / 2
      )
  }
}

export function crossing(k: Kit, m: District, time: T.Uniform<number>, vessel: boolean) {
  const s = m.side
  const lake = water(k, time, false)
  skyline(k, m)
  oppositeBank(k)
  const buoy = new T.TorusGeometry(0.301, 0.07, 9, 27)
  const panels = vessel ? windows(k) : null
  const drain = vessel ? scuppers(k) : null
  const straps = vessel ? handStraps(k) : null
  if (vessel) deckWear(k.wood, true)
  if (!vessel) bridgeRoad(k, m)
  const cabin = (z: number) => vessel && z < -4 * s && z > -17 * s
  for (const [i, p] of [...m.cells.values()].entries()) {
    k.at(p)
    k.box(k.aged, navy, 0, -0.49, 0, s, 0.949, s)
    if (vessel) {
      // Match the physical plank width used by the timber material.
      for (let row = -11; row <= 11; row++) {
        const seam = 1.38 * Math.sin((row + (23 * p.z) / s) * 19.45 + p.x)
        for (const side of [-1, 1])
          k.box(
            k.wood,
            cabin(p.z) ? 0x916e51 : 0xac8c6a,
            seam / 2 + (side * s) / 4,
            -0.026,
            (row * s) / 23,
            s / 2 - side * seam - 0.012,
            0.052,
            s / 23 - 0.009
          )
      }
      if (cabin(p.z)) {
        if (i % 2 === 1) straps!()
        saloon(k, m, p.x, p.z, i, panels!)
      } else if (i === 1 || i % 8 === 4) hatch(k, i % 2 ? -1.635 : 1.635, 1.872)
    }
  }
  for (const [i, p] of m.walls.entries()) {
    k.at(p, (-p.dir * pi) / 2)
    if (cabin(p.z)) {
      cabinWall(k, i, s, panels!, buoy)
    } else {
      rail(k, s, vessel, buoy, i % 3 === 1)
      if (vessel) {
        // Brass retaining angle, black drainage channel and a drain at
        // the low point under each stretch of painted rail.
        k.box(k.aged, navy, 0, 0.003, 0.204, s, 0.011, 0.121)
        k.box(k.alloy, 0xbe9959, 0, 0.009, 0.281, s, 0.021, 0.035)
        drain!(0.68, 0.431)
      }
      if (!vessel) {
        // Reflector sleeves and staggered enamel panels pick out the turns.
        for (const a of [-1, 1]) {
          k.box(k.aged, 0x424a4d, (a * 2 * s) / 5, 0.635, 0.052, 0.129, 0.44, 0.068)
          k.box(k.light, 0xe19038, (a * 2 * s) / 5, 0.753, 0.093, 0.093, 0.152, 0.021)
        }
        const right = m.at(p.x + s, p.z + s * 0.5),
          left = m.at(p.x - s, p.z + s * 0.5)
        if (p.dir === 0 && p.z > m.arena.z + s && !!right !== !!left && m.at(p.x, p.z + 1.5 * s)) {
          k.box(k.aged, 0x924120, 0, 0.816, 0.085, 2.92, 0.625, 0.085)
          const turn = right ? 1 : -1
          for (let h = -2; h <= 2; h++)
            for (const sign of [-1, 1])
              k.box(
                k.flat,
                cream,
                0.55 * h,
                0.818 + sign * 0.131,
                0.14,
                0.132,
                0.339,
                0.044,
                0,
                0,
                sign * turn * 0.629
              )
        }
        if (i % 3 === 0) {
          k.pipe(navy, 0, 3.41, 0, 0.117, 6.82)
          k.box(k.metal, navy, 0, 6.76, 0.81, 0.085, 0.125, 1.7)
          k.box(k.light, 0xffcd8d, 0, 6.66, 1.53, 0.28, 0.103, 0.8)
          k.lamp(0, 6.23, 1.52, 0xffab61, 13, 9)
        }
      }
    }
  }
  if (vessel) {
    upperDeck(k, m, panels!)
  } else {
    for (const b of m.props) {
      k.at(b, 0.03)
      taxi(k, 1)
    }
    for (const j of [5, 14, 21]) {
      k.at({ x: 0, z: -j * s })
      for (const a of [-1, 1]) {
        k.box(k.aged, 0x47555a, 29 * a, 6, 0, 1.25, 14, 1.35)
        k.box(k.metal, 0x743e29, 14.5 * a, 8.94, 0, 30.45, 0.66, 1.35, 0, 0, -a * 0.196)
        for (let n = 1; n < 12; n++)
          k.box(k.metal, 0xa86648, 2.42 * n * a, 8.83, 0, 0.24, 5.47, 1.18, 0, 0, n % 2 ? 0.48 : -0.48)
      }
      k.box(k.aged, navy, 0, 11.68, 0, 59, 0.78, 1.29)
      k.box(k.metal, navy, 0, 6.23, 0, 59, 0.57, 1.17)
      k.label('UNKAPANI    •    HALİÇ', '#084342', '#fff2c0', 0, 6.27, 0.63, 6.34, 1.11)
    }
  }
  return lake
}
export function cranes(k: Kit, m: District) {
  for (const [index, p] of m.stops.entries()) {
    k.at(p, index ? pi / 2 : 0)
    for (const a of [-1, 1]) {
      k.box(k.aged, orange, 13.2 * a, 7, -4, 1.23, 16, 1.3)
      k.box(k.metal, orange, 10.83 * a, 10, -4, 0.52, 8.65, 0.54, 0, 0, a * 0.51)
    }
    for (const h of [14, 16]) k.box(k.aged, orange, 0, h, -4, 32, 0.42, 1.31)
    for (let j = -10; j <= 10; j++)
      k.box(k.metal, orange, j * 1.5, 15, -4, 0.2, 2.5, 0.62, 0, 0, j % 2 ? 0.63 : -0.63)
    k.box(k.aged, navy, 0, 13.35, -4, 4, 1, 2)
    for (const a of [-1, 1]) k.pipe(navy, a, 9.68, -4, 0.071, 7)
    k.box(k.aged, hazard, 0, 5.83, -4, 3.3, 0.62, 0.75)
  }
}
