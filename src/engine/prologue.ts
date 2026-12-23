import { B } from "../data/balance"
import { finishArrival } from "./motion"
import { complete } from "./projects"
import { employee, freeDesks, janusz, pawel } from "./staff"
import type { Command, Game, Refusal, Session } from "./types"

const t = B.prologue
export function garage(g: Game) {
  g.tutorial = 1
  const boss = employee(janusz)
  boss.desk = freeDesks(g)[0].id
  g.staff = [boss]
  g.payroll = [boss.id]
  g.market = [pawel]
  g.board = [B.board.garageFirst]
  finishArrival(g)
}
export function prologueInterrupted(g: Game) {
  return g.chapter === 0 && g.departed.some(({ id }) => id === janusz || id === pawel)
}
export function locked(g: Game, cmd: Command): Refusal | undefined {
  const step = g.tutorial
  if (cmd.type === "deliver" && prologueInterrupted(g)) return "prologueTeamLost"
  if (
    cmd.type === "fire" ||
    cmd.type === "sell" ||
    (cmd.type === "hire" && step < t.recruit) ||
    // Obie specjalizacje mogły zakończyć pracę kolejno. Pozostaw projekt
    // otwarty do chwili, gdy obie osoby dostaną przydział w kroku 7.
    (cmd.type === "deliver" && step === t.team && g.projects.some((p) => p.id === cmd.id && complete(p))) ||
    (cmd.type === "speed" && cmd.speed !== 0 && step < t.play) ||
    (cmd.type === "assign" && step < t.assign) ||
    (cmd.type === "place" &&
      (step < t.shop || (cmd.placement.move === undefined && cmd.placement.kind !== "desk")))
  )
    return "prologueLocked"
}

export function progressTutorial(s: Session) {
  const g = s.game
  if (g.result) return
  const active = g.projects[0],
    hasJob = (id: number) => !!active && g.staff.some((a) => a.id === id && a.project === active.id)
  switch (g.tutorial) {
    case 1:
      if (active?.template === B.board.garageFirst) g.tutorial++
      break
    case t.assign:
      if (hasJob(janusz)) g.tutorial++
      break
    case t.play:
      if (g.delivered === 1) g.tutorial++
      break
    case t.shop:
      if (g.furniture.filter((f) => f.kind === "desk").length >= 2 && freeDesks(g).length) g.tutorial++
      break
    case t.recruit:
      if (g.staff.some((e) => e.id === pawel)) {
        g.tutorial++
        g.board = [B.board.garageSecond]
      }
      break
    case t.next:
      if (active?.template === B.board.garageSecond) g.tutorial++
      break
    case t.team:
      if (hasJob(janusz) && hasJob(pawel)) g.tutorial++
      break
    case t.last:
      // Paweł jest jedynym backendowcem. Bez jego 60 pp oddanie nie jest możliwe.
      if (g.delivered === 2) {
        g.tutorial++
        g.result = "tutorial"
        s.speed = 0
      }
      break
  }
}
