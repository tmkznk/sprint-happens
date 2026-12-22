import { access, sinkWall } from "../engine/bathrooms"
import { cellAt, xOf, yOf } from "../engine/grid"
import type { Fixture, FixtureKind, Level, Point } from "../engine/level"
import type { Cell, Rotation } from "../engine/types"
import type { Edit, Tool } from "./model"

export const isFixture = (tool: Tool): tool is FixtureKind => tool === "toilet" || tool === "sink"
export const fixtureAt = (l: Level, p: Point) => l.fixtures?.find((f) => cellAt(f) === cellAt(p))
const tile = (l: Level, c: Cell) => l.tiles[yOf(c)]?.[xOf(c)]
const rotations: Rotation[] = [0, 90, 180, 270]

export function fixtureFits(l: Level, f: Fixture) {
  const c = cellAt(f)
  if (typeof tile(l, c) !== "string" || typeof tile(l, access(f)) !== "string") return false
  return f.kind === "toilet" || !!sinkWall(l, f)
}

export function editFixture(
  l: Level,
  kind: FixtureKind,
  to: Point,
  rotation: Rotation,
  original?: Fixture,
): Edit {
  const fixtures = (l.fixtures ?? []).filter((f) => f !== original)
  const point = { x: to.x, y: to.y }
  const options = rotations.map((r) => ({ ...point, kind, rotation: ((rotation + r) % 360) as Rotation }))
  const f = options.find(
    (opt) =>
      fixtureFits(l, opt) && !fixtures.some((other) => [cellAt(other), access(other)].includes(access(opt))),
  )
  if (!f)
    return {
      level: l,
      cells: [cellAt(to)],
      error:
        kind === "sink"
          ? "Umywalka z lustrem wymaga wolnej ściany i pola na dojście."
          : "Wybierz pole podłogi z wolnym miejscem przed toaletą.",
    }
  if (original && cellAt(original) === cellAt(to) && f.rotation === original.rotation)
    return {
      level: l,
      cells: [cellAt(to)],
      error:
        kind === "sink"
          ? "Obrót wymaga drugiej wolnej ściany w narożniku."
          : "Po obrocie przed toaletą musi zostać miejsce na dojście.",
    }
  return { level: { ...l, fixtures: [...fixtures, f] }, focus: point, cells: [cellAt(f), access(f)] }
}
