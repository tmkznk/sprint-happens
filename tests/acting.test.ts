import { Box3, Color, Mesh, MeshBasicMaterial, Sprite, SpriteMaterial, Texture, Vector3 } from "three"
import { describe, expect, it, vi } from "vitest"
import { newGame } from "../src/engine"
import { at, grid } from "../src/engine/grid"
import { aim, commute, startExit } from "../src/engine/motion"
import { employee } from "../src/engine/staff"
import { defaultProfile, founder, legColors, torsoColors } from "../src/engine/profile"
import { B } from "../src/data/balance"
import { people } from "../src/data/copy"
import { ticks, TILE } from "../src/engine/util"
import { departure, exitLayer } from "../src/scene/glazing"
import { character } from "../src/scene/character"
import { skin } from "../src/scene/portrait"
import { breakMotion } from "../src/scene/breaks"
import { walkCycle, gait, weightShift } from "../src/scene/stride"

// Scena bez GPU. Zostają oryginalne bryły butów, kości i rekwizyty.
// Zastępujemy tylko elementy wymagające malowania na płótnie w przeglądarce.
vi.mock("../src/scene/kit", async (original) => ({
  ...(await original<typeof import("../src/scene/kit")>()),
  texture: () => new Texture(),
  shadow: () => new Mesh(undefined, new MeshBasicMaterial()),
  vapor: () => new Sprite(new SpriteMaterial()),
}))

function walkExample() {
  const { game } = newGame(52, 0)
  const e = game.staff[0]
  // Cztery kroki wolnym przejściem obok biurka, bez siadania po drodze.
  e.target = at(4, 5)
  e.activity = "floor"
  e.facing = 0
  return {
    game,
    e,
    place(distance: number) {
      const tick = Math.floor(distance * TILE + 1e-8)
      const n = Math.floor(tick / TILE)
      const step = (tick + 1) % TILE
      e.moving = step
      e.cell = at(4, 1 + n + (step ? 0 : 1))
      e.next = step ? at(4, 2 + n) : null
      return { fraction: distance * TILE - tick, time: 1 + distance * B.tile }
    },
  }
}

it("model postaci gracza ma wybrane kolory włosów, skóry i obu części stroju", () => {
  const person = founder({
    ...defaultProfile,
    gender: "female",
    face: "freckles",
    cut: "kok",
    hair: "#86468c",
    skin: "#8d5439",
    torso: "jacket",
    legs: "olive",
  })
  const colors = new Set<number>()
  const tint = new Color()
  character(person).root.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const color = part.geometry.attributes.color
    if (color) for (let i = 0; i < color.count; i++) colors.add(tint.fromBufferAttribute(color, i).getHex())
  })
  for (const expected of [person.hair, skin(person), torsoColors.jacket, legColors.olive])
    expect(colors).toContain(new Color(expected).getHex())
})

describe("Chód na podłodze biura", () => {
  it("utrzymuje podporę i płynny ruch bioder przez cały cykl", () => {
    let both = 0
    const heights = []
    for (let i = 0; i < 1000; i++) {
      const phase = i / 1000,
        feet = [gait(phase, -1), gait(phase, 1)]
      const onFloor = feet.filter((f) => f.planted).length
      expect(onFloor).toBeGreaterThan(0)
      if (onFloor === 2) both++
      heights.push(weightShift(phase, 1).height)
    }
    expect(both).toBeGreaterThan(160)
    expect(both).toBeLessThan(200)
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.03)
  })
  it("trzyma podeszwę rzeczywistego modelu na podłodze bez podskoków głowy", () => {
    const { game, e, place } = walkExample()
    const doll = character(people[e.id])
    const shoes = ["ankle.L", "ankle.R"].map((k) => doll.root.getObjectByName(k)!)
    const head = doll.root.getObjectByName("head")!
    const point = new Vector3()
    const box = new Box3()
    const heights = [],
      floor = [],
      lift = []
    for (let i = 0; i < 240; i++) {
      const distance = i / 60
      const { fraction, time } = place(distance)
      doll.pose(game, e, fraction, time, false)
      doll.root.updateMatrixWorld(true)
      const levels = shoes.map((s) => box.setFromObject(s, true).min.y)
      floor.push(Math.min(...levels))
      lift.push(Math.max(...levels))
      heights.push(head.getWorldPosition(point).y)
    }
    // Deski są na wysokości 0,003, faza krawędzi podeszwy ma 0,002.
    expect(Math.min(...floor)).toBeGreaterThanOrEqual(0.003)
    expect(Math.max(...floor)).toBeLessThan(0.008)
    expect(Math.max(...heights.slice(30, 210)) - Math.min(...heights.slice(30, 210))).toBeLessThan(0.032)
    expect(Math.max(...lift)).toBeGreaterThan(0.035)
    expect(Math.max(...lift)).toBeLessThan(0.085)
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.055)
  })
  it.each([1, 2, 4])(
    "zachowuje stałą prędkość przy %i× także po ostatniej rezerwacji i ponownym rysowaniu na pauzie",
    (speed) => {
      const { place, e } = walkExample(),
        cycle = walkCycle()
      const count = Math.round((60 * 4 * B.tile) / speed)
      for (let i = 0; i < count; i++) {
        const d = (i * 4) / count
        const { fraction, time } = place(d)
        const pose = cycle.advance(e, fraction, time)!
        expect(pose.z).toBeCloseTo(1 + d, 5)
        expect(cycle.advance(e, 0, time)).toEqual(pose)
      }
      expect(cycle.advance(e, 0, 1 + 4 * B.tile)).toBe(null)
    },
  )
  it("zachowuje fazę po zakręcie i resetuje ją po przeniesieniu postaci", () => {
    const { e, place } = walkExample(),
      c = walkCycle()
    const last = place(0.72)
    c.advance(e, last.fraction, last.time)
    const before = c.advance(e, place(0.995).fraction, 1 + 0.995 * B.tile)!
    e.cell = at(4, 2)
    e.next = at(5, 2)
    e.moving = 1
    const after = c.advance(e, 0.02, 1 + 1.005 * B.tile)!
    expect(after.heading).toBeCloseTo(Math.PI / 2)
    expect(Math.abs(after.phase - before.phase)).toBeLessThan(0.01)
    e.next = null
    e.cell = at(6, 4)
    expect(c.advance(e, 0, 1.42)).toBe(null)
  })
})
describe("Korzystanie z WC", () => {
  it.each(["pee", "poop"] as const)("ściąga obie warstwy, a przed odejściem ubiera się po %s", (kind) => {
    const { game } = newGame(51, 1)
    const e = employee(0)
    game.staff = [e]
    const room = grid(game).bathrooms[0]
    e.cell = room.wc
    aim(e, kind, e.cell)
    const doll = character(people[e.id])
    const belt = doll.root.getObjectByName("waistband")!
    const pelvis = doll.root.getObjectByName("pelvis")!
    const atTick = (tick: number) => {
      e.elapsed = Math.floor(tick)
      doll.pose(game, e, tick - e.elapsed, tick / 10, true)
      return belt.getWorldPosition(new Vector3()).y
    }
    const standing = atTick(2)
    expect(doll.mosaic).toBeNull()
    expect(belt.visible).toBe(false)
    const lowering = atTick(7.5)
    expect(belt.visible).toBe(true)
    expect(lowering).toBeLessThan(standing)
    for (const sign of [-1, 1]) {
      const hand = doll.root.getObjectByName(sign > 0 ? "wrist.L" : "wrist.R")!
      const palm = belt.worldToLocal(hand.getWorldPosition(new Vector3()))
      expect(palm.x * sign).toBeCloseTo(0.282, 2)
      expect(Math.abs(palm.y)).toBeLessThan(0.04)
    }
    const center = doll.mosaic!.clone()
    // Ta sama klatka po zatrzymaniu zegara z wyzerowaną resztą.
    doll.pose(game, e, 0, 0.75, true)
    expect(belt.getWorldPosition(new Vector3()).y).toBeCloseTo(lowering)
    expect(doll.mosaic).toEqual(center)
    const seated = atTick(15)
    expect(seated).toBeLessThan(lowering)
    expect(seated).toBeLessThan(0.4)
    expect(pelvis.position.y).toBeCloseTo(0.648)
    const end = ticks(B.bathroom[kind])
    expect(atTick(end - 5)).toBeGreaterThan(seated)
    expect(atTick(end - 1)).toBeCloseTo(standing)
    expect(belt.visible).toBe(false)
    expect(doll.mosaic).toBeNull()
    aim(e, "wash", room.basin!)
    doll.pose(game, e, 0, end / 10, true)
    expect(doll.mosaic).toBeNull()
    expect(belt.visible).toBe(false)
    expect(pelvis.position.y).toBeCloseTo(0.933)
  })
})

it("wygasza całą postać na progu, zatrzymuje krycie na pauzie i przywraca je następnego dnia", () => {
  const { game } = newGame(51, 1)
  const e = employee(0)
  game.staff = [e]
  e.cell = grid(game).entry + 1
  const doll = character(people[e.id])
  const layer = departure()
  startExit(game)
  let t = 0
  function step(fraction: number) {
    doll.pose(game, e, fraction, t, true)
    layer.update(doll.opacity < 1 && doll.root.visible ? doll.root : null, doll.opacity)
    return doll.opacity
  }
  for (let i = 0; i < ticks(B.openDoor) + TILE; i++) {
    commute(game)
    t += 0.1
    expect(step(0)).toBe(1)
  }
  expect(e.cell).toBe(grid(game).entry)
  const x = doll.root.position.x
  const opacities: number[] = []
  for (let i = 0; i < ticks(B.exitFade); i++) {
    const opacity = step(0.5)
    expect(step(0)).toBeCloseTo(opacity)
    expect(doll.root.layers.isEnabled(exitLayer)).toBe(true)
    expect(doll.root.visible).toBe(true)
    opacities.push(opacity)
    commute(game)
    t += 0.1
  }
  expect(opacities).toEqual([...opacities].sort((a, b) => b - a))
  expect(opacities[0]).toBeGreaterThan(0.95)
  expect(opacities[2]).toBeCloseTo(0.5)
  expect(opacities.at(-1)).toBeLessThan(0.05)
  expect(doll.root.position.x).toBeLessThan(x)
  expect(game.phase).toBe("closed")
  expect(step(0)).toBe(0)
  expect(doll.root.visible).toBe(false)
  game.phase = "arrival"
  commute(game)
  expect(step(0)).toBe(1)
  expect(doll.root.layers.isEnabled(0)).toBe(true)
  layer.dispose()
})

describe("Ruch dłoni na przerwie", () => {
  it.each(["coffee", "smoke"] as const)(
    "prowadzi rekwizyt do ust i opuszcza go po przerwie w geście %s",
    (kind) => {
      const { game, e } = walkExample()
      const doll = character(people[e.id])
      e.cell = e.target = at(2, 4)
      e.next = null
      e.moving = 0
      e.activity = kind
      const prop = doll.root.getObjectByName(kind === "coffee" ? "mug" : "cigarette")!
      const hand = doll.root.getObjectByName("wrist.L")!
      const head = doll.root.getObjectByName("head")!
      const lip = new Vector3(),
        rim = new Vector3()
      const levels = []
      let frames = 0
      for (let i = 0; i < 372; i++) {
        const t = i / 60,
          m = breakMotion(kind, t, e.id)
        doll.pose(game, e, 0, t, false)
        doll.root.updateMatrixWorld(true)
        expect(prop.visible).toBe(true)
        levels.push(hand.position.y)
        if (m.raise === 1) {
          lip.set(0.009, -0.202, 0.339).applyMatrix4(head.matrixWorld)
          if (kind === "coffee") rim.set(0, 0.193, -0.098).multiplyScalar(1.07)
          else rim.set(0, 0, 0)
          rim.applyMatrix4(prop.matrixWorld)
          expect(rim.distanceTo(lip)).toBeLessThan(0.001)
          frames++
        }
      }
      expect(frames).toBeGreaterThan(48)
      expect(Math.max(...levels) - Math.min(...levels)).toBeGreaterThan(0.23)
      e.activity = "idle"
      doll.pose(game, e, 0, 6.3, false)
      expect(prop.visible).toBe(false)
    },
  )
})
