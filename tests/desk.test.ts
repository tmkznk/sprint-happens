import { describe, expect, it, vi } from "vitest"
import { Box3, Group, Vector3, Texture } from "three"
import { workstation } from "../src/scene/desk"
import { alignModel } from "../src/scene/props"
import { poseAt } from "../src/scene/character"
import { keys } from "../src/scene/keycaps"
import { station } from "../src/scene/seat"
import { newGame } from "../src/engine"
import { seats } from "../src/engine/grid"
import type { Furniture } from "../src/engine/types"

// W Node pomijamy tylko malowanie napisów i miękkich cieni na płótnie.
// Pomiar obejmuje rzeczywiste wierzchołki blatu oraz podzespoły przed scaleniem siatek.
vi.mock("../src/scene/kit", async (original) => ({
  ...(await original<typeof import("../src/scene/kit")>()),
  texture: () => new Texture(),
  shadow: () => undefined,
}))

describe("Geometria stanowiska", () => {
  it("mieści wszystkie przyciski klawiatury w pięciu równych rzędach", () => {
    const rows = new Set(keys.map((k) => k.z))
    expect(rows.size).toBe(5)
    expect(
      keys
        .filter((k) => /^[A-Z]$/.test(k.legend))
        .map((k) => k.legend)
        .join(""),
    ).toBe("QWERTYUIOPASDFGHJKLZXCVBNM")
    for (const z of rows) {
      const row = keys.filter((k) => k.z === z)
      const left = row[0].x - row[0].width / 2
      const end = row[row.length - 1]
      expect(left).toBeGreaterThan(-station.boardWidth / 2)
      expect(Math.abs(z) + 0.051 / 2).toBeLessThan(station.boardDepth / 2)
      expect(end.x + end.width / 2).toBeCloseTo(-left, 6)
      for (let i = 1; i < row.length; i++)
        expect(row[i].x - row[i - 1].x).toBeGreaterThan((row[i].width + row[i - 1].width) / 2)
    }
  })
  it.each([0, 90, 180, 270] as const)("prostokątny blat i wspólna oś przy obrocie %i°", (rotation) => {
    const f: Furniture = { kind: "desk", id: 1, x: 4, y: 5, rotation }
    const root = new Group()
    alignModel(root, f)
    const { top, screen, keys, seat } = workstation(root, f)
    root.updateMatrixWorld()
    const bounds = new Box3().setFromObject(top, true)
    const size = bounds.getSize(new Vector3())
    expect(size.x).toBeCloseTo(rotation % 180 ? station.depth : station.width, 5)
    expect(size.z).toBeCloseTo(rotation % 180 ? station.width : station.depth, 5)
    // Każdy z czterech narożników ma jedynie małą fazę stolarską.
    const vertices = top.geometry.attributes.position
    for (const x of [bounds.min.x, bounds.max.x])
      for (const z of [bounds.min.z, bounds.max.z]) {
        let nearest = Infinity
        for (let i = 0; i < vertices.count; i++) {
          const v = new Vector3().fromBufferAttribute(vertices, i).applyMatrix4(top.matrixWorld)
          nearest = Math.min(nearest, Math.hypot(v.x - x, v.z - z))
        }
        expect(nearest).toBeLessThan(0.015)
      }
    const keyBox = new Box3().setFromObject(keys, true)
    expect(keyBox.min.x).toBeGreaterThan(bounds.min.x)
    expect(keyBox.max.x).toBeLessThan(bounds.max.x)
    expect(keyBox.min.z).toBeGreaterThan(bounds.min.z)
    expect(keyBox.max.z).toBeLessThan(bounds.max.z)
    expect(keyBox.min.y).toBeCloseTo(bounds.max.y, 4)
    const game = newGame(42, 0).game
    game.furniture = [f]
    const cell = seats(f)[0]
    const worker = { ...game.staff[0], cell, target: cell }
    const actor = poseAt(game, worker, 0)
    const pos = seat.getWorldPosition(new Vector3())
    expect(actor.x).toBeCloseTo(pos.x, 6)
    expect(actor.z).toBeCloseTo(pos.z, 6)
    const forward = new Vector3(Math.sin(actor.rot), 0, Math.cos(actor.rot))
    for (const part of [top, keys, screen, seat]) {
      expect(part.getWorldDirection(new Vector3()).dot(forward)).toBeCloseTo(-1, 6)
      if (part !== seat) {
        const towards = part.getWorldPosition(new Vector3()).sub(pos).setY(0).normalize()
        expect(forward.dot(towards)).toBeCloseTo(1, 6)
      }
    }
  })
})
