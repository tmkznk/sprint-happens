import * as T from "three"
import { B } from "../data/balance"
import { shirt } from "../data/labels"
import { torsoColors } from "../engine/profile"
import type { Employee, Game, Person } from "../engine/types"
import { facingAt, grid, xOf, yOf } from "../engine/grid"
import { ready, ticks, TILE } from "../engine/util"
import { jobFor } from "../engine/work"
import { bake, bar, box, cream, cylinder, gold, group, ink, navy, oval, ring, shadow, white } from "./kit"
import { breakMotion, breakProps } from "./breaks"
import { portrait, shade, skin, studioPhones } from "./portrait"
import { cord, loft } from "./sculpt"
import { denim, metal, rubber, skinTone, textile } from "./surfaces"
import {
  femur,
  shin,
  gait,
  legPose,
  posture,
  sole,
  stepLength,
  toeLift,
  walkCycle,
  weightShift,
} from "./stride"
import { chairStep, conferenceTop, deskPose, sofaPose, station } from "./seat"
import { sinkPose } from "./washbasin"
import type { DoorAction } from "./doors"
import { toiletPose, trouserColor, trouserLeg, waistband } from "./trousers"

const washDuration = ticks(B.bathroom.wash)

/** Punkt logiczny pozostaje na polu dostępu. Dopiero po dotarciu pracownik siada. */
export function poseAt(g: Game, e: Employee, fraction: number) {
  if (e.cell === null) throw Error("Pracownik jest poza biurem")
  const walking = e.next !== null && !e.opening
  const arrival = ready(e)
  const desk = arrival && e.activity === "desk",
    sofa = arrival && e.activity === "couch"
  const drink = arrival && e.activity === "coffee",
    smoking = arrival && e.activity === "smoke"
  const meeting = arrival && e.activity === "meeting"
  // Przy zablokowanym wyjściu zostajemy na fotelu do pierwszego kroku.
  const map = grid(g)
  const wc =
    arrival && (e.activity === "pee" || e.activity === "poop") && map.bathrooms.find((b) => b.wc === e.cell)
  const washing = arrival && e.activity === "wash"
  const chair = !walking && map.chairs.has(e.cell)
  const item = chair ? map.seats.get(e.cell) : arrival ? e.item : null
  const f = item != null ? g.furniture.find((f) => f.id === item) : undefined
  const sitting = desk || sofa || chair || !!wc
  let rot = (-(f ? facingAt(f, e.cell) : e.facing) * Math.PI) / 180
  let x = xOf(e.cell),
    z = yOf(e.cell)
  if (e.next !== null && !e.opening) {
    const f = Math.min(1, (e.moving + fraction) / TILE)
    x += (xOf(e.next) - x) * f
    z += (yOf(e.next) - z) * f
  }
  if (wc) {
    rot = (-wc.toilet.rotation * Math.PI) / 180
    x = wc.toilet.x + 0.16 * Math.sin(rot)
    z = wc.toilet.y + 0.16 * Math.cos(rot)
  } else if (washing) {
    const sink = map.bathrooms.find((b) => b.basin === e.cell)?.sink
    if (sink) ({ x, z, rot } = sinkPose(sink, g.level))
  } else if (f && ((chair && f.kind === "desk") || desk || sofa)) {
    const seated = sofa ? sofaPose(f, e.cell) : deskPose(f)
    x = seated.x
    z = seated.z
    rot = seated.rot
  } else if (desk || sofa) {
    const shift = desk ? 0.431 : 1.393
    x += Math.sin(rot) * shift
    z += Math.cos(rot) * shift
  }
  return { x, z, rot, walking, desk, sofa, drink, smoking, sitting, meeting, washing, toilet: !!wc }
}

function outfit(pivot: T.Group, p: Person) {
  const torso = group(pivot)
  const style = p.profile?.torso ?? (p.id === 0 ? "hoodie" : undefined)
  const color = style
    ? torsoColors[style]
    : p.id === 14
      ? 0x3866a1
      : shade(shirt[p.role], 0.86 + (p.id % 5) * 0.064)
  const seam = shade(color, 0.62),
    rib = shade(color, 0.82)
  const wool = textile(color),
    trim = textile(seam),
    ribbed = textile(rib)
  const hoodie = style ? style === "hoodie" : p.id !== 14 && p.id % 3 !== 1
  const fit = p.profile?.gender === "female" ? 0.89 : 1
  torso.scale.x = fit
  const skinColor = skinTone(skin(p))
  loft(
    torso,
    0,
    0,
    0,
    [
      [-0.033, 0.08, 0.063],
      [0, 0.228 / fit, 0.155, 0.001],
      [0.06, 0.237 / fit, 0.18, 0.013],
      [0.111, 0.264 / fit, 0.204, 0.014],
      [0.204, 0.253, 0.202, 0.012],
      [0.306, 0.252, 0.175],
      [0.407, 0.272, 0.179],
      [0.47, 0.257, 0.16],
      [0.502, 0.205, 0.135],
      [0.544, 0.122, 0.103],
      [0.545, 0.092, 0.08],
    ],
    wool,
  )
  loft(
    torso,
    0,
    0,
    0.009,
    [
      [0.011, 0.233 / fit, 0.181],
      [0.017, 0.242 / fit, 0.192],
      [0.068, 0.249 / fit, 0.195],
      [0.084, 0.241 / fit, 0.179],
    ],
    ribbed,
  )
  cylinder(torso, 0, 0.554, 0.018, 0.12, 0.171, skinColor, 0.12, 18)
  if (hoodie) {
    loft(
      torso,
      0,
      0,
      -0.077,
      [
        [0.291, 0.08, 0.028, -0.08],
        [0.359, 0.208, 0.088, -0.086],
        [0.436, 0.285, 0.155, -0.056],
        [0.518, 0.287, 0.179, -0.026],
        [0.548, 0.236, 0.186, -0.014],
        [0.579, 0.168, 0.135],
      ],
      ribbed,
    )
    for (const s of [-1, 1]) {
      cord(
        torso,
        [
          [s * 0.108, 0.526, -0.221],
          [s * 0.222, 0.512, -0.119],
          [s * 0.202, 0.511, 0.083],
          [s * 0.073, 0.471, 0.162],
          [0, 0.426, 0.181],
        ],
        [0.05, 0.072, 0.054, 0.03, 0.004],
        wool,
        12,
      )
      oval(torso, s * 0.077, 0.465, 0.17, 0.019, 0.017, 0.012, metal(ink))
      cord(
        torso,
        [
          [s * 0.076, 0.465, 0.176],
          [s * 0.083, 0.398, 0.188],
          [s * 0.061, 0.318, 0.188],
          [s * 0.08, 0.266, 0.214],
        ],
        0.009,
        cream,
        8,
      )
      cylinder(torso, s * 0.08, 0.254, 0.215, 0.012, 0.033, metal(0xffcc79), 0.012, 8)
    }
    loft(
      torso,
      0,
      0.119,
      0.149,
      [
        [0, 0.163, 0.047],
        [0.016, 0.179, 0.048],
        [0.068, 0.142, 0.066],
        [0.114, 0.114, 0.05],
        [0.117, 0.106, 0.043],
      ],
      ribbed,
      13,
    )
    for (const s of [-1, 1]) bar(torso, [s * 0.102, 0.222, 0.212], [s * 0.152, 0.161, 0.184], 0.009, trim)
  } else {
    const collar = ring(torso, 0, 0.515, 0, 0.149, 0.032, trim)
    collar.rotation.x = Math.PI / 2
    collar.scale.y = 0.812
    if (style === "sweater") {
      loft(
        torso,
        0,
        0,
        0,
        [
          [0.233, 0.257, 0.208],
          [0.291, 0.257, 0.186],
        ],
        textile(cream),
      )
      loft(
        torso,
        0,
        0,
        0,
        [
          [0.306, 0.257, 0.179],
          [0.325, 0.261, 0.18],
        ],
        textile(gold),
      )
    } else if (style === "jacket") {
      // Jasna koszula widoczna między klapami marynarki.
      loft(
        torso,
        0,
        0,
        0,
        [
          [0.233, 0.003, 0.012, 0.204],
          [0.318, 0.048, 0.028, 0.166],
          [0.419, 0.093, 0.029, 0.156],
          [0.512, 0.121, 0.038, 0.113],
        ],
        textile(white),
      )
      for (const s of [-1, 1]) {
        loft(
          torso,
          0,
          0,
          0,
          [
            [0.198, 0.004, 0.008, 0.215, s * 0.003],
            [0.324, 0.032, 0.019, 0.185, s * 0.083],
            [0.412, 0.053, 0.023, 0.158, s * 0.136],
            [0.435, 0.033, 0.022, 0.162, s * 0.122],
            [0.443, 0.05, 0.021, 0.152, s * 0.147],
            [0.525, 0.012, 0.023, 0.095, s * 0.121],
          ],
          textile(shade(color, 1.8)),
          12,
        )
      }
      oval(torso, 0, 0.152, 0.22, 0.021, 0.021, 0.011, metal(gold))
    } else if (style === "shirt" || p.role === "pm" || p.role === "sm") {
      for (const s of [-1, 1])
        box(torso, s * 0.086, 0.458, 0.133, 0.107, 0.116, 0.032, cream, 0.014).rotation.z = s * 0.67
      if (style === "shirt") {
        for (const [y, z] of [
          [0.407, 0.18],
          [0.315, 0.177],
          [0.223, 0.21],
          [0.131, 0.22],
        ])
          oval(torso, 0, y, z, 0.016, 0.016, 0.01, white)
      } else {
        for (let j = 0; j < 3; j++) oval(torso, 0, 0.418 - j * 0.057, 0.179, 0.011, 0.011, 0.01, cream)
      }
    } else {
      const front = group(torso, 0.126, 0.373, 0.154, 0.359)
      box(front, 0, 0, 0, 0.092, 0.073, 0.018, trim, 0.007)
      box(front, 0, 0.029, 0.009, 0.089, 0.009, 0.01, ribbed)
    }
  }
  if (!studioPhones(p) && (p.role === "qa" || p.role === "design" || (p.id > 1 && p.id % 9 === 2))) {
    const headset = group(torso, 0, 0.536, 0.012)
    const hcolor = p.role === "design" ? 0xe99876 : 0x295a67
    cord(
      headset,
      [
        [-0.237, -0.006, 0.095],
        [-0.25, 0.04, -0.051],
        [0, 0.069, -0.218],
        [0.25, 0.04, -0.051],
        [0.237, -0.006, 0.095],
      ],
      0.029,
      rubber(ink),
    )
    for (const s of [-1, 1]) {
      const pad = group(headset, s * 0.227, -0.042, 0.118, s * 0.6)
      oval(pad, 0, 0, 0, 0.074, 0.093, 0.069, rubber(navy))
      oval(pad, s * 0.033, 0.005, 0.033, 0.062, 0.074, 0.047, hcolor)
    }
  }
  bake(torso)
  return { wool, trim, ribbed, skinColor, fit }
}

function arm(pivot: T.Group, s: number, clothing: ReturnType<typeof outfit>) {
  const { wool, ribbed, skinColor, fit } = clothing
  const shoulder = group(pivot, s * 0.262 * fit, 0.426, 0.012)
  const forearm = group(pivot)
  shoulder.scale.x = forearm.scale.x = fit
  const hand = group(pivot)
  hand.name = s > 0 ? "wrist.L" : "wrist.R"
  loft(
    shoulder,
    0,
    0,
    0,
    [
      [-0.351, 0],
      [-0.319, 0.072],
      [-0.288, 0.097],
      [-0.219, 0.096],
      [-0.118, 0.103],
      [-0.066, 0.101],
      [0.004, 0.103],
      [0.057, 0.083],
      [0.081, 0.056],
      [0.087, 0.012],
    ],
    wool,
    13,
  )
  loft(
    forearm,
    0,
    0,
    0,
    [
      [-0.27, 0.063],
      [-0.25, 0.079],
      [-0.237, 0.088],
      [-0.214, 0.091],
      [-0.194, 0.087],
      [-0.116, 0.096],
      [-0.085, 0.102],
      [-0.062, 0.096],
      [-0.016, 0.103],
      [0.029, 0.085],
      [0.056, 0.058],
      [0.068, 0],
    ],
    wool,
    13,
  )
  loft(
    forearm,
    0,
    0,
    0,
    [
      [-0.307, 0],
      [-0.306, 0.067],
      [-0.298, 0.073],
      [-0.237, 0.083],
      [-0.229, 0.077],
    ],
    ribbed,
    14,
  )
  oval(hand, 0, -0.012, 0, 0.078, 0.056, 0.087, skinColor)
  oval(hand, -s * 0.058, -0.014, 0.02, 0.034, 0.033, 0.064, skinColor).rotation.y = -s * 0.69
  bake(hand)
  const fingers = [group(hand, 0, -0.011, 0.03), group(hand, 0, -0.011, 0.03)]
  for (let j = 0; j < 4; j++) {
    const k = (j - 1.5) * 0.033
    oval(
      fingers[j < 2 ? 0 : 1],
      s * k,
      0,
      0.039 - Math.abs(k) * 0.29,
      0.019,
      0.03,
      0.058 - (j === 3 ? 0.013 : 0),
      skinColor,
    ).rotation.x = 0.223
  }
  bake(shoulder)
  bake(forearm)
  for (const pair of fingers) bake(pair)
  const down = new T.Vector3(0, -1, 0),
    delta = new T.Vector3(),
    hint = new T.Vector3(),
    axis = new T.Vector3()
  // Układ dwuczłonowy. Dłonie pozostają przy klawiszach, kubku albo na stole.
  function reach(x: number, y: number, z: number, roll: number, table?: number, first = -1, second = -1) {
    const wrist = hand.position.set(x, y, z),
      start = shoulder.position
    delta.subVectors(wrist, start)
    const d = Math.min(0.631, Math.max(0.15, delta.length()))
    delta.normalize()
    // Łokcie podczas gestów pozostają po naszej stronie krawędzi fotela.
    hint.set(s * (first >= 0 ? 0.41 : 0.15), -1, -0.38)
    hint.addScaledVector(delta, -hint.dot(delta)).normalize()
    const upper = 0.307,
      lower = 0.331
    const along = (upper * upper - lower * lower + d * d) / (2 * d)
    forearm.position
      .copy(start)
      .addScaledVector(delta, along)
      .addScaledVector(hint, Math.sqrt(Math.max(0.001, upper * upper - along * along)))
    // Rękaw też musi przejść nad krawędzią blatu. Podnosimy łokieć,
    // zachowując położenie palców na klawiaturze lub stole.
    if (table !== undefined) {
      const clearance = table + 0.105 + forearm.position.z * Math.sin(pivot.rotation.x)
      forearm.position.y = Math.max(forearm.position.y, clearance / Math.cos(pivot.rotation.x))
    }
    axis.subVectors(forearm.position, start)
    shoulder.scale.y = axis.length() / upper
    shoulder.quaternion.setFromUnitVectors(down, axis.normalize())
    axis.subVectors(wrist, forearm.position)
    forearm.scale.y = axis.length() / lower
    forearm.quaternion.setFromUnitVectors(down, axis.normalize())
    const keys = first >= 0
    hand.rotation.set(keys ? 0.018 : Math.max(-0.55, Math.min(1.34, -axis.y * 1.49)), s * -0.122, roll)
    fingers[0].rotation.x = keys ? 0.026 + 0.342 * first : 0
    fingers[1].rotation.x = keys ? 0.026 + 0.342 * second : 0
  }
  const target = new T.Vector3()
  function grasp(world: T.Vector3, amount: number, lever: boolean) {
    pivot.worldToLocal(target.copy(world))
    // Po puszczeniu klamki nadgarstek nie podąża już poza zasięg ręki.
    target.sub(shoulder.position).clampLength(0, 0.634).add(shoulder.position)
    target.lerpVectors(hand.position, target, amount)
    reach(target.x, target.y, target.z, T.MathUtils.lerp(hand.rotation.z, s * (lever ? 0.08 : 1.34), amount))
    if (lever) hand.rotation.x = T.MathUtils.lerp(hand.rotation.x, 0.22, amount)
    fingers[0].rotation.x = fingers[1].rotation.x = (lever ? 0.89 : 0.58) * amount
  }
  return { s, reach, grasp }
}
function leg(root: T.Group, pivot: T.Group, s: number, p: Person) {
  const hip = group(pivot, s * 0.132, 0.003, 0),
    thigh = group(hip)
  const knee = group(hip, 0, -femur, 0)
  const lower = group(knee)
  const style = p.profile?.legs
  const color = trouserColor(p)
  const trouser = denim(color)
  loft(
    thigh,
    0,
    0,
    0,
    [
      [-0.409, 0.012],
      [-0.39, 0.071, 0.077],
      [-0.342, 0.104, 0.103],
      [-0.278, 0.113, 0.121],
      [-0.137, 0.117, 0.138],
      [-0.049, 0.127, 0.148],
      [0.045, 0.122, 0.122],
      [0.089, 0.088, 0.08],
      [0.098, 0.013, 0.012],
    ],
    trouser,
    14,
  )
  loft(
    lower,
    0,
    0,
    0,
    [
      [-0.33, 0.078, 0.086],
      [-0.29, 0.096, 0.09],
      [-0.271, 0.105, 0.111],
      [-0.243, 0.091, 0.092],
      [-0.135, 0.098, 0.107],
      [-0.074, 0.095, 0.104],
      [-0.026, 0.108, 0.103],
      [0.005, 0.101, 0.102],
      [0.039, 0.089, 0.087],
      [0.061, 0.012],
    ],
    trouser,
    13,
  )
  cylinder(lower, 0, -0.304, 0.001, 0.097, 0.046, denim(shade(color, 0.67)), 0.097)
  bar(lower, [s * 0.095, -0.057, 0], [s * 0.091, -0.282, 0], 0.006, denim(shade(color, 1.35)))
  const ankle = group(knee, 0, -shin, 0)
  ankle.name = s > 0 ? "ankle.L" : "ankle.R"
  const contact = shadow(root, s * 0.138, 0, 0.401, 0.65, 0.27, 0.01)
  const shoe = group(ankle, 0, 0, 0.062, s * 0.054)
  const top = style
    ? { jeans: 0x243b51, chinos: 0x974526, black: 0xc83c2e, olive: 0xe7be82 }[style]
    : p.id % 3 === 1
      ? 0xc87441
      : 0x243b51
  loft(
    shoe,
    0,
    0,
    0,
    [
      [-0.056, 0.006],
      [-0.054, 0.111, 0.197],
      [-0.033, 0.118, 0.206],
      [-0.002, 0.117, 0.205],
      [0.006, 0.11, 0.197],
    ],
    rubber(cream),
    16,
  )
  loft(
    shoe,
    0,
    0,
    0,
    [
      [0.002, 0.114, 0.196],
      [0.046, 0.108, 0.184],
      [0.071, 0.103, 0.155, -0.019],
      [0.095, 0.099, 0.113, -0.059],
      [0.122, 0.094, 0.1, -0.069],
      [0.125, 0.081, 0.09, -0.068],
    ],
    textile(top),
    16,
  )
  for (let j = 0; j < 3; j++)
    bar(
      shoe,
      [-0.061, 0.08 - j * 0.008, 0.055 + j * 0.027],
      [0.061, 0.08 - j * 0.008, 0.055 + j * 0.027],
      0.008,
      white,
    )
  bake(thigh)
  bake(lower)
  bake(ankle)
  const slide = trouserLeg(hip, knee, thigh, lower, p)
  const support = new T.Vector3()
  function move(
    seated: number,
    rest: boolean,
    phase: number,
    strength: number,
    load: ReturnType<typeof weightShift>,
    raised: number,
    drop: number,
    wc: ReturnType<typeof toiletPose> | null,
    door?: DoorAction | null,
  ) {
    slide(drop)
    // Przy zawracaniu najpierw obracamy stopy wraz z biodrami. Zbyt
    // wczesne zakotwiczenie ich po drugiej stronie skrzyżowałoby nogi.
    const stance = door
      ? door.stance * T.MathUtils.smoothstep(Math.cos(root.rotation.y - door.heading), 0.1, 0.91)
      : 0
    const step = gait(phase, s, strength * (1 - stance))
    let sideways = (0.006 + 0.009 * seated + 0.034 * raised) * s - load.shift
    if (door && stance) {
      root.worldToLocal(support.copy(s === door.hand ? door.lead : door.support))
      sideways = T.MathUtils.lerp(sideways, support.x - s * 0.132 - load.shift, stance)
      step.front = T.MathUtils.lerp(step.front, support.z, stance)
      step.lift += support.y * stance
    } else if (wc) {
      // Dwa małe kroki w tył. Po oparciu stóp zgięcie kolan przesuwa
      // biodra na deskę, a podeszwy zostają w miejscu.
      const progress = s > 0 ? wc.left : wc.right
      step.front += 0.316 * (wc.back - progress)
      step.lift += 0.155 * progress * (1 - progress)
    }
    const forward = step.front
    // Cofnięte stopy mijają kółka po obu stronach przedniej nogi fotela.
    const tiltFoot = 0.49 * raised
    const foot =
      T.MathUtils.lerp(forward, (rest ? 0.418 : 0.524) + 0.029 * s, seated) + (0.117 - 0.027 * s) * raised
    hip.position.x = s * 0.132 + load.shift
    hip.position.z = s * load.hipLead
    const down = pivot.position.y + hip.position.y - sole - 0.004 - step.lift - toeLift(tiltFoot)
    contact.visible = seated < 1
    contact.position.x = hip.position.x + sideways
    contact.position.z = forward + 0.062
    contact.material.opacity = 0.33 * (1 - seated) * (1 - T.MathUtils.smoothstep(step.lift, 0.001, 0.17))
    const tilt = Math.atan2(sideways, down)
    const angles = legPose(foot - hip.position.z, Math.hypot(down, sideways))
    hip.rotation.set(angles.hip, 0, tilt, "ZXY")
    knee.rotation.x = angles.knee
    // Cofnięcie obrotu uda i podudzia utrzymuje podeszwę poziomo,
    // a ruch samej kostki odpowiada za przetoczenie buta.
    ankle.rotation.set(-angles.hip - angles.knee, 0, -tilt, "XYZ")
    ankle.rotateX(step.toe + tiltFoot)
  }
  return { move, hip, knee }
}
export function character(p: Person) {
  const root = new T.Group(),
    pelvis = group(root),
    pivot = group(pelvis)
  pelvis.name = "pelvis"
  pivot.name = "torso"
  const outfitData = outfit(pivot, p)
  const { head, eyes, phones } = portrait(pivot, p)
  head.name = "head"
  const arms = [-1, 1].map((s) => arm(pivot, s, outfitData))
  const legs = [-1, 1].map((s) => leg(root, pelvis, s, p))
  const belt = waistband(pelvis, p)
  const props = breakProps(pivot)
  const floorShadow = shadow(root, 0, 0.02, 1.32, 1.19, 0.47)
  const marker = ring(root, 0, 0.055, 0, 0.537, 0.052, gold)
  marker.rotation.x = -Math.PI / 2
  const halo = ring(root, 0, 0.056, 0, 0.469, 0.021, white)
  halo.rotation.x = -Math.PI / 2
  const label = new T.Vector3()
  const hips = new T.Vector3()
  let exposed = false
  const transfer = posture(root)
  const cycle = walkCycle()
  let seat: "sofa" | "toilet" | null = null
  let opacity = 1
  let visitTime = 0
  let inMotion = false
  function pose(
    g: Game,
    e: Employee,
    fraction: number,
    seconds: number,
    selected: boolean,
    reduced = false,
    door?: DoorAction | null,
  ) {
    root.visible = e.cell !== null
    if (e.cell === null) {
      inMotion = false
      exposed = false
      opacity = 0
      visitTime = 0
      seat = null
      transfer.clear()
      cycle.clear()
      return
    }
    const anchor = poseAt(g, e, fraction)
    const time = reduced ? 0 : seconds
    const walk = cycle.advance(e, fraction, seconds, g)
    opacity = 1 - T.MathUtils.smoothstep(walk?.exit ?? 0, 0, 1)
    const swivel = walk && chairStep(g, walk)
    let { x, z } = door ?? swivel ?? walk ?? anchor
    // Pauza zeruje część tyknięcia zegara, ale nie cofa ruchu dłoni.
    const visit =
      anchor.toilet && !walk && (e.activity === "pee" || e.activity === "poop") ? e.activity : null
    const previous = Math.floor(visitTime) === e.elapsed ? visitTime : 0
    visitTime = visit ? Math.max(e.elapsed + fraction, previous) : 0
    const wc = visit ? toiletPose(visit, visitTime, reduced) : null
    inMotion = !!(door || walk || wc?.grip)
    if (wc) {
      x = T.MathUtils.lerp(xOf(e.cell), x, wc.slide)
      z = T.MathUtils.lerp(yOf(e.cell), z, wc.slide)
    }
    // Ostatni krok od pola dostępu do rantu i taki sam krok w tył
    // pod koniec mycia. Pracownik nadal rezerwuje to samo pole.
    let approach = 0,
      glance = 0
    if (anchor.washing && !walk) {
      const elapsed = e.elapsed + fraction
      approach = reduced ? 1 : T.MathUtils.smoothstep(Math.min(elapsed - 1, washDuration - elapsed), 0, TILE)
      // W połowie mycia pracownik na chwilę podnosi wzrok na swoje odbicie.
      glance = reduced
        ? 1
        : T.MathUtils.smoothstep(
            Math.min(elapsed, washDuration - elapsed),
            0.2 * washDuration,
            0.38 * washDuration,
          )
      x = T.MathUtils.lerp(xOf(e.cell), x, approach)
      z = T.MathUtils.lerp(yOf(e.cell), z, approach)
    }
    const { rot } = anchor
    const desk = !walk && anchor.desk,
      sofa = !walk && anchor.sofa
    const drink = !walk && anchor.drink,
      smoking = !walk && anchor.smoking
    const sitting = !walk && anchor.sitting,
      meeting = !walk && anchor.meeting
    const job = jobFor(
      g,
      e,
      g.projects.find((v) => v.id === e.project),
    )
    if (phones) phones.visible = desk
    const typing = desk && ["code", "test", "repair", "coordinate", "design"].includes(job)
    const t = time + e.id * 0.357
    const reading = typing ? T.MathUtils.smoothstep(Math.sin(t * 1.55), 0.55, 0.941) : 0
    const explain = meeting ? Math.max(0, Math.sin(1.61 * t + e.id * 0.62)) ** 3 : 0
    const heading =
      door?.heading ?? walk?.heading ?? (sofa ? rot + Math.PI : drink ? rot + 0.25 : smoking ? 0.65 : rot)
    // Po zmianie celu zachowujemy pozycję z siedziska do końca wstawania.
    if (sitting) seat = sofa ? "sofa" : anchor.toilet ? "toilet" : null
    if (swivel) {
      transfer.clear()
      root.position.set(x, 0, z)
      root.rotation.y = swivel.heading
    }
    const straight = sofa || (!sitting && seat !== null)
    const weight = swivel?.seated ?? transfer.blend(x, z, heading, time, sitting && !wc?.rising, straight)
    const seated = wc?.seated ?? weight
    if (!seated) seat = null
    const onSofa = seat === "sofa"
    // Najpierw obrót po dojściu z boku, potem wysunięcie dłoni.
    // Inaczej kubek zatacza łuk przez sąsiednie stanowisko.
    const facing = Math.cos(root.rotation.y - heading)
    const aligned = facing > 0.9997
    const washing = T.MathUtils.smoothstep(approach, 0.32, 1) * T.MathUtils.smoothstep(facing, 0.93, 0.9997)
    const pause = (drink || smoking) && aligned ? breakMotion(drink ? "coffee" : "smoke", time, e.id) : null
    const tuck = T.MathUtils.smoothstep(seated, 0, swivel ? 0.18 : 0.4)
    const phase = walk?.phase ?? 0.25 + 0.6 * approach + (door?.stride ?? 0) / (2 * stepLength)
    const strength =
      reduced || swivel
        ? 0
        : (walk?.strength ??
            (door?.stride ? Math.sin(Math.PI * door.stride) : 0.77 * Math.sin(Math.PI * approach))) *
          (1 - seated)
    const load = weightShift(phase, strength)
    floorShadow.visible = wc ? seated < 0.5 : !sitting
    marker.visible = halo.visible = selected
    pelvis.position.y = T.MathUtils.lerp(load.height, onSofa ? 0.67 : 0.648, seated) - (door?.crouch ?? 0)
    pivot.position.set(load.shift, 0.004 * Math.sin(t * 2.64) + 0.012 * (pause?.inhale ?? 0), 0)
    pivot.rotation.x =
      T.MathUtils.lerp(0.047 * strength, onSofa ? -0.065 : typing ? 0.067 - 0.033 * reading : 0, seated) +
      (swivel ? 0 : 0.137 * Math.sin(seated * Math.PI)) +
      0.245 * washing +
      (seat === "toilet" ? 0.112 * seated : 0) +
      0.46 * (wc?.bend ?? 0) +
      0.164 * (door?.reach ?? 0)
    pivot.rotation.z = 0.354 * load.shift
    pivot.rotation.y = load.shoulder
    head.rotation.x =
      (typing
        ? 0.08 - 0.126 * reading
        : pause
          ? pause.nod
          : meeting
            ? -0.08
            : -0.053 + (0.211 - 0.398 * glance) * washing) +
      Math.sin(t * (typing ? 5.41 : 2)) * (typing ? 0.023 : 0.034) +
      0.116 * (wc?.bend ?? 0) +
      0.221 * (door?.reach ?? 0)
    head.rotation.y =
      (desk && !typing ? 0.164 * Math.sin(t * 0.88) : meeting ? Math.sin(t * 0.88) * 0.437 : 0) +
      Math.sin(t * 1.72) * (typing ? 0.041 : 0.081) -
      0.85 * load.shoulder -
      0.163 * (pause?.exhale ?? 0) +
      (door ? door.hand * 0.25 * door.reach : 0)
    head.rotation.z = meeting ? Math.sin(1.23 * t) * 0.056 : -0.5 * pivot.rotation.z
    const blink = (time + e.id * 0.429 + 0.73) % 3.86
    eyes.scale.y = time && blink < 0.115 ? 0.09 + (0.91 * Math.abs(blink - 0.0575)) / 0.0575 : 1
    const wrist = props.animate(pause, time, head, reduced)
    const drop = wc?.drop ?? (seat === "toilet" ? seated : 0)
    exposed = drop > 0.18
    if (exposed) pelvis.localToWorld(hips.set(0, -0.07, 0.063 * seated))
    for (const leg of legs)
      leg.move(seated, onSofa, phase, strength, load, swivel?.raised ?? 0, drop, wc, door)
    belt.move(
      drop,
      (legs[0].hip.rotation.x + legs[1].hip.rotation.x) / 2,
      (legs[0].knee.rotation.x + legs[1].knee.rotation.x) / 2,
    )
    const height = pelvis.position.y + pivot.position.y
    for (const { s, reach, grasp } of arms) {
      if (washing) {
        const rub = Math.sin(t * 13.4)
        const z = 0.514 + 0.035 * s * rub
        const y = (1.05 - height + z * Math.sin(pivot.rotation.x)) / Math.cos(pivot.rotation.x)
        const lift = 0.168 * Math.sin(Math.PI * washing)
        reach(
          s * T.MathUtils.lerp(0.327, 0.052, washing),
          T.MathUtils.lerp(-0.167, y + 0.011 * s * Math.cos(t * 13.4), washing) + lift,
          T.MathUtils.lerp(0.087 - s * load.arm * 0.214, z, washing),
          s * T.MathUtils.lerp(1.197, 1.027 + 0.27 * rub, washing),
          T.MathUtils.lerp(0.47, 1.008, washing) - height,
        )
      } else if (typing && seated > 0.94) {
        const tempo = t * 17.28 + s * 1.88
        const first = Math.max(0, Math.sin(tempo)) ** 2 * (1 - reading)
        const second = Math.max(0, Math.sin(tempo * 0.89 + 1.45)) ** 3 * (1 - reading)
        const mouse =
          s === -1
            ? job === "design" || job === "coordinate"
              ? 1
              : job === "test"
                ? T.MathUtils.smoothstep(Math.sin(t * 1.6), 0.21, 0.77)
                : 0
            : 0
        const x = T.MathUtils.lerp(
          0.178 + 0.036 * Math.sin(t * 3.64 + s * 2.6),
          station.padX + 0.016 * Math.sin(t * 2.34),
          mouse,
        )
        const z = T.MathUtils.lerp(
          station.chairZ - station.keyboardZ - 0.09 + 0.036 * Math.sin(t * 6.28 + s),
          station.chairZ - station.padZ - 0.062 + 0.016 * Math.cos(t * 2.01),
          mouse,
        )
        // Wysokość dłoni wynika z położenia klawiszy i bieżącego pochylenia tułowia.
        const level = station.top + 0.15 + 0.017 * (1 - Math.max(first, second)) + 0.02 * mouse
        const localY = (level - height + z * Math.sin(pivot.rotation.x)) / Math.cos(pivot.rotation.x)
        reach(s * x, localY, z, s * 0.036, station.top - height, first * (1 - mouse), second * (1 - mouse))
      } else if (s === 1 && pause) reach(wrist.x, wrist.y, wrist.z, drink ? 1.18 : 0.98)
      else if (meeting && aligned && (!sitting || seated > 0.94)) {
        const wave = s === (e.id % 2 === 0 ? 1 : -1) ? explain : 0
        const side = s * (0.203 + 0.029 * Math.cos(e.id + s) + wave * 0.103)
        if (sitting)
          reach(
            side,
            conferenceTop.top - height + 0.09 + wave * 0.28,
            0.638 - 0.034 * Math.sin(e.id * 0.56 + s) - wave * 0.173,
            s * wave * 1.171,
            conferenceTop.top - height,
          )
        else reach(side, 0.224 + wave * 0.316, 0.323 + 0.039 * Math.sin(t + s), s * (0.451 + wave * 0.586))
      } else {
        reach(
          s * T.MathUtils.lerp(0.327, onSofa ? 0.197 : 0.16, tuck),
          T.MathUtils.lerp(
            -0.167 + 0.061 * load.arm ** 2 - 0.019 * s * load.arm,
            onSofa ? 0.024 : 0.106,
            tuck,
          ),
          T.MathUtils.lerp(
            0.087 - s * load.arm * 0.214,
            onSofa ? 0.291 : seat === "toilet" ? 0.336 : 0.247,
            tuck,
          ),
          s * T.MathUtils.lerp(1.197, 0.27, tuck),
        )
        if (wc?.grip) grasp(belt.grip(s), wc.grip, false)
        if (door?.hand === s && door.reach) grasp(door.point, door.reach, true)
      }
    }
    label.set(root.position.x, pelvis.position.y + pivot.position.y + 1.414, root.position.z)
    return swivel
  }
  return {
    root,
    pose,
    label,
    get inMotion() {
      return inMotion
    },
    get opacity() {
      return opacity
    },
    get mosaic() {
      return exposed ? hips : null
    },
  }
}
