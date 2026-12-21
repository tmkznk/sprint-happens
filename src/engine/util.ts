import { B } from "../data/balance"
import { people } from "../data/copy"
import type { Game, Employee, Role, Tech } from "./types"
import { techRoles } from "./types"

export const ticks = (seconds: number) => Math.round((seconds * 1000) / B.stepMs)
export const DAY = ticks(B.day),
  TILE = ticks(B.tile)
export const PP = B.work.unit,
  E = B.energy.unit,
  M = B.mood.unit
export const CHUNK = B.work.chunk * PP,
  TEST = B.work.test * PP,
  FIX = B.work.repair * PP
export const clamp = (n: number, max = B.cap as number) => Math.min(max, Math.max(0, n))
export const isTech = (role: Role): role is Tech => (techRoles as readonly string[]).includes(role)
export const levelOf = (e: Employee) => B.levels[people[e.id].level]
export const ready = (e: Employee) => e.cell !== null && e.cell === e.target && e.next === null
export const warning = (e: Employee) => e.mood < B.mood.threshold * M
export const dailySalary = (id: number) => B.levels[people[id].level].salary
export const moodAll = (g: Game, amount: number) => {
  for (const e of g.staff) {
    e.mood = clamp(e.mood + amount * M, B.cap * M)
    if (!warning(e)) e.lowTicks = 0
  }
}

// Mulberry32. Jedynym zmiennym stanem losowań jest g.seed.
export function draw(g: Game, limit: number) {
  let a = (g.seed = (g.seed + 0x6d2b79f5) >>> 0)
  a = Math.imul(a ^ (a >>> 15), a | 1)
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61)
  return Math.floor((((a ^ (a >>> 14)) >>> 0) / 4294967296) * limit)
}
export const pick = <T>(g: Game, list: readonly T[]) => list[draw(g, list.length)]

// Operacje silnika zmieniają wyłącznie swój prywatny szkic. W partii kroków kopiujemy
// zmienne kolekcje raz. Niezmienne wpisy dziennika, rynku i wyposażenia współdzielimy.
export function draft(g: Game): Game {
  return {
    ...g,
    staff: g.staff.map((e) => ({ ...e })),
    projects: g.projects.map((p) => ({
      ...p,
      tech: {
        fe: { ...p.tech.fe },
        be: { ...p.tech.be },
        mobile: { ...p.tech.mobile },
        ops: { ...p.tech.ops },
      },
      pieces: p.pieces.map((f) => ({ ...f })),
    })),
    sprint: g.sprint && { ...g.sprint },
    meeting: g.meeting && {
      ...g.meeting,
      places: [...g.meeting.places],
      invited: [...g.meeting.invited],
      excluded: [...g.meeting.excluded],
    },
  }
}

export function formattedTime(g: Game) {
  const total = B.fromHour * 60 + Math.floor((g.tick * (B.toHour - B.fromHour) * 60) / DAY)
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0")
}
