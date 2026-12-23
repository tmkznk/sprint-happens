import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import {
  AlertTriangle,
  BookOpen,
  ChevronRight,
  DraftingCompass,
  Info,
  Pause,
  Play,
  Plus,
  Rotate3D,
  UserRoundPen,
} from "lucide-react"
import { stories } from "../data/copy"
import { motto, pictures, version } from "../data/labels"
import { newGame } from "../engine"
import { personFor, player } from "../engine/profile"
import type { Game } from "../engine/types"
import type { Campaign } from "../platform/campaign"
import { Office, type SceneUI } from "../scene/office"
import { Avatar, IconButton, Logo } from "./atoms"
import { money } from "./format"
import { About, Rules } from "./Management"
import { Modal } from "./Modal"
import { Profile } from "./Profile"
import { DeviceOptions } from "./System"

// Na telefonie w obu orientacjach pomijamy cały podgląd, łącznie z tworzeniem sceny WebGL.
const previewRoom = window.matchMedia(
  "(min-width: 900px) and (min-height: 600px) and (min-aspect-ratio: 4/5)",
)
function watchPreviewRoom(notify: () => void) {
  previewRoom.addEventListener("change", notify)
  return () => previewRoom.removeEventListener("change", notify)
}

function Diorama({ current, paused }: { current?: Game; paused: boolean }) {
  // Model garażu na pierwszą wizytę należy tylko do podglądu. Przy istniejącym
  // zapisie budujemy od razu właściwą scenę, bez rozruchu drugiej symulacji.
  const game = useMemo(() => current ?? newGame(0, 0).game, [current])
  const canvas = useRef<HTMLCanvasElement>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [still, setStill] = useState(false)
  const ui = useRef<SceneUI>({
    floor: null,
    selected: null,
    item: null,
    placement: null,
    tap: () => {},
    setPosition: () => {},
  })
  ui.current.title = paused || still ? "still" : "moving"
  useEffect(() => {
    const target = canvas.current
    if (!target) return
    const fail = () => setUnavailable(true)
    const frame = { game, time: 0, fraction: 0, playing: false }
    try {
      const office = new Office(
        target,
        game.chapter,
        () => frame,
        () => ui.current,
      )
      target.addEventListener("webglcontextlost", fail)
      return () => {
        target.removeEventListener("webglcontextlost", fail)
        office.dispose()
      }
    } catch {
      fail()
    }
  }, [game, unavailable])
  return (
    <div className="title-scene" data-chapter={game.chapter}>
      <div className="sky" aria-hidden="true">
        <div className="city" />
        <div className="clouds" />
      </div>
      {unavailable ? (
        <img className="title-photo" src={pictures[game.chapter]} alt="" />
      ) : (
        <>
          <canvas ref={canvas} aria-hidden="true" />
          <IconButton
            label={still ? "Wznów obrót kamery" : "Zatrzymaj obrót kamery"}
            className="title-orbit"
            onClick={() => setStill(!still)}
          >
            {still ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
          </IconButton>
        </>
      )}
    </div>
  )
}

function SaveSummary({ game }: { game: Game }) {
  const { name, company } = player(game)
  return (
    <div className="title-save">
      <Avatar person={personFor(game, 0)} size={51} />
      <div>
        <div className="title-player">
          <strong title={name}>{name}</strong>
          <span title={company}>{company}</span>
        </div>
        <div className="title-progress">
          {stories[game.chapter].stage} · Dzień {game.day} · {money(game.cash)}
        </div>
      </div>
    </div>
  )
}

export function MainMenu({ campaign }: { campaign: Campaign }) {
  const app = useSyncExternalStore(campaign.subscribe, campaign.snapshot)
  const showPreview = useSyncExternalStore(watchPreviewRoom, () => previewRoom.matches)
  const game = app.mode === "menu" ? campaign.runtime.current().game : undefined
  const [panel, setPanel] = useState<"faq" | "about" | "edit" | null>(null)
  const close = () => setPanel(null)
  const hasGame = !!game
  const actions = useRef<HTMLElement>(null)
  useEffect(() => {
    function move(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return
      const nav = actions.current
      if (!nav || (document.activeElement !== document.body && !nav.contains(document.activeElement))) return
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
      if (!step) return
      const items = Array.from(nav.querySelectorAll<HTMLElement>("button, a"))
      const current = items.findIndex((item) => item === document.activeElement)
      e.preventDefault()
      items[current < 0 && step > 0 ? 0 : (Math.max(0, current) + step + items.length) % items.length].focus()
    }
    window.addEventListener("keydown", move)
    return () => window.removeEventListener("keydown", move)
  }, [])

  if (panel === "edit" && hasGame)
    return (
      <Profile
        initial={player(game)}
        memory={app.memory}
        onCancel={close}
        onSave={(profile) => {
          campaign.updateProfile(profile)
          close()
        }}
      />
    )

  return (
    <main className="title-screen" aria-label="Menu główne">
      <div className="title-stage">
        <div className="title-pane">
          <div className="title-content">
            <div className="title-intro">
              <div className="title-brand">
                <Logo />
                <p>{motto}</p>
              </div>
              {hasGame && <SaveSummary game={game} />}
            </div>
            <nav aria-label="Gra" className="title-actions" ref={actions}>
              <button className="title-primary" onClick={hasGame ? campaign.resume : campaign.setup}>
                <Play fill="currentColor" />
                {hasGame ? "Kontynuuj" : "Nowa gra"}
                <ChevronRight />
              </button>
              {hasGame && (
                <>
                  <button onClick={campaign.setup}>
                    <Plus />
                    Nowa gra
                  </button>
                  <button onClick={() => setPanel("edit")}>
                    <UserRoundPen />
                    Edytuj profil
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  location.hash = "edytor"
                }}
              >
                <DraftingCompass />
                Edytor biur
              </button>
              <a
                href={location.protocol === "file:" ? "./Biura-3D.html" : "./biura/"}
                target={hasGame && (app.memory || app.error || !app.saved) ? "_blank" : undefined}
                rel="noopener"
              >
                <Rotate3D />
                Zwiedź biura 3D
              </a>
              <div className="title-help">
                <button onClick={() => setPanel("faq")}>
                  <BookOpen />
                  FAQ
                </button>
                <button onClick={() => setPanel("about")}>
                  <Info />O grze
                </button>
              </div>
            </nav>
            {(app.memory || app.error) && (
              <div role="alert" className="title-alert">
                <AlertTriangle />
                {app.memory ? (
                  "Gra bez zapisu. Postęp zniknie po zamknięciu karty."
                ) : (
                  <>
                    Błąd zapisu. <button onClick={() => campaign.save()}>Ponów zapis</button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        {showPreview && <Diorama current={game} paused={!!panel} />}
      </div>
      <footer className="title-footer">
        <DeviceOptions campaign={campaign} compact />
        <span className="title-version">v{version}</span>
      </footer>
      {panel === "faq" && (
        <Modal title="FAQ" className="title-faq" close={close}>
          <Rules />
        </Modal>
      )}
      {panel === "about" && (
        <Modal title="O grze" close={close}>
          <About />
        </Modal>
      )}
    </main>
  )
}
