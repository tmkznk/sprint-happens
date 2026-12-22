import { newGame } from "../engine"
import { enter, finishArrival } from "../engine/motion"
import { canStand, distance, grid, type Grid } from "../engine/grid"
import type { Cell } from "../engine/types"
import { B, eventRules } from "../data/balance"
import type { Level } from "../engine/level"
import { employee, janusz, refreshMarket } from "../engine/staff"

// Projekt pozostaje niezmienny. Zakupy i przeprowadzki w trakcie próby
// dotyczą wyłącznie bieżącego uruchomienia symulacji.
export function levelSession(level: Level, withEmployee = false, outbreak = false) {
  const session = newGame(42, 1)
  const g = session.game
  g.chapter = 2
  g.level = level
  g.furniture = level.furniture
  g.nextFurniture = 1 + Math.max(0, ...level.furniture.map((f) => f.id))
  const desks = g.furniture.filter((f) => f.kind === "desk")
  if (outbreak && canTestBathroom(grid(g))) {
    const map = grid(g)
    const places = trialSpots(map)
    // Nawet bez stanowisk można sprawdzić, czy korytarz pomieści kolejkę.
    // Wolne osoby zaczynają kilka kroków od wejścia do łazienki.
    const crew = [janusz, 1, 10, 3].slice(0, places.length + desks.length)
    g.staff = crew.map((id, i) => {
      const e = employee(id)
      e.desk = desks[i]?.id ?? null
      if (!desks[i]) e.cell = places.shift()!
      return e
    })
    g.payroll = crew
    finishArrival(g)
    g.day = B.events.first
    const id = eventRules.findIndex((r) => r.outbreak)
    g.event = { id, project: null }
    g.eventDays[id] = g.day
  } else if (withEmployee && desks.length) {
    const e = employee(janusz)
    e.desk = desks[0].id
    g.staff.push(e)
    g.payroll.push(e.id)
    enter(g, e, grid(g).entry)
  }
  refreshMarket(g)
  return session
}

function trialSpots(map: Grid) {
  const taken = new Set<Cell>()
  const rank = (c: Cell) => Math.abs(distance(map.bathrooms[0].door, c) - 4)
  const pool = [...map.lanes].filter(
    (c) =>
      map.floor.has(c) &&
      !map.privateArea.has(c) &&
      !map.swings.has(c) &&
      !map.doors.some((d) => d !== map.entry && distance(d, c) <= 1),
  )
  for (const c of pool.sort((a, b) => rank(a) - rank(b))) {
    if (canStand(map, taken, c)) taken.add(c)
    if (taken.size >= 4) break
  }
  // W najmniejszym holu mamy tylko po jednym polu po obu stronach progu.
  // Pierwsza osoba zaczyna wówczas przed wejściem, druga czeka z boku.
  if (taken.size === 1 && pool.length > 1) return [map.bathrooms[0].outside, ...taken]
  return [...taken]
}
export const canTestBathroom = (map: Grid) => map.bathrooms.length > 0 && trialSpots(map).length >= 2
