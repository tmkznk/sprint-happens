import * as T from "three"
import type { Person } from "../engine/types"
import { bake, group, oval, pattern, ring, ink, white, gold, TAU } from "./kit"
import { cord, loft, type V3 } from "./sculpt"
import { hairTone, skinTone, glaze, metal, luminous, textile, rubber, type Color } from "./surfaces"

export const skin = (p: Person) =>
  new T.Color(p.skin).lerp(new T.Color(0xeb7846), 0.089).multiplyScalar(0.925).getHex()
export const shade = (c: Color, k: number) => new T.Color(c).multiplyScalar(k).getHex()
function haircut(head: T.Group, p: Person, hue: number) {
  const { cut, id } = p,
    base = hairTone(hue),
    deep = hairTone(shade(hue, 0.61)),
    mid = hairTone(shade(hue, 0.865))
  const tight = id === 14 || cut === "broda" || (cut === "krótkie" && id % 3 === 0)
  if (cut === "bez włosów") {
    // Cienki pas przy karku i za uszami.
    for (let i = 0; i < 5; i++) {
      const path: V3[] = [],
        radius: number[] = []
      for (let j = 0; j <= 12; j++) {
        const a = (j / 12 - 0.5) * Math.PI * 1.095
        const n = Math.cos(a)
        const r = 0.328 + 0.003 * Math.sin(i * 1.36)
        path.push([Math.sin(a) * r, 0.062 - 0.021 * i - 0.105 * n, 0.012 - n * (r - 0.006)])
        radius.push(j === 0 || j === 12 ? 0.004 : j === 1 || j === 11 ? 0.019 : 0.023)
      }
      cord(head, path, radius, i % 2 ? mid : base, 28, 8)
    }
    return
  }
  const long = cut === "długie",
    bob = cut === "bob"
  loft(
    head,
    0,
    0,
    0,
    [
      [-0.227, 0.039, 0.037, -0.166],
      [-0.182, 0.215, 0.131, -0.146],
      [-0.087, 0.31, 0.211, -0.113],
      [0.05, 0.359, 0.282, -0.064],
      [0.154, 0.359, 0.313, -0.014],
      [0.221, 0.342, 0.325, 0.01],
      [0.303, 0.282, 0.28],
      [0.365, 0.174, 0.18],
      [0.391, 0, 0],
    ],
    mid,
    28,
  )
  // Grzywka i skronie są osobne, żeby nie zasłonić oczu.
  for (const s of [-1, 1]) {
    cord(
      head,
      [
        [s * 0.274, -0.069, 0.114],
        [s * 0.313, 0.087, 0.122],
        [s * 0.284, 0.215, 0.11],
        [s * 0.204, 0.267, 0.15],
      ],
      [0.024, 0.071, 0.089, 0.03],
      base,
      11,
      9,
    )
    if (bob || long) {
      const n = long ? -0.57 : -0.317
      for (let i = 0; i < 8; i++) {
        const a = 0.465 - i * 0.279,
          xx = s * Math.cos(a),
          zz = Math.sin(a)
        const end = n - 0.041 * Math.cos(i * 0.76) + i * (long ? 0.003 : 0.012)
        const wave = long ? 0.024 * Math.sin(i * 1.3) : 0.011
        const side = long ? xx * (0.346 + wave) : xx * 0.363
        const ends = long && zz < 0 ? 0.226 : 0.35
        const path: V3[] = [
          [s * 0.119, 0.275, zz * 0.182],
          [xx * 0.276, 0.221, zz * 0.296],
          [xx * 0.351, 0.069, zz * 0.337],
          [side, -0.125, zz * 0.36 + wave],
          [xx * (long ? 0.326 : 0.346), end + 0.095, zz * ends - wave],
          [xx * 0.32, end + 0.03, zz * ends + wave],
          [xx * (long ? 0.381 : 0.29), end - 0.027, zz * 0.305 + wave],
        ]
        cord(head, path, [0.053, 0.091, 0.083, 0.089, 0.092, 0.057, 0.004], i % 3 ? base : mid, 21, 9)
      }
    }
  }
  if (tight) {
    // Małe loki rozłożone spiralnie wokół czubka głowy.
    for (let i = 0; i < 75; i++) {
      const a = i * 2.4,
        v = (i + 0.44) / 75
      const f = Math.acos(1 - v * 1.21),
        x = Math.sin(f) * Math.cos(a),
        z = Math.sin(f) * Math.sin(a)
      const h = 0.069 + Math.cos(f) * 0.342 + z * 0.101
      const r = 0.069 + pattern(i, id) * 0.043
      const l = oval(
        head,
        x * 0.331,
        h,
        z * 0.326 - 0.009,
        r * 1.145,
        r * 0.907,
        r * 1.043,
        i % 4 === 0 ? deep : i % 3 === 0 ? mid : base,
      )
      l.rotation.set(i * 0.8, i * 0.21, 0)
    }
    return
  }
  if (cut === "kok" || cut === "kucyk") {
    // Upięcie pozostaje nad oparciem także przy obrocie głowy.
    const tie = group(head, 0, cut === "kok" ? 0.328 : 0.194, cut === "kok" ? -0.207 : -0.225)
    tie.scale.z = 0.74
    oval(tie, 0, 0, 0, 0.172, 0.158, 0.146, textile(id % 3 ? 0xb14759 : 0xfbb138))
    if (cut === "kok") {
      oval(tie, 0, 0.087, -0.035, 0.199, 0.17, 0.176, mid)
      for (let j = 0; j < 7; j++) {
        const a = (TAU * j) / 7
        const part = group(tie, 0, 0.085, -0.055, a)
        cord(
          part,
          [
            [0.014, -0.156, 0],
            [0.093, -0.098, 0.124],
            [0.024, 0.016, 0.17],
            [-0.102, 0.115, 0.104],
            [0, 0.152, 0],
          ],
          [0.046, 0.072, 0.062, 0.047, 0.03],
          j % 2 ? base : mid,
        )
      }
    } else {
      for (let j = -2; j <= 2; j++) {
        const k = j * 0.052
        cord(
          tie,
          [
            [k, 0.051, -0.052],
            [k, 0.048, -0.157],
            [k, -0.073, -0.238],
            [k * 1.14, -0.262, -0.175],
            [k + 0.062, -0.409, -0.114],
            [k + 0.108, -0.491, -0.15],
          ],
          [0.026, 0.092, 0.081, 0.057, 0.046, 0.006],
          j % 2 ? base : mid,
          17,
          9,
        )
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const k = i / 7,
      a = -0.266 + k * 0.532,
      z = Math.sqrt(1 - (a / 0.36) ** 2)
    const wave = pattern(i + 21, id + 11) - 0.5
    const lift = cut === "zaczes" ? 0.021 : 0.005
    const slope = pattern(i + 13, id + 19) - 0.5
    // Kosmyki biegną po czaszce od przedziałka do karku. Różne
    // szerokości i końcówki utrzymują naturalną linię także od tyłu.
    cord(
      head,
      [
        [a * 0.92, 0.235, 0.23 * z],
        [a - 0.06, 0.275 * z + 0.105 + lift + slope * 0.036, 0.135 * z],
        [a - 0.074 + wave * 0.022, 0.382 * z + lift + wave * 0.026, -0.044 * z],
        [a + 0.01 + slope * 0.023, 0.314 * z + 0.018 * wave, -0.218 * z],
        [a + 0.041, 0.131 * z + wave * 0.04, -0.31 * z],
        [a + 0.012 + wave * 0.041, -0.047 + slope * 0.046, -0.325 * z],
        [a * 0.89 - 0.032 + slope * 0.047, -0.209 + wave * 0.08, -0.236 * z],
      ],
      [
        0.036,
        0.075 + wave * 0.021,
        0.085 + slope * 0.025,
        0.086 + wave * 0.019,
        0.073,
        0.046 + wave * 0.018,
        0.002,
      ],
      i % 3 === 2 ? mid : base,
      19,
      10,
    )
  }
  if (long || cut === "kok" || cut === "kucyk") {
    // Przedziałek, grzywka i dwa luźne kosmyki przy twarzy.
    for (const s of [-1, 1]) {
      const part = (long ? -0.088 : 0.039) * s
      for (let j = 0; j < 4; j++) {
        const z = 0.31 - j * 0.05,
          h = 0.236 + j * 0.045
        const path: V3[] = [
          [part * s, h, z - 0.04],
          [s * (0.071 + part), h + 0.011, z + 0.002],
          [s * (0.187 + part * 0.5), h - 0.022, z - 0.023],
          [s * 0.302, h - 0.106, z - 0.118],
          [s * 0.311, h - 0.165, z - 0.288],
        ]
        cord(head, path, [0.022, 0.074, 0.079, 0.065, 0.012], j % 3 === 0 ? mid : base, 16, 9)
      }
      cord(
        head,
        [
          [s * 0.262, 0.198, 0.195],
          [s * 0.309, 0.133, 0.182],
          [s * 0.322, 0.052, 0.171],
          [s * 0.296, -0.043, 0.18],
          [s * 0.337, -0.103, 0.161],
        ],
        [0.036, 0.046, 0.039, 0.023, 0.003],
        base,
        15,
        8,
      )
    }
    return
  }
  const flip = id % 4 === 3 ? -1 : 1
  const fore = group(head)
  fore.scale.x = flip
  // Pogłębione pasma nad czołem nadają włosom czytelną sylwetkę także z góry.
  for (let j = 0; j < 4; j++) {
    const a = j * 0.061,
      high = cut === "zaczes" ? 0.06 : 0.018
    const path: V3[] = [
      [-0.322, 0.112 + a * 0.6, 0.137 - a * 0.44],
      [-0.297 + a * 0.153, 0.216 + a * 0.6, 0.213 - a * 0.661],
      [-0.169 + a * 0.37, 0.213 + a * 0.878, 0.291 - a * 0.671],
      [-0.012 + a * 0.322, 0.247 + a * 1.012, 0.335 - a * 1.096],
      [0.158 + a * 0.378, 0.262 + a * 0.524 + high + (j === 2 ? 0.038 : 0), 0.247 - a * 0.855],
      [0.253 + a * 0.354, 0.19 + a * 0.4, 0.123 - a * 1.16],
      [0.284 + a * 0.071, 0.106 + a * 0.56, 0.028 - a * 1.137],
    ]
    const r = j === 0 ? 0.063 : 0.076
    cord(
      fore,
      path,
      [0.012, 0.051, r, 0.077 + j * 0.004, 0.091 - j * 0.005, 0.067, 0.006],
      j === 1 ? mid : base,
      26,
      11,
    )
  }
  cord(
    fore,
    [
      [0.214, 0.274, 0.227],
      [0.319, 0.239, 0.149],
      [0.346, 0.142, 0.065],
      [0.355, 0.051, 0.041],
    ],
    [0.019, 0.087, 0.069, 0.012],
    base,
    13,
    9,
  )
  if (id === 0 || bob)
    cord(
      fore,
      [
        [-0.238, 0.238, 0.22],
        [-0.181, 0.194, 0.276],
        [-0.159, 0.163, 0.296],
        [-0.175, 0.141, 0.32],
      ],
      [0.045, 0.034, 0.024, 0.002],
      base,
      9,
    )
}

export const studioPhones = (p: Person) => p.cut === "bob" || (p.id > 0 && p.id % 16 === 8)
function headset(head: T.Group, p: Person) {
  const phones = group(head, 0, 0, 0.013)
  const sea = p.cut === "bob" ? 0x128e9c : 0xdb5a32
  const band = glaze(sea),
    cushion = rubber(0x173844)
  const arch: V3[] = [
    [-0.444, 0.021, 0],
    [-0.424, 0.23, -0.032],
    [-0.265, 0.421, -0.025],
    [0, 0.493, -0.021],
    [0.265, 0.421, -0.025],
    [0.424, 0.23, -0.032],
    [0.444, 0.021, 0],
  ]
  cord(phones, arch, 0.036, band, 35, 10)
  const lining = cord(phones, arch.slice(1, -1), [0.031, 0.048, 0.048, 0.048, 0.031], cushion, 27, 9)
  lining.position.y = -0.027
  for (const s of [-1, 1]) {
    const pod = group(phones, s * 0.416, -0.054, 0.021, s * 0.115)
    oval(pod, 0, 0, 0, 0.084, 0.173, 0.154, cushion)
    oval(pod, s * 0.044, 0, 0, 0.076, 0.156, 0.141, band)
    const plate = group(pod, s * 0.098, 0, 0, (s * Math.PI) / 2)
    oval(plate, 0, 0, 0, 0.099, 0.108, 0.029, glaze(shade(sea, 0.65)))
    const trim = ring(plate, 0, 0, 0.017, 0.077, 0.007, metal(0xffc674))
    trim.scale.y = 1.124
    cord(
      plate,
      [
        [0.019, 0.051, 0.028],
        [-0.024, 0.002, 0.033],
        [0.018, 0, 0.033],
        [-0.019, -0.049, 0.028],
      ],
      [0.006, 0.013, 0.012, 0.005],
      metal(gold),
      9,
      7,
    )
    oval(pod, s * 0.046, 0.105, 0, 0.041, 0.046, 0.04, metal(0xffc575))
  }
  bake(phones)
  return phones
}
export function portrait(parent: T.Group, p: Person) {
  const head = group(parent, 0, 0.88, 0.032)
  const base = skin(p),
    dermis = skinTone(base)
  const hair = p.profile
    ? new T.Color(p.hair).getHex()
    : p.id === 0
      ? 0x512916
      : p.id === 14
        ? 0x291913
        : new T.Color(p.hair).lerp(new T.Color(0x75391f), 0.085).getHex()
  const brown = hairTone(hair),
    brow = hairTone(shade(hair, 0.58))
  const blush = skinTone(new T.Color(base).lerp(new T.Color(0xd55136), 0.235).getHex())
  const lip = skinTone(shade(base, 0.8))
  const female = p.profile?.gender === "female"
  const beard = p.profile ? p.profile.face === "beard" : p.cut === "broda"
  const hasMoustache = p.profile ? p.profile.face === "moustache" : p.id === 0
  const stud = p.profile ? female : ["bob", "kok", "długie", "kucyk"].includes(p.cut)
  // Niesymetryczny profil czaszki, policzków i szczęki. Twarz jest zwrócona w +Z.
  loft(
    head,
    0,
    0,
    0,
    [
      [-0.333, 0.012, 0.02, 0.094],
      [-0.32, female ? 0.089 : 0.116, 0.159, 0.076],
      [-0.296, female ? 0.145 : 0.185, 0.217, 0.062],
      [-0.247, female ? 0.216 : 0.247, 0.257, 0.048],
      [-0.18, female ? 0.278 : 0.296, 0.294, 0.037],
      [-0.131, 0.326, 0.32, 0.022],
      [-0.065, 0.338, 0.331, 0.013],
      [0.003, 0.329, 0.32, 0.01],
      [0.086, 0.329, 0.317, 0.011],
      [0.171, 0.328, 0.315, 0.007],
      [0.23, 0.319, 0.3, 0.003],
      [0.286, 0.276, 0.266],
      [0.325, 0.217, 0.211],
      [0.35, 0.14, 0.132],
      [0.365, 0, 0],
    ],
    dermis,
    34,
  )
  const eyes = group(head, 0, 0.003, 0)
  for (const s of [-1, 1]) {
    const ear = group(head, s * 0.333, -0.071, 0.026, s * 0.68)
    oval(ear, 0, 0, 0, 0.077, 0.102, 0.069, dermis)
    oval(ear, s * 0.014, 0.003, 0.055, 0.043, 0.058, 0.02, blush)
    oval(ear, -s * 0.008, -0.019, 0.064, 0.029, 0.031, 0.016, dermis)
    if (stud) oval(ear, s * 0.013, -0.086, 0.062, 0.023, 0.023, 0.019, metal(gold))
    const cheek = oval(head, s * 0.21, -0.104, 0.263, 0.055, 0.026, 0.008, blush)
    cheek.rotation.y = s * 0.69
    if (p.profile?.face === "freckles") {
      const spots = group(head, s * 0.185, -0.097, 0.288, s * 0.596)
      const tint = skinTone(shade(base, 0.36))
      oval(spots, -s * 0.052, 0.001, -0.004, 0.012, 0.012, 0.007, tint)
      oval(spots, -s * 0.015, -0.018, 0, 0.014, 0.014, 0.007, tint)
      oval(spots, s * 0.008, 0.018, 0, 0.011, 0.011, 0.007, tint)
      oval(spots, s * 0.04, -0.012, -0.003, 0.012, 0.012, 0.008, tint)
      oval(spots, s * 0.065, 0.014, -0.005, 0.01, 0.01, 0.007, tint)
    }
    const eye = group(eyes, s * 0.134, 0.006, 0.298, s * 0.328)
    if (female) {
      eye.scale.set(1.13, 1.1, 1)
      cord(
        eye,
        [
          [s * 0.021, 0.064, 0.014],
          [s * 0.055, 0.049, 0.011],
          [s * 0.083, 0.069, 0.002],
        ],
        [0.006, 0.014, 0.001],
        brow,
        7,
      )
    }
    oval(eye, 0, 0, 0, 0.057, 0.073, 0.033, skinTone(0xfff0d7))
    oval(eye, -s * 0.004, 0, 0.016, 0.046, 0.063, 0.029, glaze(0x482519))
    oval(eye, -s * 0.004, 0.004, 0.03, 0.035, 0.053, 0.021, glaze(0x170e14))
    oval(eye, -0.011, 0.031, 0.05, 0.014, 0.017, 0.006, luminous(white))
    oval(eye, 0.013, -0.016, 0.049, 0.006, 0.006, 0.003, white)
    cord(
      eye,
      [
        [-0.056, 0.022, 0.005],
        [-0.028, 0.065, 0.016],
        [0.012, 0.068, 0.017],
        [0.055, 0.031, 0.009],
      ],
      [0.002, 0.008, 0.01, 0.002],
      brow,
      9,
      6,
    )
    const eyebrow = group(head, s * 0.143, 0.118, 0.292, s * 0.44)
    if (female) eyebrow.scale.y = 0.65
    cord(
      eyebrow,
      [
        [-s * 0.087, -0.008, 0.013],
        [-s * 0.064, 0.019, 0.016],
        [s * 0.004, 0.027, 0.017],
        [s * 0.068, 0.014, 0.008],
        [s * 0.097, -0.015, 0],
      ],
      [0.011, 0.022, 0.028, 0.02, 0.004],
      brow,
      12,
    )
  }
  oval(head, 0, -0.038, 0.321, 0.051, 0.079, 0.047, dermis)
  const largeNose = p.id === 0 && !female
  oval(
    head,
    0,
    -0.08,
    0.352,
    largeNose ? 0.091 : 0.074,
    0.061,
    largeNose ? 0.079 : 0.066,
    skinTone(new T.Color(base).lerp(new T.Color(0xcf6034), 0.15).getHex()),
  )
  for (const s of [-1, 1]) oval(head, s * 0.039, -0.118, 0.388, 0.013, 0.008, 0.009, lip)
  if (beard) {
    loft(
      head,
      0,
      0,
      0,
      [
        [-0.36, 0.018, 0.02, 0.1],
        [-0.337, 0.131, 0.178, 0.085],
        [-0.302, 0.216, 0.239, 0.07],
        [-0.24, 0.275, 0.284, 0.048],
        [-0.186, 0.308, 0.304, 0.036],
        [-0.14, 0.322, 0.24, 0.025],
        [-0.089, 0.316, 0.171, 0.011],
      ],
      brown,
      26,
    )
    for (const s of [-1, 1]) {
      cord(
        head,
        [
          [s * 0.32, 0.094, 0.084],
          [s * 0.316, -0.072, 0.081],
          [s * 0.276, -0.164, 0.194],
          [s * 0.171, -0.221, 0.271],
          [s * 0.014, -0.252, 0.316],
        ],
        [0.029, 0.04, 0.05, 0.046, 0.044],
        brown,
        12,
      )
    }
  }
  cord(
    head,
    [
      [-0.097, -0.181, 0.31],
      [-0.052, -0.204, 0.325],
      [0.013, -0.212, 0.33],
      [0.077, -0.195, 0.318],
      [0.114, -0.164, 0.311],
    ],
    [0.006, 0.015, 0.017, 0.013, 0.003],
    0x59211b,
    13,
  )
  if (hasMoustache || beard) {
    for (const s of [-1, 1]) {
      const moustache = group(head, 0, -0.144, 0.345)
      moustache.scale.setScalar(beard ? 0.87 : 1)
      cord(
        moustache,
        [
          [s * 0.002, 0.002, 0],
          [s * 0.042, 0.003, 0.017],
          [s * 0.08, -0.012, 0.016],
          [s * 0.137, -0.017, -0.006],
          [s * 0.169, 0.009, -0.023],
        ],
        [0.019, 0.044, 0.049, 0.037, 0.005],
        brown,
        13,
        10,
      )
    }
  }
  haircut(head, p, hair)
  if (p.glasses) {
    const rim = metal(p.id % 3 === 1 ? 0x793f2c : ink)
    for (const s of [-1, 1]) {
      const frame = ring(head, s * 0.141, 0.002, 0.366, 0.113, 0.013, rim)
      frame.scale.set(1.055, 0.927, 1)
      frame.rotation.y = s * 0.167
      cord(
        head,
        [
          [s * 0.247, 0.022, 0.345],
          [s * 0.284, 0.024, 0.322],
          [s * 0.338, 0.019, 0.202],
          [s * 0.352, 0.016, 0.074],
          [s * 0.359, -0.006, 0.012],
        ],
        0.012,
        rim,
      )
    }
    cord(
      head,
      [
        [-0.033, 0.013, 0.378],
        [0, 0.033, 0.382],
        [0.033, 0.013, 0.378],
      ],
      0.011,
      rim,
      7,
    )
  }
  // Zachowaj osobny ruch powiek.
  const phones = studioPhones(p) ? headset(head, p) : undefined
  bake(eyes)
  bake(head)
  return { head, eyes, phones }
}
