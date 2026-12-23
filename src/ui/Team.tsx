import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  BatteryCharging,
  BriefcaseBusiness,
  ChevronDown,
  ChevronUp,
  CircleUserRound,
  Clock3,
  Coffee,
  Crosshair,
  Heart,
  Monitor,
  Search,
  Trash2,
  UserPlus,
  UserRoundMinus,
  UsersRound,
} from "lucide-react"
import { B } from "../data/balance"
import { contracts, locks, people, prologueBio, tips } from "../data/copy"
import { personFor } from "../engine/profile"
import { fullRole, levelsPL, roleNames } from "../data/labels"
import { needsRole } from "../engine/projects"
import { freeDesks, master, owner, pawel } from "../engine/staff"
import { roles, type Employee } from "../engine/types"
import { dailySalary, warning } from "../engine/util"
import { Avatar, Close, Empty, Gauge, Locked, roleStyle } from "./atoms"
import { energy, happy, money, remaining, status } from "./format"
import { lockFor, useUI, type Filter } from "./state"

function Bio({ id }: { id: number }) {
  const { g } = useUI()
  const p = personFor(g, id),
    level = B.levels[p.level]
  return (
    <details className="more">
      <summary>
        <ChevronDown />O osobie<span> i umiejętnościach</span>
      </summary>
      <p>{!g.chapter && p.id === pawel ? prologueBio : p.bio}</p>
      <p className="note">
        {p.role === "sm"
          ? "Daily " + level.daily + " s"
          : p.role === "pm"
            ? "Premia do pracy +" + level.pm + "%"
            : p.role === "qa"
              ? "Testy " + level.test + " pp/dzień"
              : "Praca " +
                level.work +
                " pp/dzień" +
                (p.role === "design" ? "" : " · Ryzyko błędu " + level.risk + "% na " + B.work.chunk + " pp")}
      </p>
    </details>
  )
}
export function Identity({ id }: { id: number }) {
  const { g } = useUI()
  const p = personFor(g, id)
  return (
    <div className="identity" style={roleStyle(p)}>
      <Avatar person={p} />
      <div>
        <h3>{p.name}</h3>
        <span>
          {levelsPL[p.level]} · {fullRole[p.role]}
        </span>
      </div>
    </div>
  )
}
export function Recruitment({ compact = false }: { compact?: boolean }) {
  const { g, filter, setFilter, hire, hireDesk, open, close } = useUI()
  const desks = freeDesks(g).length
  const candidates = g.market.filter((i) => filter === "all" || people[i].role === filter)
  return (
    <>
      <div className="split">
        {g.chapter > 0 && (
          <label className="select role-select">
            <Search />
            <select
              aria-label="Filtr specjalizacji"
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
            >
              <option value="all">Wszystkie role</option>
              {roles
                .filter((r) => g.chapter === 2 || r !== "sm")
                .map((r) => (
                  <option key={r} value={r}>
                    {roleNames[r]}
                  </option>
                ))}
            </select>
          </label>
        )}
        <span className="pill">
          <Monitor size={14} />
          {hireDesk ? "Biurko #" + hireDesk : "Wolne biurka · " + desks}
        </span>
        {compact && <Close onClick={close} />}
      </div>
      {!desks && (
        <div className="caution">
          <AlertTriangle size={18} />
          <span>Brak wolnego biurka. Nowa osoba pobierze pensję, ale nie będzie pracować.</span>
          <button className="link" onClick={() => open("shop")}>
            Urządź
          </button>
        </div>
      )}
      <div className="cards candidates" key={filter}>
        {candidates.map((id) => {
          const disabled = people[id].role === "sm" && !!master(g)
          return (
            <article key={id} className="card candidate">
              <Identity id={id} />
              <div className="candidate-actions">
                <span className="pay">
                  <strong>{money(dailySalary(id))}</strong> / dzień
                </span>
                <button
                  className="button yellow"
                  data-guide="hire"
                  onClick={() => hire(id)}
                  disabled={disabled || g.cash < 0 || g.phase !== "work"}
                >
                  <UserPlus /> Zatrudnij
                </button>
              </div>
              {disabled && <p className="subtle">Firma ma już Scrum Mastera.</p>}
              <Bio id={id} />
              {g.chapter === 0 && <p className="subtle">{tips.recruit}</p>}
            </article>
          )
        })}
        {!candidates.length && <Empty icon={<CircleUserRound />} heading="Brak dostępnych kandydatów" />}
      </div>
    </>
  )
}

export function Vitals({ e }: { e: Employee }) {
  return (
    <div className="vitals">
      <div>
        <div>
          <BatteryCharging />
          Energia <b>{energy(e)}%</b>
        </div>
        <Gauge label="Energia" value={energy(e)} tone={energy(e) <= B.energy.exhausted ? "red" : "mint"} />
      </div>
      <div>
        <div>
          <Heart />
          Nastrój <b>{happy(e)}%</b>
        </div>
        <Gauge label="Zadowolenie" value={happy(e)} tone={warning(e) ? "red" : "pink"} />
      </div>
    </div>
  )
}
export function Assignment({ e, quick = false }: { e: Employee; quick?: boolean }) {
  const { g, suggested, assign, open } = useUI()
  const role = people[e.id].role
  if (role === "sm") return <div className="note">Prowadzi ceremonie całego zespołu.</div>
  const p = suggested(e)
  if (!g.projects.length)
    return (
      <button className="text-action" onClick={() => open("projects", "offers")}>
        <BriefcaseBusiness /> Zobacz zlecenia
      </button>
    )
  if (p && (quick || g.projects.length === 1))
    return (
      <button
        className="button yellow wide assign"
        data-guide="assign"
        disabled={g.phase !== "work"}
        onClick={() => assign(e.id, p.id)}
      >
        <BriefcaseBusiness />
        <span>Przydziel · {contracts[p.template].name}</span>
        <ArrowRight />
      </button>
    )
  return (
    <label className="field">
      <span>Projekt</span>
      <select
        data-guide="chose"
        value={e.project ?? ""}
        aria-label={"Projekt · " + personFor(g, e.id).name}
        disabled={g.phase !== "work"}
        onChange={(ev) => assign(e.id, ev.currentTarget.value ? Number(ev.currentTarget.value) : null)}
      >
        <option value="">Bez przydziału</option>
        {g.projects.map((v) => (
          <option key={v.id} value={v.id}>
            {contracts[v.template].name}
            {needsRole(v, role) ? "" : " · brak zadań"}
          </option>
        ))}
      </select>
    </label>
  )
}

function DeskHelp({ e }: { e: Employee }) {
  const { g, send, begin, toast } = useUI()
  if (e.desk !== null || g.phase !== "work") return null
  const free = freeDesks(g)[0],
    stored = g.storage.find((f) => f.kind === "desk")
  return (
    <button
      className="caution desk-help"
      onClick={() => {
        if (!free) return begin({ kind: "desk", storage: stored?.id })
        if (send({ type: "desk", id: e.id, desk: free.id })) toast("Przydzielono biurko #" + free.id + ".")
      }}
    >
      <Monitor />
      <span className="grow">Brak biurka</span>
      {free ? "Przydziel #" + free.id : stored ? "Ustaw z magazynu" : "Kup biurko"}
      <ArrowRight />
    </button>
  )
}
function Warning({ e }: { e: Employee }) {
  const { g } = useUI()
  return (
    <>
      {warning(e) && (
        <div className="caution">
          <Clock3 />
          Chce odejść! Popraw warunki pracy. Pozostało {remaining(e)} s.
        </div>
      )}
      <DeskHelp e={e} />
      {e.pathError && <p className="bad">{status(g, e)}. Udrożnij przejście lub wskaż wolne pole.</p>}
    </>
  )
}
export function EmployeeCard({ e, onsite = false }: { e: Employee; onsite?: boolean }) {
  const { g, fire, send, select, open, toast } = useUI()
  const p = personFor(g, e.id)
  return (
    <article className={"card employee " + (onsite ? "onsite" : "")}>
      <Identity id={p.id} />
      <div className="wrap">
        <span className="pill">{status(g, e)}</span>
        {e.crunch && <span className="pill red">Crunch</span>}
        {e.daily && <span className="pill">Po daily +{B.scrum.dailyBonus}%</span>}
      </div>
      <Vitals e={e} />
      <Warning e={e} />
      <Assignment e={e} />
      <div className="split small">
        <span>{money(dailySalary(e.id))} / dzień</span>
        <span>{p.smokes ? "Pali · " + p.smokes + " dziennie" : "Nie pali"}</span>
      </div>
      <label className="field">
        <span>Biurko</span>
        <select
          value={e.desk ?? ""}
          disabled={g.phase !== "work"}
          aria-label={"Biurko · " + p.name}
          onChange={(ev) =>
            send({ type: "desk", id: e.id, desk: ev.target.value ? Number(ev.target.value) : null })
          }
        >
          <option value="">Bez biurka</option>
          {g.furniture
            .filter((f) => f.kind === "desk")
            .map((d) => {
              const assigned = owner(g, d.id)
              return (
                <option key={d.id} value={d.id} disabled={!!assigned && assigned.id !== e.id}>
                  #{d.id} · {assigned ? personFor(g, assigned.id).name : "Wolne"}
                </option>
              )
            })}
        </select>
      </label>
      {p.role !== "sm" && e.project === null && g.projects.length > 1 && (
        <button className="link" onClick={() => open("projects", "active")}>
          Pokaż projekty
        </button>
      )}
      <Bio id={p.id} />
      <div className="split">
        {!onsite && (
          <button className="button ghost" disabled={e.cell === null} onClick={() => select(e.id)}>
            <Crosshair /> Pokaż w biurze
          </button>
        )}
        {onsite && <span className="small">Dotknij celu w biurze, by wydać rozkaz.</span>}
        {g.chapter > 0 ? (
          <button className="text-action bad" disabled={g.phase !== "work"} onClick={() => fire(e)}>
            <Trash2 />
            Zwolnij
          </button>
        ) : (
          <button className="text-action subtle" onClick={() => toast(locks["Pozostałe"], true)}>
            <Locked />
            Zwolnij
          </button>
        )}
      </div>
    </article>
  )
}

export function Team() {
  const { g, recruit, active } = useUI()
  const order = [...g.staff].sort(
    (a, b) =>
      Number(!!b.project && b.project === active?.id) - Number(!!a.project && a.project === active?.id),
  )
  return (
    <>
      <div className="split">
        <span className="small">Osoby · {g.staff.length}</span>
        <button className="button yellow" data-guide="recruit" onClick={() => recruit()}>
          <UserPlus />
          Rekrutacja{lockFor(g, "recruit") && <Locked />}
        </button>
      </div>
      {order.length ? (
        <div className="cards">
          {order.map((e) => (
            <EmployeeCard key={e.id} e={e} />
          ))}
        </div>
      ) : (
        <Empty icon={<UsersRound />} heading="Czas zebrać zespół">
          <p>Dotknij też wolnego biurka w biurze, żeby wybrać kandydata.</p>
        </Empty>
      )}
      {g.departed.length > 0 && (
        <details className="more">
          <summary>
            <ChevronDown />
            Historia odejść · {g.departed.length}
          </summary>
          {[...g.departed].reverse().map((d) => (
            <p key={d.id}>
              Dzień {d.day} · {personFor(g, d.id).name} · {d.reason === "quit" ? "Odejście" : "Zwolnienie"}
            </p>
          ))}
        </details>
      )}
    </>
  )
}

export function SelectedPerson({ e }: { e: Employee }) {
  const { g, full, setFull, close, suggested, send, open, setActiveId, notice, fire, active, assign } =
    useUI()
  const p = personFor(g, e.id),
    project = g.projects.find((v) => v.id === e.project)
  const transfer =
    g.phase === "work" &&
    project &&
    active &&
    active.id !== project.id &&
    needsRole(active, p.role) &&
    !(p.role === "pm" && g.staff.some((a) => a.project === active.id && people[a.id].role === "pm"))
  const actions = [
    { kind: "desk", label: "Biurko", icon: Monitor },
    { kind: "coffee", label: "Kawa", icon: Coffee },
    { kind: "couch", label: "Kanapa", icon: Armchair },
  ]
  return (
    <div className={"float-card person-bar " + (full ? "large" : "")}>
      <div className="row">
        <button className="person-summary" aria-expanded={full} onClick={() => setFull(!full)}>
          <Avatar person={p} size={38} />
          <div>
            <b>{p.name}</b>
            <span>{status(g, e)}</span>
          </div>
          <span className="energy">
            <BatteryCharging />
            {energy(e)}%
          </span>
          {full ? <ChevronDown /> : <ChevronUp />}
        </button>
        {g.chapter > 0 && g.phase === "work" && (
          <button
            className="fast-fire"
            title="Zwolnij"
            aria-label={"Zwolnij · " + p.name}
            onClick={() => fire(e)}
          >
            <UserRoundMinus />
          </button>
        )}
        <Close onClick={close} />
      </div>
      {notice?.error && (
        <div role="status" className="order-error">
          <AlertTriangle />
          {notice.body}
        </div>
      )}
      {full ? (
        <EmployeeCard e={e} onsite />
      ) : (
        <>
          {warning(e) && <div className="bad small">Chce odejść! Popraw warunki pracy. {remaining(e)} s</div>}
          <DeskHelp e={e} />
          {transfer && (
            <button className="button yellow wide assign" onClick={() => assign(e.id, active.id)}>
              <BriefcaseBusiness />
              <span>Przenieś do · {contracts[active.template].name}</span>
              <ArrowRight />
            </button>
          )}
          {suggested(e) ? (
            <Assignment e={e} quick />
          ) : (
            <div className="row small-actions">
              {project && (
                <button
                  className="link truncate"
                  onClick={() => {
                    setActiveId(project.id)
                    open("projects", "active")
                  }}
                >
                  {contracts[project.template].name}
                </button>
              )}
              {actions.map((a) => {
                const f = g.furniture.find((f) => f.kind === a.kind && (a.kind !== "desk" || f.id === e.desk))
                return f ? (
                  <button
                    key={f.id}
                    className="small-btn"
                    aria-label={a.label}
                    title={a.label}
                    disabled={g.phase !== "work"}
                    onClick={() => send({ type: "order", id: e.id, target: { item: f.id } })}
                  >
                    <a.icon />
                    {!project && a.label}
                  </button>
                ) : null
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
