import * as T from "three"
import { B } from "../data/balance"
import type { Employee, Cell, Game } from "../engine/types"
import { at, grid, xOf, yOf } from "../engine/grid"
import { ticks, TILE } from "../engine/util"

const TAU = Math.PI * 2
export const femur = 0.426,
  shin = 0.467
export const sole = 0.056
const clamp = (v: number) => Math.min(1, Math.max(-1, v))

/** Zgięcie w płaszczyźnie strzałkowej. Zamiast przesuwać cały but po łuku,
 * ustawiamy kostkę w miejscu kontaktu i wyznaczamy zgięcie obu stawów. */
export function legPose(front: number, height: number) {
  const length = T.MathUtils.clamp(
    Math.hypot(front, height),
    Math.abs(femur - shin) + 0.00001,
    femur + shin - 0.00001,
  )
  const a = Math.atan2(front, height)
  const hip = -a - Math.acos(clamp((femur * femur + length * length - shin * shin) / (2 * femur * length)))
  const knee =
    Math.PI - Math.acos(clamp((femur * femur + shin * shin - length * length) / (2 * femur * shin)))
  return { hip, knee }
}

// Długość kroku wynika z zasięgu nóg. Przejście jednego pola nie
// wymusza już pełnego wykroku od krawędzi do krawędzi.
export const stepLength = 0.8
const contact = 0.59
const heel = -0.134,
  toeTip = 0.259

// Przy obrocie fotela pracownik podpiera się palcami obu stóp.
export function toeLift(angle: number) {
  return toeTip * Math.sin(angle) + sole * (Math.cos(angle) - 1)
}

/** phase to część cyklu lewej i prawej nogi w zakresie 0..1. Podłoże
 * dotyka najpierw pięty, potem całej podeszwy, a przy odbiciu palców.
 * Przez 18% cyklu obie stopy jednocześnie podpierają postać. */
export function gait(phase: number, side: number, strength = 1) {
  const offset = phase + (side > 0 ? 0 : 0.5)
  const p = offset - Math.floor(offset)
  const swing = T.MathUtils.lerp(
    T.MathUtils.smootherstep(p, contact, 1),
    T.MathUtils.smoothstep(p, contact, 1),
    0.46,
  )
  const travel = T.MathUtils.lerp(0.029 * side, stepLength * (0.5 - 2 * p + 2 * swing), strength)
  // Przy starcie i hamowaniu najpierw zmniejszamy kąt. Wysokość
  // kontaktu liczymy z tego kąta, żeby podeszwa nie wchodziła w podłogę.
  const toe =
    strength *
    (-0.238 * (1 - T.MathUtils.smoothstep(p, 0, 0.099)) +
      0.672 * T.MathUtils.smoothstep(p, 0.365, 0.637) -
      0.91 * T.MathUtils.smoothstep(p, 0.637, 0.938))
  const center =
    p <= contact
      ? toe < 0
        ? heel
        : toeTip
      : T.MathUtils.lerp(toeTip, heel, T.MathUtils.smoothstep(p, 0.795, 0.873))
  const sin = Math.sin(toe),
    cos = Math.cos(toe)
  const clearance = p <= contact ? 0 : 0.056 * Math.sin((Math.PI * (p - contact)) / (1 - contact)) ** 2
  // Ruch kostki wokół nieruchomego punktu styku buta z podłogą.
  return {
    front: travel + center * (1 - cos) + sole * sin,
    lift: clearance * strength + center * sin + sole * (cos - 1),
    toe,
    planted: p <= contact,
  }
}

export function weightShift(phase: number, strength: number) {
  const angle = TAU * phase
  // Niewielkie ugięcie kolan przy przenoszeniu ciężaru, szczyt po
  // przejściu wolnej nogi pod miednicą. Barki kontrują ruch bioder.
  const roll = Math.sin(angle - 0.195) * strength
  return {
    height: 0.933 - (0.024 + 0.014 * Math.cos(2 * (angle - 0.223))) * strength,
    hipLead: 0.05 * Math.cos(angle + 0.08) * strength,
    shift: 0.027 * roll,
    shoulder: 0.103 * Math.cos(angle - 0.193) * strength,
    arm: Math.cos(angle - 0.3) * strength,
  }
}

export type Walk = {
  from: Cell
  to: Cell
  progress: number
  x: number
  z: number
  phase: number
  strength: number
  heading: number
  exit?: number
}

function blocked(g: Game, cell: Cell) {
  const map = grid(g)
  return (
    !map.walk.has(cell) ||
    map.swings.has(cell) ||
    map.chairs.has(cell) ||
    g.staff.some((a) => a.cell === cell || a.next === cell)
  )
}

/** Ruch trwa cztery tyknięcia, a w ostatnim pole jest już zajęte.
 * Pamiętamy końcówkę drogi i odległość od początku marszu. Przy zmianie
 * kierunku i w klatkach pominiętych przy 4× faza kroku pozostaje ciągła. */
export function walkCycle() {
  let source: Cell | null = null,
    destination: Cell | null = null
  let completed = 0,
    lastF = 0,
    lastExit = 0,
    turn = false,
    lastTime = -Infinity
  function clear() {
    source = destination = null
    completed = lastF = lastExit = 0
    turn = false
    lastTime = -Infinity
  }
  function advance(e: Employee, fraction: number, time: number, g?: Game): Walk | null {
    if (e.opening) {
      clear()
      return null
    }
    if (time < lastTime || time - lastTime > B.tile * 1.1) clear()
    const { cell, next } = e
    const moving = next !== null && cell !== null
    const exiting = g?.phase === "exit" && e.target === grid(g).entry
    const leaving = exiting && cell !== null && cell === e.target && !moving
    if (moving) {
      if (source !== cell || destination !== next) {
        turn = source !== null && destination === cell && cell - source !== next - cell
        completed = destination === cell ? completed + 1 : 0
        lastF = 0
        source = cell
        destination = next
      }
    } else if (leaving && destination !== cell) {
      // Po wczytaniu na progu kierunek ostatniego kroku znamy z zapisu.
      const angle = (-e.facing * Math.PI) / 180
      source = at(xOf(cell) - Math.round(Math.sin(angle)), yOf(cell) - Math.round(Math.cos(angle)))
      destination = cell
    } else if (destination !== cell) clear()
    if (source === null || destination === null) return null
    // Na pauzie i podczas obracania kamery może wrócić ta sama klatka.
    // Nie cofamy wtedy już postawionej stopy o resztę tyknięcia.
    const expected = ((moving ? e.moving : TILE) - 1 + fraction) / TILE
    // Po wyjściu zwalniamy już za progiem. Cała sylwetka gaśnie
    // według tego samego zegara co krok, łącznie z pauzą i wczytaniem.
    const exit = leaving ? T.MathUtils.clamp((e.elapsed - 1 + fraction) / ticks(B.exitFade), lastExit, 1) : 0
    lastExit = exit
    const f = leaving
      ? 1 - 1 / TILE + (exit * (1 - 0.5 * exit) * B.exitFade) / B.tile
      : moving
        ? T.MathUtils.clamp(expected, lastF, 1)
        : lastF + (time - lastTime) / B.tile
    if (!moving && !leaving && f >= 1 - 1e-7) {
      clear()
      return null
    }
    lastF = f
    lastTime = time
    const x = xOf(source),
      z = yOf(source)
    const dx = xOf(destination) - x,
      dz = yOf(destination) - z
    const distance = completed + f
    // Długi wykrok sięga poza pole. Przy przeszkodzie skracamy go tak jak
    // przy zatrzymaniu, bez zmiany tempa marszu ani rezerwacji w symulacji.
    const step = destination - source
    const behind = completed > 0 && (turn || (g && blocked(g, source - step)))
    const ahead = g && blocked(g, destination + step)
    const start = T.MathUtils.smoothstep(distance, 0, 0.39)
    const stop = 1 - T.MathUtils.smoothstep(f, 0.59, 1)
    const short = 0.41
    const departure = behind ? T.MathUtils.lerp(short, 1, T.MathUtils.smoothstep(f, 0, 0.39)) : 1
    const arrival =
      exiting && destination === e.target
        ? 1 - exit
        : destination === e.target
          ? stop
          : ahead
            ? T.MathUtils.lerp(short, 1, stop)
            : 1
    return {
      from: source,
      to: destination,
      progress: f,
      x: x + dx * f,
      z: z + dz * f,
      phase: (0.25 + distance / (2 * stepLength)) % 1,
      strength: start * departure * arrival,
      heading: Math.atan2(dx, dz),
      exit,
    }
  }
  return { advance, clear }
}

/** Wygładzenie ostatniego kroku i transferu ciężaru przy siadaniu. Nie zmienia pól symulacji. */
export function posture(root: T.Group) {
  let lastTime = -1,
    wasSeated = false,
    start = -2,
    fromAngle = 0
  const previous = new T.Vector3(),
    target = new T.Vector3()
  function clear() {
    lastTime = -1
    start = -2
  }
  function blend(x: number, z: number, yaw: number, t: number, sitting: boolean, straight = false) {
    const dt = t - lastTime
    const moving = lastTime >= 0 && dt >= 0 && dt < 0.32
    if (moving && dt > 0 && sitting !== wasSeated) {
      start = t - dt * 0.42
      previous.copy(root.position)
      fromAngle = root.rotation.y
    } else if (t < lastTime || dt >= 0.32 || sitting !== wasSeated) start = -2
    const weight = T.MathUtils.smoothstep(t - start, 0, sitting ? 0.314 : 0.247)
    target.set(x, 0, z)
    if (weight < 1) {
      // Na kanapę wsuwamy się na wprost, omijając stolik. Z kanapy i WC
      // najpierw wstajemy, dopiero potem obracamy się w kierunku marszu.
      const turn = straight
        ? sitting
          ? T.MathUtils.smoothstep(weight, 0, 0.61)
          : T.MathUtils.smoothstep(weight, 0.39, 1)
        : weight
      root.position.lerpVectors(previous, target, turn)
      if (straight) {
        const axis = Math.abs(Math.sin(sitting ? yaw : fromAngle)) > 0.5 ? "x" : "z"
        const slide = sitting
          ? T.MathUtils.smoothstep(weight, 0.32, 1)
          : T.MathUtils.smoothstep(weight, 0, 0.68)
        root.position[axis] = T.MathUtils.lerp(previous[axis], target[axis], slide)
      }
      const delta = yaw - fromAngle
      root.rotation.y = fromAngle + Math.atan2(Math.sin(delta), Math.cos(delta)) * turn
    } else {
      root.position.copy(target)
      if (!sitting && moving && t > 0) {
        const delta = yaw - root.rotation.y
        root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 18))
      } else root.rotation.y = yaw
    }
    wasSeated = sitting
    lastTime = t
    return sitting ? weight : 1 - weight
  }
  return { clear, blend }
}
