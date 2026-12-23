/** Bot testowy korzysta z publicznych poleceń, bez dopisywania pieniędzy i czasu.
 * Nie ma dostępu do flag niewykrytych błędów. */
import { B, terms } from "../src/data/balance"
import { people } from "../src/data/copy"
import { advance, command } from "../src/engine"
import { grid, findPlacement, placementError, seats } from "../src/engine/grid"
import { complete, completed, outstanding, technical } from "../src/engine/projects"
import { freeDesks } from "../src/engine/staff"
import type { Command, Level, Placement, Role, Session } from "../src/engine/types"
import { techRoles } from "../src/engine/types"
import { PP } from "../src/engine/util"

export class Player {
  constructor(public s: Session) {}
  readonly dailyCapacity = { fe: 100, be: 170, mobile: 100, ops: 100 }
  get g() {
    return this.s.game
  }
  act(cmd: Command) {
    const r = command(this.s, cmd)
    if (!r.ok)
      throw Error(
        JSON.stringify(cmd) +
          " → " +
          r.code +
          " (day " +
          this.g.day +
          ", " +
          this.g.phase +
          " " +
          this.g.tick +
          ")",
      )
    this.s = r.value
  }
  play(ticks: number) {
    if (!this.s.speed) this.act({ type: "speed", speed: 4 })
    this.s = advance(this.s, ticks)
  }
  decide() {
    if (this.g.event) {
      const simple = [1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0]
      this.act({ type: "event", option: simple[this.g.event.id] })
    }
    if (this.g.sprint?.pending)
      this.act({ type: "goal", project: this.g.projects.find((p) => p.due <= this.g.day + 3)?.id ?? null })
    if (this.g.retro) this.act({ type: "retro", card: null })
  }
  buy(choice: Pick<Placement, "kind" | "storage">) {
    if (this.s.speed) this.act({ type: "speed", speed: 0 })
    const placement = findPlacement(this.g, choice)
    if (placementError(this.g, placement)) return false
    this.act({ type: "place", placement })
    return true
  }
  add(role: Role, level: Level = "senior") {
    const id = this.g.market.find((i) => people[i].role === role && people[i].level === level)
    if (id === undefined || this.g.cash < 0) return
    if (!freeDesks(this.g).length && !this.buy({ kind: "desk" })) return
    const result = command(this.s, { type: "hire", id })
    if (result.ok) this.s = result.value
    else if (result.code !== "noRoomToEnter") throw Error(result.code)
  }
  send() {
    for (const p of this.g.projects) if (complete(p)) this.act({ type: "deliver", id: p.id })
  }
  private workInGarage() {
    this.act({ type: "accept", id: B.board.garageFirst })
    this.act({ type: "assign", id: 0, project: 1 })
    this.play(5600)
    this.send()
    if (!this.buy({ kind: "desk" })) throw Error("Brak miejsca na drugie biurko")
    this.add("be", "mid")
    this.act({ type: "accept", id: B.board.garageSecond })
    this.assign()
    this.play(6600)
    this.act({ type: "settle" })
    this.act({ type: "nextDay" })
    this.play(5800)
  }
  finishPrologue() {
    this.workInGarage()
    this.send()
  }
  losePrologueTeammate(id: number) {
    this.workInGarage()
    this.act({ type: "desk", id, desk: null })
    while (this.g.staff.length === 2 && this.g.day < 10) {
      this.play(6800)
      this.act({ type: "settle" })
      this.act({ type: "nextDay" })
    }
    this.play(250)
    this.act({ type: "speed", speed: 0 })
  }
  plan() {
    // Preferuj wysoką stawkę i unikaj zamrażania całego zespołu w zbyt wielu umowach.
    const value = (i: number) => terms[i].pay / Object.values(terms[i].tech).reduce((a, b) => a + b, 0)
    const sorted = [...this.g.board].sort((a, b) => value(b) - value(a))
    for (const id of sorted) {
      const t = terms[id]
      const overlap = techRoles.some((role) => {
        if (!t.tech[role]) return false
        const work = this.g.projects.reduce((w, p) => w + (p.tech[role].need - p.tech[role].done) / PP, 0)
        // Dzień odbioru zostaw na poprawki i nieplanowane przerwy zespołu.
        return work + t.tech[role] > t.days * this.dailyCapacity[role]
      })
      if (!this.g.projects.length || (!overlap && this.g.projects.length < 3))
        this.act({ type: "accept", id })
    }
    for (const role of techRoles) {
      const demand = this.g.projects.reduce((n, p) => n + (p.tech[role].need - p.tech[role].done) / PP, 0)
      const team = this.g.staff.map((e) => people[e.id]).filter((p) => p.role === role)
      // Paweł i senior z częstymi przerwami nie nadążają z dużymi zleceniami backendowymi.
      const backup = role === "be" && team.some((p) => p.level === "mid") && team.some((p) => p.smokes)
      const limit = backup ? 3 : role === "fe" || role === "be" ? 2 : 1
      if ((!team.length && demand > 0) || (team.length < limit && demand > 600)) this.add(role)
    }
    if (!this.g.staff.some((e) => people[e.id].role === "qa") && this.g.rep < 75) this.add("qa", "mid")
  }
  assign() {
    const projects = [...this.g.projects].sort((a, b) => a.due - b.due || a.id - b.id)
    for (const e of this.g.staff) {
      const role = people[e.id].role
      if (role === "pm" || role === "design" || role === "sm") continue
      const next =
        role === "qa"
          ? (projects.find((p) => p.pieces.some((f) => f.tested < B.work.test * PP)) ?? projects[0])
          : (projects.find((p) => p.tech[role].done < p.tech[role].need) ??
            projects.find((p) => p.pieces.some((f) => f.tech === role && outstanding(f))))
      if (next && next.id !== e.project) this.act({ type: "assign", id: e.id, project: next.id })
    }
  }
  day(verbose = false) {
    this.decide()
    while (this.g.phase === "arrival") this.play(10)
    this.decide()
    this.send()
    this.plan()
    this.assign()
    let guard = 0
    while (this.g.phase === "work" || this.g.phase === "exit") {
      if (++guard > 200) throw Error("Symulacja stoi")
      this.decide()
      this.play(100)
      this.decide()
      this.send()
      if (this.g.phase === "work") this.assign()
    }
    this.act({ type: "settle" })
    if (verbose)
      console.log(
        this.g.day,
        this.g.cash,
        this.g.rep,
        this.g.delivered,
        this.g.projects
          .map((p) => p.template + "=" + Math.floor((completed(p) * 100) / technical(p)) + "%")
          .join(","),
        this.g.staff.map((e) => people[e.id].role).join(","),
      )
    if (!this.g.result) this.act({ type: "nextDay" })
  }
  chapter(verbose = false, max = 120) {
    const start = this.g.day
    while (!this.g.result && this.g.day - start < max) this.day(verbose)
    return this.s
  }
  unpack() {
    for (const item of this.g.storage) {
      if (!this.buy({ kind: item.kind, storage: item.id })) throw Error("Nie udało się rozstawić mebli")
    }
  }
  setupLarge() {
    this.unpack()
    if (!this.buy({ kind: "table" })) throw Error("Brak stołu")
    this.add("sm")
    const table = this.g.furniture.find((f) => f.kind === "table")!
    if (!seats(table).every((c) => grid(this.g).walk.has(c))) throw Error("Niedostępny stół")
  }
}
