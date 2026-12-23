import { it, expect } from "vitest"
import { newGame, relocate } from "../src/engine/index"
import { janusz, pawel } from "../src/engine/staff"
import { decode, encode } from "../src/platform/schema"
import { Player } from "./player"

class CheckedPlayer extends Player {
  snapshots = 0
  longestTrip = 0
  private observed = new Map<number, { target: number; since: number; day: number }>()
  private observeTravel() {
    // Bot obserwuje ruch co 10 sekund gry. To dolna granica czasu dojścia,
    // a nie pomiar każdej klatki. Ciąg zerujemy po dotarciu lub zmianie celu.
    if (this.g.phase !== "work") {
      this.observed.clear()
      return
    }
    const { day, tick } = this.g
    for (const e of this.g.staff) {
      if (e.cell === e.target || e.target === null) {
        this.observed.delete(e.id)
        continue
      }
      const record = this.observed.get(e.id)
      if (!record || record.target !== e.target || record.day !== day)
        this.observed.set(e.id, { target: e.target, since: tick, day })
      else this.longestTrip = Math.max(this.longestTrip, tick - record.since)
    }
  }
  inspect() {
    const snapshot = encode({ session: this.s, story: null, delivery: null })
    const loaded = decode(snapshot)
    if (!loaded)
      throw Error(
        "Niespójny stan · rozdział " + this.g.chapter + " · dzień " + this.g.day + " · " + this.g.tick,
      )
    this.snapshots++
    return loaded
  }
  play(ticks: number) {
    super.play(ticks)
    this.observeTravel()
    if (this.g.event || this.g.retro || (this.g.meeting && this.g.tick % 500 === 0)) this.inspect()
  }
  day() {
    super.day()
    this.s = this.inspect().session
  }
}

/** Wielokrotny odczyt startu dnia i kontrola stanu decyzji w różnych partiach.
 * Liczbę prób można zwiększyć poleceniem SERIES=12 npm run balance. */
const total = Number(process.env.SERIES ?? 1)
for (let seed = 1; seed <= total; seed++) {
  it(
    "odczytuje kolejne dni bez utraty spójności, ziarno " + seed,
    () => {
      const b = new CheckedPlayer(newGame(seed, 0))
      b.finishPrologue()
      expect(b.g.result).toBe("tutorial")
      const garage = b.inspect().session
      b.s = relocate(garage)!
      b.s = b.inspect().session
      expect(b.g.staff.map((e) => e.id)).toEqual([janusz, pawel])
      expect(b.g.storage).toEqual(garage.game.furniture)
      b.unpack()
      expect(b.g.staff.every((e) => e.desk !== null)).toBe(true)
      // Przy wielu losowaniach zostaw więcej czasu na krótkie zlecenia DevOps.
      b.dailyCapacity.ops = 78
      const first = b.chapter()
      const day = first.game.day
      expect(first.game.result).not.toBeNull()
      if (first.game.result === "won") {
        b.s = relocate(first)!
        b.setupLarge()
        // W dużym biurze odbudowanie reputacji może potrwać ponad 120 dni.
        b.chapter(false, 180)
      }
      const g = b.g
      expect(b.snapshots).toBeGreaterThanOrEqual(g.day - 1)
      expect(g.result).not.toBeNull()
      if (process.env.SERIES)
        console.log(
          [
            seed,
            day,
            g.chapter,
            g.day,
            g.result,
            g.cash,
            g.rep,
            g.archive.length,
            b.snapshots,
            b.longestTrip,
          ].join(" | "),
        )
    },
    120_000,
  )
}
