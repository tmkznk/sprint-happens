import { Group, MathUtils, Vector3 } from "three"
import { B, offices } from "../data/balance"
import { at, doorSwing, xOf, yOf } from "../engine/grid"
import type { Cell, Chapter, Employee } from "../engine/types"
import { ticks, TILE } from "../engine/util"

export const doorWidth = 1.5
export const doorThickness = 0.118
export const leverDepth = 0.145
export const leverLength = 0.257

export interface DoorAction {
  id: number
  ajar: number
  hand: number
  point: Vector3
  lead: Vector3
  support: Vector3
  stance: number
  crouch: number
  heading: number
  stride: number
  reach: number
  x: number
  z: number
}

export function hingedDoor(cell: Cell, entry: boolean, side: number, swing: number, front: Cell, leaf: Cell) {
  const panel = new Group()
  const face = -swing
  // Oś leży na narożniku skrzydła, niezależnie od orientacji ściany.
  panel.position.set((side * doorWidth) / 2, 0.025, entry ? 0.016 : (-face * doorThickness) / 2)
  const lever = new Group()
  lever.name = "door-handle"
  lever.position.set(-side * (doorWidth - (entry ? 0.19 : 0.05)), 1.066, (face * doorThickness) / 2)
  panel.add(lever)
  const inSwing = (c: Cell | null) => c === front || c === leaf
  return {
    cell,
    entry,
    panel,
    lever,
    side,
    face,
    front,
    inSwing,
    angle: (side * swing * Math.PI) / 2,
    amount: 0,
    closeFrom: 0,
    lastTime: -1,
    holdUntil: -1,
    progress: 0,
    action: null as DoorAction | null,
  }
}
export type Door = ReturnType<typeof hingedDoor>

export function createDoors(chapter: Chapter) {
  const { doors } = offices[chapter]
  return doors.map(([x, z], i) => {
    const cell = at(x, z)
    const { side, front, leaf } = doorSwing(cell, i, i > 0 && i === doors.length - 1)
    return hingedDoor(cell, i === 0, side, i === 0 ? -1 : side, front, leaf)
  })
}

const ease = MathUtils.smoothstep
const delay = ticks(B.openDoor)

// Sprężyna rozpędza skrzydło do ościeżnicy. Po uderzeniu raz odbija
// o ok. 8° i wraca do spoczynku, bez przechodzenia na drugą stronę ramy.
const swingTime = 0.336
const reboundTime = 0.234
const reboundAmount = 0.091
function close(door: Door, time: number) {
  const elapsed = time - door.holdUntil
  if (!door.closeFrom || elapsed <= 0) return
  if (elapsed < swingTime) {
    door.amount = door.closeFrom * Math.cos((Math.PI / 2) * (elapsed / swingTime))
  } else if (elapsed < swingTime + reboundTime) {
    door.amount = door.closeFrom * reboundAmount * Math.sin(Math.PI * ((elapsed - swingTime) / reboundTime))
  } else door.amount = door.closeFrom = 0
}

function hold(door: Door, time: number) {
  door.holdUntil = time + 0.24
  door.closeFrom = door.amount
}

// Kostki mają własne punkty podparcia w układzie podłogi. Przy ciągnięciu
// najpierw stawiamy stopę przy klamce, potem odstawiamy drugą do tyłu.
// Skręt tułowia i powrót na środek przejścia nie ciągną za sobą obu butów.
function footing(action: DoorAction, from: Cell, dx: number, dz: number, t: number, pull: boolean) {
  const { hand, lead, support } = action
  const step = ease(t, 0, 0.145)
  const retreat = pull ? ease(t, 0.145, 0.29) : 0
  const aside = pull ? ease(t, 0.29, 0.399) : 0
  const stride = pull ? ease(t, 0.399, 0.53) : 0
  const arch = (p: number) => 0.22 * p * (1 - p)
  function foot(v: Vector3, x: number, z: number, lift: number) {
    v.set(xOf(from) + dx * z + dz * hand * x, lift, yOf(from) + dz * z - dx * hand * x)
  }
  foot(
    lead,
    0.138 + (pull ? 0.408 : 0.156) * step + 0.397 * aside,
    0.029 * hand + (pull ? 0.135 : 0.375) * step - 0.288 * aside,
    arch(step) + arch(aside),
  )
  foot(
    support,
    -0.138 + 0.665 * retreat - 0.45 * stride,
    -0.029 * hand - 0.324 * retreat + 0.608 * stride,
    arch(retreat) + arch(stride),
  )
  action.stance = 1 - (pull ? ease(t, 0.536, 0.68) : ease(t, 0.398, 0.542))
  action.crouch = action.stance * ((pull ? 0.064 : 0.035) * step + 0.031 * retreat)
}

// Postęp w sekundach od rezerwacji progu. Najpierw chwyt i naciśnięcie,
// potem ruch skrzydła. Pierwszy krok kończy się już w otwartych drzwiach.
function open(door: Door, actor: Employee, fraction: number) {
  const { cell, side, face, lever } = door
  const arriving = actor.cell === cell
  const from = arriving ? door.front : actor.cell!
  const pull = from === door.front
  const surface = pull ? -face : face
  const hand = side * surface
  const movement = arriving ? TILE : actor.moving - 1
  const progress = ((delay - (actor.opening ?? 0) + movement + fraction) * B.stepMs) / 1000
  const t = (door.progress = Math.max(door.progress, progress))
  const action = (door.action ??= {
    id: actor.id,
    ajar: door.amount,
    hand,
    point: new Vector3(),
    lead: new Vector3(),
    support: new Vector3(),
    reach: 0,
    x: 0,
    z: 0,
    stance: 0,
    crouch: 0,
    heading: 0,
    stride: 0,
  })
  action.reach = ease(t, 0.012, 0.144) * (1 - ease(t, 0.254, 0.385))
  const press = ease(t, 0.144, 0.222) * (1 - ease(t, 0.281, 0.4))
  lever.rotation.z = -side * 0.48 * press
  // Jeśli ktoś doszedł w czasie odbicia, skrzydło osiada w trakcie
  // sięgania do klamki. Dopiero naciśnięcie rozpoczyna nowy ruch.
  door.amount = action.ajar * (1 - ease(t, 0, 0.144)) + ease(t, 0.224, 0.584)
  door.panel.rotation.y = door.angle * door.amount
  // Punkt chwytu pochodzi z obracającej się klamki, łącznie z jej skokiem
  // w dół, obrotem skrzydła i transformacją ramy w edytowanym biurze.
  lever.localToWorld(action.point.set(side * leverLength * 0.69, 0.064, surface * (leverDepth + 0.036)))
  const dx = xOf(cell) - xOf(from),
    dz = yOf(cell) - yOf(from)
  const step = MathUtils.clamp((t - B.openDoor) / B.tile, 0, 1)
  const lean = ease(t, 0, 0.155) * (1 - ease(step, 0, 0.72))
  // Przy ciągnięciu postać cofa się w bok, poza łuk końca skrzydła.
  const aside = pull ? ease(t, 0.143, 0.376) * (1 - ease(t, 0.432, 0.693)) : 0
  const back = pull ? ease(t, 0.226, 0.351) * (1 - ease(t, 0.403, 0.68)) : 0
  const lateral = hand * (0.117 * lean + 0.72 * aside)
  const closer = door.entry ? (pull ? 0.08 : -0.084) : 0
  const travel = step + (0.244 + closer) * lean - (0.592 + closer) * back
  action.x = xOf(from) + dx * travel + dz * lateral
  action.z = yOf(from) + dz * travel - dx * lateral
  action.heading = Math.atan2(dx, dz) + hand * (0.145 * lean - 0.65 * aside)
  action.stride = arriving ? step : 0
  footing(action, from, dx, dz, t, pull)
}

/** Reagujemy wyłącznie na zajęcie progu. Przejście wzdłuż korytarza,
 * sam odległy cel i oczekiwanie w kolejce nie poruszają klamką. */
export function updateDoors(doors: Door[], staff: Employee[], time: number, instant = false, fraction = 0) {
  for (const door of doors) {
    const { cell, panel, lastTime, inSwing } = door
    const reset = time < lastTime || lastTime < 0 || instant
    const crossing = staff.find((e) => e.cell === cell || e.next === cell)
    if (reset) {
      door.amount = door.closeFrom = 0
      door.holdUntil = -1
      door.action = null
    }
    const approaching = crossing && (crossing.next === cell || (crossing.next === null && crossing.opening))
    // Przy dużym przyspieszeniu kontakt z ościeżnicą mógł wypaść
    // pomiędzy klatkami. Chwyt zależy od aktualnego kąta skrzydła.
    if (crossing?.opening && !door.action) close(door, time)
    const unlatch =
      approaching && ((crossing.opening && door.amount <= reboundAmount) || door.action?.id === crossing.id)
    if (unlatch && crossing.cell !== null && !instant) {
      if (door.action?.id !== crossing.id) {
        door.progress = 0
        door.action = null
      }
      open(door, crossing, fraction)
      hold(door, time)
    } else {
      door.action = null
      door.lever.rotation.z = 0
      const keep = door.amount > reboundAmount && staff.some((e) => inSwing(e.cell) || inSwing(e.next))
      // Przy wczytaniu trwającego przejścia i po pominięciu klatek
      // osoba na progu zawsze ma wolną drogę.
      if (crossing && (!crossing.opening || instant)) door.amount = 1
      else if (crossing) door.amount = Math.min(1, door.amount + (time - lastTime) / 0.28)
      if (crossing || keep) hold(door, time)
      else close(door, time)
      panel.rotation.y = door.angle * door.amount
    }
    door.lastTime = time
  }
}
