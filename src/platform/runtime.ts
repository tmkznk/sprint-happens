import { B } from "../data/balance"
import { command, frame } from "../engine"
import type { Command, Session } from "../engine/types"

type Listener = () => void
/** Jedyny zegar odtwarzania. Widok 3D może czytać każdą klatkę, React dostaje
 * sygnał po poleceniu, pauzie lub co najwyżej dziesięć razy na sekundę. */
export class Runtime {
  private last = 0
  private rest = 0
  private displayTime = 0
  private lastRender = 0
  private loop = 0
  private display: Session
  onSave?: (command?: Command) => void
  private listeners = new Set<Listener>()
  constructor(private live: Session) {
    this.display = live
  }
  subscribe = (notify: Listener) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  snapshot = () => this.display
  read = () => ({
    game: this.live.game,
    fraction: this.rest / B.stepMs,
    time: this.displayTime,
    playing: this.live.speed > 0,
  })
  current = () => this.live
  private notify() {
    this.display = this.live
    for (const f of this.listeners) f()
  }
  dispatch = (cmd: Command) => {
    const r = command(this.live, cmd)
    if (r.ok) {
      if (!this.live.speed || !r.value.speed) {
        this.last = 0
        this.rest = 0
      }
      this.live = r.value
      this.onSave?.(cmd)
      this.notify()
    }
    return r
  }
  pause = () => {
    this.last = this.rest = 0
    if (this.live.speed) {
      this.live = { ...this.live, speed: 0 }
      this.notify()
    }
  }
  replace = (s: Session) => {
    this.last = this.rest = this.displayTime = 0
    this.live = { ...s, speed: 0 }
    this.notify()
  }
  private hidden = () => {
    if (document.hidden) {
      this.pause()
      this.onSave?.()
    }
    this.last = 0
  }
  private animate = (now: number) => {
    this.loop = requestAnimationFrame(this.animate)
    if (!this.live.speed || document.hidden) {
      this.last = 0
      return
    }
    const dt = this.last ? Math.min(B.maxFrameMs, now - this.last) : 0
    this.last = now
    const { session, rest } = frame(this.live, dt, this.rest)
    this.displayTime += (dt * this.live.speed) / 1000
    this.live = session
    this.rest = rest
    if (
      session.speed === 0 ||
      now - this.lastRender >= 95 ||
      session.game.phase !== this.display.game.phase
    ) {
      if (!session.speed || session.game.phase !== this.display.game.phase) this.onSave?.()
      this.lastRender = now
      this.notify()
    }
  }
  start() {
    this.loop = requestAnimationFrame(this.animate)
    document.addEventListener("visibilitychange", this.hidden)
    window.addEventListener("pagehide", this.pause)
    return () => {
      cancelAnimationFrame(this.loop)
      document.removeEventListener("visibilitychange", this.hidden)
      window.removeEventListener("pagehide", this.pause)
    }
  }
}
