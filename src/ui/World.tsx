import { useLayoutEffect, useRef, useState } from "react"
import {
  AlertTriangle,
  Aperture,
  ArrowRight,
  BatteryLow,
  Bug,
  BriefcaseBusiness,
  Check,
  ChevronLeft,
  ChevronRight,
  Focus,
  Mail,
  Monitor,
  Minus,
  Rotate3D,
  Grid2X2,
  Box,
  Maximize2,
  ArrowLeft,
  EyeOff,
  Plus,
  UserPlus,
  UsersRound,
  Coffee,
  Armchair,
  Cigarette,
  Toilet,
  Droplets,
  Wrench,
  Footprints,
  ScanSearch,
} from "lucide-react"
import { B, eventRules } from "../data/balance"
import { contracts, people, tips, steps } from "../data/copy"
import { badge, roleNames } from "../data/labels"
import { bathroomOpen, distance, findPlacement, grid, placementError } from "../engine/grid"
import { awaitingBathroom, inBathroom } from "../engine/bathrooms"
import { occupant } from "../engine/toilet"
import { personFor, player } from "../engine/profile"
import { complete, completed, missingRoles, outstanding } from "../engine/projects"
import { prologueInterrupted } from "../engine/prologue"
import { freeDesks } from "../engine/staff"
import type { Employee, Project } from "../engine/types"
import { jobFor } from "../engine/work"
import { ready as arrived, warning } from "../engine/util"
import { Office, type SceneUI } from "../scene/office"
import { IconButton, Gauge } from "./atoms"
import { bathroomSeconds, energy, firstName, movingIn, progress, status } from "./format"
import { FurnitureDetails, Placing, FurnishHere } from "./Furniture"
import { Modal } from "./Modal"
import { QuickBoard, RoleMenu, Shortlist, ScopeStrip, useSwipe } from "./Quick"
import { MeetingPin } from "./Scrum"
import { ReturnToMenu } from "./System"
import { GarageHelp, RetryPrologue, TutorialStep } from "./Tutorial"
import { SelectedPerson, Recruitment } from "./Team"
import { useUI } from "./state"

const previewTip = "Przeciągnij, żeby obracać. Dotknij osoby lub mebla, żeby je przybliżyć."
const orbitTip = "Przeciągnij, żeby obracać i pochylać widok. Dotknij obrotu ponownie, żeby przesuwać."

function BathroomPins() {
  const { g, scene } = useUI()
  const map = grid(g)
  const { bathrooms } = map
  if (!bathrooms.length) return null
  const waiting = g.staff.filter(awaitingBathroom)
  const counts = new Map<number, number>()
  for (const person of waiting) {
    const at = person.target ?? person.cell
    if (at === null) continue
    const near = bathrooms.reduce((best, b) => (distance(at, b.door) < distance(at, best.door) ? b : best))
    counts.set(near.door, (counts.get(near.door) ?? 0) + 1)
  }
  return bathrooms.map((b, i) => {
    const blocked = !bathroomOpen(map, b)
    const busy = occupant(g, b)
    const n = counts.get(b.door) ?? 0
    const info = blocked
      ? "Brak dojścia do WC"
      : busy && inBathroom(busy)
        ? firstName(g, busy.id) + " · " + status(g, busy)
        : busy
          ? "Zajęta"
          : "Wolna"
    const title =
      "Łazienka" +
      (bathrooms.length > 1 ? " " + (i + 1) : "") +
      " · " +
      info +
      (n ? " · Kolejka do WC · " + n : "")
    return (
      <button
        key={b.door}
        className={"anchor wc-pin" + (busy || blocked ? " busy" : "")}
        aria-label={title}
        title={title + " · Przybliż"}
        data-anchor={"wc" + b.door}
        data-priority={busy ? 2.95 : 1.1}
        onClick={() => scene.current?.showBathroom(b)}
      >
        <i aria-hidden="true" /> WC
        {blocked && <span>Brak dojścia</span>}
        {busy && arrived(busy) && inBathroom(busy) && (
          <span>
            {busy.activity === "pee" ? "Siku" : busy.activity === "poop" ? "Kupa" : <Droplets />}{" "}
            {bathroomSeconds(busy.activity, busy.elapsed)} s
          </span>
        )}
        {n > 0 && (
          <b>
            <UsersRound />
            {n}
          </b>
        )}
      </button>
    )
  })
}

function WorkTag({ e }: { e: Employee }) {
  const { g, select, active, repairs } = useUI()
  const info = personFor(g, e.id)
  const project = g.projects.find((p) => p.id === e.project)
  const onTeam = !active || project === active
  if (repairs && (!onTeam || !project?.pieces.some((f) => f.tech === info.role && outstanding(f))))
    return null
  const job = jobFor(g, e, project)
  const issue = warning(e) || e.pathError || e.desk === null
  const Icon =
    e.activity === "wash"
      ? Droplets
      : inBathroom(e) || awaitingBathroom(e)
        ? Toilet
        : issue
          ? AlertTriangle
          : repairs
            ? job === "repair"
              ? Wrench
              : Bug
            : !arrived(e)
              ? Footprints
              : e.activity === "coffee"
                ? Coffee
                : e.activity === "couch"
                  ? Armchair
                  : e.activity === "smoke"
                    ? Cigarette
                    : job === "repair"
                      ? Wrench
                      : job === "complete"
                        ? Check
                        : null
  const amount = energy(e)
  const title = [
    info.name,
    roleNames[info.role],
    project && contracts[project.template].name,
    status(g, e),
    "Energia " + amount + "%",
  ]
    .filter(Boolean)
    .join(" · ")
  return (
    <button
      className={
        "anchor work-tag" +
        (onTeam ? " member" : "") +
        (issue ? " issue" : "") +
        (repairs ? " repairing" : "")
      }
      aria-label={title}
      title={title}
      data-anchor={"person" + e.id}
      data-crew="true"
      data-priority={issue ? 2.9 : onTeam ? 2 : 1}
      onClick={() => select(e.id)}
    >
      <span>
        {Icon && <Icon />}
        {badge[info.role]}
      </span>
      <i className={amount <= B.energy.exhausted ? "low" : amount <= B.energy.tired ? "mid" : ""}>
        <b style={{ width: amount + "%" }} />
      </i>
    </button>
  )
}

function PersonTag({ e }: { e: Employee }) {
  const { g, selected, select, placement, item, quick, panel } = useUI()
  const here = selected?.id === e.id
  const stuck = warning(e) || e.pathError || e.desk === null
  const tired = energy(e) <= B.energy.exhausted
  const needs = e.project === null && g.projects.length && people[e.id].role !== "sm"
  if (!here && (inBathroom(e) || awaitingBathroom(e))) return null
  if (
    !here &&
    ((!stuck && !tired && !needs) ||
      placement ||
      selected ||
      item ||
      quick ||
      panel ||
      movingIn(g) ||
      g.phase !== "work")
  )
    return null
  return (
    <button
      className={"anchor person-tag " + (here ? "here" : stuck ? "problem" : "")}
      data-anchor={"person" + e.id}
      data-priority={here ? 4 : stuck ? 2 : tired ? 1 : 0}
      onClick={() => select(e.id)}
      aria-label={"Wybierz · " + personFor(g, e.id).name}
    >
      {here ? (
        <span>{firstName(g, e.id)}</span>
      ) : stuck ? (
        <AlertTriangle />
      ) : tired ? (
        <BatteryLow />
      ) : (
        <BriefcaseBusiness />
      )}
    </button>
  )
}
export function World() {
  const {
    g,
    campaign,
    runtime,
    scene,
    tap,
    selected,
    item,
    placement,
    setPlacement,
    panel,
    quick,
    showBoard,
    shortlist,
    repairs,
    setRepairsId,
    active,
    needed,
    toast,
    dismissTip,
  } = useUI()
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<SceneUI>(null!)
  const [crew, showCrew] = useState(false)
  const [orbit, setOrbit] = useState(false)
  const [preview, setPreview] = useState(false)
  const [topDown, setTopDown] = useState(false)
  const [hiddenControls, setHiddenControls] = useState(false)
  const [previewOrbit, setPreviewOrbit] = useState(true)
  const [photo, setPhoto] = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  const canPreview =
    !unavailable &&
    !panel &&
    !placement &&
    !quick &&
    !g.event &&
    !g.result &&
    !g.retro &&
    !g.sprint?.pending &&
    g.phase !== "settled" &&
    g.phase !== "closed"
  const wide = canPreview && preview
  const rotate = wide ? previewOrbit : orbit
  view.current = {
    orbit: rotate && !placement,
    photo: wide && photo,
    overheadChanged: setTopDown,
    tap: wide
      ? (hit) => {
          if (hiddenControls) {
            setHiddenControls(false)
            return
          }
          if (hit && "person" in hit) scene.current?.focus(hit.person)
          else if (hit && "mirror" in hit) scene.current?.showMirror(hit.mirror)
          else if (hit && "bathroom" in hit) scene.current?.showBathroom(hit.bathroom)
          else if (hit && "item" in hit) {
            const object = g.furniture.find((f) => f.id === hit.item)
            if (object) scene.current?.showItem(object)
          }
        }
      : tap,
    floor: quick && typeof quick === "object" ? quick.cell : null,
    selected: wide ? null : (selected?.id ?? null),
    item: wide ? null : (item?.id ?? null),
    placement,
    setPosition: (x, y) => setPlacement((prev) => (prev ? { ...prev, x, y } : null)),
  }
  useLayoutEffect(() => {
    if (unavailable) return
    const surface = canvas.current!
    const fail = () => {
      runtime.pause()
      void campaign.save()
      setUnavailable(true)
    }
    try {
      const current = new Office(surface, g.chapter, runtime.read, () => view.current)
      if (g.level && g.tick === 0 && g.event && eventRules[g.event.id].outbreak) {
        const first = grid(g).bathrooms[0]
        if (first) current.showBathroom(first)
      }
      surface.addEventListener("webglcontextlost", fail)
      setTopDown(false)
      scene.current = current
      return () => {
        surface.removeEventListener("webglcontextlost", fail)
        current.dispose()
        scene.current = null
      }
    } catch {
      fail()
    }
  }, [g.chapter, unavailable, scene, runtime, campaign])
  useLayoutEffect(() => {
    scene.current?.panorama(wide)
    if (!wide) {
      dismissTip(previewTip)
      setPreview(false)
      setHiddenControls(false)
      setPreviewOrbit(true)
      return
    }
    if (hiddenControls) {
      dismissTip(previewTip)
      dismissTip(orbitTip)
    }
    canvas.current?.focus({ preventScroll: true })
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        if (hiddenControls) setHiddenControls(false)
        else setPreview(false)
      }
    }
    window.addEventListener("keydown", escape)
    return () => window.removeEventListener("keydown", escape)
  }, [scene, wide, hiddenControls])
  useLayoutEffect(() => {
    scene.current?.invalidate()
  }, [
    panel,
    g.board,
    placement,
    selected?.id,
    scene,
    g.phase,
    quick,
    g.meeting?.table,
    g.staff.length,
    repairs,
    crew,
    active?.id,
    topDown,
    photo,
    wide,
  ])
  const marker = !quick && !placement && !item && !selected && !panel && g.phase === "work"
  const free = freeDesks(g)
  const canInspect = marker && g.chapter > 0 && g.staff.length > 0 && !movingIn(g)
  const inspect = canInspect && (crew || repairs)
  const count = active ? g.staff.filter((e) => e.project === active.id).length : g.staff.length
  const showOffers =
    marker &&
    !inspect &&
    !repairs &&
    g.board.length > 0 &&
    (g.chapter > 0 || g.tutorial === 1 || g.tutorial === 6)
  return (
    <div
      className="world"
      data-chapter={g.chapter}
      data-preview={wide || undefined}
      data-hidden-controls={(wide && hiddenControls) || undefined}
    >
      {!unavailable && (
        <canvas
          key={g.chapter}
          data-orbit={view.current.orbit || undefined}
          data-overhead={topDown || undefined}
          data-photo={(wide && photo && !topDown) || undefined}
          tabIndex={0}
          data-mode="3d"
          ref={canvas}
          aria-label={
            wide && hiddenControls
              ? "Dotknij, by przywrócić sterowanie"
              : "Izometryczne biuro " + player(g).company
          }
          title="Obrót i pochylenie prawym przyciskiem, z Shift lub strzałkami. Przybliż kółkiem lub dwoma palcami. T przełącza rzut z góry. Home przywraca widok."
        />
      )}
      <div className="world-ui">
        {unavailable ? (
          <Modal title="Nie udało się wyświetlić biura" className="webgl-error">
            <p>Gra wymaga WebGL 2. Zamknij zbędne karty lub włącz przyspieszenie sprzętowe w przeglądarce.</p>
            <button className="button yellow wide" onClick={() => setUnavailable(false)}>
              Spróbuj ponownie
            </button>
            {campaign.exitTest ? (
              <button className="button ghost wide" onClick={campaign.exitTest}>
                Wróć do edytora
              </button>
            ) : (
              <ReturnToMenu />
            )}
          </Modal>
        ) : (
          <>
            {marker && <MeetingPin />}
            {marker && !repairs && g.chapter > 0 && !movingIn(g) && <BathroomPins />}
            {showOffers && (
              <button
                data-anchor="board"
                className="anchor offer-pin"
                aria-label="Zobacz zlecenia na tablicy"
                onClick={showBoard}
              >
                <Mail />
                <span>Zlecenia</span>
                <b>{g.board.length}</b>
              </button>
            )}
            {marker && !inspect && !repairs && (g.chapter || g.tutorial >= 5)
              ? free.slice(0, 3).map((f, i) => (
                  <button
                    key={f.id}
                    data-anchor={"item" + f.id}
                    aria-label={"Rekrutuj przy biurku " + f.id}
                    title="Zatrudnij przy tym biurku"
                    className={"anchor desk-pin desk-pin-" + i}
                    onClick={() => shortlist(needed(active), f.id)}
                  >
                    <UserPlus />
                  </button>
                ))
              : null}
            {g.staff.map((e) => (inspect ? <WorkTag key={e.id} e={e} /> : <PersonTag key={e.id} e={e} />))}
            {canInspect && (
              <div className="crew-tools">
                <button
                  className="crew-toggle"
                  aria-pressed={!!inspect && !repairs}
                  aria-label="Pokaż role i energię nad zespołem"
                  title="Pokaż role i energię nad zespołem"
                  onClick={() => {
                    if (repairs) {
                      setRepairsId(null)
                      showCrew(true)
                      return
                    }
                    showCrew(!crew)
                    if (!crew)
                      toast(
                        active
                          ? "Zielone etykiety oznaczają osoby w tym projekcie. Paski pokazują energię."
                          : "Paski pod rolami pokazują energię.",
                      )
                  }}
                >
                  <UsersRound />
                  <span>{active ? "Skład" : "Zespół"}</span>
                  <b>{count}</b>
                </button>
                {inspect && !repairs && (
                  <button
                    className="crew-recruit"
                    aria-label="Dobierz osobę według roli"
                    title="Dobierz osobę według roli"
                    onClick={() => shortlist()}
                  >
                    <UserPlus />
                    <span>Dobierz</span>
                  </button>
                )}
              </div>
            )}
            {placement && placement.move === undefined && (
              <button
                className="suggest-position"
                title="Znajdź miejsce"
                onClick={() => {
                  const { kind, storage } = placement
                  const suggestion = findPlacement(g, { kind, storage })
                  if (placementError(g, suggestion)) {
                    toast(
                      "Brak wolnego miejsca na ten mebel. Przestaw inny mebel lub poczekaj, aż ktoś przejdzie.",
                      true,
                    )
                    return
                  }
                  setPlacement(suggestion)
                  scene.current?.showItem(suggestion)
                }}
              >
                <ScanSearch />
                Znajdź miejsce
              </button>
            )}
            {canPreview &&
              (wide ? (
                <>
                  <button type="button" className="preview-return" onClick={() => setPreview(false)}>
                    <ArrowLeft /> Wróć do gry
                  </button>
                  <IconButton
                    className="preview-mode lens"
                    label="Głębia ostrości"
                    title={
                      topDown
                        ? "W widoku z góry cały plan jest ostry"
                        : photo
                          ? "Pokaż całą scenę ostro"
                          : "Rozmyj tło i pierwszy plan"
                    }
                    aria-pressed={photo && !topDown}
                    disabled={topDown}
                    onClick={() => {
                      setPhoto(!photo)
                      dismissTip(previewTip)
                      dismissTip(orbitTip)
                    }}
                  >
                    <Aperture />
                  </IconButton>
                  <IconButton
                    className="preview-mode"
                    label="Ukryj sterowanie"
                    title="Ukryj sterowanie. Dotknij ponownie sceny, aby je przywrócić."
                    onClick={() => setHiddenControls(true)}
                  >
                    <EyeOff />
                  </IconButton>
                </>
              ) : (
                <IconButton
                  className="preview-mode"
                  label="Tylko biuro"
                  title="Tylko biuro · ukryj panele i włącz kamerę filmową"
                  onClick={() => {
                    setPreview(true)
                    toast(previewTip)
                  }}
                >
                  <Maximize2 />
                </IconButton>
              ))}
            {(wide || placement || topDown) && (
              <IconButton
                className={"preview-mode top-view" + (canPreview ? " beside" : "")}
                label="Widok z góry"
                aria-pressed={topDown}
                title={topDown ? "Wróć do widoku pod kątem" : "Widok z góry · T"}
                onClick={() => {
                  scene.current?.toggleTop()
                  dismissTip(previewTip)
                }}
              >
                {topDown ? <Box /> : <Grid2X2 />}
              </IconButton>
            )}
            <div className="camera-tools" aria-label="Kamera">
              <IconButton label="Przybliż" onClick={() => scene.current?.zoom(1.3)}>
                <Plus />
              </IconButton>
              <IconButton label="Oddal" onClick={() => scene.current?.zoom(1 / 1.3)}>
                <Minus />
              </IconButton>
              {!placement && (
                <IconButton
                  className="orbit"
                  label="Obracaj biuro"
                  aria-pressed={rotate}
                  title="Obracaj biuro · przeciągnij w bok lub w pionie"
                  onClick={() => {
                    if (wide) setPreviewOrbit(!rotate)
                    else setOrbit(!rotate)
                    if (!rotate) toast(orbitTip)
                    else dismissTip(orbitTip)
                  }}
                >
                  <Rotate3D />
                </IconButton>
              )}
              <IconButton
                label="Pokaż całe biuro"
                onClick={() => {
                  if (!wide) setOrbit(false)
                  dismissTip(orbitTip)
                  scene.current?.reset()
                }}
              >
                <Focus />
              </IconButton>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Missing({ p }: { p: Project }) {
  const { g, shortlist, select, begin, send, toast } = useUI()
  const roles = missingRoles(g, p)
  const r = roles[0]
  if (!r)
    return (
      <IconButton label="Dobierz do projektu" className="add-role" onClick={() => shortlist()}>
        <UserPlus />
      </IconButton>
    )
  const unseated = g.staff.find((e) => e.project === p.id && people[e.id].role === r && e.desk === null)
  if (unseated) {
    const free = freeDesks(g)[0],
      stored = g.storage.find((f) => f.kind === "desk")
    return (
      <button
        className="button yellow"
        onClick={() => {
          if (!free) return begin({ kind: "desk", storage: stored?.id })
          if (send({ type: "desk", id: unseated.id, desk: free.id }))
            toast(firstName(g, unseated.id) + " ma biurko.")
        }}
      >
        <Monitor />
        {free ? "Daj biurko" : stored ? "Ustaw biurko" : "Kup biurko"}
      </button>
    )
  }
  const candidate = g.staff.find((e) => e.project !== p.id && people[e.id].role === r && e.project === null)
  return (
    <button
      className="button yellow quick-hire"
      aria-label={(candidate ? "Przydziel · " : "Rekrutuj · ") + roleNames[r]}
      onClick={() => (candidate ? select(candidate.id) : shortlist(r))}
    >
      {candidate ? <BriefcaseBusiness /> : <UserPlus />}
      <span>{roleNames[r]}</span>
    </button>
  )
}

export function ProjectRail() {
  const { g, session, active: p, setActiveId, deliver, open, showBoard, repairs } = useUI()
  const i = p ? g.projects.indexOf(p) : 0,
    n = g.projects.length
  const move = (d: number) => {
    if (n > 1) setActiveId(g.projects[(i + n + d) % n].id)
  }
  const swipe = useSwipe(move)
  if (g.phase === "arrival" || g.phase === "settled") return null
  if (!p) {
    if (g.chapter === 0) return null
    if (!g.board.length || g.phase !== "work") return null
    const text = tips.firstSteps[g.staff.length ? 1 : 0]
    return (
      <div className="float-card compact-offers">
        <div className="grow">
          <strong>{g.chapter === 1 && !g.delivered ? text[0] : "Tablica zleceń"}</strong>
          <span>
            {g.board.length === 1 ? "1 oferta" : g.board.length + " oferty"} ·{" "}
            {g.staff.length + " os. w zespole"}
          </span>
        </div>
        <button className="button yellow" onClick={showBoard}>
          <Mail />
          Zlecenia
        </button>
      </div>
    )
  }
  const ready = complete(p),
    due = p.due - g.day
  const intro =
    !g.chapter &&
    g.phase === "work" &&
    !session.speed &&
    !completed(p) &&
    g.staff.every((e) => e.project === p.id && e.desk !== null && e.activity !== "floor")
  const other = !ready && g.projects.filter(complete).sort((a, b) => a.due - b.due)[0]
  return (
    <div className="float-card rail" {...swipe}>
      {intro && <TutorialStep inline />}
      {other && !repairs && (
        <button className="rail-ready" onClick={() => setActiveId(other.id)}>
          <Check />
          Do oddania <span>{contracts[other.template].name}</span>
          <ArrowRight />
        </button>
      )}
      <div className="rail-core">
        {n > 1 && (
          <IconButton label="Poprzedni projekt" onClick={() => move(-1)}>
            <ChevronLeft />
          </IconButton>
        )}
        <button
          className="rail-main"
          title={g.chapter ? undefined : steps[g.tutorial - 1]?.action}
          onClick={() => open("projects", "active")}
        >
          <strong>{contracts[p.template].name}</strong>
          <div className="rail-meter">
            <Gauge value={progress(p)} label="Postęp projektu" />
            <b>{progress(p)}%</b>
            <span className={due <= 0 ? "bad" : ""}>
              {due === 0 ? "Dziś!" : due < 0 ? "+" + -due + " d" : "Dzień " + p.due}
            </span>
          </div>
        </button>
        {ready ? (
          <button className="button green" data-guide="deliver" onClick={() => deliver(p)}>
            <Check />
            Oddaj projekt
          </button>
        ) : (
          g.phase === "work" && (g.chapter > 0 ? <Missing p={p} /> : null)
        )}
        {n > 1 && (
          <IconButton label="Następny projekt" onClick={() => move(1)}>
            <ChevronRight />
          </IconButton>
        )}
      </div>
      {!!g.chapter && <ScopeStrip p={p} />}
    </div>
  )
}

export function Floating() {
  const { g, placement, selected, item, panel, quick, active } = useUI()
  if (placement) return <Placing />
  if (selected) return <SelectedPerson e={selected} />
  if (item) return <FurnitureDetails f={item} />
  if (panel) return null
  if (quick && typeof quick === "object") return <FurnishHere cell={quick.cell} />
  if (quick === "board" && g.board.length) return <QuickBoard />
  if (quick === "be" && !g.chapter)
    return (
      <section className="float-card shortlist garage-pick" aria-label="Kandydat w garażu">
        <Recruitment compact />
      </section>
    )
  if (quick === "roles") return <RoleMenu p={active} />
  if (quick && quick !== "board") return <Shortlist key={quick} role={quick} p={active} />
  if (movingIn(g)) return <Unpack />
  if (prologueInterrupted(g)) return <RetryPrologue floating />
  return (
    <>
      {!g.chapter && <GarageHelp />}
      {g.chapter === 0 && g.phase === "work" && g.tutorial !== 3 && g.tutorial !== 8 ? null : <ProjectRail />}
    </>
  )
}
function Unpack() {
  const { open, g, begin } = useUI()
  const first = g.storage[0]
  return (
    <div className="float-card compact-offers unpack">
      <div className="grow">
        <b>Meble czekają w magazynie</b>
        <span>Do ustawienia · {g.storage.length}</span>
      </div>
      <button className="link" onClick={() => open("shop")}>
        Magazyn
      </button>
      <button className="button yellow" onClick={() => begin({ kind: first.kind, storage: first.id }, true)}>
        Rozstaw
        <ArrowRight />
      </button>
    </div>
  )
}
