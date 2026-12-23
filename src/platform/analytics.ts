import type { Command, Game } from "../engine/types"

// Do licznika trafiają tylko stałe nazwy zdarzeń, bez profilu i danych zapisu.
const titles = {
  "campaign-started": "Rozpoczęto kampanię",
  "campaign-resumed": "Kontynuowano grę z menu",
  "prologue-first-accepted": "Przyjęto pierwsze zlecenie",
  "prologue-first-delivered": "Oddano pierwsze zlecenie",
  "prologue-finished": "Ukończono prolog",
  "prologue-retried": "Powtórzono prolog",
  "prologue-bankrupt": "Bankructwo w prologu",
  "chapter-1-started": "Rozpoczęto rozdział 1",
  "chapter-1-hire": "Zatrudniono pracownika w rozdziale 1",
  "chapter-1-won": "Ukończono rozdział 1",
  "chapter-1-bankrupt": "Bankructwo w rozdziale 1",
  "chapter-1-retried": "Ponowiono rozdział 1",
  "chapter-2-started": "Rozpoczęto rozdział 2",
  "chapter-2-hire": "Zatrudniono pracownika w rozdziale 2",
  "chapter-2-won": "Ukończono kampanię",
  "chapter-2-bankrupt": "Bankructwo w rozdziale 2",
  "chapter-2-retried": "Ponowiono rozdział 2",
  "editor-opened": "Otwarto edytor biur",
}
type EventName = keyof typeof titles
type Counter = {
  count(data: { path: EventName; title: string; event: true; no_session: boolean }): void
}

// Stan po zaakceptowaniu polecenia. Po rozstrzygnięciu rozdziału silnik nie przyjmuje kolejnych.
export function commandEvent(
  type: Command["type"],
  { chapter, delivered, result }: Pick<Game, "chapter" | "delivered" | "result">,
): EventName | undefined {
  if (chapter === 0) {
    if (type === "accept" && delivered === 0) return "prologue-first-accepted"
    if (type === "deliver" && delivered === 1) return "prologue-first-delivered"
    if (type === "deliver" && result === "tutorial") return "prologue-finished"
    if (type === "settle" && result === "lost") return "prologue-bankrupt"
    return
  }
  if (type === "hire") return `chapter-${chapter}-hire`
  if (type === "settle" && result === "won") return `chapter-${chapter}-won`
  if (type === "settle" && result === "lost") return `chapter-${chapter}-bankrupt`
}

let counter: Counter | undefined
let pending: EventName[] | undefined

export function track(path: EventName | undefined) {
  if (!path || (!pending && !counter) || !navigator.onLine) return
  if (pending) {
    if (pending.length < 20) pending.push(path)
    return
  }
  try {
    counter?.count({
      path,
      title: titles[path],
      event: true,
      no_session: path.endsWith("-hire") || path.endsWith("-retried") || path.endsWith("-bankrupt"),
    })
  } catch {
    // Awaria statystyk nie może przerwać gry.
  }
}

// Tylko publiczna wersja WWW. Podgląd lokalny i pliki przenośne nie łączą się z licznikiem.
export function startAnalytics() {
  if (location.origin !== "https://sprint-happens.fun" || !navigator.onLine || pending || counter) return

  pending = []
  const script = document.createElement("script")
  script.async = true
  script.src = "https://gc.zgo.at/count.js"
  script.dataset.goatcounter = "https://sprint-happens.goatcounter.com/count"
  script.onload = () => {
    counter = (window as Window & { goatcounter?: Counter }).goatcounter
    const queue = pending
    pending = undefined
    queue?.forEach(track)
  }
  script.onerror = () => {
    pending = undefined
  }
  document.head.append(script)
}
