import { useState } from "react"
import {
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Monitor,
  Table2,
  Target,
  UserPlus,
  Users,
} from "lucide-react"
import { B } from "../data/balance"
import { cards, contracts, people } from "../data/copy"
import { atTable, ceremonyDuration, meetingEnd, sprintDay, tableFor } from "../engine/scrum"
import { master } from "../engine/staff"
import { ticks } from "../engine/util"
import { Gauge, Jump } from "./atoms"
import { progress } from "./format"
import { Modal } from "./Modal"
import { useUI } from "./state"

const c = B.scrum
export const names = { planning: "Planowanie", daily: "Daily", retro: "Retrospektywa" }

export function GoalDialog() {
  const { g, send } = useUI()
  const end = g.day + c.length - 1
  return (
    <Modal title="Wybierz cel sprintu">
      <div className="eyebrow">
        <CalendarCheck />
        Dni {g.day}–{end} · {c.length} dni
      </div>
      <p>Praca nad celem, testy i design przyspieszą o {c.goalBonus}%. Po wyborze nie można zmienić celu.</p>
      <div className="note">
        <b>Oddanie do końca dnia {end}</b>
        <br />
        Reputacja +{c.gainRep}, zadowolenie +{c.gainMood}.<br />
        <span className="bad">
          Nieoddany cel · reputacja {c.loseRep}, zadowolenie {c.loseMood}.
        </span>
      </div>
      <div className="choices">
        {g.projects.map((p) => (
          <button key={p.id} className="choice" onClick={() => send({ type: "goal", project: p.id })}>
            <div className="grow">
              <b>{contracts[p.template].name}</b>
              <span>
                Termin · dzień {p.due} · wykonano {progress(p)}%
              </span>
            </div>
            <Target />
          </button>
        ))}
        {!g.projects.length && <p className="small">Brak projektów w toku.</p>}
        <button className="button ghost" onClick={() => send({ type: "goal", project: null })}>
          Bez celu
        </button>
      </div>
    </Modal>
  )
}

export function RetroDialog() {
  const { g, send } = useUI()
  const [picked, pick] = useState<number | null>(null)
  const replace = picked !== null && g.cards.length >= c.limit
  return (
    <Modal title="Retrospektywa" className="retro-modal">
      {!replace ? (
        <>
          <p>
            Wybierz jedno usprawnienie. Aktywne karty · {g.cards.length}/{c.limit}
          </p>
          <div className="choices">
            {g.retro!.map((id) => (
              <article className="retro-card" key={id}>
                <button
                  className="choice"
                  onClick={() => (g.cards.length >= c.limit ? pick(id) : send({ type: "retro", card: id }))}
                >
                  <div className="grow">
                    <b>{cards[id].name}</b>
                    <span>{cards[id].tradeoff}</span>
                    <small>{cards[id].effect}</small>
                  </div>
                  <ChevronRight />
                </button>
                <details className="more">
                  <summary>
                    <ChevronDown />O usprawnieniu
                  </summary>
                  <p>{cards[id].body}</p>
                </details>
              </article>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="note">
            Nowa karta · <b>{cards[picked].name}</b>
            <br />
            {cards[picked].effect}
          </div>
          <h3>Którą kartę zastąpić?</h3>
          <div className="choices">
            {g.cards.map((id) => (
              <button
                key={id}
                className="choice"
                onClick={() => send({ type: "retro", card: picked, replace: id })}
              >
                <div className="grow">
                  <b>{cards[id].name}</b>
                  <span>{cards[id].effect}</span>
                </div>
                <ChevronRight />
              </button>
            ))}
          </div>
          <button className="link" onClick={() => pick(null)}>
            Wróć do propozycji
          </button>
        </>
      )}
      <button className="button ghost wide" onClick={() => send({ type: "retro", card: null })}>
        Pomiń
      </button>
    </Modal>
  )
}

export function SprintStatus({ small = false }: { small?: boolean }) {
  const { g, open, recruit, select, begin, scene, close } = useUI()
  const sm = master(g),
    table = tableFor(g),
    s = g.sprint
  if (g.chapter !== 2) return null
  const p = g.projects.find((p) => p.id === s?.goal) ?? g.archive.find((p) => p.id === s?.goal)
  const day = sprintDay(g)
  const message = !sm
    ? "Zatrudnij Scrum Mastera"
    : sm.desk === null
      ? "Przydziel biurko Scrum Masterowi"
      : !table
        ? "Ustaw stół konferencyjny"
        : "Pierwszy sprint ruszy jutro o 9:00."
  if (small)
    return (
      <button className="note sprint-note" onClick={() => open("mission")}>
        <Target />
        <span>
          <b>{s ? "Sprint · dzień " + day + "/" + c.length : "Scrum"}</b>
          {s ? (p ? contracts[p.template].name : "Bez celu") : message}
        </span>
        <ChevronRight />
      </button>
    )
  return (
    <section className="card sprint-status">
      <div className="split">
        <h3>{s ? "Sprint · dzień " + day + "/" + c.length : "Scrum"}</h3>
        {s && <span className="pill">Do dnia {s.start + c.length - 1}</span>}
      </div>
      {s ? (
        <>
          <Gauge label="Postęp sprintu" value={(100 * (day - 1 + g.tick / ticks(B.day))) / c.length} />
          {p ? (
            <div className="note">
              <b>{s.delivered ? "Zrealizowany cel" : "Cel · praca +" + c.goalBonus + "%"}</b>
              <br />
              {contracts[p.template].name}
            </div>
          ) : (
            <p className="subtle">Sprint bez celu.</p>
          )}
          {g.meeting && table ? (
            <button
              className="text-action"
              onClick={() => {
                close()
                requestAnimationFrame(() => scene.current?.showItem(table))
              }}
            >
              <Users />
              {names[g.meeting.type]} · pokaż spotkanie
            </button>
          ) : (
            <p className="small">
              O {c.hour}:00 {day === 1 ? "planowanie" : "daily"}. Po spotkaniu praca +{c.dailyBonus}% do końca
              dnia. Ostatniego dnia odbędzie się też retro.
            </p>
          )}
        </>
      ) : (
        <>
          <p className="small">
            Do rozpoczęcia sprintu o 9:00 potrzeba Scrum Mastera z biurkiem i stołu konferencyjnego.
          </p>
          {!sm && (
            <Jump icon={<UserPlus />} onClick={() => recruit("sm")}>
              Zatrudnij Scrum Mastera
            </Jump>
          )}
          {sm && sm.desk === null && (
            <Jump icon={<Monitor />} onClick={() => select(sm.id)}>
              Przydziel biurko
            </Jump>
          )}
          {!table && (
            <Jump icon={<Table2 />} onClick={() => begin({ kind: "table" })}>
              Ustaw stół konferencyjny
            </Jump>
          )}
          {sm && sm.desk !== null && table && <span className="note">{message}</span>}
        </>
      )}
      {sm && (
        <p className="small">
          <Check /> {people[sm.id].name} · daily {ceremonyDuration(g, "daily") / ticks(1)} s
        </p>
      )}
      {table && (
        <p className="small">
          <Check /> Stół konferencyjny
        </p>
      )}
      <b>
        Usprawnienia · {g.cards.length}/{c.limit}
      </b>
      {!!g.cards.length && (!sm || !table) && (
        <p className="caution">Karty są wyłączone do powrotu Scrum Mastera i stołu.</p>
      )}
      {g.cards.map((id) => (
        <details key={id} className="more">
          <summary>
            <ChevronDown />
            {cards[id].name}
          </summary>
          <p className="good">{cards[id].effect}</p>
          <p>{cards[id].tradeoff}</p>
          <p>{cards[id].body}</p>
        </details>
      ))}
    </section>
  )
}

export function MeetingPin() {
  const { g, scene } = useUI()
  const m = g.meeting
  if (!m) return null
  const table = g.furniture.find((f) => f.id === m.table)
  const count = g.staff.filter(atTable).length
  if (!table) return null
  return (
    <button
      className="anchor meeting-pin"
      data-anchor={"item" + table.id}
      data-meeting="true"
      onClick={() => scene.current?.showItem(table)}
      aria-label={"Pokaż spotkanie · " + names[m.type]}
    >
      <span>{names[m.type]}</span>
      <Users />
      {count}/{m.invited.length - m.excluded.length}
      {m.first !== null && (
        <>
          <Clock3 />
          {Math.ceil((meetingEnd(m) - g.tick) / ticks(1))} s
        </>
      )}
    </button>
  )
}
