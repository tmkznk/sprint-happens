import { B } from "../data/balance"
import { newGame } from "../engine"
import { player, type PlayerProfile } from "../engine/profile"
import type { Session } from "../engine/types"
import { Offline } from "./offline"
import { Runtime } from "./runtime"
import type { Snapshot, Story } from "./schema"
import { connect, DB_NAME, NotOwner, type Vault } from "./vault"

type Mode = "loading" | "onboarding" | "playing" | "damaged" | "duplicate" | "unavailable"
interface Status {
  mode: Mode
  story: Story
  delivery: number | null
  saved: boolean
  error: boolean
  memory: boolean
  backupDay: number | null
  canRetry: boolean
  generation: number
}
type Packet = { type: "pause" | "yield" | "taken" | "released"; from: string; to?: string }

/** Życie aplikacji jest oddzielone od zegara symulacji. Każdy zapis przechowuje
 * konkretną, niemutowalną klatkę. Karty nie wymieniają danych o rozgrywce. */
export class Campaign {
  constructor(readonly exitTest?: () => void) {}
  readonly runtime = new Runtime(newGame(0, 0))
  readonly offline = new Offline()
  private state: Status = {
    mode: "loading",
    saved: false,
    error: false,
    memory: false,
    story: null,
    delivery: null,
    backupDay: null,
    canRetry: false,
    generation: 0,
  }
  private db?: Vault
  private channel?: BroadcastChannel
  private previous: Snapshot | null = null
  private chapterStart: Snapshot | null = null
  private unsavedStart = false
  private transition?: Pick<Snapshot, "story" | "delivery">
  private active = false
  private suspended = false
  private id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-")
  private waiting?: () => void
  private freeLock?: () => void
  private listeners = new Set<() => void>()
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  snapshot = () => this.state
  private set(patch: Partial<Status>) {
    this.state = { ...this.state, ...patch }
    for (const f of this.listeners) f()
  }
  private packet(type: Packet["type"], to?: string) {
    this.channel?.postMessage({ type, from: this.id, to } satisfies Packet)
  }
  private incoming = async ({ data }: MessageEvent<Packet>) => {
    if ((data.to && data.to !== this.id) || data.from === this.id) return
    if (data.type === "released") {
      this.waiting?.()
      return
    }
    if (!this.active) return
    this.runtime.pause()
    if (data.type === "pause") {
      await this.save()
      return
    }
    if (data.type === "yield") {
      const done = this.save(true)
      this.deactivate()
      await done
      this.packet("released", data.from)
    }
    if (data.type === "taken") this.deactivate()
  }
  /** Blokada znika razem z dokumentem nawet wtedy, gdy przeglądarka przerwie
   * transakcję pagehide. Sam znacznik czasu dawał fałszywy alarm po F5. */
  private async lock(take: boolean): Promise<boolean | null> {
    if (!navigator.locks) return null
    if (this.freeLock) return true
    return new Promise((resolve) => {
      const options: LockOptions = take ? { steal: true } : { ifAvailable: true }
      navigator.locks
        .request(DB_NAME, options, (lock) => {
          if (!lock) {
            resolve(false)
            return
          }
          return new Promise<void>((release) => {
            this.freeLock = release
            resolve(true)
          })
        })
        .catch(() => {
          if (this.active && this.freeLock) this.deactivate()
          resolve(null)
        })
    })
  }
  private releaseLock() {
    this.freeLock?.()
    this.freeLock = undefined
  }
  private deactivate() {
    this.releaseLock()
    this.active = false
    this.runtime.pause()
    this.set({ mode: "duplicate" })
  }
  private load(value: Snapshot, saved: boolean) {
    this.transition = undefined
    this.runtime.replace(value.session)
    this.set({
      story: value.story,
      delivery: value.delivery,
      mode: "playing",
      saved,
      generation: this.state.generation + 1,
      error: false,
      canRetry: !!this.chapterStart,
    })
  }
  private async open(force = false) {
    try {
      this.db ??= await connect(this.id)
      const owns = await this.lock(force)
      const data = owns === false ? null : await this.db.acquire(force || owns === true)
      if (!data) {
        this.deactivate()
        this.packet("pause")
        return
      }
      this.active = true
      if (force) this.packet("taken")
      this.previous = data.previous
      this.chapterStart = data.chapterStart
      this.unsavedStart = false
      this.set({
        memory: false,
        backupDay: data.previous?.session.game.day ?? null,
        canRetry: !!this.chapterStart,
      })
      if (data.current) this.load(data.current, true)
      else if (data.status === "empty") this.setup()
      else this.set({ mode: "damaged" })
    } catch {
      this.releaseLock()
      this.active = false
      this.set({ mode: "unavailable", error: true })
    }
  }
  takeOver = async () => {
    if (this.state.mode !== "duplicate") return
    this.set({ mode: "loading" })
    if (this.channel) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => resolve(), 750)
        this.waiting = () => {
          clearTimeout(timer)
          resolve()
        }
        this.packet("yield")
      })
      this.waiting = undefined
    }
    await this.open(true)
  }
  retry = () => {
    this.db?.close()
    this.db = undefined
    this.set({ mode: "loading" })
    void this.open()
  }
  withoutStorage = () => {
    this.set({ memory: true, mode: "onboarding" })
  }
  setup = () => this.set({ mode: "onboarding" })
  backup = () => {
    if (this.previous && this.state.mode === "damaged") {
      this.load(this.previous, false)
      void this.save()
    }
  }
  save = async (release = false): Promise<boolean> => {
    if (!this.db || !this.active || this.state.memory) return false
    const { mode } = this.state
    const { delivery, story } = this.transition ?? this.state
    const data = mode === "playing" ? { session: this.runtime.current(), delivery, story } : null
    const start = this.unsavedStart ? this.chapterStart : null
    try {
      await this.db.write(data, start, release)
      if (start && start === this.chapterStart) this.unsavedStart = false
      if (data && (!this.state.saved || this.state.error)) this.set({ saved: true, error: false })
      return true
    } catch (error) {
      if (error instanceof NotOwner) this.deactivate()
      else this.set({ error: true, saved: false })
      return false
    }
  }
  fresh = (chapter: 0 | 1, profile = player(this.runtime.current().game)) => {
    const session = newGame(Date.now(), chapter)
    session.game.profile = profile
    this.load({ session, story: chapter, delivery: null }, false)
    void this.save()
  }
  updateProfile = (profile: PlayerProfile) => {
    const apply = (s: Session) => ({ ...s, game: { ...s.game, profile } })
    const current = this.runtime.current()
    if (current.game.chapter === 2 && this.chapterStart) {
      this.chapterStart = { ...this.chapterStart, session: apply(this.chapterStart.session) }
      this.unsavedStart = true
    }
    this.runtime.replace(apply(current))
    this.set({ saved: false })
    void this.save()
  }
  bigger = (session: Session) => {
    if (session.game.chapter !== 2) return
    this.chapterStart = { session, story: null, delivery: null }
    this.unsavedStart = true
    this.load({ ...this.chapterStart, story: 2 }, false)
    void this.save()
  }
  repeat = () => {
    if (this.chapterStart) {
      this.load(this.chapterStart, false)
      void this.save()
    }
  }
  // Pokaż następny ekran po zakończeniu transakcji. F5 tuż po zmianie
  // ekranu i zapis przy ukryciu karty muszą wskazywać tę samą stronę.
  private async navigate(story: Story, delivery: number | null) {
    if (this.transition) return
    const next = { story, delivery }
    this.transition = next
    await this.save()
    if (this.transition !== next) return
    this.transition = undefined
    if (this.state.mode === "playing") this.set(next)
  }
  story = (story: Story) => this.navigate(story, this.state.delivery)
  dismiss = () => this.navigate(this.state.story, null)
  update = () => {
    this.runtime.pause()
    return this.offline.apply(() => this.save())
  }
  private pageHide = () => {
    this.runtime.pause()
    this.suspended = true
    void this.save(true)
    this.active = false
    this.releaseLock()
  }
  private pageShow = () => {
    if (!this.suspended) return
    this.suspended = false
    if (!this.state.memory) void this.open()
  }
  start() {
    const stop = this.runtime.start()
    this.runtime.onSave = (cmd) => {
      if (cmd?.type === "deliver") this.set({ delivery: cmd.id })
      void this.save()
    }
    // Próba poziomu nie otwiera bazy ani kanału komunikacji z kampanią.
    if (this.exitTest) {
      this.set({ mode: "playing", memory: true })
      return stop
    }
    try {
      this.channel = new BroadcastChannel(DB_NAME)
      this.channel.onmessage = this.incoming
    } catch {
      /* Każdy zapis niezależnie sprawdza właściciela w IndexedDB. */
    }
    window.addEventListener("pagehide", this.pageHide)
    window.addEventListener("pageshow", this.pageShow)
    const interval = setInterval(() => {
      if (this.active) void this.save()
    }, B.autosave * 1000)
    void this.offline.start()
    void this.open()
    return () => {
      this.pageHide()
      window.removeEventListener("pagehide", this.pageHide)
      window.removeEventListener("pageshow", this.pageShow)
      this.channel?.close()
      clearInterval(interval)
      stop()
      this.db?.close()
    }
  }
}
