import { B } from "../data/balance"
import { book, settle } from "./economy"
import { chooseEvent, planEvent, triggerEvent } from "./events"
import { place, sell } from "./furniture"
import { makeFurniture } from "./grid"
import { commute, finishArrival, motion, resetMorning, startExit } from "./motion"
import { needs, order } from "./needs"
import { garage, locked, progressTutorial } from "./prologue"
import { accept, assign, deliver, refillBoard } from "./projects"
import { ceremonies, chooseGoal, chooseCard, maintainSprint, startMorning, settleGoal } from "./scrum"
import { changeDesk, hire, moodStep, refreshMarket, remove } from "./staff"
import type { Command, Game, Refusal, Result, Session } from "./types"
import { DAY, draft } from "./util"
import { work } from "./work"

function initialGame(seed: number, chapter: 0 | 1, furniture = makeFurniture(chapter)): Game {
  const g: Game = {
    seed: seed >>> 0,
    chapter,
    day: 1,
    tick: 0,
    phase: "work",
    travel: 0,
    result: null,
    tutorial: 0,
    cash: 0,
    rep: B.start.reputation,
    deadline: null,
    payroll: [],
    ledger: [],
    report: null,
    market: [],
    staff: [],
    departed: [],
    furniture,
    storage: [],
    nextFurniture: furniture.length + 1,
    nextQueue: 1,
    board: [B.board.starter],
    projects: [],
    nextProject: 1,
    archive: [],
    delivered: 0,
    eventTick: null,
    event: null,
    eventDays: {},
    broken: false,
    blockedUntil: 0,
    sprint: null,
    meeting: null,
    cards: [],
    retro: null,
  }
  book(g, "capital", "capital", chapter ? B.start.office : B.start.garage)
  return g
}

export function newGame(seed: number, chapter: 0 | 1 = 1): Session {
  const g = initialGame(seed, chapter)
  if (chapter === 0) garage(g)
  else {
    refreshMarket(g)
    refillBoard(g)
  }
  return { game: g, speed: 0, preferred: 1 }
}

function prepareDay(g: Game) {
  resetMorning(g)
  refillBoard(g)
  planEvent(g)
  startMorning(g)
}

/** Zmiana misji tworzy nową sesję. Zakończony świat pozostaje niezmienny. */
export function relocate(s: Session): Session | null {
  const previous = s.game
  let g: Game
  if (previous.chapter === 0 && previous.result === "tutorial") {
    // Pierwsze biuro ma własny kapitał, kalendarz i historię zleceń.
    g = initialGame(previous.seed, 1, [])
    g.profile = previous.profile
    g.staff = previous.staff.map((e) => ({ ...e }))
    g.nextFurniture = previous.nextFurniture
  } else if (previous.chapter === 1 && previous.result === "won") {
    g = draft(previous)
    g.chapter = 2
    g.day++
    g.result = null
    g.delivered = 0
    g.board = []
    g.furniture = []
  } else return null
  g.storage = [...previous.furniture, ...previous.storage]
  for (const a of g.staff) a.desk = null
  refreshMarket(g)
  prepareDay(g)
  finishArrival(g, true)
  return { ...s, game: g, speed: 0 }
}
function refusal(s: Session, c: Command): Refusal | undefined {
  const { game: g } = s
  if (g.result) return "missionEnded"
  if (!g.chapter) {
    const reason = locked(g, c)
    if (reason) return reason
  }
  if (g.event && c.type !== "event") return "eventPending"
  if (g.sprint?.pending && c.type !== "goal") return "sprintGoalPending"
  if (g.retro && c.type !== "retro") return "retroPending"
  switch (c.type) {
    case "speed":
      if (!B.speeds.includes(c.speed)) return "invalidSpeed"
      if (["closed", "settled"].includes(g.phase)) return "phaseNotAllowed"
      break
    case "settle":
      if (g.phase !== "closed") return "phaseNotAllowed"
      break
    case "nextDay":
      if (g.phase !== "settled") return "phaseNotAllowed"
      break
    case "deliver":
      if (!["work", "exit", "closed"].includes(g.phase)) return "phaseNotAllowed"
      break
    case "event":
      if (!g.event) return "noPendingEvent"
      break
    case "goal":
      if (!g.sprint?.pending) return "noPendingGoal"
      break
    case "retro":
      if (!g.retro) return "noPendingRetro"
      break
    default:
      if (g.phase !== "work") return "phaseNotAllowed"
      if ((c.type === "place" || c.type === "sell") && s.speed !== 0) return "notPaused"
  }
}
function execute(s: Session, c: Command): Refusal | undefined {
  const g = s.game
  switch (c.type) {
    case "speed":
      s.speed = c.speed
      if (c.speed) s.preferred = c.speed
      return
    case "settle":
      return settle(g, settleGoal(g))
    case "goal":
      return chooseGoal(s, c.project)
    case "retro":
      return chooseCard(s, c)
    case "nextDay":
      g.day++
      prepareDay(g)
      s.speed = g.chapter === 0 ? 0 : s.preferred
      return
    case "event":
      return chooseEvent(s, c.option)
    case "place":
      return place(g, c.placement)
    case "sell":
      return sell(g, c.id, c.storage)
    case "accept":
      return accept(g, c.id)
    case "deliver":
      return deliver(g, c.id)
    case "hire":
      return hire(g, c.id)
    case "order":
    case "assign":
    case "fire":
    case "desk": {
      const e = g.staff.find((a) => a.id === c.id)
      if (!e) return "unknownEmployee"
      if (c.type === "assign") return assign(g, e, c.project)
      if (c.type === "desk") return changeDesk(g, e, c.desk)
      if (c.type === "fire") {
        remove(g, e, "fired")
        return
      }
      return order(g, e, c.target)
    }
    default:
      return "noAction"
  }
}
export function command(s: Session, c: Command): Result {
  const issue = refusal(s, c)
  if (issue) return { ok: false, code: issue }
  const value = { ...s, game: draft(s.game) }
  const error = execute(value, c)
  if (error) return { ok: false, code: error }
  if (value.game.chapter === 2) maintainSprint(value.game, c.type === "place" || c.type === "sell")
  if (value.game.chapter === 0) progressTutorial(value)
  if (mustPause(value.game)) value.speed = 0
  return { ok: true, value }
}

function tick(g: Game) {
  if (g.phase === "arrival" || g.phase === "exit") {
    commute(g)
    return
  }
  if (g.phase !== "work") return
  motion(g)
  needs(g)
  if (g.sprint) ceremonies(g)
  work(g)
  moodStep(g)
  if (g.sprint) maintainSprint(g)
  g.tick++
  if (g.tick >= DAY) startExit(g)
  else if (g.eventTick === g.tick) triggerEvent(g)
}
export const mustPause = (g: Game) =>
  !!(g.result || g.phase === "closed" || g.phase === "settled" || g.event || g.sprint?.pending || g.retro)
export function advance(s: Session, count = 1): Session {
  if (!s.speed || mustPause(s.game) || count <= 0 || !Number.isSafeInteger(count)) return s
  const g = draft(s.game)
  for (let i = 0; i < count; i++) {
    tick(g)
    if (mustPause(g)) return { ...s, game: g, speed: 0 }
  }
  return { ...s, game: g }
}

export function frame(s: Session, ms: number, rest = 0) {
  if (s.speed === 0) return { session: s, rest: 0 }
  const scaled = rest + Math.min(B.maxFrameMs, Math.max(0, ms)) * s.speed
  const session = advance(s, Math.floor(scaled / B.stepMs))
  return { session, rest: session.speed ? scaled % B.stepMs : 0 }
}
