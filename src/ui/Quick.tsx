import { useRef, useState, type PointerEvent, type MouseEvent } from "react"
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  ChevronLeft,
  ChevronRight,
  Info,
  Monitor,
  Plus,
  Users,
  X,
  Wrench,
} from "lucide-react"
import { B } from "../data/balance"
import { contracts, people } from "../data/copy"
import { personFor } from "../engine/profile"
import { levelsPL, roleNames, badge } from "../data/labels"
import { coverage, missingRoles, needsRole, outstanding, repairStats } from "../engine/projects"
import { freeDesks, master } from "../engine/staff"
import { roles, techRoles, type Project, type Role } from "../engine/types"
import { dailySalary, TEST } from "../engine/util"
import { Avatar, Close, IconButton } from "./atoms"
import { money, percent } from "./format"
import { Offer } from "./Projects"
import { useUI } from "./state"

// Przesunięcie może zacząć się na aktywnym przycisku. Pochłaniamy kliknięcie
// kończące gest, zachowując możliwość normalnego kliknięcia i użycia klawiatury.
export function useSwipe(move: (delta: number) => void) {
  const touch = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  return {
    onPointerDown(e: PointerEvent) {
      swiped.current = false
      touch.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null
    },
    onPointerCancel() {
      touch.current = null
    },
    onClickCapture(e: MouseEvent) {
      if (swiped.current && e.detail) {
        e.preventDefault()
        e.stopPropagation()
        swiped.current = false
      }
    },
    onPointerUp(e: PointerEvent) {
      const start = touch.current
      touch.current = null
      if (!start) return
      const dx = e.clientX - start.x,
        dy = e.clientY - start.y
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) {
        swiped.current = true
        move(dx < 0 ? 1 : -1)
      }
    },
  }
}

/** Skrót pod sceną korzysta z dokładnie tych samych warunków co pełna tablica. */
export function QuickBoard() {
  const { g, close, open } = useUI()
  const [index, show] = useState(0)
  const n = g.board.length,
    i = index % n
  const move = (d: number) => show((i + d + n) % n)
  const swipe = useSwipe(move)
  return (
    <section className="float-card quick-board" aria-label="Oferty w biurze" {...swipe}>
      <div className="split quick-head">
        <button className="link" onClick={() => open("projects", "offers")}>
          Tablica zleceń
        </button>
        {n > 1 && (
          <div className="row">
            <IconButton label="Poprzednie zlecenie" onClick={() => move(-1)}>
              <ChevronLeft />
            </IconButton>
            <span aria-live="polite">
              {i + 1} / {n}
            </span>
            <IconButton label="Następne zlecenie" onClick={() => move(1)}>
              <ChevronRight />
            </IconButton>
          </div>
        )}
        <Close onClick={close} />
      </div>
      <Offer id={g.board[i]} key={g.board[i]} />
    </section>
  )
}

export function RoleMenu({ p }: { p?: Project }) {
  const { g, hireDesk, close, shortlist, recruit, select, send, toast } = useUI()
  const unseated = g.staff.find((e) => e.desk === null)
  return (
    <section className="float-card shortlist" aria-label="Wybór roli">
      <div className="row">
        <div className="grow">
          <h3>{hireDesk ? "Wolne biurko #" + hireDesk : "Dobierz do projektu"}</h3>
          <p className="subtle">{p ? contracts[p.template].name : "Wybierz specjalizację"}</p>
        </div>
        <Close onClick={close} />
      </div>
      {hireDesk && unseated && (
        <button
          className="text-action"
          onClick={() => {
            if (send({ type: "desk", id: unseated.id, desk: hireDesk })) {
              close()
              toast("Przydzielono biurko #" + hireDesk + ".")
            }
          }}
        >
          <Monitor />
          Daj biurko · {personFor(g, unseated.id).name}
        </button>
      )}
      <div className="role-menu">
        {roles
          .filter((role) => role !== "sm" || g.chapter === 2)
          .map((role) => {
            const team = g.staff.filter((e) => people[e.id].role === role)
            const current =
              role === "sm"
                ? master(g)
                : role === "pm" && p
                  ? team.find((e) => e.project === p.id)
                  : undefined
            const hasJob = p && needsRole(p, role)
            return (
              <button
                key={role}
                className={"pill role-" + role}
                onClick={() => (current ? select(current.id) : shortlist(role, hireDesk ?? undefined))}
              >
                <span>{roleNames[role]}</span>
                <small>
                  {current
                    ? "Pokaż"
                    : hasJob
                      ? team.filter((e) => e.project === p!.id).length + " w projekcie"
                      : team.length + " w firmie"}
                </small>
              </button>
            )
          })}
      </div>
      <div className="split">
        <span className="small">
          <Monitor /> Wolne biurka · {freeDesks(g).length}
        </span>
        <button className="link" onClick={() => recruit(undefined, hireDesk ?? undefined)}>
          <Users />
          Pełna lista
        </button>
      </div>
    </section>
  )
}

export function Shortlist({ role, p }: { role: Role; p?: Project }) {
  const { g, hire, hireDesk, close, recruit, begin, open, shortlist, assign } = useUI()
  const project =
    p &&
    needsRole(p, role) &&
    !(role === "pm" && g.staff.some((a) => people[a.id].role === role && a.project === p.id))
      ? p
      : null
  const team = project ? g.staff.filter((a) => people[a.id].role === role && a.project !== project.id) : []
  const [info, details] = useState<number | null>(null)
  const candidates = g.market.filter((id) => people[id].role === role)
  const free = freeDesks(g).length
  const person = info === null ? null : people[info]
  const level = person && B.levels[person.level]
  const desk = g.storage.find((f) => f.kind === "desk")
  return (
    <section className="float-card shortlist" aria-label="Zatrudnij do projektu">
      <div className="row">
        <div className="grow">
          <h3>
            {roleNames[role]} · {project ? "zatrudnij do projektu" : "rekrutacja"}
          </h3>
          {project && <div className="subtle">{contracts[project.template].name}</div>}
        </div>
        <Close onClick={close} />
      </div>
      {project && team.length > 0 && (
        <div className="internal-hires">
          {team.map((a) => {
            const previous = g.projects.find((t) => t.id === a.project)
            return (
              <button className="staff-choice" key={a.id} onClick={() => assign(a.id, project.id)}>
                <Avatar person={personFor(g, a.id)} size={29} />
                <span className="grow">
                  <b>{personFor(g, a.id).name}</b>
                  <small>
                    {previous ? contracts[previous.template].name : "Wolna osoba"}
                    {a.desk === null ? " · bez biurka" : ""}
                  </small>
                </span>
                {previous ? "Przenieś" : "Przydziel"}
                <ArrowRight />
              </button>
            )
          })}
        </div>
      )}
      {!candidates.length && <p className="subtle">Brak dostępnych kandydatów.</p>}
      {!!candidates.length && !free && (
        <div className="caution">
          <AlertTriangle />
          <span>Bez biurka osoba pobiera pensję i nie pracuje.</span>
          <button className="link" onClick={() => begin({ kind: "desk", storage: desk?.id })}>
            {desk ? "Ustaw" : "Kup"} biurko
          </button>
        </div>
      )}
      {g.cash < 0 && (
        <button className="caution" onClick={() => open("finance")}>
          Saldo ujemne · sprawdź finanse <ArrowRight />
        </button>
      )}
      <div className="picks">
        {candidates.map((id) => {
          const c = people[id]
          return (
            <article className="pick" key={id}>
              <button
                className="pick-info"
                aria-expanded={info === id}
                aria-label={"O osobie · " + c.name}
                onClick={() => details(info === id ? null : id)}
              >
                <Avatar person={c} size={39} />
                <Info />
                <b>{c.name}</b>
                <span>{levelsPL[c.level]}</span>
              </button>
              <div className="pick-pay">{money(dailySalary(id))} / dzień</div>
              <button
                className="button yellow wide"
                aria-label={(project ? "Zatrudnij i przydziel · " : "Zatrudnij · ") + c.name}
                disabled={g.cash < 0 || g.phase !== "work"}
                onClick={() => hire(id, project?.id)}
              >
                Zatrudnij
              </button>
            </article>
          )
        })}
      </div>
      {person && level && (
        <div className="pick-bio">
          <b>
            {person.name} ·{" "}
            {role === "sm"
              ? "Daily " + level.daily + " s"
              : role === "pm"
                ? "Premia +" + level.pm + "%"
                : role === "qa"
                  ? "Testy " + level.test + " pp/dzień"
                  : "Praca " + level.work + " pp/dzień"}
            {techRoles.some((r) => r === role) && " · ryzyko " + level.risk + "%"}
          </b>
          <p>{person.bio}</p>
        </div>
      )}
      <div className="split">
        <button className="link" onClick={() => shortlist(undefined, hireDesk ?? undefined)}>
          <ChevronLeft />
          Role
        </button>
        <span className="small">
          <Monitor /> {hireDesk ? "Biurko #" + hireDesk : "Wolne · " + free}
        </span>
        <button className="link" onClick={() => recruit(role, hireDesk ?? undefined)}>
          <Users />
          Pełna lista
        </button>
      </div>
    </section>
  )
}
export function ScopeStrip({ p }: { p: Project }) {
  const { g, shortlist, select, open, repairs, setRepairsId } = useUI()
  const missing = missingRoles(g, p)
  const bugs = p.pieces.filter(outstanding).length
  const roles: Role[] = techRoles.filter((r) => p.tech[r].need)
  roles.push("qa")
  function inspect(role: Role) {
    const same = g.staff.filter((a) => people[a.id].role === role)
    const employee =
      same.find((a) => a.project === p.id && a.desk !== null) ??
      same.find((a) => a.project === p.id) ??
      same.find((a) => a.project === null)
    if (g.phase !== "work") return open("projects", "active")
    if (employee) return select(employee.id)
    shortlist(role)
  }
  if (repairs)
    return (
      <div className="repair-strip">
        <div className="row">
          <b>
            <Bug /> Do naprawy · {bugs}
          </b>
          <button className="link" onClick={() => inspect("qa")}>
            {p.pieces.some((f) => f.tested === TEST) ? "QA · " + coverage(p) + "%" : "QA · brak testów"}
          </button>
          <IconButton label="Zamknij naprawy" onClick={() => setRepairsId(null)}>
            <X />
          </IconButton>
        </div>
        <p className="repair-note">Programiści naprawiają błędy po napisaniu swojej części kodu.</p>
        <div className="repair-roles">
          {techRoles.map((role) => {
            const fixes = repairStats(p, role)
            if (!fixes.pending) return null
            const scope = p.tech[role]
            const staff = g.staff.filter((a) => a.project === p.id && people[a.id].role === role)
            const status = !staff.length
              ? "+ Dobierz"
              : !staff.some((a) => a.desk !== null)
                ? "Brak biurka"
                : scope.done < scope.need
                  ? "Kod " + percent(scope.done, scope.need) + "%"
                  : "Naprawa " + fixes.percent + "%"
            return (
              <button
                key={role}
                className={"pill role-" + role}
                onClick={() => inspect(role)}
                aria-label={roleNames[role] + " · do naprawy " + fixes.pending + " · " + status}
              >
                <b>
                  <span className="spelled">{roleNames[role]}</span>
                  <span className="abbrev">{badge[role]}</span> · {fixes.pending}
                </b>
                {scope.done === scope.need && !missing.includes(role) ? (
                  <span className="repair-progress">
                    <span className="spelled">Naprawa </span>
                    <Wrench className="abbrev" />
                    {fixes.percent}%
                  </span>
                ) : (
                  <span>{status}</span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    )
  return (
    <div className={"scope-strip " + (roles.length + Number(!!bugs) > 4 ? "dense" : "")}>
      {roles.map((r) => {
        const plus =
          r === "qa"
            ? !g.staff.some((a) => a.project === p.id && people[a.id].role === "qa")
            : missing.includes(r as (typeof techRoles)[number])
        const scope = techRoles.includes(r as (typeof techRoles)[number])
          ? p.tech[r as (typeof techRoles)[number]]
          : null
        const pct = scope ? percent(scope.done, scope.need) : coverage(p)
        return (
          <button
            key={r}
            className={"pill role-" + r + (plus ? " hiring" : "")}
            onClick={() => inspect(r)}
            aria-label={roleNames[r] + " · " + pct + "%" + (plus ? " · brak obsady" : "")}
          >
            <span>{roleNames[r]}</span>
            {plus ? <Plus /> : <b>{pct}%</b>}
          </button>
        )
      })}
      {bugs > 0 && (
        <button
          className="pill red"
          aria-label={"Wykryte błędy · " + bugs}
          title="Pokaż naprawy w biurze"
          onClick={() => (g.phase === "work" ? setRepairsId(p.id) : open("projects", "active"))}
        >
          <Bug />
          {bugs}
        </button>
      )}
    </div>
  )
}
