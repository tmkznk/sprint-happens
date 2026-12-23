type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
export interface OfflineState {
  status: "dev" | "file" | "checking" | "ready" | "failed"
  install: "native" | "ios" | "installed" | "manual"
  update: boolean
  upgrading: boolean
}
interface Status {
  ready: boolean
  update: boolean
}
function ask(worker: ServiceWorker, command: "ACCEPT" | "STATUS") {
  return new Promise<Status>((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => {
      channel.port1.close()
      reject(Error("Brak odpowiedzi"))
    }, 7000)
    channel.port1.onmessage = (e) => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(e.data as Status)
    }
    worker.postMessage(command, [channel.port2])
  })
}
const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone
const ios = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)

export class Offline {
  private state: OfflineState = {
    status: location.protocol === "file:" ? "file" : import.meta.env.DEV ? "dev" : "checking",
    install: standalone() ? "installed" : ios() ? "ios" : "manual",
    update: false,
    upgrading: false,
  }
  private offer: Prompt | null = null
  private registration?: ServiceWorkerRegistration
  private listeners = new Set<() => void>()
  snapshot = () => this.state
  subscribe = (notify: () => void) => {
    this.listeners.add(notify)
    return () => {
      this.listeners.delete(notify)
    }
  }
  private set(patch: Partial<OfflineState>) {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }
  private inspect = async () => {
    const reg = this.registration
    const worker = reg?.waiting ?? reg?.active
    if (!worker || this.state.upgrading) return
    try {
      const answer = await ask(worker, "STATUS")
      this.set({ status: answer.ready ? "ready" : "failed", update: answer.update })
    } catch {
      this.set({ status: "failed" })
    }
  }
  private watch = () => {
    const worker = this.registration?.installing
    if (!worker) return
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" || worker.state === "activated") setTimeout(this.inspect, 50)
      if (worker.state === "redundant" && !this.registration?.active) this.set({ status: "failed" })
    })
  }
  async start() {
    if (this.state.status === "file") return
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault()
      this.offer = event as Prompt
      this.set({ install: "native" })
    })
    window.addEventListener("appinstalled", () => {
      this.offer = null
      this.set({ install: "installed" })
    })
    if (this.state.status === "dev") return
    if (!("serviceWorker" in navigator)) {
      this.set({ status: "failed" })
      return
    }
    try {
      navigator.serviceWorker.addEventListener("controllerchange", this.inspect)
      this.registration = await navigator.serviceWorker.register("./sw.js", {
        scope: "./",
        updateViaCache: "none",
      })
      this.registration.addEventListener("updatefound", this.watch)
      this.watch()
      await navigator.serviceWorker.ready
      await this.inspect()
      window.addEventListener("online", this.check)
      window.addEventListener("pageshow", this.inspect)
    } catch {
      this.set({ status: "failed" })
    }
  }
  check = async () => {
    try {
      await this.registration?.update()
    } catch {
      /* Niedostępna sieć nie kasuje lokalnych plików. */
    }
    await this.inspect()
  }
  install = async () => {
    // appinstalled może nadejść już w trakcie prompt() i wyczyścić ofertę.
    // Spóźniona odpowiedź nie powinna przywracać przycisku instalacji.
    const offer = this.offer
    if (!offer) return
    this.offer = null
    try {
      await offer.prompt()
      await offer.userChoice
    } catch {
      // Przeglądarka mogła już wycofać jednorazową ofertę.
    }
    if (!this.offer && this.state.install === "native") this.set({ install: "manual" })
  }
  apply = async (save: () => Promise<boolean>) => {
    const worker = this.registration?.waiting ?? this.registration?.active
    if (!worker || !this.state.update || this.state.upgrading) return false
    this.set({ upgrading: true })
    try {
      if (!(await save())) throw Error("Zapis nie powiódł się")
      const status = await ask(worker, "ACCEPT")
      if (!status.ready || status.update) throw Error("Wersja niedostępna")
      location.reload()
      return true
    } catch {
      this.set({ upgrading: false })
      return false
    }
  }
}
