import type { Activity, Cell, Employee, Game } from "./types"
import { B, offices } from "../data/balance"
import { inBathroom } from "./bathrooms"
import {
  at,
  blockedTarget,
  canStand,
  direction,
  distance,
  facingAt,
  flood,
  grid,
  occupied,
  seats,
  type Grid,
} from "./grid"
import { E, ready, ticks, TILE } from "./util"

export function aim(e: Employee, activity: Activity, target: Cell | null, item: number | null = null) {
  e.target = target
  e.activity = activity
  e.item = item
  e.wait = 0
  e.yieldTicks = 0
  e.pathError = null
  e.elapsed = 0
  e.queue = null
  e.orderedRest = false
}
export function home(g: Game, e: Employee) {
  const desk = g.furniture.find((f) => f.id === e.desk)
  if (desk) {
    aim(e, "desk", seats(desk)[0], desk.id)
    if (ready(e)) e.facing = facingAt(desk, e.cell!)
  } else {
    // Po zakończonej przerwie, nawet bez biurka, trzeba zwolnić miejsce.
    const from = e.next ?? e.cell,
      map = grid(g)
    const mustMove =
      from !== null && (!map.floor.has(from) || map.seats.has(from) || map.privateArea.has(from))
    aim(e, "idle", mustMove ? nearestStop(g, e, from) : from)
  }
}
function nearestStop(g: Game, e: Employee, from?: Cell) {
  const map = grid(g),
    busy = occupied(g.staff)
  const reserved = new Set(g.staff.filter((a) => a !== e).map((a) => a.target))
  const origin = from ?? map.entry
  const allowed = [...flood(map, origin)].filter(
    (c) =>
      map.floor.has(c) &&
      !map.privateArea.has(c) &&
      map.lanes.has(c) &&
      !reserved.has(c) &&
      (!busy.has(c) || busy.get(c) === e),
  )
  if (from !== undefined && map.privateArea.has(from)) {
    const empty = new Set<Cell>()
    const spot = allowed.find(
      (c) =>
        !map.swings.has(c) &&
        !map.doors.some((d) => distance(d, c) <= 1) &&
        canStand(map, empty, c) &&
        canStand(map, reserved, c),
    )
    if (spot !== undefined) return spot
  }
  // Osoby bez biurka zostawiają przejście dla kolejnych wchodzących.
  return (
    allowed.find((c) => distance(map.entry, c) > 2 && !map.doors.some((d) => distance(d, c) <= 1)) ??
    allowed[0] ??
    origin
  )
}
export function enter(g: Game, e: Employee, cell: Cell) {
  e.cell = cell
  e.next = null
  e.moving = 0
  // Pierwszy pracownik rezerwuje próg już z zewnątrz. Dzięki temu
  // nie potrzebujemy dodatkowego pola na mapie, nawet w garażu.
  if (cell === grid(g).entry && (g.phase === "work" || g.travel === 1)) e.opening = ticks(B.openDoor) + TILE
  else delete e.opening
  e.facing = 270
  if (e.desk !== null) home(g, e)
  else aim(e, "idle", nearestStop(g, e))
}
export function spawnCell(g: Game) {
  const map = grid(g),
    busy = occupied(g.staff)
  return [...map.reachable].find(
    (c) =>
      distance(c, map.entry) <= B.entryRadius &&
      !busy.has(c) &&
      map.lanes.has(c) &&
      !map.privateArea.has(c) &&
      (map.floor.has(c) || c === map.entry || map.outdoor.has(c)),
  )
}

/** Dawniej przez pusty fotel można było wejść do odciętej wnęki.
 * Przy odczycie takiej partii przenosimy tylko uwięzione osoby na
 * najbliższe wolne przejście. Pozostałe kroki trwają bez zmian. */
export function restoreAccess(g: Game) {
  const map = grid(g)
  for (const e of g.staff) {
    if (e.cell === null) continue
    const isolated = !map.reachable.has(e.cell)
    if (isolated) {
      const taken = occupied(g.staff)
      const from = e.cell
      const free = [...map.lanes].filter((c) => map.floor.has(c) && !map.privateArea.has(c) && !taken.has(c))
      const closest = free.sort((a, b) => distance(a, from) - distance(b, from))[0]
      if (closest === undefined) return false
      e.cell = closest
    }
    // Dawny krok między stykającymi się fotelami wyznaczamy ponownie
    // przez przejście. Zachowujemy pole docelowe i przydział stanowiska.
    if (
      isolated ||
      (e.next !== null && (!map.reachable.has(e.next) || !map.neighbors.get(e.cell)?.includes(e.next)))
    ) {
      e.next = null
      e.moving = 0
      delete e.opening
    }
    if (blockedTarget(map, e)) home(g, e)
  }
  return true
}

const distances = new WeakMap<Grid, Map<Cell, Map<Cell, number>>>()
function field(map: Grid, to: Cell) {
  let fields = distances.get(map)
  if (!fields) {
    fields = new Map()
    distances.set(map, fields)
  }
  let result = fields.get(to)
  if (result) return result
  result = new Map<Cell, number>([[to, 0]])
  for (const [cell, d] of result) {
    if (cell !== to && map.chairs.has(cell)) continue
    for (const n of map.neighbors.get(cell) ?? []) {
      if (!result.has(n)) result.set(n, d + 1)
    }
  }
  fields.set(to, result)
  return result
}
function route(
  map: Grid,
  from: Cell,
  to: Cell,
  blocked: (c: Cell) => boolean,
  avoidDoors = true,
): Cell | undefined {
  let detour = false
  if (blocked(to)) return
  // Nie skracaj trasy przez wnękę, którą ktoś może zamknąć siadając
  // w fotelu. Na jawne polecenie gracza nadal można do niej wejść.
  const protectedRoute =
    (map.lanes.has(from) || map.seats.has(from)) && (map.lanes.has(to) || map.seats.has(to))
  const seen = new Set([from])
  const first = new Map<Cell, Cell>()
  for (const c of seen) {
    for (const n of map.neighbors.get(c) ?? []) {
      if (seen.has(n) || blocked(n)) continue
      if (n !== to && map.chairs.has(n)) continue
      if (protectedRoute && !map.lanes.has(n) && !map.seats.has(n)) continue
      // Omijamy otwarte skrzydła, jeśli przejście pozwala na obejście.
      // W ciasnym układzie zachowujemy dojście do każdego stanowiska.
      if (avoidDoors && n !== to && map.swings.has(n)) {
        detour = true
        continue
      }
      const step = first.get(c) ?? n
      if (n === to) return step
      first.set(n, step)
      seen.add(n)
    }
  }
  if (detour) return route(map, from, to, blocked, false)
}

function stationary(e: Employee) {
  return (
    ready(e) &&
    (inBathroom(e) || ["desk", "coffee", "couch", "smoke", "meeting", "exit"].includes(e.activity))
  )
}
function priority(a: Employee, b: Employee) {
  return b.wait - a.wait || a.id - b.id
}

function begin(e: Employee, to: Cell, busy: Map<Cell, Employee>) {
  e.facing = direction(e.cell!, to)
  e.next = to
  e.moving = 1
  e.pathError = null
  busy.set(to, e)
}

/** Przy zatłoczonym przejściu wolne pole może być dopiero za kilkoma osobami.
 * Szukamy najkrótszego łańcucha ustępujących i ruszamy tylko ostatnią z nich.
 * Gdy ktoś wychodzi z wnęki zakończonej fotelem, czasem cofnąć się musi
 * ten, kto prosił o przejście. Zbiór odwiedzonych zapobiega zapętleniu.
 * Kolejny krok może nastąpić dopiero po zwolnieniu obu rezerwacji ruchu. */
function makeRoom(
  g: Game,
  map: Grid,
  busy: Map<Cell, Employee>,
  finished: Set<number>,
  walker: Employee,
  first: Employee,
  dist: Map<Cell, number>,
) {
  const canYield = (a: Employee) =>
    a.cell !== null &&
    a.next === null &&
    !a.opening &&
    !finished.has(a.id) &&
    !stationary(a) &&
    (ready(a) || a.yieldTicks > 0 || priority(walker, a) <= 0)
  if (!canYield(first)) return
  const trail = new Map<Employee, Employee | null>([[first, null]])
  for (const [a, behind] of trail) {
    const from = a.cell!
    const free: Cell[] = []
    for (const c of map.neighbors.get(from)!) {
      if (map.chairs.has(c) || (map.privateArea.has(c) && !map.privateArea.has(from))) continue
      const other = busy.get(c)
      if (!other) {
        if (map.lanes.has(c) || map.seats.has(c)) free.push(c)
      } else if (walker.wait >= TILE && !trail.has(other) && canYield(other)) trail.set(other, a)
    }
    if (!free.length) continue
    const avoid = (c: Cell) =>
      Number(map.swings.has(c)) * 16 +
      Number(dist.get(c)! < dist.get(from)!) * 8 +
      Number(map.doors.includes(c)) * 4 +
      Number(map.seats.has(c)) * 2 +
      Number(g.staff.some((person) => person.target === c))
    free.sort((l, r) => avoid(l) - avoid(r))
    begin(a, free[0], busy)
    a.yieldTicks = TILE * 3
    if (a.activity === "idle") a.target = free[0]
    for (let b = behind; b; b = trail.get(b) ?? null) b.yieldTicks = TILE
    return
  }
}

/** Zajęte są oba końce każdego ruchu. Dopiero po czwartej dziesiątej sekundy
 * zwalniamy źródło. Dodatkowe ustąpienie także rezerwuje dwa końce. */
export function motion(g: Game) {
  if (!g.staff.length) return
  const map = grid(g)
  const finished = new Set<number>()
  // Pracownik wchodzący bezpośrednio za innym zastaje otwarte drzwi.
  const passing = new Set<Cell>()
  for (const e of g.staff) {
    if (e.cell !== null && map.doors.includes(e.cell)) passing.add(e.cell)
    if (e.next !== null && map.doors.includes(e.next)) passing.add(e.next)
    if (e.opening) {
      if (--e.opening === 0) delete e.opening
      continue
    }
    if (e.yieldTicks > 0) e.yieldTicks--
    if (e.next !== null && ++e.moving >= TILE) {
      e.cell = e.next
      e.next = null
      e.moving = 0
      finished.add(e.id)
    }
    if (e.item !== null && ready(e)) {
      const f = g.furniture.find((item) => item.id === e.item)
      if (f) e.facing = facingAt(f, e.cell!)
    }
    if (g.phase === "exit" && e.cell === map.entry && e.next === null) {
      // Próg pozostaje zajęty do końca ostatniego kroku. Dotyczy też
      // ostatniej osoby, po której zegar zatrzymuje się na rozliczeniu.
      if (++e.elapsed <= ticks(B.exitFade)) continue
      e.cell = null
      aim(e, "idle", null)
    }
  }
  const busy = occupied(g.staff)
  if (g.phase === "arrival" && !busy.has(map.entry)) {
    const entrant = g.staff.find((a) => a.cell === null)
    if (entrant) {
      enter(g, entrant, map.entry)
      busy.set(map.entry, entrant)
    }
  }
  const walkers = g.staff
    .filter(
      (e) =>
        e.cell !== null &&
        e.target !== null &&
        e.next === null &&
        !e.opening &&
        e.cell !== e.target &&
        !e.yieldTicks &&
        !finished.has(e.id),
    )
    .sort(priority)
  for (const e of walkers) {
    if (e.next !== null || e.yieldTicks) continue
    const here = e.cell!,
      goal = e.target!,
      dist = field(map, goal)
    const length = dist.get(here)
    if (!length) {
      e.pathError = "noPath"
      continue
    }
    // Sprawdzamy całą trasę. Lokalny wybór według odległości od celu powodował
    // zawracanie po pierwszym kroku objazdu zajętego krzesła.
    const next = route(map, here, goal, (n) => busy.has(n))
    if (next !== undefined) {
      begin(e, next, busy)
      e.wait = 0
      continue
    }
    // Obchodzimy zajęte stanowiska. Przy spotkaniu w drzwiach stojący krócej
    // ustępuje na boczne pole, a w ciasnym przejściu cofa się do poszerzenia.
    const preferred = route(map, here, goal, (n) => {
      const a = busy.get(n)
      return !!a && stationary(a)
    })
    if (preferred !== undefined && !busy.has(preferred)) {
      // Przejście wciąż nie jest drożne. Zatrzymanie czasu oczekiwania
      // chroni przed odbijaniem się dwóch kolejek od tego samego pola.
      begin(e, preferred, busy)
      continue
    }
    const other = preferred === undefined ? undefined : busy.get(preferred)
    if (other) makeRoom(g, map, busy, finished, e, other, dist)
    e.wait++
    if (e.wait >= ticks(B.jamWarning)) e.pathError = preferred === undefined ? "noPath" : "blocked"
  }
  // Również przy ustępowaniu rezerwujemy próg przed sięgnięciem
  // do klamki. Krok zacznie się dopiero po odsunięciu skrzydła.
  if (walkers.length)
    for (const cell of map.doors) {
      const e = busy.get(cell)
      if (e?.next === cell && !passing.has(cell)) e.opening = ticks(B.openDoor)
    }
}

export function startExit(g: Game) {
  g.phase = "exit"
  g.travel = 0
  for (const e of g.staff) {
    if (e.next === null) delete e.opening
    aim(e, "exit", grid(g).entry)
    e.crunch = false
    e.smokeDue = false
    e.daily = false
  }
  if (!g.staff.length) g.phase = "closed"
}

export function resetMorning(g: Game) {
  g.tick = 0
  g.travel = 0
  g.phase = g.staff.length ? "arrival" : "work"
  g.payroll = g.staff.map((e) => e.id)
  g.broken = false
  delete g.outbreak
  g.blockedUntil = 0
  for (const e of g.staff) {
    e.cell = e.next = null
    delete e.opening
    e.moving = e.nextSmoke = 0
    delete e.nextBathroom
    e.crunch = e.smokeDue = e.daily = false
    e.energy = B.cap * E
    aim(e, "idle", null)
  }
}

/** Limit fazy ma skończony koszt także w ciasnym biurze. Biurka rozdajemy przed innymi polami. */
export function finishArrival(g: Game, movingIn = false) {
  const map = grid(g)
  const reserved = new Set<Cell>()
  const pool = [...map.lanes].filter((c) => map.floor.has(c) && !map.privateArea.has(c))
  if (movingIn && g.chapter !== 0) {
    // Po przeprowadzce rozstaw ludzi luźno przy wejściu. Środek biura
    // pozostaje wolny na przeniesione biurka i ich miejsca korzystania.
    const arrival = offices[g.chapter].welcome.map(([x, y]) => at(x, y))
    pool.unshift(...arrival.filter((c) => pool.includes(c)))
  }
  for (const e of g.staff) {
    e.next = null
    delete e.opening
    e.moving = 0
    const desk = g.furniture.find((f) => f.id === e.desk)
    const cell = desk
      ? seats(desk)[0]
      : e.cell !== null && !reserved.has(e.cell) && pool.includes(e.cell)
        ? e.cell
        : (pool.find((c) => !reserved.has(c)) ??
          [...map.reachable].find((c) => !reserved.has(c) && !map.seats.has(c) && !map.privateArea.has(c)))
    if (cell !== undefined) {
      e.cell = cell
      if (movingIn) e.facing = 270
      reserved.add(cell)
    }
    home(g, e)
  }
  g.phase = "work"
  g.travel = 0
}

export function commute(g: Game) {
  g.travel++
  motion(g)
  const forced = g.travel >= ticks(B.travelLimit)
  if (g.phase === "arrival") {
    if (forced) finishArrival(g)
    else if (g.staff.every((e) => !e.opening && ready(e))) {
      g.phase = "work"
      g.travel = 0
    }
  } else if (forced || g.staff.every((a) => a.cell === null)) {
    for (const a of g.staff) {
      a.cell = a.next = null
      delete a.opening
      a.moving = 0
      aim(a, "idle", null)
    }
    g.phase = "closed"
    g.travel = 0
  }
}
