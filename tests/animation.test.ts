import { describe, expect, it } from "vitest"
import { Group } from "three"
import { newGame } from "../src/engine"
import { at } from "../src/engine/grid"
import { B } from "../src/data/balance"
import { TILE } from "../src/engine/util"
import {
  femur,
  shin,
  legPose,
  posture,
  gait,
  walkCycle,
  weightShift,
  stepLength,
  sole,
} from "../src/scene/stride"
import { displayMode } from "../src/scene/display"
import { resolution } from "../src/scene/lights"
import { freeSlot, overlaps } from "../src/scene/pins"

describe("Pozycja i ruch pracownika", () => {
  it("ustawia kostkę na planowanej wysokości podczas siedzenia i chodzenia", () => {
    const examples = [
      [0.524, 0.584],
      [0.553, 0.584],
      [0.418, 0.606],
      [0.029, 0.869],
    ]
    for (let i = 0; i < 80; i++) {
      const phase = i / 80
      const { front, lift } = gait(phase, 1)
      const { height, hipLead, shift } = weightShift(phase, 1)
      examples.push([front - hipLead, Math.hypot(height + 0.003 - sole - 0.004 - lift, 0.006 - shift)])
    }
    for (const [z, h] of examples) {
      const { hip, knee } = legPose(z, h)
      const elevation = femur * Math.cos(hip) + shin * Math.cos(hip + knee)
      const actualZ = -femur * Math.sin(hip) - shin * Math.sin(hip + knee)
      expect(elevation).toBeCloseTo(h, 5)
      expect(actualZ).toBeCloseTo(z, 5)
      expect(knee).toBeGreaterThan(0)
    }
    expect(Number.isFinite(legPose(0, 0).hip)).toBe(true)
  })
  it("przy przejściu przez dwa pola podparta stopa nie ślizga się i nie zatrzymuje tułowia", () => {
    const e = newGame(52, 0).game.staff[0]
    const cycle = walkCycle()
    e.target = at(5, 2)
    for (let tick = 0; tick < TILE * 2; tick++) {
      const n = Math.floor(tick / TILE)
      const k = (tick + 1) % TILE
      e.moving = k
      e.cell = at(2 + n + (k ? 0 : 1), 2)
      e.next = k ? at(3 + n, 2) : null
      for (const f of [0, 0.5, 0.99]) {
        const step = cycle.advance(e, f, 1 + ((tick + f) * B.stepMs) / 1000)!
        expect(step.x).toBeCloseTo(2 + (tick + f) / TILE, 6)
        const contact = [gait(step.phase, -1), gait(step.phase, 1)].filter((foot) => foot.planted)
        expect(contact.length).toBeGreaterThan(0)
        for (const foot of contact) {
          const pivot = foot.toe < 0 ? -0.134 : 0.259
          const x = step.x + foot.front - pivot * (1 - Math.cos(foot.toe)) - sole * Math.sin(foot.toe)
          // Od pięty po palce ruch wokół kontaktu nie przesuwa śladu podeszwy.
          const index = (x - 2) / stepLength
          expect(index).toBeCloseTo(Math.round(index), 6)
        }
      }
    }
    expect(cycle.advance(e, 0, 9)).toBe(null)
  })
  it("obraca po krótszym łuku podczas siadania i odtwarza docelową pozycję po wczytaniu", () => {
    const root = new Group()
    const p = posture(root)
    expect(p.blend(1, 3, Math.PI - 0.09, 2, false)).toBe(0)
    const start = p.blend(1, 2, -Math.PI + 0.09, 2.045, true)
    const middle = p.blend(1, 2, -Math.PI + 0.09, 2.18, true)
    expect(start).toBeGreaterThan(0)
    expect(middle).toBeGreaterThan(start)
    expect(root.position.z).toBeGreaterThan(2)
    expect(root.position.z).toBeLessThan(3)
    expect(Math.abs(root.rotation.y)).toBeGreaterThan(3)
    expect(p.blend(1, 2, -Math.PI + 0.09, 2.41, true)).toBe(1)
    expect(p.blend(1, 3, 0.4, 2.445, false)).toBeGreaterThan(0.8)
    p.clear()
    expect(p.blend(8, 3, 0, 0, true)).toBe(1)
    expect(root.position.x).toEqual(8)
  })
})
describe("Wyświetlanie biura", () => {
  it("rozróżnia ekrany projektanta, testera, PM i osoby naprawiającej błąd", () => {
    expect(displayMode("qa", "test")).toBe("test")
    expect(displayMode("pm", "coordinate")).toBe("coordinate")
    expect(displayMode("design", "design")).toBe("design")
    expect(displayMode("mobile", "repair")).toBe("repair")
    expect(displayMode("be", "code")).toBe("code")
  })
  it("zostawia szczegóły na telefonie i ogranicza rozmiar bufora na dużych ekranach", () => {
    expect(resolution(390, 844, 3, true)).toBe(2)
    expect(resolution(1600, 900, 1, false)).toBe(1)
    for (const [w, h] of [
      [2560, 1440],
      [3840, 2160],
      [6898, 430],
      [1456, 2176],
    ]) {
      const d = resolution(w, h, 3, false)
      expect(w * h * d * d).toBeLessThanOrEqual(4194304.001)
      expect(Math.max(w, h) * d).toBeLessThanOrEqual(4096)
    }
  })
  it("przy narożniku zachowuje odstęp pomiędzy licznikiem spotkania, tablicą i kamerą", () => {
    const occupied = [
      { x: 292, y: 28, w: 39, h: 39 },
      { x: 292, y: 152, w: 39, h: 116 },
    ]
    const meeting = freeSlot({ x: 294, y: 33, w: 105, h: 36 }, occupied, 320, 220)
    expect(occupied.some((o) => overlaps(o, meeting))).toBe(false)
    occupied.push(meeting)
    const board = freeSlot({ x: 275, y: -15, w: 67, h: 33 }, occupied, 320, 220)
    expect(occupied.some((o) => overlaps(o, board))).toBe(false)
    expect(board.y - board.h / 2).toBeGreaterThan(0)
    expect(board.x + board.w / 2).toBeLessThan(320)
  })
})
