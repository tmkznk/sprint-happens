import {
  createContext,
  useContext,
  useRef,
  useState,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react"
import { B } from "../data/balance"
import { contracts, refusals, locks, people } from "../data/copy"
import { findPlacement, grid, placementAt, placed } from "../engine/grid"
import { personFor } from "../engine/profile"
import {
  coverage,
  designScore,
  designSize,
  missingRoles,
  needsRole,
  outstanding,
  payout,
} from "../engine/projects"
import type {
  Cell,
  Command,
  Delivery,
  Employee,
  Furniture,
  Game,
  Placement,
  Project,
  Role,
} from "../engine/types"
import type { Campaign } from "../platform/campaign"
import type { Hit, Office } from "../scene/office"
import { money, percent } from "./format"
import { TEST } from "../engine/util"

function DeliveryCheck({ id }: { id: number }) {
  const { g } = useUI()
  const p = g.projects.find((project) => project.id === id)
  if (!p) return null
  const tested = p.pieces.some((piece) => piece.tested === TEST)
  const bugs = p.pieces.filter(outstanding).length
  const design = designSize(p)
  return (
    <div className="delivery-check">
      <strong>{contracts[p.template].name}</strong>
      <div className="split">
        Do wypłaty dzisiaj <b className="good">{money(payout(p, g.day))}</b>
      </div>
      {tested ? (
        <div className="split">
          Pokrycie testami <b>{coverage(p)}%</b>
        </div>
      ) : (
        <b className="warn">Jakość niezweryfikowana.</b>
      )}
      {(tested || bugs > 0) && (
        <div className={"split " + (bugs ? "bad" : "")}>
          Wykryte błędy do naprawy <b>{bugs}</b>
        </div>
      )}
      {design > 0 && (
        <div className="split">
          Design{" "}
          <b>
            {percent(p.design, design)}% · +{designScore(p)} rep.
          </b>
        </div>
      )}
      <p className="subtle">Po oddaniu nie można już testować ani naprawiać błędów.</p>
    </div>
  )
}

export type Panel =
  "projects" | "team" | "recruit" | "shop" | "mission" | "finance" | "settings" | "faq" | "about"
export type List = "active" | "offers" | "archive"
export type Filter = Role | "all"
export interface Confirmation {
  title: string
  body: ReactNode
  label: string
  action: () => void
  danger?: boolean
}
export type Dialog = { kind: "confirm"; data: Confirmation } | { kind: "delivery"; data: Delivery }
export function lockFor(g: Game, panel: Panel | "speed") {
  if (g.chapter) return
  const n = g.tutorial
  if (n < B.prologue.assign && panel === "team") return locks["Zespół"]
  if (n < B.prologue.shop && panel === "shop") return locks["Urządź"]
  if (n < B.prologue.recruit && panel === "recruit") return locks["Rekrutacja"]
  if (n < B.prologue.shop && panel === "finance") return locks.Finanse
  if (n < B.prologue.play && panel === "speed") return locks["Tempo gry"]
}
export function useInterface(campaign: Campaign) {
  const runtime = campaign.runtime
  const app = useSyncExternalStore(campaign.subscribe, campaign.snapshot)
  const offline = useSyncExternalStore(campaign.offline.subscribe, campaign.offline.snapshot)
  const session = useSyncExternalStore(runtime.subscribe, runtime.snapshot)
  const g = session.game
  const scene = useRef<Office | null>(null)
  const [editingProfile, setEditingProfile] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [quick, setQuick] = useState<"board" | "roles" | Role | { cell: Cell } | null>(null)
  const [packing, setPacking] = useState(false)
  const [list, setList] = useState<List>("offers")
  const [activeId, setActiveId] = useState<number | null>(null)
  const [repairsId, setRepairsId] = useState<number | null>(null)
  const [filter, setFilter] = useState<Filter>("all")
  const [hireDesk, setHireDesk] = useState<number | null>(null)
  const [selectedId, setSelected] = useState<number | null>(null)
  const [full, setFull] = useState(false)
  const [info, setInfo] = useState<number | null>(null)
  const [placement, setPlacement] = useState<Placement | null>(null)
  const [modal, dialog] = useState<Dialog | null>(null)
  const [notice, setNotice] = useState<{ body: string; error: boolean } | null>(null)
  const [compact, setCompact] = useState(false)
  const selected = g.staff.find((a) => a.id === selectedId)
  const item = g.furniture.find((f) => f.id === info)
  const active = g.projects.find((p) => p.id === activeId) ?? g.projects[0]

  // Widok napraw znika, kiedy zniknie ostatni znany błąd lub zmienimy projekt.
  const repairs = g.phase === "work" && active?.id === repairsId && active?.pieces.some(outstanding)
  useEffect(() => {
    if (!repairs) setRepairsId(null)
  }, [repairs])
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(null), 3000)
      return () => clearTimeout(timer)
    }
  }, [notice])
  useEffect(() => {
    if (selectedId !== null && !selected) {
      scene.current?.release()
      setSelected(null)
      setFull(false)
    }
  }, [selectedId, selected])
  // Zwolnienie ma komunikat po potwierdzeniu. Samodzielne odejście może
  // nastąpić podczas pracy, także gdy wybrana jest inna osoba.
  const departedCount = useRef(g.departed.length)
  useEffect(() => {
    const resignations = g.departed.slice(departedCount.current).filter((d) => d.reason === "quit")
    departedCount.current = g.departed.length
    if (resignations.length) {
      const names = resignations.map((d) => personFor(g, d.id).name).join(", ")
      setNotice({
        body: resignations.length === 1 ? names + " odchodzi z firmy." : "Z firmy odchodzą " + names + ".",
        error: true,
      })
    }
  }, [g.departed])
  function toast(body: string, error = false) {
    setNotice({ body, error })
  }
  function confirm(data: Confirmation) {
    dialog({ kind: "confirm", data })
  }
  function close() {
    if (selected || placement || item) scene.current?.release()
    setSelected(null)
    setInfo(null)
    setFull(false)
    setPanel(null)
    setExpanded(false)
    setPlacement(null)
    setNotice(null)
    setCompact(false)
    setQuick(null)
    setPacking(false)
    setRepairsId(null)
  }
  function send(cmd: Command) {
    const result = runtime.dispatch(cmd)
    if (!result.ok) {
      toast(refusals[result.code], true)
      return null
    }
    return result.value.game
  }
  function play(speed: 0 | 1 | 2 | 4) {
    const reason = lockFor(g, "speed")
    if (speed && reason) return toast(reason, true)
    if (speed && placement) return toast("Najpierw ustaw mebel albo anuluj.", true)
    if (speed && (panel === "shop" || (quick && typeof quick === "object"))) close()
    send({ type: "speed", speed })
  }
  function open(p: Panel, tab?: List) {
    const reason = lockFor(g, p)
    if (reason) {
      toast(reason, true)
      return
    }
    if (p === "shop") {
      if (g.phase !== "work") {
        toast(refusals.phaseNotAllowed, true)
        return
      }
      if (session.speed) send({ type: "speed", speed: 0 })
    }
    close()
    if (p === "recruit") {
      setFilter("all")
      setHireDesk(null)
    }
    if (p === "projects") setList(tab ?? (g.projects.length ? "active" : "offers"))
    setPanel(p)
    setExpanded(p === "faq" || p === "about")
  }
  function recruit(role?: Role, desk?: number) {
    open("recruit")
    setFilter(role ?? "all")
    setHireDesk(desk ?? null)
  }
  function showBoard() {
    if (!g.board.length) return open("projects", "offers")
    close()
    setQuick("board")
  }
  function shortlist(role?: Role, desk?: number) {
    if (!g.chapter) {
      if (lockFor(g, "recruit") || !g.market.length) return recruit(role, desk)
      setFilter("all")
      role = "be"
    }
    close()
    setHireDesk(desk ?? null)
    setQuick(role ?? "roles")
  }
  function select(id: number, focus = true) {
    close()
    setSelected(id)
    if (focus) requestAnimationFrame(() => scene.current?.focus(id))
  }
  function setDetail(f: Furniture, zoom = false) {
    close()
    setInfo(f.id)
    if (zoom) requestAnimationFrame(() => scene.current?.showItem(f))
  }
  function begin(choice: Pick<Placement, "kind" | "storage" | "move">, unpack = false, cell?: Cell) {
    if (g.phase !== "work") return toast(refusals.phaseNotAllowed, true)
    if (g.chapter === 0 && g.tutorial < B.prologue.shop) return toast(locks["Urządź"], true)
    if (session.speed) send({ type: "speed", speed: 0 })
    close()
    setPacking(unpack)
    const p = cell === undefined ? findPlacement(g, choice) : placementAt(g, choice, cell)
    setPlacement(p)
    requestAnimationFrame(() => scene.current?.showItem(placed(g, p)))
  }
  function tap(hit: Hit) {
    if (panel || quick) {
      close()
      return
    }
    if (!hit) {
      close()
      return
    }
    if ("board" in hit) {
      showBoard()
      return
    }
    if ("mirror" in hit) {
      scene.current?.showMirror(hit.mirror)
      return
    }
    if ("bathroom" in hit) {
      if (selected) return toast("Pracownicy sami zgłaszają się do kolejki do WC.")
      scene.current?.showBathroom(hit.bathroom)
      return
    }
    if ("person" in hit) {
      if (lockFor(g, "team")) return toast(locks["Zespół"], true)
      if (selected?.id === hit.person) setFull((v) => !v)
      else select(hit.person)
      return
    }
    if (selected) {
      const game = send({ type: "order", id: selected.id, target: hit })
      if (game) {
        setFull(false)
        setNotice(null)
      }
    } else if ("item" in hit) {
      const f = g.furniture.find((a) => a.id === hit.item)
      if (f) setDetail(f, true)
    } else if (g.chapter && g.phase === "work" && grid(g).floor.has(hit.cell)) {
      const seat = grid(g).seats.get(hit.cell)
      const furniture = g.furniture.find((f) => f.id === seat)
      if (furniture) return setDetail(furniture, true)
      if (session.speed && !send({ type: "speed", speed: 0 })) return
      close()
      setQuick({ cell: hit.cell })
    } else close()
  }
  function suggested(e: Employee) {
    if (e.project !== null || people[e.id].role === "sm") return
    const projects = active ? [active, ...g.projects.filter((p) => p !== active)] : g.projects
    return projects.find(
      (p) =>
        needsRole(p, people[e.id].role) &&
        !(
          people[e.id].role === "pm" && g.staff.some((a) => a.project === p.id && people[a.id].role === "pm")
        ),
    )
  }
  function assign(id: number, project: number | null) {
    const next = send({ type: "assign", id, project })
    if (next) {
      if (project !== null) setActiveId(project)
      const remaining =
        next.chapter === 0 &&
        next.tutorial === B.prologue.team &&
        project !== null &&
        next.staff.find((e) => e.project !== project)
      if (remaining) select(remaining.id)
      else close()
      toast(project === null ? "Usunięto przydział." : personFor(g, id).name + " ma przydział do projektu.")
    }
  }
  function accept(id: number) {
    const next = send({ type: "accept", id })
    if (next) {
      close()
      const p = next.projects.at(-1)!
      setActiveId(p.id)
      scene.current?.reset()
      toast("Przyjęto „" + contracts[id].name + "”.")
    }
  }
  function hire(id: number, project?: number) {
    const next = send({ type: "hire", id })
    if (!next) return
    if (hireDesk !== null && next.staff.at(-1)?.desk !== hireDesk) send({ type: "desk", id, desk: hireDesk })
    if (project !== undefined) assign(id, project)
    else if (g.chapter) select(id)
    else close()
  }
  function fire(e: Employee) {
    confirm({
      title: "Zwolnić tę osobę?",
      body: (
        <>
          <b>{personFor(g, e.id).name}</b> odejdzie od razu. Pełna dniówka za dzisiaj zostaje do zapłaty.
          {people[e.id].role === "sm" && g.sprint && (
            <p className="caution">
              Sprint się zakończy. Karty retro będą nieaktywne do powrotu Scrum Mastera.
            </p>
          )}
        </>
      ),
      label: "Zwolnij",
      danger: true,
      action: () => {
        if (send({ type: "fire", id: e.id })) {
          close()
          toast(personFor(g, e.id).name + " nie pracuje już w firmie.")
        }
      },
    })
  }
  function deliver(p: Project) {
    if (!g.chapter && g.tutorial === B.prologue.team) {
      toast("Najpierw przydziel siebie i Pawła do projektu.", true)
      return
    }
    confirm({
      title: "Oddać projekt?",
      body: <DeliveryCheck id={p.id} />,
      label: "Oddaj projekt",
      action: () => {
        const next = send({ type: "deliver", id: p.id })
        if (next) close()
      },
    })
  }
  function needed(p?: Project) {
    if (!p) return
    return missingRoles(g, p)[0]
  }
  function restart(chapter: 0 | 1, skip = false) {
    confirm({
      title: skip ? "Pominąć prolog?" : chapter ? "Zacząć nową grę?" : "Rozpocząć prolog od nowa?",
      body: skip
        ? "Przejdziesz od razu do pierwszego biura. Postępy z garażu zostaną zastąpione."
        : "Nowa misja zastąpi bieżący zapis gry.",
      label: skip ? "Pomiń prolog" : chapter ? "Nowa gra" : "Rozpocznij prolog",
      danger: true,
      action: () => campaign.fresh(chapter),
    })
  }
  useEffect(() => {
    if (quick && g.phase !== "work") setQuick(null)
  }, [quick, g.phase])
  return {
    campaign,
    app,
    offline,
    restart,
    editingProfile,
    setEditingProfile,
    runtime,
    scene,
    quick,
    shortlist,
    showBoard,
    packing,
    session,
    g,
    send,
    play,
    panel,
    expanded,
    setExpanded,
    open,
    close,
    list,
    setList,
    modal,
    dialog,
    confirm,
    selected,
    item,
    placement,
    setPlacement,
    begin,
    full,
    setFull,
    tap,
    select,
    setDetail,
    notice,
    toast,
    dismissTip: (text: string) => setNotice((n) => (n?.body === text ? null : n)),
    compact,
    setCompact,
    recruit,
    filter,
    setFilter,
    hireDesk,
    active,
    setActiveId,
    repairs,
    setRepairsId,
    suggested,
    assign,
    accept,
    deliver,
    hire,
    fire,
    needed,
  }
}
export type UI = ReturnType<typeof useInterface>
export const Context = createContext<UI | null>(null)
export function useUI() {
  return useContext(Context)!
}
