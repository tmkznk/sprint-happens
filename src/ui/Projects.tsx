import {
  ArrowRight,
  BriefcaseBusiness,
  Bug,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  FileCheck2,
  FolderOpen,
  Paintbrush,
  Plus,
  SearchCheck,
  UsersRound,
} from "lucide-react"
import { B, terms } from "../data/balance"
import { contracts, people } from "../data/copy"
import { personFor } from "../engine/profile"
import { prologueInterrupted } from "../engine/prologue"
import { customer, roleNames } from "../data/labels"
import {
  complete,
  coverage,
  designRating,
  designScore,
  missingRoles,
  outstanding,
  payout,
  pmBonus,
  repairStats,
  technical,
} from "../engine/projects"
import { techRoles, type Delivery, type Project, type Tech } from "../engine/types"
import { PP, TEST } from "../engine/util"
import { Avatar, Empty, Gauge, Line, Segments } from "./atoms"
import { firstName, money, number, percent, points, progress, sign } from "./format"
import { useUI, type List } from "./state"
import { RetryPrologue } from "./Tutorial"

export function ProjectTabs() {
  const { g, list, setList } = useUI()
  const items: [List, string][] = [
    ["active", "W toku " + g.projects.length],
    ["offers", "Zlecenia " + g.board.length],
    ["archive", "Archiwum"],
  ]
  return <Segments active={list} onSelect={setList} items={items} />
}

export function Projects() {
  const { g, list, setList, active } = useUI()
  const projects = [...g.projects].sort((a, b) =>
    a.id === active?.id ? -1 : b.id === active?.id ? 1 : a.due - b.due,
  )
  return (
    <>
      <div className="cards" key={list}>
        {list === "offers" &&
          (g.board.length ? (
            g.board.map((id) => <Offer key={id} id={id} />)
          ) : (
            <Empty icon={<BriefcaseBusiness />} heading="Brak nowych zleceń">
              <p>Tablica uzupełni się jutro.</p>
            </Empty>
          ))}
        {list === "active" &&
          (projects.length ? (
            projects.map((p, i) => <ProjectCard p={p} key={p.id} primary={!i} />)
          ) : (
            <Empty icon={<FolderOpen />} heading="Brak projektów w toku">
              <button className="button yellow" onClick={() => setList("offers")}>
                Zobacz zlecenia <ArrowRight />
              </button>
            </Empty>
          ))}
        {list === "archive" &&
          (g.archive.length ? (
            [...g.archive].reverse().map((d) => <History key={d.id} d={d} />)
          ) : (
            <Empty icon={<FileCheck2 />} heading="Tu trafią raporty po oddaniu projektów" />
          ))}
      </div>
    </>
  )
}

export function Offer({ id }: { id: number }) {
  const { g, accept } = useUI()
  const t = terms[id],
    c = contracts[id]
  const bonus = designRating(t.design)
  return (
    <article className="card offer">
      <div className="split eyebrow">
        <span>{g.chapter ? "Poziom " + t.level : customer}</span>
        <b>
          <Clock3 size={14} /> {t.days} dni · do dnia {g.day + t.days}
        </b>
      </div>
      <h3>{c.name}</h3>
      <div className="wrap">
        {techRoles
          .filter((r) => t.tech[r] > 0)
          .map((r) => (
            <span className={"pill role-" + r} key={r}>
              {roleNames[r]} {t.tech[r]} pp
            </span>
          ))}
        {t.design > 0 && (
          <span className="pill role-design">
            <Paintbrush size={12} />
            Design {t.design} pp · +{bonus} rep.
          </span>
        )}
      </div>
      <div className="payments">
        <div>
          Wynagrodzenie<b>{money(t.pay)}</b>
        </div>
        <div>
          Zaliczka od razu<b className="good">+{money(t.advance)}</b>
        </div>
      </div>
      <div className="subtle">
        Kara {money(t.penalty)}/dzień.{t.design ? " Design opcjonalny." : " Bez designu."}
      </div>
      <details className="more">
        <summary>
          <ChevronDown />
          Opis zlecenia
        </summary>
        <p>{c.description}</p>
      </details>
      <button
        className="button yellow wide"
        data-guide="accept"
        disabled={g.phase !== "work"}
        onClick={() => accept(id)}
      >
        Przyjmij zlecenie <ArrowRight />
      </button>
    </article>
  )
}

export function Deadline({ p }: { p: Project }) {
  const { g } = useUI()
  const left = p.due - g.day
  return (
    <span className={"deadline " + (left < 0 ? "bad" : left === 0 ? "warn" : "")}>
      <Clock3 />
      {left < 0 ? "Po terminie · " + -left + " d" : left === 0 ? "Termin dziś" : "Do dnia " + p.due}
    </span>
  )
}
function TechLine({ p, role }: { p: Project; role: Tech }) {
  const { g, recruit, select } = useUI()
  const scope = p.tech[role],
    pct = percent(scope.done, scope.need)
  const missing = missingRoles(g, p).includes(role)
  const available = g.staff.find((e) => e.project !== p.id && people[e.id].role === role)
  const fixes = repairStats(p, role)
  const assigned = g.staff.filter((e) => e.project === p.id && people[e.id].role === role)
  return (
    <div className="scope">
      <div className="split">
        <b>{roleNames[role]}</b>
        <span>
          {points(scope.done)} / {points(scope.need)} pp · <b>{pct}%</b>
        </span>
      </div>
      <Gauge value={pct} label={roleNames[role]} />
      <div className="wrap">
        {assigned.map((e) => (
          <button key={e.id} className="person-link" onClick={() => select(e.id)}>
            <Avatar person={personFor(g, e.id)} size={22} />
            {firstName(g, e.id)}
            {e.desk === null ? " · bez biurka" : ""}
          </button>
        ))}
        {fixes.pending > 0 && (
          <span className="bad">
            <Bug size={14} /> {fixes.pending} · naprawa {fixes.percent}%
          </span>
        )}
        {missing && !assigned.length && (
          <button className="text-action" onClick={() => (available ? select(available.id) : recruit(role))}>
            <Plus /> {available ? "Przydziel osobę" : "Zatrudnij · " + roleNames[role]}
          </button>
        )}
      </div>
    </div>
  )
}

export function ProjectCard({ p, primary }: { p: Project; primary: boolean }) {
  const { g, deliver, open, setActiveId } = useUI()
  if (prologueInterrupted(g)) return <RetryPrologue />
  const t = terms[p.template],
    team = g.staff.filter((e) => e.project === p.id)
  const found = p.pieces.filter(outstanding).length
  const tested = p.pieces.some((f) => f.tested === TEST)
  const pm = pmBonus(g, p)
  const ready = complete(p)
  return (
    <article className="card project">
      <div className="split eyebrow">
        <Deadline p={p} />
        <b className="good">{money(payout(p, g.day))} do wypłaty</b>
      </div>
      <h3>{contracts[p.template].name}</h3>
      <div className="wrap subtle">
        <span className="pill">
          <SearchCheck size={14} />
          {tested ? "Pokrycie " + coverage(p) + "%" : "Jakość niezweryfikowana."}
        </span>
        <span className={"pill " + (found ? "red" : "")}>
          <Bug size={14} /> {found} do naprawy
        </span>
        {g.sprint?.goal === p.id && <span className="pill">Cel sprintu +{B.scrum.goalBonus}%</span>}
        {pm > 0 && <span className="pill">PM +{pm}%</span>}
      </div>
      {ready && (
        <button
          className="button yellow wide"
          data-guide="deliver"
          onClick={() => deliver(p)}
          disabled={g.phase === "arrival" || g.phase === "settled"}
        >
          <Check />
          Oddaj projekt
        </button>
      )}
      <details className="more" open={primary || undefined}>
        <summary>
          <ChevronDown />
          Zakresy · {progress(p)}% z {points(technical(p))} pp
        </summary>
        {techRoles
          .filter((r) => p.tech[r].need > 0)
          .map((r) => (
            <TechLine key={r} role={r} p={p} />
          ))}
        {!!t.design && (
          <div className="scope">
            <div className="split">
              <b>
                Design +{designScore(p)} / {designRating(t.design)} rep.
              </b>
              <span>
                {points(p.design)} / {t.design} pp
              </span>
            </div>
            <Gauge label="Design" value={percent(p.design, t.design * PP)} tone="pink" />
          </div>
        )}
      </details>
      <button
        className="jump"
        onClick={() => {
          setActiveId(p.id)
          open("team")
        }}
      >
        <UsersRound />
        <span>Zespół projektu · {team.length}</span>
        <ChevronRight />
      </button>
      <details className="more">
        <summary>
          <ChevronDown />
          Warunki i zespół
        </summary>
        <Line label="Wynagrodzenie">{money(p.pay)}</Line>
        <Line label="Wypłacona zaliczka">{money(t.advance)}</Line>
        <Line label="Termin">Dzień {p.due}</Line>
        <Line label="Kara za dzień">{money(t.penalty)}</Line>
        <Line label="Premia PM">+{pm}%</Line>
        {team.map((e) => (
          <Line key={e.id} label={roleNames[people[e.id].role]}>
            {personFor(g, e.id).name}
          </Line>
        ))}
        <p>{contracts[p.template].description}</p>
      </details>
      {!ready && (
        <button className="button ghost wide" disabled>
          Oddaj projekt · {progress(p)}%
        </button>
      )}
    </article>
  )
}
function History({ d }: { d: Delivery }) {
  const { dialog } = useUI()
  return (
    <button className="card history" onClick={() => dialog({ kind: "delivery", data: d })}>
      <span className="eyebrow">
        Dzień {d.day} · {d.late ? d.late + " d po terminie" : "W terminie"}
      </span>
      <strong>{contracts[d.template].name}</strong>
      <span className="split">
        {money(d.payout)}
        <span className={d.delta < 0 ? "bad" : "good"}>
          {sign(d.delta)} rep. <ChevronRight size={17} />
        </span>
      </span>
    </button>
  )
}
export function Report({ d }: { d: Delivery }) {
  return (
    <div className="report">
      <span className="eyebrow">
        Oddano w dniu {d.day} · termin w dniu {d.due}
      </span>
      <h3>{contracts[d.template].name}</h3>
      <Line label="Zakres techniczny">{number(d.volume)} pp</Line>
      <Line label="Pokrycie testami">{d.coverage}%</Line>
      <Line label="Naprawione błędy">{d.repaired}</Line>
      <Line label="Wykryte i nienaprawione">{d.bugs - d.hidden}</Line>
      <Line label="Ukryte błędy" tone={d.hidden ? "bad" : ""}>
        {d.hidden}
      </Line>
      <hr />
      <Line label={d.late ? "Spóźnienie · " + d.late + " d" : "W terminie"}>{sign(d.timing)}</Line>
      <Line label="Jakość">{sign(d.quality)}</Line>
      <Line label="Design">{sign(d.design)}</Line>
      <Line label={"Reputacja (" + sign(d.delta) + ")"} tone={d.delta < 0 ? "bad" : "good"}>
        {d.before} → {d.after} / {B.cap}
      </Line>
      <hr />
      <Line label="Wynagrodzenie">{money(d.pay)}</Line>
      <Line label="Zaliczka">−{money(terms[d.template].advance)}</Line>
      {!!d.late && (
        <Line label="Kara naliczona" tone="bad">
          {money(-d.late * terms[d.template].penalty)}
        </Line>
      )}
      <div className="total">
        <b>Wypłata</b>
        <strong>{money(d.payout)}</strong>
      </div>
    </div>
  )
}
