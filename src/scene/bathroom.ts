import { MathUtils, type Group } from "three"
import { access } from "../engine/bathrooms"
import type { Fixture, Level } from "../engine/level"
import type { Cell, Employee } from "../engine/types"
import { ready } from "../engine/util"
import { bake, bar, box, cylinder, group, oval, ring, shadow } from "./kit"
import type { Mirror } from "./mirror"
import { loft } from "./sculpt"
import { glaze, metal } from "./surfaces"
import { washbasin } from "./washbasin"

const porcelain = glaze(0xffffff)
const chrome = metal(0xb1cdd1)
const dark = metal(0x254751)

function toilet(p: Group) {
  shadow(p, 0, 0, 0.93, 1)
  cylinder(p, 0, 0.043, 0, 0.209, 0.072, porcelain, 0.23, 24).scale.z = 1.38
  cylinder(p, 0, 0.195, -0.04, 0.138, 0.26, porcelain, 0.209, 24).scale.z = 1.38
  box(p, 0, 0.332, -0.273, 0.393, 0.539, 0.283, porcelain, 0.084)
  // Spłuczka, pokrywa i dwudzielny przycisk.
  box(p, 0, 0.636, -0.345, 0.644, 0.642, 0.224, porcelain, 0.047)
  box(p, 0, 0.956, -0.345, 0.661, 0.037, 0.234, glaze(0xa6c2bf), 0.012)
  box(p, 0, 0.984, -0.345, 0.677, 0.045, 0.244, porcelain, 0.018)
  cylinder(p, 0, 1.012, -0.345, 0.061, 0.014, chrome)
  box(p, 0, 1.02, -0.345, 0.007, 0.004, 0.105, dark)
  // Niecka ma białe wnętrze. Wąska deska pozostaje na krawędzi muszli.
  loft(
    p,
    0,
    0,
    0.116,
    [
      [0.19, 0.064],
      [0.205, 0.152, 0.175],
      [0.235, 0.233, 0.245],
      [0.299, 0.287, 0.311],
      [0.392, 0.32, 0.341],
      [0.465, 0.319, 0.34],
      [0.484, 0.315, 0.338],
      [0.49, 0.293, 0.311],
      [0.49, 0.211, 0.235],
      [0.479, 0.2, 0.222],
      [0.421, 0.187, 0.21],
      [0.35, 0.124, 0.15, -0.025],
      [0.306, 0.082, 0.084, -0.057],
      [0.3, 0.037, 0.037, -0.059],
    ],
    porcelain,
    36,
    true,
  )
  const lip = ring(p, 0, 0.503, 0.116, 0.258, 0.066, porcelain)
  lip.scale.set(1, 1.075, 0.655)
  lip.rotation.x = -Math.PI / 2
  const lid = group(p, 0, 0.572, -0.181)
  lid.name = "wc-lid"
  for (const sign of [-1, 1]) {
    const x = sign * 0.135
    box(p, x, 0.522, -0.19, 0.066, 0.098, 0.063, chrome, 0.012)
    bar(p, [x - 0.043, 0.572, -0.181], [x + 0.043, 0.572, -0.181], 0.025, chrome)
    box(lid, x, 0, 0.033, 0.055, 0.047, 0.082, porcelain, 0.012)
  }
  // Pełna pokrywa obraca się wokół tylnej krawędzi, niezależnie od misy.
  loft(
    lid,
    0,
    0,
    0.297,
    [
      [-0.025, 0.127],
      [-0.025, 0.287, 0.318],
      [-0.019, 0.311, 0.337],
      [-0.008, 0.321, 0.346],
      [0.008, 0.321, 0.346],
      [0.021, 0.305, 0.33],
      [0.03, 0.248, 0.268],
      [0.034, 0.078],
    ],
    porcelain,
    40,
    true,
  )
  bake(lid)
  bake(p)
  return lid
}

export function fittings(root: Group, fixtures: readonly Fixture[], level?: Level) {
  const taps: { cell: Cell; water: Group }[] = []
  const lids: { cell: Cell; lid: Group; amount: number; holdUntil: number }[] = []
  const mirrors: Mirror[] = []
  for (const f of fixtures) {
    const model = group(root, f.x, 0, f.y, (-f.rotation * Math.PI) / 180)
    model.name = "wc-" + f.kind
    if (f.kind === "toilet") {
      lids.push({ cell: access(f), lid: toilet(model), amount: 0, holdUntil: -1 })
    } else {
      const { water, mirror } = washbasin(model, f, level)
      mirrors.push(mirror)
      taps.push({ cell: access(f), water })
    }
  }
  let lastTime = -1
  function updateFittings(staff: Employee[], time: number, instant = false) {
    for (const { cell, water } of taps)
      water.visible = staff.some((e) => e.activity === "wash" && ready(e) && e.cell === cell)
    for (const seat of lids) {
      const user = staff.find(
        (e) => (e.activity === "pee" || e.activity === "poop") && e.target === seat.cell,
      )
      const seated = !!user && ready(user)
      const opening = seated || user?.next === seat.cell
      // Ostatni krok wystarcza do uniesienia klapy. Z zamknięciem czekamy,
      // aż pracownik przeniesie ciężar na stopy i odejdzie od deski.
      if (instant || lastTime < 0 || time < lastTime) {
        seat.amount = opening ? 1 : 0
        seat.holdUntil = -1
      } else if (opening) {
        seat.amount = seated ? 1 : Math.min(1, seat.amount + (time - lastTime) / 0.28)
      } else if (time > seat.holdUntil) {
        seat.amount = Math.max(0, seat.amount - (time - Math.max(lastTime, seat.holdUntil)) / 0.46)
      }
      if (opening) seat.holdUntil = time + 0.3
      seat.lid.rotation.x = -1.62 * MathUtils.smoothstep(seat.amount, 0, 1)
    }
    lastTime = time
  }
  return { mirrors, updateFittings }
}

// Napis po obu stronach skrzydła pozostaje czytelny także po obrocie kamery.
export function wcSign(leaf: Group, y: number) {
  for (const sign of [-1, 1]) {
    const plaque = group(leaf, 0, y, sign * 0.042, sign === 1 ? 0 : Math.PI)
    box(plaque, 0, 0, 0, 0.769, 0.434, 0.026, dark, 0.013)
    const strokes = [
      [-0.285, 0.12],
      [-0.221, -0.12],
      [-0.14, 0.027],
      [-0.065, -0.12],
      [0.004, 0.12],
    ]
    const curve = [
      [0.285, 0.092],
      [0.244, 0.12],
      [0.151, 0.12],
      [0.091, 0.055],
      [0.091, -0.055],
      [0.151, -0.12],
      [0.244, -0.12],
      [0.285, -0.092],
    ]
    for (const points of [strokes, curve]) {
      for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1],
          [x1, y1] = points[i]
        bar(plaque, [x0, y0, 0.017], [x1, y1, 0.017], 0.023, porcelain)
      }
      for (const [x, z] of points) oval(plaque, x, z, 0.017, 0.023, 0.023, 0.023, porcelain)
    }
  }
}

export function tiles(p: Group, left: number, width: number, height: number) {
  box(p, left + width / 2, height / 2, 0.163, width, height, 0.12, glaze(0xe4f1df))
  // Pełne rzędy od podłogi do sufitu, z fugami na tej samej wysokości w narożniku.
  const columns = Math.max(1, Math.round(width / 0.49))
  const rows = Math.max(1, Math.round(height / 0.417))
  const dx = width / columns,
    dy = height / rows
  const stripe = Math.floor(rows / 2)
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const c = j === stripe ? 0x318e8e : (i + j) % 2 ? 0xb7e2dc : 0xb1dbd9
      box(p, left + (i + 0.5) * dx, (j + 0.5) * dy, 0.237, dx - 0.018, dy - 0.018, 0.042, glaze(c))
    }
}
