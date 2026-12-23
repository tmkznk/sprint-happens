import {
  ArrowRight,
  Banknote,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Info,
  Star,
  Target,
  UserPlus,
  TrendingUp,
  Wallet,
} from "lucide-react"
import { B } from "../data/balance"
import licenses from "../../LICENCJE.txt?raw"
import { contracts, faq, faqIntro, goals, stories, tips } from "../data/copy"
import { author, motto, roleNames, version } from "../data/labels"
import { today } from "../engine/economy"
import { player } from "../engine/profile"
import { complete } from "../engine/projects"
import type { DailyReport, Entry, Game } from "../engine/types"
import { CoffeeLink, Gauge, Jump, Line, Logo, Section } from "./atoms"
import { ChapterImage } from "./ChapterImage"
import { money, movingIn, number, officeAside, percent, progress, sign } from "./format"
import { Deadline } from "./Projects"
import { TutorialStep } from "./Tutorial"
import { SprintStatus } from "./Scrum"
import { System } from "./System"
import { useUI } from "./state"

export function Debt({ game: g }: { game: Game }) {
  if (g.deadline === null)
    return g.cash < 0 ? (
      <div className="caution">Ujemne saldo. Zakupy i zatrudnianie są wstrzymane.</div>
    ) : null
  return (
    <div className="caution">
      Okres ratunkowy do końca dnia {g.deadline}. Po rozliczeniu musisz mieć co najmniej 0 zł.
    </div>
  )
}
export function Daily({ report: d }: { report: DailyReport }) {
  return (
    <div className="report">
      <Line label="Wpływy" tone="good">
        +{money(d.income)}
      </Line>
      <Line label="Pensje">{money(-d.salary || 0)}</Line>
      <Line label="Utrzymanie biura">{money(-d.rent || 0)}</Line>
      <Line label="Pozostałe wydatki">{money(d.salary + d.rent - d.expense)}</Line>
      <Line label="Wynik dnia" tone={d.income < d.expense ? "bad" : "good"}>
        {money(d.income - d.expense)}
      </Line>
      {d.goal && (
        <p className="note">
          {d.goal === "won" ? "Cel sprintu osiągnięty." : "Cel sprintu nieosiągnięty."} Reputacja{" "}
          {sign(d.goal === "won" ? B.scrum.gainRep : B.scrum.loseRep)}, zadowolenie{" "}
          {sign(d.goal === "won" ? B.scrum.gainMood : B.scrum.loseMood)}.
        </p>
      )}
      <div className={"total " + (d.balance < 0 ? "negative" : "")}>
        <b>Saldo końcowe</b>
        <strong>{money(d.balance)}</strong>
      </div>
    </div>
  )
}
const ledgerNames: Record<Entry["type"], string> = {
  capital: "Kapitał startowy",
  advance: "Zaliczka",
  payout: "Wypłata za projekt",
  buy: "Zakup mebla",
  sale: "Sprzedaż mebla",
  salary: "Pensje",
  rent: "Utrzymanie biura",
  event: "Zdarzenie",
}
export function Finance() {
  const { g } = useUI()
  const t = today(g)
  return (
    <>
      <div className="wallet-card">
        <span className="eyebrow">
          <Wallet size={16} />
          Saldo firmy {player(g).company}
        </span>
        <strong>{money(g.cash)}</strong>
        <div className="split">
          <span>Po dzisiejszych kosztach</span>
          <b>{money(t.forecast)}</b>
        </div>
      </div>
      <Debt game={g} />
      <Section title={"Dzisiaj · dzień " + g.day}>
        <Line label="Wpływy" tone="good">
          +{money(t.income)}
        </Line>
        <Line label="Pobrane wydatki">{money(t.expense)}</Line>
        <Line label={"Pensje · " + g.payroll.length + " os."}>{money(t.salary)}</Line>
        <Line label="Utrzymanie biura">{money(t.rent)}</Line>
        <div className="subtle">
          {g.phase === "settled"
            ? "Koszty zostały pobrane."
            : "Pensje i utrzymanie pobierzemy przy rozliczeniu."}
        </div>
      </Section>
      {g.report && (
        <Section title={"Ostatnie rozliczenie · dzień " + g.report.day}>
          <Daily report={g.report} />
        </Section>
      )}
      <details className="more card">
        <summary>
          <ChevronDown />
          Księga operacji
        </summary>
        {[...g.ledger].reverse().map((e) => (
          <Line
            key={e.key}
            label={
              "D" +
              e.day +
              " · " +
              ledgerNames[e.type] +
              (["advance", "payout"].includes(e.type) && e.subject !== null
                ? " · " + contracts[e.subject].name
                : "")
            }
            tone={e.amount > 0 ? "good" : ""}
          >
            {money(e.amount)}
          </Line>
        ))}
      </details>
    </>
  )
}

export function Objectives() {
  const { g } = useUI()
  const t = B.targets[g.chapter]
  if (!t) {
    const done = [2, 3, 5, 6, 9]
    return (
      <ol className="goals">
        {goals.map((goal, i) => {
          const ok = g.tutorial >= done[i]
          return (
            <li className={ok ? "checked" : ""} key={goal}>
              <b>{ok ? <Check size={14} /> : i + 1}</b>
              {goal}
            </li>
          )
        })}
      </ol>
    )
  }
  return (
    <div className="objectives">
      {[
        { label: "Oddane projekty", icon: ClipboardCheck, value: g.delivered, max: t.projects, tone: "mint" },
        { label: "Budżet", icon: Banknote, value: g.cash, max: t.cash, tone: "yellow" },
        { label: "Reputacja", icon: Star, value: g.rep, max: t.rep, tone: "pink" },
      ].map(({ label, icon: Icon, value, max, tone }) => (
        <div key={label}>
          <div className="split">
            <span>
              <Icon />
              {label}
            </span>
            <b>
              {number(value)} / {number(max)}
              {label === "Budżet" ? " zł" : ""}
              {value >= max && <Check size={15} />}
            </b>
          </div>
          <Gauge label={label} tone={tone} value={percent(value, max)} />
        </div>
      ))}
    </div>
  )
}
export function FirstSteps() {
  const { g, open, recruit, needed, active } = useUI()
  if (g.chapter !== 1 || g.delivered || movingIn(g) || (g.staff.length && g.projects.length)) return null
  const type = g.staff.length ? 1 : g.projects.length ? 2 : 0
  const [title, body] = tips.firstSteps[type]
  return (
    <div className="start-note">
      <h3>{title}</h3>
      <p>{body}</p>
      <button
        className="button yellow wide"
        onClick={() => (type === 2 ? recruit(needed(active)) : open("projects", "offers"))}
      >
        {type === 2 ? "Rekrutuj" : "Zobacz zlecenia"}
        <ArrowRight />
      </button>
    </div>
  )
}
export function Mission() {
  const { g } = useUI()
  const aside = officeAside(g)
  return (
    <>
      {!g.chapter && <TutorialStep mission />}
      <div className="mission-art">
        <ChapterImage page={g.chapter} />
      </div>
      <div>
        <div className="eyebrow">
          {stories[g.chapter].stage} · {player(g).company}
        </div>
        <h2>{stories[g.chapter].title}</h2>
        <p className="subtle">{stories[g.chapter].subtitle}</p>
      </div>
      <Objectives />
      {g.chapter > 0 && (
        <p className="note">
          Spełnij wszystkie trzy cele jednocześnie po rozliczeniu dnia. Nie ma limitu czasu.
        </p>
      )}
      <FirstSteps />
      <SprintStatus />
      {aside && (
        <p className="subtle">
          <b>Z życia biura</b> · {aside}
        </p>
      )}
    </>
  )
}

export function Plan() {
  const { g, open, setActiveId, recruit, needed, active } = useUI()
  const role = needed(active)
  return (
    <aside className="plan" aria-label="Plan na dzisiaj">
      <div className="plan-title">
        <span>
          <Target /> Plan na dzisiaj
        </span>
      </div>
      <div className="plan-scroll">
        <button className="plan-goal" onClick={() => open("mission")}>
          <span className="eyebrow">{stories[g.chapter].stage} · cel misji</span>
          <ChevronRight size={17} />
        </button>
        <Objectives />
        <SprintStatus small />
        <hr />
        <div className="split">
          <h3>W toku</h3>
          <button className="link" onClick={() => open("projects", "active")}>
            Wszystkie <ChevronRight size={14} />
          </button>
        </div>
        {g.projects.map((p) => (
          <button
            key={p.id}
            className="plan-project"
            onClick={() => {
              setActiveId(p.id)
              open("projects", "active")
            }}
          >
            <b>{contracts[p.template].name}</b>
            <div className="split">
              <Deadline p={p} />
              <strong>{complete(p) ? "Do oddania" : progress(p) + "%"}</strong>
            </div>
            <Gauge label={contracts[p.template].name} value={progress(p)} />
          </button>
        ))}
        <FirstSteps />
        {!g.projects.length && (g.chapter !== 1 || g.delivered > 0) && (
          <button className="button yellow wide" onClick={() => open("projects", "offers")}>
            <BriefcaseBusiness />
            Zobacz zlecenia
          </button>
        )}
        {g.chapter !== 0 && (
          <button className="button ghost wide" onClick={() => recruit(role)}>
            <UserPlus />
            Rekrutuj{role ? " · " + roleNames[role] : ""}
          </button>
        )}
        <Debt game={g} />
      </div>
    </aside>
  )
}

export function Rules() {
  return (
    <>
      <p>{faqIntro}</p>
      {faq.map((section) => (
        <Section key={section.title} title={section.title}>
          {section.items.map((item) => (
            <details className="more" key={item.q}>
              <summary>
                <ChevronDown />
                {item.q}
              </summary>
              {item.a.map((a) => (
                <p key={a}>{a}</p>
              ))}
            </details>
          ))}
        </Section>
      ))}
    </>
  )
}
export function About() {
  return (
    <div className="about">
      <div className="about-logo">
        <Logo />
        <b>{motto}</b>
      </div>
      <Line label="Wersja">{version}</Line>
      <Line label="Autor">{author}</Line>
      <CoffeeLink />
      <details className="more">
        <summary>
          <ChevronDown />
          Licencje bibliotek, ikon i fontów
        </summary>
        <pre className="credits">{licenses}</pre>
      </details>
    </div>
  )
}
export function GameMenu() {
  const { open } = useUI()
  return (
    <div className="cards">
      <System />
      <Jump icon={<BookOpen />} onClick={() => open("faq")}>
        Zasady gry
      </Jump>
      <Jump icon={<Info />} onClick={() => open("about")}>
        O grze
      </Jump>
      <Jump icon={<TrendingUp />} onClick={() => open("finance")}>
        Finanse
      </Jump>
    </div>
  )
}
