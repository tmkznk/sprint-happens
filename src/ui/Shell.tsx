import { useEffect, useRef } from "react"
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Banknote,
  Building2,
  Check,
  ChevronRight,
  Coins,
  Flag,
  FolderKanban,
  Hammer,
  Pause,
  Play,
  Settings2,
  Star,
  Sun,
  UsersRound,
} from "lucide-react"
import { B } from "../data/balance"
import { defaultIdentity } from "../data/copy"
import { motto } from "../data/labels"
import { player } from "../engine/profile"
import { ResultDialog, StoryDialog } from "./Story"
import { SaveAlert } from "./System"
import { DAY, formattedTime } from "../engine/util"
import { Close, Gauge, IconButton, Locked, Logo } from "./atoms"
import { money, percent } from "./format"
import { EventDialog } from "./EventDialog"
import { Modal } from "./Modal"
import { GoalDialog, RetroDialog } from "./Scrum"
import { Store } from "./Furniture"
import { About, Daily, Debt, Finance, Mission, Plan, Rules, Settings } from "./Management"
import { Projects, Report, ProjectTabs } from "./Projects"
import { lockFor, useUI, type Panel } from "./state"
import { Guidance } from "./Tutorial"
import { Recruitment, Team } from "./Team"
import { Floating, World } from "./World"

const views = {
  projects: Projects,
  team: Team,
  recruit: Recruitment,
  shop: Store,
  mission: Mission,
  finance: Finance,
  settings: Settings,
  faq: Rules,
  about: About,
}
const titles = {
  projects: "Projekty",
  team: "Zespół",
  recruit: "Rekrutacja",
  shop: "Urządź biuro",
  mission: "Cel misji",
  finance: "Finanse",
  settings: "Ustawienia",
  faq: "Zasady gry",
  about: "O grze",
}
const nav = [
  ["office", "Biuro", Building2],
  ["projects", "Projekty", FolderKanban],
  ["team", "Zespół", UsersRound],
  ["shop", "Urządź", Hammer],
  ["finance", "Finanse", Banknote],
  ["mission", "Cel misji", Flag],
] as const

function Header() {
  const { g, panel, open, scene, close, offline, app, campaign } = useUI()
  const { company } = player(g)
  const balance = money(g.cash)
  const warning = panel !== "finance" && (g.deadline !== null || g.cash < 0)
  const width = balance.length >= 12 ? "long" : balance.length >= 10 ? "wide" : undefined
  return (
    <header className="top" data-balance={width}>
      {campaign.exitTest ? (
        <button className="test-return" onClick={campaign.exitTest} aria-label="Wróć do edytora">
          <ArrowLeft /> Edytor
        </button>
      ) : (
        <button
          className="brand"
          aria-label="Sprint Happens! Pokaż biuro"
          onClick={() => {
            close()
            scene.current?.reset()
          }}
        >
          <Logo />
        </button>
      )}
      <div className="motto">
        {g.level ? "Test · " + g.level.name : company === defaultIdentity.company ? motto : company}
      </div>
      <div className="grow" />
      <button
        className={"wallet stat " + (g.cash < 0 ? "danger" : "")}
        onClick={() => open("finance")}
        aria-label={"Budżet firmy " + balance + " · Finanse"}
        aria-describedby={warning ? "budget-warning" : undefined}
      >
        <span className="stat-icon coin">
          <Coins />
        </span>
        <span>
          {warning ? (
            <small className="debt-chip" id="budget-warning">
              {g.deadline !== null ? (
                <>
                  <span>Okres ratunkowy </span>do dnia {g.deadline}
                </>
              ) : (
                "Saldo ujemne"
              )}
            </small>
          ) : (
            <small>Budżet firmy</small>
          )}
          <b>{balance}</b>
        </span>
        {lockFor(g, "finance") && <Locked />}
      </button>
      <button
        className="stat rep"
        onClick={() => open("mission")}
        aria-label={"Reputacja " + g.rep + " na " + B.cap}
      >
        <span className="stat-icon star">
          <Star />
        </span>
        <span>
          <small>Reputacja</small>
          <b>
            {g.rep}
            <em>/{B.cap}</em>
          </b>
        </span>
      </button>
      <IconButton
        label="Ustawienia"
        className={"gear " + (offline.update || app.error ? "dot" : "")}
        onClick={() => open("settings")}
      >
        <Settings2 />
      </IconButton>
    </header>
  )
}
function Navigation() {
  const { panel, open, close, g, placement, scene } = useUI()
  const current = panel === "recruit" ? "team" : placement ? "shop" : (panel ?? "office")
  return (
    <nav className="dock" aria-label="Nawigacja">
      {nav.map(([key, title, Icon]) => {
        const locked = key !== "office" && lockFor(g, key)
        return (
          <button
            key={key}
            className={"nav-item nav-" + key + (current === key ? " chosen" : "")}
            data-guide={key}
            aria-pressed={current === key}
            aria-label={title}
            onClick={() => {
              if (key === "office") {
                close()
                scene.current?.reset()
              } else if (panel === key || (key === "team" && panel === "recruit")) close()
              else open(key)
            }}
          >
            <span className="nav-glyph">
              <Icon />
              {locked ? (
                <Locked />
              ) : key === "projects" && g.board.length > 0 ? (
                <b>{g.board.length}</b>
              ) : null}
            </span>
            <span>{title}</span>
          </button>
        )
      })}
    </nav>
  )
}
function PanelView({ name }: { name: Panel }) {
  const { expanded, setExpanded, close, open, list, filter, active } = useUI()
  const View = views[name]
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (top.current) top.current.scrollTop = 0
  }, [name, list, filter, active?.id])
  const back = name === "recruit" ? "team" : name === "about" || name === "faq" ? "settings" : null
  const touch = useRef<number | null>(null)
  return (
    <aside aria-label={titles[name]} className={"sheet " + (expanded ? "expanded" : "")} key={name}>
      <div
        className="sheet-head"
        onPointerDown={(e) => {
          touch.current = e.clientY
        }}
        onPointerUp={(e) => {
          if (touch.current === null) return
          const dy = e.clientY - touch.current
          if (dy > 35) {
            if (expanded) setExpanded(false)
            else close()
          }
          if (dy < -35) setExpanded(true)
          touch.current = null
        }}
      >
        {back && (
          <IconButton label="Wróć" onClick={() => open(back)}>
            <ArrowLeft />
          </IconButton>
        )}
        {name === "projects" ? (
          <ProjectTabs />
        ) : (
          <>
            <h2>{titles[name]}</h2>
            <div className="grow" />
          </>
        )}
        <IconButton
          className="extend"
          label={expanded ? "Zmniejsz panel" : "Rozwiń panel"}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <ArrowDown /> : <ArrowUp />}
        </IconButton>
        <Close onClick={close} label="Zamknij panel" />
      </div>
      <div className="sheet-body" ref={top}>
        <View />
      </div>
    </aside>
  )
}

const phases = {
  arrival: "Przyjście",
  work: "Praca",
  exit: "Wyjście",
  closed: "Po pracy",
  settled: "Rozliczony",
}
function Day() {
  const { g, session, play, send, close, placement, panel } = useUI()
  const end = g.phase === "closed"
  const dayProgress = percent(g.tick, DAY)
  return (
    <section className={"day " + (panel ? "in-panel" : "")} aria-label="Dzień pracy">
      <div className="time-face">
        <span className="sun">
          <Sun />
        </span>
        <div>
          <span className="day-number">Dzień {g.day}</span>
          <strong>{formattedTime(g)}</strong>
        </div>
      </div>
      <div className="timeline">
        <div className="split">
          <span className="phase">{phases[g.phase]}</span>
          <span>{session.speed === 0 && !end ? "Pauza" : dayProgress + "%"}</span>
        </div>
        <Gauge value={dayProgress} label="Postęp dnia pracy" tone="sunny" />
        <div className="split clock-ends">
          <span>{B.fromHour}:00</span>
          <span>{B.toHour}:00</span>
        </div>
      </div>
      {end ? (
        <button
          className="button yellow settle"
          data-guide="settle"
          onClick={() => {
            close()
            send({ type: "settle" })
          }}
        >
          Rozlicz dzień <ChevronRight />
        </button>
      ) : (
        <div className="speeds">
          {B.speeds.map((speed) => (
            <button
              key={speed}
              aria-label={speed ? "Tempo " + speed + "×" : "Pauza"}
              data-guide={speed === 4 ? "run" : undefined}
              aria-pressed={session.speed === speed}
              disabled={!!(placement && speed)}
              onClick={() => play(speed)}
            >
              {speed === 0 ? (
                <Pause fill="currentColor" />
              ) : (
                <>
                  {lockFor(g, "speed") ? <Locked /> : <Play fill="currentColor" />}
                  {speed}×
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function Dialogs() {
  const { g, dialog, modal, send, close, app, campaign } = useUI()
  const dismiss = () => dialog(null)
  if (g.event) return <EventDialog />
  if (g.sprint?.pending) return <GoalDialog />
  if (g.retro) return <RetroDialog />
  if (modal?.kind === "confirm") {
    const d = modal.data
    return (
      <Modal title={d.title} close={dismiss}>
        <div>{d.body}</div>
        <div className="modal-actions">
          <button className="button ghost" onClick={dismiss}>
            Anuluj
          </button>
          <button
            className={"button " + (d.danger ? "danger" : "yellow")}
            onClick={() => {
              dismiss()
              d.action()
            }}
          >
            {d.label}
          </button>
        </div>
      </Modal>
    )
  }
  if (app.story !== null) return <StoryDialog />
  const recent = g.archive.find((d) => d.id === app.delivery)
  if (recent)
    return (
      <Modal title="Raport z projektu" close={campaign.dismiss}>
        <Report d={recent} />
        <button className="button yellow wide" onClick={campaign.dismiss}>
          Dalej <ArrowRight />
        </button>
      </Modal>
    )
  if (modal?.kind === "delivery")
    return (
      <Modal title="Raport z projektu" close={dismiss}>
        <Report d={modal.data} />
        <button className="button yellow wide" onClick={dismiss}>
          Dalej <ArrowRight />
        </button>
      </Modal>
    )
  if (g.result) return <ResultDialog />
  if (g.phase === "settled" && g.report)
    return (
      <Modal title={"Rozliczono dzień " + g.day}>
        <Daily report={g.report} />
        <Debt game={g} />
        <button
          className="button yellow wide"
          data-guide="nextDay"
          onClick={() => {
            close()
            send({ type: "nextDay" })
          }}
        >
          Następny dzień <ArrowRight />
        </button>
      </Modal>
    )
  return null
}

function Alerts() {
  const { notice, selected } = useUI()
  if (selected && notice?.error) return null
  if (notice)
    return (
      <div role="status" className={"toast " + (notice.error ? "error" : "")}>
        {notice.error ? <AlertTriangle /> : <Check />}
        {notice.body}
      </div>
    )
  return null
}

export function Shell() {
  const { g, panel, expanded, placement, selected, item } = useUI()
  return (
    <div
      className={
        "shell " +
        (g.chapter ? "" : "garage ") +
        (panel ? "panel-open " : "") +
        (expanded ? "full-panel " : "") +
        (placement ? "placing-mode " : "") +
        (selected || item ? "inspecting " : "")
      }
    >
      <Header />
      <div className="sky" aria-hidden="true">
        <div
          className="sunset"
          style={{ opacity: Math.round(Math.max(0, (g.tick / DAY - 0.54) / 0.46) ** 2 * 100) / 100 }}
        />
        <div className="haze" />
        <div className="city" />
        <div className="clouds" />
      </div>
      <Navigation />
      <main
        aria-label={
          (g.level?.name ?? ["Garaż", "Małe biuro", "Duże biuro"][g.chapter]) + " · " + player(g).company
        }
      >
        <World />
        <div className="floating">
          <Floating />
        </div>
        <Day />
      </main>
      {panel && <PanelView name={panel} />}
      <Plan />
      <Alerts />
      <SaveAlert />
      {g.chapter === 0 && <Guidance />}
      <Dialogs />
    </div>
  )
}
