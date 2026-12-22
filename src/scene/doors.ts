import { Group, MathUtils } from "three"
import { B, offices } from "../data/balance"
import { at, distance, doorSwing, xOf, yOf } from "../engine/grid"
import type { Cell, Chapter, Employee } from "../engine/types"

export const doorWidth = 1.5
export const doorThickness = 0.118

export function createDoors(chapter: Chapter) {
  const { doors, rooms } = offices[chapter]
  return doors.map(([x, z], i) => {
    const cell = at(x, z)
    const entry = i === 0
    const [left, top, width, depth] = rooms[i]
    const { side, front, leaf } = doorSwing(cell, i, !entry && i === doors.length - 1)
    const panel = new Group()
    const face = entry ? 1 : -side
    // Oś leży na narożniku skrzydła. W ściance działowej jego środek
    // po zamknięciu wypada dokładnie na osi stałych tafli, z obu stron.
    const hingeDepth = entry ? 0.016 : (-face * doorThickness) / 2
    panel.position.set((side * doorWidth) / 2, 0.025, hingeDepth)
    const angle = (entry ? -1 : 1) * (Math.PI / 2)
    const inside = (c: Cell) =>
      entry ? xOf(c) > 0 : xOf(c) >= left && xOf(c) < left + width && yOf(c) >= top && yOf(c) < top + depth
    const inSwing = (c: Cell | null) => c === front || c === leaf
    return { cell, entry, panel, angle, face, inside, inSwing, amount: 0, lastTime: -1, holdUntil: -1 }
  })
}
export type Door = ReturnType<typeof createDoors>[number]

/** Czas symulacji zapewnia ten sam kąt przy 1×, 4× i po zatrzymaniu gry. */
export function updateDoors(doors: Door[], staff: Employee[], time: number, instant = false) {
  for (const door of doors) {
    const { cell, panel, lastTime, inside, inSwing } = door
    const crossing = staff.some((e) => e.cell === cell || e.next === cell)
    // Otwieramy przed krokiem w zasięg skrzydła. Przejście wzdłuż korytarza
    // nie uruchamia drzwi, a osoba tuż za progiem wstrzymuje ich powrót.
    const approaching = staff.some(
      (e) =>
        e.next !== null &&
        e.target !== null &&
        distance(e.next, cell) <= 2 &&
        (e.target === cell || inside(e.next) !== inside(e.target)),
    )
    const keepOpen =
      door.amount > 0 && time >= lastTime && staff.some((e) => inSwing(e.cell) || inSwing(e.next))
    if (time < lastTime || instant) door.holdUntil = -1
    if (crossing || approaching || keepOpen) door.holdUntil = time + B.tile * 0.75
    const open = time < door.holdUntil
    // Rezerwacja progu ma pierwszeństwo, także po wczytaniu gry i pominięciu klatek.
    if (crossing || instant || lastTime < 0 || time < lastTime) door.amount = open ? 1 : 0
    else {
      const dt = time - (open ? lastTime : Math.max(lastTime, door.holdUntil))
      // W gabinecie pracownik rusza prosto z fotela w zasięg końca skrzydła.
      const openingTime = door.entry ? 0.32 : 0.28
      door.amount = MathUtils.clamp(door.amount + dt / (open ? openingTime : -0.48), 0, 1)
    }
    door.lastTime = time
    panel.rotation.y = door.angle * MathUtils.smoothstep(door.amount, 0, 1)
  }
}
