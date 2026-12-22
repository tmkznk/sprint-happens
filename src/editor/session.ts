import { newGame } from "../engine"
import { enter } from "../engine/motion"
import { grid } from "../engine/grid"
import type { Level } from "../engine/level"
import { employee, janusz, refreshMarket } from "../engine/staff"

// Projekt pozostaje niezmienny. Zakupy i przeprowadzki w trakcie próby
// dotyczą wyłącznie bieżącego uruchomienia symulacji.
export function levelSession(level: Level, withEmployee = false) {
  const session = newGame(42, 1)
  const g = session.game
  g.chapter = 2
  g.level = level
  g.furniture = level.furniture
  g.nextFurniture = 1 + Math.max(0, ...level.furniture.map((f) => f.id))
  refreshMarket(g)
  const desk = g.furniture.find((f) => f.kind === "desk")
  if (withEmployee && desk) {
    const e = employee(janusz)
    e.desk = desk.id
    g.staff.push(e)
    g.payroll.push(e.id)
    enter(g, e, grid(g).entry)
  }
  return session
}
