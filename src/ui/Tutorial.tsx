import { useEffect, useLayoutEffect, useState } from "react"
import { createPortal } from "react-dom"
import { ArrowRight, BookOpen, ChevronDown, ChevronUp, SkipForward } from "lucide-react"
import { B } from "../data/balance"
import { stepsFor } from "../data/copy"
import { player } from "../engine/profile"
import { complete } from "../engine/projects"
import { pawel } from "../engine/staff"
import { useUI, type UI } from "./state"

export function TutorialStep({ mission = false, inline = false }: { mission?: boolean; inline?: boolean }) {
  const { g, open, shortlist, showBoard, select, begin, compact, setCompact, close, restart } = useUI()
  const step = g.tutorial
  const story = stepsFor(player(g))[step - 1]
  if (!story) return null
  const action = () => {
    switch (step) {
      case 1:
      case 6:
        showBoard()
        break
      case 2:
      case 7: {
        const next = g.staff.find((e) => e.project === null)
        if (next) select(next.id)
        else open("team")
        break
      }
      case 4:
        begin({ kind: "desk" })
        break
      case 5:
        shortlist("be")
        break
      default:
        open("projects", "active")
    }
  }
  const expanded = mission || !compact
  return (
    <section
      className={
        mission
          ? "card guide-card"
          : inline
            ? "project-help"
            : "float-card guide-card " + (expanded ? "" : "folded")
      }
    >
      <button
        className="guide-head"
        aria-expanded={expanded}
        onClick={() => (mission ? close() : setCompact(!compact))}
      >
        <span className="step-count">
          Krok {step}/{B.prologue.last}
        </span>
        <b>{story.title}</b>
        {!mission && (expanded ? <ChevronDown /> : <ChevronUp />)}
      </button>
      {expanded && (
        <div className="guide-copy" key={step}>
          {story.body.map((text) => (
            <p key={text}>{text}</p>
          ))}
          {inline && (
            <p>
              <strong>{story.task}</strong>
            </p>
          )}
        </div>
      )}
      {!inline && (
        <div className="guide-task">
          <strong>{story.task}</strong>
          <button
            className="button yellow"
            data-guide={mission ? undefined : "step"}
            disabled={g.phase !== "work" && step !== 3 && step !== 8}
            onClick={action}
          >
            {story.action}
            <ArrowRight />
          </button>
        </div>
      )}
      {mission && (
        <button className="link" onClick={() => restart(1, true)}>
          <SkipForward />
          Pomiń prolog
        </button>
      )}
    </section>
  )
}

/** Wskazówka jest przezroczysta na dotyk. Dotykanie ekranu lub czytanie
 * innej zakładki nie przejmuje fokusu i nie powoduje przewijania za gracza. */
function target(ui: UI) {
  const { app, g, session, panel, list, selected, placement, modal, item, quick } = ui
  if (
    g.result ||
    g.chapter ||
    app.story !== null ||
    modal ||
    app.delivery !== null ||
    g.phase === "settled" ||
    item
  )
    return
  if (placement) return "place"
  if (quick === "board") return "accept"
  if (quick === "be") return "hire"
  const p = g.projects[0],
    finished = p && complete(p) && g.tutorial !== B.prologue.team
  if (g.phase === "closed" && !finished) return "settle"
  if (g.phase === "arrival") return session.speed ? undefined : "run"
  if (finished)
    return panel === "projects" && list !== "active"
      ? "active"
      : panel && panel !== "projects"
        ? "office"
        : "deliver"
  if (g.phase !== "work") return
  const n = g.tutorial
  if (n === 1 || n === 6) return panel === "projects" ? (list === "offers" ? "accept" : "offers") : "projects"
  if (n === 4) return panel === "shop" ? "buy" : "shop"
  if (n === 5) return panel === "recruit" ? "hire" : panel === "team" ? "recruit" : "team"
  const unassigned = g.staff.some((a) => a.project === null)
  if (n === 2 || n === 7 || unassigned) {
    if (selected) return selected.project === null ? "assign" : "office"
    return panel === "team" ? "assign" : "team"
  }
  if (!session.speed) return "run"
}
export function Guidance() {
  const ui = useUI()
  const key = target(ui)
  const { g, panel, placement } = ui
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [idle, setIdle] = useState<string>()
  const dimAllowed = !!key && !placement && !ui.session.speed
  const dim = dimAllowed && idle === key
  useEffect(() => {
    if (!key || !dimAllowed) {
      setIdle(undefined)
      return
    }
    const ctrl = new AbortController()
    let timer = 0
    const light = () => {
      setIdle(undefined)
      clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(key), 1500)
    }
    for (const ev of ["pointerdown", "keydown", "wheel"])
      document.addEventListener(ev, light, { signal: ctrl.signal, passive: true })
    light()
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [key, dimAllowed, g.tutorial, panel])

  // Najpierw wskaż zakładkę, a przy bezczynności pokaż, jak wykonać
  // tę samą czynność od razu z biura. Gracz nadal może otworzyć listę.
  const shortcut =
    !!key && !panel && (dim || !!ui.session.speed) && ["team", "shop", "projects"].includes(key)
  // Portal jest zakotwiczony w samym przycisku. Nawet rozwinięcie natywnego
  // <details> bez renderu Reacta przesuwa obwódkę równocześnie z treścią.
  useLayoutEffect(() => {
    const find = (name: string) =>
      document.querySelector<HTMLButtonElement>('button[data-guide="' + name + '"]')
    const next = key ? (shortcut && find("step")) || find(key) : null
    if (anchor !== next) setAnchor(next)
  })
  return key && anchor
    ? createPortal(<i aria-hidden="true" className={dim ? "glow dim" : "glow"} />, anchor)
    : null
}

export function GarageHelp() {
  const { g, open, restart } = useUI()
  if (g.chapter || g.result || g.phase !== "work") return null
  const lost = g.departed.some((e) => e.id === 0 || e.id === pawel)
  if (lost)
    return (
      <div className="float-card caution">
        Brakuje osoby potrzebnej do zlecenia.
        <button className="link" onClick={() => restart(0)}>
          Powtórz prolog
        </button>
      </div>
    )
  if (g.tutorial === 3 || g.tutorial === 8) {
    const missing = g.staff.find((e) => e.project === null || e.desk === null || e.activity === "floor")
    if (missing && !complete(g.projects[0]))
      return (
        <button className="float-card hint" onClick={() => open("team")}>
          <BookOpen />
          Sprawdź przydziały i biurka
          <ArrowRight />
        </button>
      )
    return null
  }
  return <TutorialStep />
}
