import { Group, MathUtils, Vector3 } from "three"
import { B } from "../data/balance"
import { legColors } from "../engine/profile"
import type { Person, Visit } from "../engine/types"
import { ticks } from "../engine/util"
import { bake, box, group, oval, white } from "./kit"
import { shade, skin } from "./portrait"
import { loft } from "./sculpt"
import { femur, shin } from "./stride"
import { denim, metal, skinTone, textile } from "./surfaces"

const ease = MathUtils.smoothstep

// Obie czynności mieszczą się w czasie wizyty. Po wczytaniu w połowie
// wstawania ubranie i dłonie od razu trafiają na właściwą wysokość.
export function toiletPose(kind: Visit, elapsed: number, reduced: boolean) {
  const left = ticks(B.bathroom[kind]) - elapsed
  const rising = left < ticks(0.9)
  const p = reduced ? 1 : MathUtils.clamp(Math.min((elapsed - 2) / ticks(1), left / ticks(0.9)), 0, 1)
  const seated = ease(p, 0.37, 0.87)
  const back = ease(p, 0.14, 0.45)
  return {
    rising,
    seated,
    slide: (0.316 * back + 0.524 * seated) / 0.84,
    back,
    left: ease(p, 0.11, 0.28),
    right: ease(p, 0.28, 0.45),
    bend: ease(p, 0.14, 0.56) * (1 - ease(p, 0.65, 0.96)),
    grip: ease(p, 0.06, 0.24) * (1 - ease(p, 0.61, 0.84)),
    drop: ease(p, 0.24, 0.79),
  }
}

export function trouserColor(p: Person) {
  const style = p.profile?.legs
  return style ? legColors[style] : p.id % 5 === 1 ? 0x5e7182 : p.id % 3 === 0 ? 0x2d4661 : 0x3c5175
}

const start = 0.048
const calfDrop = 0.18
const travel = start + femur + calfDrop

// Dolny brzeg nogawki pozostaje przy bucie. Najpierw zbiera się materiał
// na udzie, a po minięciu kolana fałdy przesuwają się na łydkę.
export function trouserLeg(hip: Group, knee: Group, upper: Group, lower: Group, p: Person) {
  const thigh = group(hip),
    calf = group(knee)
  const skinColor = skinTone(skin(p))
  loft(
    thigh,
    0,
    0,
    0,
    [
      [-femur - 0.096, 0.009],
      [-femur - 0.07, 0.07, 0.076],
      [-femur, 0.099, 0.1],
      [-0.31, 0.104, 0.111],
      [-0.16, 0.114, 0.126],
      [-0.053, 0.123, 0.138],
      [0.024, 0.113, 0.116],
      [0.092, 0.046, 0.073],
    ],
    skinColor,
    16,
    true,
  )
  loft(
    calf,
    0,
    0,
    0,
    [
      [-0.345, 0.071, 0.076],
      [-0.2, 0.085, 0.092, -0.006],
      [-0.147, 0.091, 0.098, -0.006],
      [-0.072, 0.089, 0.091],
      [0, 0.098, 0.098],
      [0.076, 0.061, 0.056],
    ],
    skinColor,
    14,
    true,
  )
  bake(thigh)
  bake(calf)
  thigh.visible = calf.visible = false
  let last = -1
  return (drop: number) => {
    if (drop === last) return
    last = drop
    const distance = drop * travel
    const gather = Math.min(1, distance / (start + femur))
    const bunch = Math.max(0, (distance - start - femur) / calfDrop)
    thigh.visible = drop > 0
    // Odsłaniamy wyłącznie odcinek powyżej paska. W przeciwnym razie
    // rzepka przebijałaby ściskany materiał przy zginaniu nogi.
    thigh.scale.y = Math.min(1, (distance + 0.025) / (femur + 0.096))
    calf.visible = bunch > 0
    upper.visible = gather < 1
    upper.position.y = -femur * gather
    upper.scale.set(1 + 0.11 * gather, (femur / 0.338) * (1 - gather), 1 + 0.16 * gather)
    lower.position.y = -calfDrop * bunch
    lower.scale.set(
      1 + 0.14 * bunch,
      (shin / 0.372) * (1 - (calfDrop * bunch) / (shin * 0.88)),
      1 + 0.15 * bunch,
    )
  }
}

export function waistband(pelvis: Group, p: Person) {
  const hips = group(pelvis)
  oval(hips, 0, 0.008, -0.018, 0.24, 0.125, 0.156, skinTone(skin(p)))
  bake(hips)
  const band = group(pelvis)
  band.name = "waistband"
  const color = trouserColor(p)
  // Jeden obwód obejmuje obie nogi. Jasny ściągacz bokserek leży
  // od wewnątrz i przemieszcza się razem z paskiem spodni.
  loft(
    band,
    0,
    0,
    0,
    [
      [-0.109, 0.235, 0.114],
      [-0.083, 0.266, 0.14],
      [-0.063, 0.253, 0.131],
      [-0.047, 0.276, 0.146],
      [-0.029, 0.263, 0.132],
      [0.008, 0.269, 0.142],
      [0.012, 0.254, 0.129],
      [-0.082, 0.214, 0.09],
    ],
    denim(color),
    28,
  )
  loft(
    band,
    0,
    0,
    0,
    [
      [-0.034, 0.264, 0.142],
      [0.008, 0.27, 0.143],
    ],
    denim(shade(color, 0.74)),
    28,
  )
  loft(
    band,
    0,
    0,
    0,
    [
      [-0.018, 0.252, 0.13],
      [0.038, 0.256, 0.135],
      [0.055, 0.248, 0.127],
      [0.053, 0.235, 0.116],
      [-0.056, 0.215, 0.091],
    ],
    textile(white),
    28,
  )
  loft(
    band,
    0,
    0,
    0,
    [
      [0.027, 0.258, 0.137],
      [0.04, 0.257, 0.136],
    ],
    textile(0x439cb6),
    28,
  )
  for (const sign of [-1, 1])
    box(band, sign * 0.13, -0.013, 0.125, 0.028, 0.053, 0.018, denim(shade(color, 1.2)), 0.005)
  oval(band, 0, -0.013, 0.145, 0.016, 0.016, 0.007, metal(0xd8b080))
  bake(band)
  band.visible = hips.visible = false
  const point = new Vector3()
  function move(drop: number, hip: number, knee: number) {
    band.visible = hips.visible = drop > 0
    // Chwyt przy talii może wyprzedzać pierwszy ruch materiału.
    if (!drop) {
      band.position.set(0, start, 0)
      band.rotation.x = 0
      return
    }
    const distance = travel * drop - start
    const above = Math.min(femur, distance),
      below = Math.max(0, distance - femur)
    // Środek paska biegnie wzdłuż uda, a jego płaszczyzna łagodnie
    // przechodzi przez zgięcie kolan i ustawia się w poprzek łydek.
    band.rotation.x = hip + knee * ease(distance, femur - 0.112, femur + 0.1)
    band.position.set(
      0,
      -above * Math.cos(hip) - below * Math.cos(hip + knee),
      -above * Math.sin(hip) - below * Math.sin(hip + knee),
    )
  }
  function grip(side: number) {
    return band.localToWorld(point.set(side * 0.282, 0.012, 0.048))
  }
  return { move, grip }
}
