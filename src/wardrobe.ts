import { Color } from 'three'
import { Part } from './anatomy'
import { Garment } from './garment'
import { createSeededRandom } from './random'

const tar = 0x191d23,
  silver = 0xc2bdb3,
  cream = 0xdacfaf,
  ochre = 0xe3a03a,
  red = 0x72252a
const looks = [
  // Colour combinations reference local high-street denim, anoraks, knitwear and sportswear.
  [0x466581, 0x466581, 0x262832, 0xacb4a7], // work jacket
  [0xac3933, 0xbc443f, 0x393649, 0xf4e5d0], // runner
  [0xdaa534, 0xdfa131, 0x3c4540, 0x313338], // waxed raincoat
  [0x3c544b, 0x3c544b, 0x526579, 0xc1bba6], // striped knit
  [0x733239, 0xeee2cb, 0x38455d, 0xe4e3da], // varsity
  [0x50565c, 0x50565c, 0x29282d, 0xdb7b54], // hoodie
  [0x4e8e91, 0x4f8e91, 0x446867, 0xced0b9], // scrubs
  [0x282d34, 0x79887b, 0x645f53, 0xbdc8be], // quilted vest
  [0x947e5e, 0x8f7e60, 0x253543, 0xeee0bf], // field jacket
  [0xdf712a, 0x323e49, 0x282f34, 0xeadcbf], // pier warden
  [0x5b2631, 0x56313d, 0x2f2e31, 0xcc9d4b], // caller
  [0xbec5b5, 0xb1beb6, 0x478074, 0x458780], // chief
  [0x355552, 0x486666, 0x1d393c, 0x5a8c88], // cistern warden
  [0x1e3246, 0x253b50, 0x1b2d3b, 0xe7dec9], // captain
]

export class Wardrobe {
  private coat: number
  private sleeve: number
  private jeans: number
  private trim: number
  width: number
  skin: number
  private bulky: boolean
  private random
  constructor(
    readonly style: number,
    readonly boss: number,
    private detail = 0
  ) {
    ;[this.coat, this.sleeve, this.jeans, this.trim] = looks[style]
    this.skin = boss === 3 ? 0x81ada0 : [0xafa597, 0xb7b5a4, 0x93847a, 0xb6afa4, 0x9c9087][style % 5]
    this.bulky = style === 2 || style === 7 || boss >= 0
    this.width =
      boss >= 0 ? [1.4, 1.09, 1.01, 1.35, 1.19][boss] : this.bulky ? 1.05 : style % 3 === 1 ? 0.84 : 0.92
    this.random = createSeededRandom(432 + style)
  }
  // The sternocleidomastoids diverge from the clavicle toward the ears.
  // Keep their relief on the same skin surface as the larynx. Only the
  // lower neck follows the size of the coat, even on the broadest bosses.
  neck(fallen = false) {
    const part = new Part()
    const tone = new Color(this.skin),
      shade = new Color(),
      bruise = new Color(0x532d32)
    const bell = (x: number, w: number) => Math.exp(-((x / w) ** 2))
    const scale = 1 + 0.26 * (this.width - 1)
    part.surface(
      23,
      42,
      (u, t) => {
        const a = (u - 0.5) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a)
        const y = 0.552 + 0.157 * t
        const blend = t * t * (3 - 2 * t)
        const sternum = bell(Math.abs(a) - 0.32 - 1.08 * t, 0.19)
        const back = bell(Math.abs(a) - 2.38, 0.49)
        const hollow = bell(Math.abs(a) - 0.64 - 1.08 * t, 0.25)
        const cartilage = bell(a, 0.32) * bell(t - 0.47, 0.11)
        const sinew = 0.0037 * sternum + 0.003 * back - 0.0024 * hollow + 0.0051 * cartilage
        const base = bell(t, 0.244)
        const taper = bell(t - 1, 0.21)
        const w = 0.0455 * scale + base * 0.034 - 0.012 * taper + 0.002 * bell(t - 0.74, 0.2)
        const d = 0.049 + base * 0.018 - 0.017 * taper
        const x = (w + sinew) * s
        const z = 0.017 + blend * (fallen ? -0.013 : 0.045) + c * (d + sinew)
        const occlusion = 0.26 + 0.25 * bell(t - 0.481, 0.169) - 0.08 * c - 0.09 * hollow + 0.075 * sternum
        const marks = bell(a + 0.73 * Math.sin(this.style) - 0.36 * t, 0.31) * bell(t - 0.52, 0.21)
        shade
          .copy(tone)
          .lerp(bruise, 0.35 * marks + 0.21 * hollow)
          .multiplyScalar(occlusion)
        return [x, y, z, shade, 0.312 + 0.151 * a, 0.31 + (y - 0.707) * 2 + (z - 0.067) * 0.17]
      },
      0,
      0.151 * 2 * Math.PI
    )
    return part.skinPatch(this.style)
  }
  private hood(t: Part) {
    const base = new Color(this.coat),
      shade = new Color()
    const axis = (a: number) => Math.max(0, Math.cos(a * 0.71))
    // A folded hood wraps behind the collar. Arc-length UVs keep the
    // weave intact along the raised hem, even when looking down on it.
    t.surface(
      51,
      24,
      (u, v) => {
        const a = (v - 0.5) * 4.42,
          q = 2 * Math.PI * u,
          k = axis(a)
        const c = Math.cos(a),
          s = Math.sin(a)
        const crest = Math.exp(-(((u - 0.206) / 0.046) ** 2))
        const seam = Math.exp(-(((u - 0.259) / 0.013) ** 2))
        const ripple =
          0.075 * Math.sin(8 * a + q) + 0.036 * Math.cos(14 * a - 3 * q) + 0.13 * crest - 0.093 * seam
        const r = (0.019 + 0.03 * k) * (1 + ripple)
        const fold = 0.006 * Math.sin(4 * a + this.style) + 0.005 * Math.cos(8 * a - 1.3)
        const x = s * (0.087 + 0.037 * k + r * Math.cos(q))
        const y = 0.563 - 0.018 * k + 1.16 * r * Math.sin(q) + fold - 0.024 * (1 - k) ** 2
        const z = -c * (0.1 + 0.025 * k + r * Math.cos(q))
        shade.copy(base).multiplyScalar(0.82 + 0.11 * Math.sin(q) + ripple - 0.34 * seam)
        return [x, y, z, shade, 0.46 + u * 0.43, 0.21 + v * 0.9]
      },
      0,
      0.43
    )
  }
  torso() {
    const t = new Garment(this.style, this.detail),
      { coat, trim, style, boss } = this
    t.loft(
      this.jeans,
      [
        [-0.115, 0.09, 0.07],
        [-0.078, 0.16, 0.108],
        [0.026, 0.166, 0.114],
        [0.061, 0.145, 0.103],
      ],
      0.004
    )
    t.panel(
      'coat',
      coat,
      [
        [-0.014, 0.167, 0.113],
        [0.014, 0.179, 0.124],
        [0.035, 0.177, 0.118],
        [0.07, 0.185, 0.127],
        [0.117, 0.174, 0.116],
        [0.148, 0.163, 0.119],
        [0.181, 0.164, 0.111],
        [0.242, 0.165, 0.115],
        [0.281, 0.18, 0.119],
        [0.347, 0.191, 0.133],
        [0.393, 0.207, 0.14],
        [0.44, 0.219, 0.132],
        [0.471, 0.226, 0.122],
        [0.495, 0.219, 0.113],
        [0.519, 0.187, 0.105],
        [0.539, 0.143, 0.092],
        [0.568, 0.092, 0.082],
        [0.58, 0.048, 0.046],
      ],
      0.005,
      32
    )
    t.panel(
      'shoulders',
      coat,
      [
        [0.44, 0.222, 0.132],
        [0.482, 0.228, 0.124],
        [0.515, 0.185, 0.119],
        [0.544, 0.137, 0.098],
        [0.586, 0.095, 0.095],
        [0.595, 0.065, 0.061],
      ],
      0.002,
      32
    )
    t.loft(
      this.bulky ? tar : coat,
      [
        [0.551, 0.109, 0.096, 0.011],
        [0.583, 0.102, 0.096, 0.024],
        [0.603, 0.086, 0.084, 0.032],
        [0.606, 0.078, 0.074, 0.034],
        [0.608, 0.069, 0.069, 0.035],
        [0.604, 0.062, 0.064, 0.035],
        [0.595, 0.043 / this.width, 0.044, 0.033],
      ],
      0.0009,
      36
    )
    if (style === 1 || style === 3 || style === 4 || style === 5 || style === 6) {
      t.loft(
        trim,
        [
          [0.528, 0.169, 0.108],
          [0.547, 0.132, 0.1],
          [0.558, 0.104, 0.084],
        ],
        0.002
      )
      t.loft(
        tar,
        [
          [0.536, 0.15, 0.106],
          [0.544, 0.144, 0.103],
        ],
        0.001
      )
      if (style === 3) {
        for (let i = 0; i < 4; i++) {
          const y = 0.085 + i * 0.092,
            d = 0.123 + 0.005 * i,
            w = 0.182 + i * 0.01
          t.panel(
            'quilt',
            i % 2 ? cream : ochre,
            [
              [y, w, d],
              [y + 0.022, w + 0.004, d + 0.004],
            ],
            0.003
          )
        }
      } else if (style === 5) {
        this.hood(t)
        for (const s of [-1, 1]) {
          t.cord(
            trim,
            0.004,
            [
              [s * 0.065, 0.55, 0.091],
              [s * 0.051, 0.447, 0.151],
              [s * 0.059, 0.372, 0.159],
            ],
            0.86
          )
          t.cord(
            tar,
            0.006,
            [
              [s * 0.069, 0.198, 0.111],
              [s * 0.119, 0.092, 0.102],
            ],
            1
          )
        }
      } else {
        t.oval(trim, 0.103, 0.395, 0.122, 0.04, 0.04, 0.012)
        t.oval(coat, 0.103, 0.395, 0.132, 0.027, 0.027, 0.008)
        t.oval(trim, 0.103, 0.395, 0.139, 0.014, 0.014, 0.004)
      }
    } else {
      if (style === 7 || boss === 0) {
        for (let i = 0; i < 6; i++) {
          const y = 0.02 + i * 0.08,
            d = 0.126 + i * 0.004,
            w = 0.18 + 0.004 * i
          t.loft(
            coat,
            [
              [y, w, d],
              [y + 0.011, w + 0.009, d + 0.007],
              [y + 0.041, w + 0.012, d + 0.009],
              [y + 0.065, w + 0.012, d + 0.007],
              [y + 0.077, w, d],
            ],
            0.002,
            26
          )
        }
      }
      if (style !== 7 && boss !== 0 && boss !== 3)
        t.panel(
          'shirt',
          trim,
          [
            [-0.016, 0.052, 0.021, 0.119],
            [0.107, 0.053, 0.023, 0.117],
            [0.22, 0.051, 0.021, 0.117],
            [0.394, 0.061, 0.02, 0.14],
            [0.493, 0.076, 0.019, 0.124],
            [0.531, 0.081, 0.016, 0.111],
            [0.556, 0.063, 0.012, 0.105],
            [0.571, 0.025, 0.008, 0.098],
          ],
          0.002
        )
      for (const s of [-1, 1]) {
        t.cord(
          coat,
          0.019,
          [
            [s * 0.058, -0.005, 0.12],
            [s * 0.05, 0.142, 0.11],
            [s * 0.046, 0.25, 0.115],
            [s * 0.058, 0.411, 0.135],
            [s * 0.099, 0.538, 0.078],
          ],
          1,
          10
        )
        t.cord(
          silver,
          0.003,
          [
            [s * 0.045, 0.006, 0.134],
            [s * 0.036, 0.142, 0.126],
            [s * 0.032, 0.25, 0.131],
            [s * 0.044, 0.411, 0.149],
            [s * 0.082, 0.536, 0.092],
          ],
          1
        )
        t.loft(
          coat,
          [
            [0.357, 0.004, 0.01, 0.143, s * 0.058],
            [0.441, 0.038, 0.017, 0.131, s * 0.085],
            [0.482, 0.054, 0.021, 0.124, s * 0.099],
            [0.523, 0.036, 0.019, 0.107, s * 0.094],
            [0.569, 0.021, 0.011, 0.089, s * 0.074],
            [0.589, 0.012, 0.006, 0.069, s * 0.061],
          ],
          0.001,
          14
        )
        t.cord(
          tar,
          0.007,
          [
            [s * 0.141, 0.178, 0.098],
            [s * 0.092, 0.093, 0.121],
          ],
          1.13
        )
        if (style === 0 || style === 8 || boss === 2) {
          t.loft(
            coat,
            [
              [0.305, 0.032, 0.004, 0.13, s * 0.117],
              [0.322, 0.047, 0.011, 0.127, s * 0.117],
              [0.407, 0.048, 0.011, 0.127, s * 0.117],
              [0.409, 0.041, 0.007, 0.127, s * 0.117],
            ],
            0.001,
            12
          )
          t.cord(
            trim,
            0.003,
            [
              [s * 0.069, 0.39, 0.144],
              [s * 0.117, 0.378, 0.143],
              [s * 0.158, 0.39, 0.119],
            ],
            1
          )
          if (this.detail) t.pocket(coat, s)
          else t.oval(silver, s * 0.114, 0.375, 0.141, 0.007, 0.007, 0.005)
        }
      }
      if (style === 2 || style === 8) this.hood(t)
    }
    if (style === 1 || style === 4 || style === 6) {
      t.cord(
        tar,
        0.008,
        [
          [0, 0.016, 0.129],
          [0, 0.072, 0.128],
          [0, 0.147, 0.122],
          [0, 0.233, 0.121],
          [0, 0.306, 0.13],
          [0, 0.384, 0.145],
          [0, 0.445, 0.138],
          [0, 0.511, 0.122],
          [0, 0.565, 0.109],
          [0, 0.595, 0.118],
        ],
        0.85
      )
      for (let i = 0; i < 5; i++)
        t.oval(silver, 0, 0.078 + i * 0.085, [0.135, 0.127, 0.127, 0.141, 0.149][i], 0.007, 0.007, 0.005)
    }
    if (style === 1 || style === 4) {
      t.loft(trim, [
        [0.006, 0.182, 0.129],
        [0.032, 0.185, 0.13],
      ])
      t.loft(tar, [
        [0.018, 0.184, 0.132],
        [0.024, 0.187, 0.132],
      ])
    }
    if (style === 8 || boss === 2 || boss === 4) {
      t.loft(
        coat,
        [
          [-0.274, 0.218, 0.161, -0.031],
          [-0.245, 0.221, 0.16, -0.031],
          [-0.092, 0.195, 0.131, -0.016],
          [0.023, 0.173, 0.115],
        ],
        0.007
      )
      for (let j = 0; j < 14; j++) {
        const x = (this.random() - 0.5) * 0.34
        t.cord(
          coat,
          0.014,
          [
            [x, -0.224, 0.127],
            [x - 0.01, -0.285 - this.random() * 0.06, 0.132],
          ],
          0.06
        )
      }
    }
    if (boss === 0) {
      for (const s of [-1, 1]) {
        t.cord(
          tar,
          0.035,
          [
            [s * 0.132, 0.005, 0.098],
            [s * 0.115, 0.391, 0.137],
            [s * 0.141, 0.519, 0.086],
            [s * 0.147, 0.539, -0.069],
            [s * 0.113, 0.047, -0.116],
          ],
          1,
          10
        )
        t.cord(
          cream,
          0.012,
          [
            [s * 0.128, 0.071, 0.145],
            [s * 0.108, 0.39, 0.171],
            [s * 0.127, 0.525, 0.106],
          ],
          1,
          8
        )
        t.oval(tar, s * 0.125, 0.248, 0.156, 0.041, 0.037, 0.017)
        t.oval(silver, s * 0.125, 0.248, 0.174, 0.021, 0.016, 0.005)
      }
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const h = 0.167 + 0.131 * j
          t.loft(0x292d2e, [
            [h, 0.021, 0.014, 0.164, s * 0.11],
            [h + 0.037, 0.024, 0.014, 0.164, s * 0.11],
          ])
          t.loft(silver, [
            [h + 0.009, 0.021, 0.01, 0.173, s * 0.11],
            [h + 0.017, 0.023, 0.01, 0.173, s * 0.11],
          ])
        }
      t.loft(
        tar,
        [
          [0.045, 0.213, 0.159],
          [0.122, 0.211, 0.158],
        ],
        0.002
      )
      t.oval(ochre, 0, 0.083, 0.157, 0.044, 0.032, 0.01)
    }
    if (boss === 1) {
      // Split, overgrown collar and raised spines echo the boss's summoning pose.
      for (let j = 0; j < 26; j++) {
        const a = j * 0.19 + 0.76,
          x = Math.sin(a),
          z = Math.cos(a)
        t.cord(
          j % 3 ? 0x662f34 : 0xa47257,
          0.044,
          [
            [x * 0.15, 0.453, z * 0.1],
            [x * 0.243, 0.542, z * 0.188],
            [x * 0.313, 0.648 + this.random() * 0.125, z * 0.26],
            [x * 0.342, 0.69 + this.random() * 0.177, z * 0.28],
          ],
          0.035,
          8
        )
      }
      for (let i = 0; i < 9; i++) {
        const y = 0.09 + i * 0.039
        t.cord(
          i % 2 ? ochre : cream,
          0.008,
          [
            [-0.125, y + 0.034, 0.115],
            [-0.061, y, 0.154],
            [0, y - 0.021, 0.168],
            [0.061, y, 0.154],
            [0.125, y + 0.034, 0.115],
          ],
          0.9
        )
      }
    }
    if (boss === 2) {
      for (const s of [-1, 1]) {
        t.cord(
          tar,
          0.008,
          [
            [s * 0.048, 0.579, -0.031],
            [s * 0.109, 0.54, 0.077],
            [s * 0.112, 0.425, 0.153],
            [s * 0.082, 0.354, 0.155],
            [0, 0.298, 0.159],
          ],
          1,
          8
        )
        const x = s * 0.206
        t.loft(0x253741, [
          [0.199, 0.064, 0.057, -0.168, x],
          [0.222, 0.087, 0.086, -0.168, x],
          [0.728, 0.083, 0.08, -0.168, x],
          [0.766, 0.067, 0.065, -0.168, x],
          [0.789, 0.024, 0.024, -0.168, x],
          [0.804, 0.021, 0.022, -0.168, x],
        ])
        for (const h of [0.349, 0.488, 0.701])
          t.loft(silver, [
            [h, 0.09, 0.089, -0.168, x],
            [h + 0.017, 0.09, 0.089, -0.168, x],
          ])
        t.loft(0x7fba6b, [
          [0.552, 0.087, 0.085, -0.168, x],
          [0.683, 0.087, 0.086, -0.168, x],
        ])
        t.oval(red, x, 0.813, -0.168, 0.046, 0.016, 0.042)
        t.cord(
          0x83994a,
          0.016,
          [
            [x, 0.792, -0.154],
            [s * 0.297, 0.786, -0.131],
            [s * 0.325, 0.741, -0.084],
            [s * 0.315, 0.65, -0.016],
            [s * 0.266, 0.567, 0.068],
            [s * 0.21, 0.543, 0.105],
            [s * 0.16, 0.558, 0.126],
            [s * 0.085, 0.632, 0.107],
          ],
          0.85,
          9
        )
      }
      t.cord(
        tar,
        0.009,
        [
          [0, 0.298, 0.159],
          [0.022, 0.247, 0.141],
          [0.02, 0.189, 0.152],
        ],
        1
      )
      t.oval(silver, 0.02, 0.189, 0.152, 0.031, 0.032, 0.013)
      t.oval(tar, 0.02, 0.189, 0.163, 0.02, 0.019, 0.007)
    }
    if (boss === 3) {
      for (let i = 0; i < 18; i++) {
        const a = i * 0.26 + 0.93,
          x = Math.sin(a),
          z = Math.cos(a)
        t.cord(
          0x436055,
          0.049,
          [
            [x * 0.147, 0.441, z * 0.089],
            [x * 0.203, 0.588, z * 0.163],
            [x * 0.22, 0.716 + this.random() * 0.127, z * 0.202],
            [x * 0.22, 0.911 + this.random() * 0.09, z * 0.292],
          ],
          0.06,
          9
        )
      }
      for (const s of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const y = 0.42 - i * 0.046
          t.cord(
            0x78988a,
            0.023,
            [
              [s * 0.01, y + 0.01, 0.144],
              [s * 0.056, y + 0.016, 0.141],
              [s * 0.109, y + 0.038, 0.128],
              [s * 0.168, y + 0.052, 0.061],
            ],
            0.45
          )
        }
    }
    if (boss === 4) {
      for (const s of [-1, 1]) {
        for (let j = 0; j < 5; j++)
          t.oval(ochre, s * 0.086, 0.127 + j * 0.062, 0.126 + j * 0.003, 0.012, 0.012, 0.009)
        t.oval(ochre, s * 0.185, 0.54, 0, 0.071, 0.018, 0.091, -0.12 * s, 24)
        for (let j = 0; j < 9; j++)
          t.cord(
            ochre,
            0.006,
            [
              [s * 0.232, 0.537, (j - 4) * 0.014],
              [s * 0.249, 0.483, (j - 4) * 0.014],
            ],
            0.83
          )
        for (let j = 0; j < 13; j++) {
          const x = s * (0.193 - j * 0.0151),
            y = 0.549 - 0.29 * Math.sqrt(j / 12),
            z = 0.084 + 0.079 * Math.sqrt(j / 12)
          const ring: [number, number, number][] = []
          for (let k = 0; k <= 12; k++) {
            const a = (k * Math.PI) / 6
            ring.push([
              x + 0.017 * Math.cos(a),
              y + 0.02 * Math.sin(a),
              z + (j % 2 ? 0.008 : 0) * Math.cos(a),
            ])
          }
          t.cord(j % 2 ? 0xa59577 : 0x645c54, 0.005, ring, 1, 6)
        }
      }
      t.loft(0x141923, [
        [0.245, 0.006, 0.009, 0.143],
        [0.28, 0.028, 0.011, 0.145],
        [0.472, 0.013, 0.009, 0.153],
        [0.531, 0.01, 0.007, 0.135],
        [0.548, 0.019, 0.009, 0.128],
        [0.571, 0.014, 0.009, 0.11],
      ])
      t.oval(ochre, 0, 0.24, 0.162, 0.029, 0.035, 0.013)
    }
    // Torn hems and missing stitches.
    for (let i = 0; i < 8; i++) {
      const x = this.random() * 0.103
      t.cord(
        i % 3 ? coat : tar,
        0.007,
        [
          [x, 0.022, 0.116],
          [x + 0.004, -0.021 - this.random() * 0.07, 0.128],
        ],
        0.05,
        4
      )
    }
    // Contact shadow under the jaw and at the neck opening.
    t.occlude((x, y, z) => {
      if (y < 0.48 || z < 0) return 1
      const lateral = ((x * this.width) / 0.075) ** 2
      const underChin = ((y - 0.604) / 0.058) ** 2 + ((z - 0.096) / 0.07) ** 2
      return 1 - 0.63 * Math.exp(-lateral - underChin)
    })
    return t
  }
  arm(s: number) {
    const { skin, style, boss, sleeve, trim } = this,
      upper = new Garment(style, this.detail, s),
      lower = new Garment(style, this.detail, s)
    const w = this.bulky ? 0.081 : 0.067,
      short = style === 6 || (style === 0 && s > 0)
    upper.panel(
      'sleeve',
      sleeve,
      [
        [-0.353, 0.047, 0.049],
        [-0.33, 0.067, 0.064],
        [-0.293, 0.075, 0.067],
        [-0.263, 0.07, 0.066],
        [-0.238, 0.072, 0.075],
        [-0.18, w - 0.002, w],
        [-0.12, w + 0.005, w + 0.01],
        [-0.068, w, w + 0.005],
        [-0.012, w + 0.009, w + 0.013],
        [0.029, w, 0.083, 0, -0.005 * s],
        [0.052, 0.071, 0.072, 0, -0.011 * s],
        [0.071, 0.061, 0.058, 0, -0.022 * s],
        [0.085, 0.048, 0.045, 0, -0.038 * s],
        [0.098, 0.028, 0.023, 0, -0.057 * s],
        [0.106, 0.002, 0.002, 0, -0.083 * s],
      ],
      0.0028,
      32
    )
    if (style === 1 || style === 4) {
      for (const z of [-0.027, 0.005]) {
        upper.cord(trim, 0.009, [
          [-s * 0.02, 0.071, z],
          [s * 0.053, 0.034, z],
          [s * 0.074, -0.016, z],
          [s * 0.067, -0.068, z],
          [s * 0.071, -0.12, z],
          [s * 0.064, -0.181, z],
          [s * 0.069, -0.242, z],
          [s * 0.071, -0.315, z],
        ])
      }
    }
    if (this.detail && !short && !this.bulky && style !== 3) {
      // Fold the loose sleeve over the elbow pivot. The gathered edge
      // masks the texture join while the lower arm bends independently.
      upper.loft(
        sleeve,
        [
          [-0.341, 0.061, 0.058],
          [-0.332, 0.071, 0.066],
          [-0.325, 0.075, 0.069],
          [-0.319, 0.074, 0.068],
          [-0.309, 0.077, 0.07],
          [-0.302, 0.076, 0.069],
          [-0.294, 0.071, 0.064],
        ],
        0.0026,
        this.detail > 0.6 ? 40 : 24
      )
    }
    if (this.bulky || style === 3 || short) {
      upper.loft(
        short ? trim : tar,
        [
          [-0.334, 0.049, 0.046],
          [-0.332, 0.065, 0.063],
          [-0.328, 0.076, 0.074],
          [-0.317, 0.079, 0.077],
          [-0.301, 0.08, 0.077],
          [-0.291, 0.077, 0.076],
          [-0.286, 0.072, 0.069],
        ],
        0.002,
        24
      )
      upper.loft(
        trim,
        [
          [-0.282, 0.075, 0.076],
          [-0.265, 0.075, 0.077],
        ],
        0.002,
        16
      )
    }
    if (boss === 0 || boss === 1) {
      upper.panel(
        'armour',
        boss === 0 ? tar : 0x643331,
        [
          [-0.091, 0.042, 0.042, 0, s * 0.014],
          [-0.062, 0.095, 0.092, 0, s * 0.018],
          [-0.021, 0.126, 0.119, 0, s * 0.021],
          [0.013, 0.128, 0.123, 0, s * 0.021],
          [0.02, 0.134, 0.127, 0, s * 0.02],
          [0.047, 0.129, 0.123, 0, s * 0.02],
          [0.075, 0.117, 0.108, 0, s * 0.018],
          [0.099, 0.094, 0.091, 0, s * 0.014],
          [0.121, 0.067, 0.056, 0, s * 0.008],
          [0.137, 0.034, 0.035],
          [0.14, 0.001, 0.001],
        ],
        0.001,
        32
      )
      for (let i = -2; i <= 2; i++) {
        upper.cord(
          boss === 0 ? silver : cream,
          0.029,
          [
            [s * 0.084, 0.043, i * 0.034],
            [s * (boss === 0 ? 0.167 : 0.227), boss === 0 ? 0.091 : 0.144, i * 0.055],
          ],
          0.07
        )
      }
    }
    lower.panel(
      short ? 'skin' : 'forearm',
      short ? skin : sleeve,
      [
        [-0.288, short ? 0.032 : 0.04, short ? 0.025 : 0.038],
        [-0.266, short ? 0.036 : 0.046, short ? 0.028 : 0.048],
        [-0.217, short ? 0.043 : 0.048, short ? 0.034 : 0.043],
        [-0.157, 0.052, 0.054],
        [-0.121, 0.057, 0.061],
        [-0.068, 0.07, 0.07],
        [-0.024, 0.063, 0.065],
        [0.024, 0.061, 0.053],
        [0.037, 0.038, 0.038],
        [0.044, 0.006, 0.006],
      ],
      short ? 0.00083 : 0.002,
      24
    )
    if (boss === 0) {
      upper.loft(
        tar,
        [
          [-0.312, 0.087, 0.078],
          [-0.281, 0.089, 0.08],
          [-0.21, 0.094, 0.085],
          [-0.191, 0.093, 0.083],
        ],
        0.003
      )
      lower.panel(
        'armour',
        0x243038,
        [
          [-0.273, 0.068, 0.064],
          [-0.202, 0.074, 0.079],
          [-0.124, 0.099, 0.093],
          [-0.046, 0.092, 0.094],
          [-0.021, 0.081, 0.081],
        ],
        0.003
      )
      for (let n = 0; n < 5; n++) {
        const y = -0.24 + n * 0.045,
          w = 0.077 + Math.sin(n * 0.6) * 0.027
        lower.loft(
          n % 2 ? 0xc6812e : 0x565a59,
          [
            [y, w, w],
            [y + 0.021, w, w],
          ],
          0.0015
        )
      }
    }
    if (boss === 3) {
      for (let i = 0; i < 6; i++) {
        const y = -0.221 + i * 0.045
        upper.cord(
          i % 2 ? 0x345555 : 0x648e82,
          0.026,
          [
            [s * 0.042, y, 0],
            [s * 0.09, y + 0.018, -0.016],
            [s * 0.121, y + 0.034, -0.037],
            [s * (0.191 + 0.014 * i), y + 0.11, -0.11],
          ],
          0.06
        )
        lower.cord(
          0x5e9185,
          0.013,
          [
            [s * 0.023, y, 0.022],
            [s * 0.072, y + 0.015, 0.018],
            [s * 0.105, y + 0.044, -0.017],
          ],
          0.17
        )
      }
    }
    if (boss === 4)
      for (let j = 0; j < 4; j++) {
        const y = -0.205 + j * 0.024
        lower.loft(
          ochre,
          [
            [y, 0.066, 0.064],
            [y + 0.013, 0.067, 0.065],
          ],
          0.001
        )
      }
    if (!short) {
      lower.loft(
        style === 4 ? trim : tar,
        [
          [-0.29, 0.031, 0.029],
          [-0.289, 0.04, 0.039],
          [-0.285, 0.047, 0.045],
          [-0.268, 0.05, 0.05],
          [-0.229, 0.054, 0.053],
          [-0.224, 0.05, 0.048],
        ],
        0.0015,
        24
      )
      lower.loft(
        trim,
        [
          [-0.251, 0.053, 0.053],
          [-0.244, 0.054, 0.054],
        ],
        0.0015,
        16
      )
    } else {
      const veins: [number, number, number][] = [
        [-0.036, 0.065, 0.066],
        [-0.068, 0.07, 0.07],
        [-0.121, 0.057, 0.061],
        [-0.157, 0.052, 0.054],
        [-0.217, 0.043, 0.034],
        [-0.233, 0.041, 0.033],
      ]
      for (let i = 0; i < 7; i++) {
        const theta = 0.39 * (i - 3) + 0.2 * this.random()
        const path = veins.map(([y, w, h]): [number, number, number] => {
          const a = theta + 0.29 * (this.random() - 0.5)
          return [w * Math.sin(a), y, h * Math.cos(a)]
        })
        lower.cord(i % 3 ? 0x8a786b : 0x785a50, 0.00071, path.slice(i % 3, 4 + (i % 3)), 0.21, 5)
      }
    }
    return { upper, lower, short }
  }
  // The same ring indices follow the fingers in both poses. The pad,
  // tendon, joint creases and nail stay attached as the distal phalanx flexes.
  hand(s: number, curl: number, compact = false) {
    const hand = new Part(),
      skin = this.skin
    const tone = new Color(skin),
      crease = new Color(0x65423e),
      ridge = new Color(0xb5866f),
      nail = new Color(0xb7a47f)
    const shade = new Color(),
      tau = Math.PI * 2
    const peak = (x: number, r: number) => Math.exp(-((x / r) ** 2))
    const wave = (x: number) => Math.max(0, Math.min(1, x))
    // Closed wrist, widening metacarpals and an indented palm. The three
    // principal creases follow the fleshy side of the hand only.
    hand.surface(compact ? 16 : 24, compact ? 18 : 24, (u, v) => {
      const a = u * tau,
        front = Math.cos(a)
      const y = v * 0.129 - 0.094
      const end = Math.min(1, Math.sqrt(v * 9), Math.sqrt((1 - v) * 10))
      const width = 0.034 + 0.012 * peak(y + 0.062, 0.029)
      const x = Math.sin(a) * width * end
      const back = wave(front * 2),
        palm = wave(-front * 2)
      const fold =
        peak(y + 0.064 + s * x * 0.24 - x * x * 5, 0.0025) +
        peak(y + 0.046 - s * x * 0.19, 0.0022) * peak(x, 0.029) +
        peak(x * s + 0.004 + 31 * (y + 0.039) ** 2, 0.0025) * peak(y + 0.03, 0.026) +
        peak(y + 0.008, 0.0018)
      const hollow = peak(x, 0.018) * peak(y + 0.047, 0.027)
      const bone = peak(Math.cos((x / (width + 0.0001)) * 6.94), 0.43) * peak(y + 0.048, 0.034)
      const d = 0.024 - 0.006 * peak(y + 0.077, 0.021) + 0.004 * peak(y - 0.017, 0.018)
      const z = (d + 0.0017 * back * bone - palm * (0.005 * hollow + 0.0014 * fold)) * front * end
      shade
        .copy(tone)
        .lerp(crease, palm * (fold * 0.63 + 0.23 * hollow) + 0.07 * (1 - back))
        .multiplyScalar(0.92 + 0.13 * bone)
      return [x, y, z, shade]
    })
    hand.oval(skin, -s * 0.021, -0.041, -0.009, 0.022, 0.037, 0.021, -s * 0.2, 14)
    for (let j = 0; j < 5; j++) {
      const thumb = j === 4
      const len = [0.94, 1, 0.923, 0.743, 0.787][j]
      const angle = thumb ? 0.17 + 0.47 * curl : 0.045 + j * 0.083 + curl * (0.59 + 0.05 * j)
      const bend = thumb ? 0.35 + 0.12 * curl : 0.229 + 0.48 * curl
      const base = thumb ? -s * 0.022 : s * (j - 1.5) * 0.0203
      const spread = base * (0.78 - 0.61 * curl)
      const width = [0.0109, 0.0111, 0.0105, 0.00935, 0.0139][j]
      const chip = 0.014 * Math.sin(83 * j + this.style * 4 + s)
      // Shift the interval boundary slightly for each knuckle to avoid straight tubes.
      const rings = compact
        ? [0, 0.09, 0.19, 0.29, 0.364, 0.412, 0.49, 0.59, 0.69, 0.74, 0.778, 0.844, 0.92, 0.97, 0.988, 1]
        : [
            0, 0.09, 0.19, 0.29, 0.364, 0.387, 0.412, 0.436, 0.49, 0.55, 0.65, 0.69, 0.719, 0.74, 0.76, 0.778,
            0.805, 0.844, 0.875, 0.92, 0.947, 0.97, 0.988, 1,
          ]
      hand.surface(rings.length - 1, compact ? 10 : 14, (u, v) => {
        const t = rings[Math.round(v * (rings.length - 1))]
        let y = thumb ? -0.036 : -0.068,
          z = thumb ? -0.007 : 0.002
        const x = thumb
          ? base - s * (0.042 * Math.sin(t * 1.96) - 0.025 * curl * t * t)
          : base + spread * t + 0.002 * s * Math.sin(t * Math.PI)
        for (let k = 0; k < 3; k++) {
          const p = angle + k * bend
          const seg = 0.107 * len * Math.max(0, Math.min(t, [0.412, 0.74, 1][k]) - [0, 0.412, 0.74][k])
          y -= Math.cos(p) * seg
          z -= Math.sin(p) * seg
        }
        const a = angle + bend * (wave((t - 0.364) / 0.126) + wave((t - 0.69) / 0.1))
        const cos = Math.cos(u * tau),
          sin = Math.sin(u * tau)
        const dorsal = wave(2 * cos),
          palm = wave(-2 * cos)
        const pad = peak(t - 0.904, 0.079)
        const knuckle = peak(t - 0.412, 0.068) + peak(t - 0.74, 0.047)
        const fold = peak(t - 0.412, 0.012) + peak(t - 0.74, 0.012) + peak(t - 0.19, 0.013)
        const cap = Math.sqrt(Math.max(0, 1 - (Math.max(0, t - 0.92) / 0.08) ** 2))
        const r =
          width *
          (1.03 -
            0.41 * t +
            0.099 * knuckle +
            0.078 * pad +
            0.124 * peak(t - 0.16, 0.078) -
            0.096 * palm * fold) *
          cap
        const nailBed =
          wave((cos - 0.49) * 8) * wave((t - 0.788 + chip) * 54) * wave((0.985 - t + chip * sin) * 69)
        const d = r * (cos * (0.99 + pad * 0.13 * palm) + 0.12 * dorsal * knuckle + 0.108 * nailBed)
        shade
          .copy(tone)
          .lerp(ridge, 0.5 * knuckle + pad * 0.9)
          .lerp(crease, palm * 0.67 * fold + 0.07 * knuckle + 0.23 * wave((t - 0.6) * 2))
          .lerp(nail, nailBed * 0.87)
          .lerp(crease, nailBed * (0.83 * wave((t - 0.9) * 14) + 0.24 * peak(t - 0.805, 0.018)))
        return [x - r * sin, y - Math.sin(a) * d, z + Math.cos(a) * d, shade]
      })
    }
    return hand.skinPatch(this.style)
  }
  leg(s: number) {
    const { jeans, trim, style } = this,
      thigh = new Garment(style, this.detail, s),
      calf = new Garment(style, this.detail, s)
    thigh.panel(
      'thigh',
      jeans,
      [
        [-0.471, 0.059, 0.061],
        [-0.441, 0.08, 0.085],
        [-0.41, 0.074, 0.082],
        [-0.36, 0.089, 0.087],
        [-0.31, 0.087, 0.087],
        [-0.21, 0.09, 0.095],
        [-0.117, 0.097, 0.105],
        [-0.04, 0.095, 0.113],
        [0.034, 0.079, 0.094],
        [0.061, 0.04, 0.044],
      ],
      0.005,
      18
    )
    thigh.cord(style === 1 ? trim : tar, 0.004, [
      [s * 0.086, -0.074, 0.041],
      [s * 0.09, -0.181, 0.025],
      [s * 0.079, -0.343, 0.037],
      [s * 0.074, -0.42, 0.038],
    ])
    if (style % 2 === 0) thigh.oval(0x302e2e, s * 0.079, -0.235, 0, 0.022, 0.085, 0.069)
    calf.panel(
      'calf',
      jeans,
      [
        [-0.39, 0.046, 0.044],
        [-0.341, 0.068, 0.066],
        [-0.302, 0.063, 0.067],
        [-0.255, 0.06, 0.058],
        [-0.173, 0.071, 0.073, -0.014],
        [-0.11, 0.08, 0.084, -0.013],
        [-0.054, 0.072, 0.076],
        [0, 0.077, 0.081],
        [0.042, 0.048, 0.06],
      ],
      0.005,
      18
    )
    if (style % 3 === 0 || this.boss !== -1) calf.oval(tar, 0, -0.014, 0.07, 0.069, 0.08, 0.029)
    const foot = new Garment(style, this.detail, s)
    foot.panel(
      'boot',
      tar,
      [
        [-0.457, 0.059, 0.134, 0.045],
        [-0.425, 0.066, 0.139, 0.044],
        [-0.385, 0.064, 0.113, 0.035],
        [-0.352, 0.06, 0.08, 0.008],
        [-0.296, 0.061, 0.065],
      ],
      0.002,
      18
    )
    foot.loft(
      style === 1 || style === 4 ? cream : 0x282522,
      [
        [-0.466, 0.062, 0.138, 0.046],
        [-0.439, 0.069, 0.141, 0.046],
      ],
      0.001,
      18
    )
    foot.loft(
      0x221e19,
      [
        [-0.466, 0.00005, 0.00005, 0.046],
        [-0.466, 0.062, 0.138, 0.046],
        [-0.456, 0.063, 0.14, 0.046],
      ],
      0,
      18
    )
    for (let j = -3; j <= 3; j++)
      foot.oval(0x131211, 0, -0.466, 0.046 + j * 0.036, 0.056 - j * j * 0.0026, 0.0011, 0.009, 0, 6)
    if (this.detail) {
      // The raised welt follows the toe box, with inset brass eyelets
      // on either side of the tongue.
      foot.loft(
        0x393433,
        [
          [-0.446, 0.067, 0.14, 0.046],
          [-0.442, 0.071, 0.144, 0.046],
          [-0.437, 0.071, 0.144, 0.046],
          [-0.434, 0.066, 0.139, 0.046],
        ],
        0.0006,
        this.detail > 0.6 ? 40 : 24
      )
      for (let j = 0; j < 4; j++)
        for (const side of [-1, 1]) {
          const y = -0.352 - j * 0.01,
            z = 0.066 + j * 0.019
          foot.oval(0x6f675c, side * 0.04, y, z, 0.006, 0.004, 0.006, 0, 8)
          foot.cord(
            0x726759,
            0.0026,
            [
              [side * 0.04, y, z],
              [0, y - 0.001, z + 0.012],
              [-side * 0.04, y - 0.009, z + 0.018],
            ],
            1,
            5
          )
        }
    }
    for (let i = 0; i < 4; i++)
      foot.cord(
        0x776c59,
        0.004,
        [
          [-0.041, -0.352 - i * 0.01, 0.065 + i * 0.019],
          [0.041, -0.353 - i * 0.01, 0.065 + i * 0.019],
        ],
        0.88,
        4
      )
    return { thigh, calf, foot }
  }
}
