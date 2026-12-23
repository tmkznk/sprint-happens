import { B, terms } from "../data/balance"
import { people, tips, stepsFor, finaleFor } from "../data/copy"
import { jobs } from "../data/labels"
import type { Employee, Game, Project, Visit } from "../engine/types"
import { completed, technical } from "../engine/projects"
import { personFor, player } from "../engine/profile"
import { jobFor } from "../engine/work"
import { E, M, PP, ready, ticks } from "../engine/util"
import { awaitingBathroom } from "../engine/bathrooms"

const fmt = new Intl.NumberFormat("pl-PL", { useGrouping: "always", maximumFractionDigits: 0 })
export const number = (n: number) => fmt.format(n)
export const money = (n: number) => number(n) + " zł"
export const sign = (n: number) => (n > 0 ? "+" + number(n) : number(n))
export const percent = (a: number, b: number) => (b ? Math.min(100, Math.floor((a * 100) / b)) : 0)
export const progress = (p: Project) => percent(completed(p), technical(p))
export const spec = (p: Project) => terms[p.template]
export const points = (n: number) => number(Math.floor(n / PP))
export const energy = (e: Employee) => Math.ceil(e.energy / E)
export const happy = (e: Employee) => Math.floor(e.mood / M)
export const firstName = (g: Game, id: number) => personFor(g, id).name.split(" ")[0]
export const remaining = (e: Employee) => Math.ceil((ticks(B.mood.quit) - e.lowTicks) / ticks(1))
export const bathroomSeconds = (activity: Visit | "wash", elapsed: number) =>
  Math.ceil((ticks(B.bathroom[activity]) - elapsed) / ticks(1))
export function status(g: Game, e: Employee) {
  if (e.cell === null) return g.phase === "arrival" ? "W drodze do biura" : "Po pracy"
  if (e.pathError === "noPath") return "Brak drogi do celu"
  if (e.pathError === "blocked") return "Zakleszczenie w przejściu"
  if (e.queue && awaitingBathroom(e)) {
    const position = 1 + g.staff.filter((a) => awaitingBathroom(a) && a.queue!.index < e.queue!.index).length
    return "Kolejka do WC · " + position + ". miejsce"
  }
  if (e.queue)
    return e.queue.kind === "smoke" ? "Czeka na miejsce na tarasie" : "Czeka na wolne miejsce odpoczynku"
  const path = {
    desk: "Idzie do biurka",
    coffee: "Idzie po kawę",
    couch: "Idzie na kanapę",
    smoke: "Idzie na taras",
    pee: "Idzie do toalety na siku",
    poop: "Idzie do toalety na kupę",
    wash: "Idzie do umywalki",
    wcQueue: "Czeka na łazienkę",
    floor: "Idzie na miejsce",
    meeting: "Idzie na spotkanie",
    exit: "Wychodzi z biura",
    idle: "Wchodzi do biura",
  }
  if (!ready(e) || g.phase === "exit") return path[e.activity]
  if (e.activity === "coffee") return "Pije kawę"
  if (e.activity === "couch") return "Odpoczywa na kanapie"
  if (e.activity === "smoke") return "Pali na tarasie"
  if (e.activity === "pee" || e.activity === "poop" || e.activity === "wash") {
    const action = { pee: "W toalecie · siku", poop: "W toalecie · kupa", wash: "Myje ręce" }[e.activity]
    return action + " · " + bathroomSeconds(e.activity, e.elapsed) + " s"
  }
  if (e.activity === "meeting") return "Na spotkaniu"
  if (g.phase === "arrival") return "Czeka na zespół"
  if (!e.energy) return jobs.exhausted
  if (e.desk === null) return jobs.noDesk
  if (e.activity === "floor") return "Stoi we wskazanym miejscu"
  if (people[e.id].role === "sm") return "Przygotowuje ceremonie"
  return jobs[
    jobFor(
      g,
      e,
      g.projects.find((p) => p.id === e.project),
    )
  ]
}
export const movingIn = (g: Game) =>
  g.chapter === 2 && g.phase === "work" && !g.furniture.length && g.storage.length > 0
/** Scenki można przeczytać w celu misji. Zegar i decyzje pozostają w widoku gry. */
export function officeAside(g: Game) {
  if (g.outbreak && g.phase === "work")
    return "Jelitówka w pracy. Do końca dnia wszyscy częściej chodzą do toalety."
  if (g.meeting) return tips.ceremonies[["planning", "daily", "retro"].indexOf(g.meeting.type)]
  if (!g.chapter) {
    if (g.result === "tutorial") return finaleFor(player(g)).life
    const lines = stepsFor(player(g))[g.tutorial - 1].life
    return lines[Math.floor(g.tick / ticks(B.events.garageLife)) % lines.length]
  }
  const period = ticks(B.events.scenePeriod)
  if (
    g.staff.length &&
    g.phase === "work" &&
    g.tick >= period &&
    g.tick % period < ticks(B.events.sceneLength)
  )
    return tips.scenes[(g.day - 2 + Math.floor(g.tick / period)) % tips.scenes.length]
}
