import { useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  CheckCircle2,
  CircleHelp,
  Download,
  FilePlus2,
  FolderOpen,
  Grid2X2,
  Layers3,
  Pencil,
  Play,
  SquareDashed,
  Toilet,
  Waypoints,
} from "lucide-react"
import { buildingBounds, type Level } from "../engine/level"
import { Campaign } from "../platform/campaign"
import { Game } from "../ui/Game"
import { IconButton, Logo } from "../ui/atoms"
import { Modal } from "../ui/Modal"
import { emptyPlot, inspect, initialBrush, type Brush, type Edit } from "./model"
import { names } from "./art"
import { download, initialProject, project, saveProject, type Project } from "./projects"
import { canTestBathroom, levelSession } from "./session"
import { Palette } from "./Palette"
import { Plan } from "./Plan"
import { Preview } from "./Preview"
import { ProjectDialog, type ProjectMode } from "./ProjectDialog"

const numbers = new Intl.PluralRules("pl")
function count(n: number, one: string, few: string, many: string) {
  const form = numbers.select(n)
  return n + " " + (form === "one" ? one : form === "few" ? few : many)
}
function Test({ level, exit, outbreak }: { level: Level; exit: () => void; outbreak: boolean }) {
  const [trial] = useState(() => {
    const campaign = new Campaign(exit)
    campaign.runtime.replace(levelSession(level, true, outbreak))
    return campaign
  })
  useEffect(() => trial.start(), [trial])
  return <Game campaign={trial} />
}

function Help({ close }: { close: () => void }) {
  return (
    <Modal title="Jak zbudować biuro" close={close} className="editor-modal">
      <p>
        <b>1. Wybierz działkę.</b> W nowym projekcie ustaw szerokość i głębokość trawnika. Po zamknięciu
        obrysu możesz też zmienić wymiary samego budynku razem ze ścianami.
      </p>
      <p>
        <b>2. Narysuj obrys.</b> Narzędziem Ściana zewnętrzna przeciągaj kolejne odcinki od rogu do rogu.
        Połącz ostatni odcinek z pierwszym, a wnętrze wypełni się podłogą. W środku możesz postawić działówki
        lub narysować pokój po przekątnej.
      </p>
      <p>
        <b>3. Zaprojektuj teren.</b> Przeciągnij po trawniku, żeby wyznaczyć taras. Narzędzie Budynek dodaje
        prostokątną część biura, a Trawnik pozwala ją cofnąć. W zakładce Rośliny znajdziesz krzewy, sosnę i
        skrzynkę.
      </p>
      <p>
        <b>4. Dodaj drzwi i okna.</b> Drzwi na elewacji wyznaczają główne wejście. Narzędzie Wyjście daje
        osobne przejście do ogrodu lub na taras. Na pierwszym tarasie z dwoma sąsiednimi wolnymi polami pojawi
        się popielniczka. Możesz ją przesunąć lub usunąć.
      </p>
      <p>
        <b>5. Ustaw wyposażenie.</b> Kreskowanie oznacza pół pola między siatką a osią ściany. Przerywany
        obrys rezerwuje dostęp do mebla. Ikona śladów pokazuje przejścia przy zajętych stanowiskach.
      </p>
      <p>
        <b>6. Urządź łazienkę.</b> Wydziel pokój ścianami działowymi i wstaw drzwi. Z zakładki Meble wybierz
        toaletę i ustaw ją w dowolnym miejscu pokoju. Opcjonalną umywalkę z lustrem zamontuj przy ścianie.
        Zostaw wolne pole przed każdym urządzeniem. Test WC uruchamia „Jelitówkę w pracy”. Kliknij taflę w
        widoku 3D, żeby zobaczyć odbicie z bliska. Drugie kliknięcie przywraca poprzedni widok.
      </p>
      <p>
        <b>7. Sprawdź poziom.</b> Test korzysta z zasad drugiego rozdziału. Jeśli jest biurko, przy wejściu
        czeka Janusz. Włącz czas, by zobaczyć jego drogę. Zmiany z próby znikają po wyjściu.
      </p>
      <div className="key-list">
        <span>
          Zaznacz <kbd>V</kbd>
        </span>
        <span>
          Gumka <kbd>E</kbd>
        </span>
        <span>
          Obróć <kbd>R</kbd>
        </span>
        <span>
          Siatka <kbd>G</kbd>
        </span>
        <span>
          Przesuń <kbd>Spacja + mysz</kbd>
        </span>
        <span>
          Cofnij <kbd>⌘ / Ctrl Z</kbd>
        </span>
        <span>
          Usuń <kbd>Del</kbd>
        </span>
        <span>
          Zakończ <kbd>Esc</kbd>
        </span>
      </div>
    </Modal>
  )
}

function brushFor(level: Level): Brush {
  return buildingBounds(level).width
    ? initialBrush
    : { ...initialBrush, tool: "facade", wall: "warm", floor: "honey" }
}
export function Editor() {
  const [previous] = useState(initialProject)
  const [current, setCurrent] = useState(() => previous ?? project(emptyPlot()))
  const [fresh, setFresh] = useState(!previous)
  const { level, id } = current
  const [past, setPast] = useState<Level[]>([])
  const [future, setFuture] = useState<Level[]>([])
  const [brush, setBrush] = useState(() => brushFor(level))
  const [saved, setSaved] = useState(true)
  const [error, setError] = useState<{ text: string } | null>(null)
  const [trim, review] = useState<Edit | null>(null)
  const [mode, show] = useState<"plan" | "preview" | "test" | "outbreak">("plan")
  const [expanded, expand] = useState(false)
  const [dialog, setDialog] = useState<ProjectMode | "help" | "issues" | null>(fresh ? "new" : null)
  const analysis = useMemo(() => inspect(level), [level])
  const { rooms, issues, map, unfinished } = analysis
  const plan = mode === "plan"
  const nextTool = !rooms.length || unfinished.length ? "facade" : map.entry === -1 ? "door" : null
  useEffect(() => {
    if (!fresh) setSaved(saveProject(current))
  }, [current, fresh])
  useEffect(() => {
    const newPlot = () => {
      if (location.hash !== "#edytor/nowy") return
      history.replaceState(null, "", "#edytor")
      setDialog("new")
    }
    newPlot()
    window.addEventListener("hashchange", newPlot)
    return () => window.removeEventListener("hashchange", newPlot)
  }, [])
  useEffect(() => {
    if (!error) return
    const hide = window.setTimeout(() => setError(null), 4600)
    return () => clearTimeout(hide)
  }, [error])
  useEffect(() => {
    const title = document.title
    document.title = "Edytor biur · Sprint Happens!"
    return () => {
      document.title = title
    }
  }, [])
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (!saved) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener("beforeunload", guard)
    return () => window.removeEventListener("beforeunload", guard)
  }, [saved])
  function apply(result: Edit) {
    if (result.error) {
      setError({ text: result.error })
      return
    }
    setError(null)
    if (result.removed?.length) {
      review(result)
      return
    }
    if (result.level === level || JSON.stringify(result.level) === JSON.stringify(level)) return
    setPast([...past.slice(-79), level])
    setFuture([])
    setCurrent({ id, level: result.level })
  }
  function undo() {
    setCurrent({ id, level: past.at(-1)! })
    setPast(past.slice(0, -1))
    setFuture([...future, level])
    setError(null)
  }
  function redo() {
    setCurrent({ id, level: future.at(-1)! })
    setPast([...past, level])
    setFuture(future.slice(0, -1))
    setError(null)
  }
  function close() {
    setDialog(null)
    setFresh(false)
  }
  function open(p: Project) {
    if (!saved) download(current.level)
    setCurrent(p)
    setPast([])
    setFuture([])
    setBrush(brushFor(p.level))
    setError(null)
    show("plan")
    expand(false)
    close()
  }
  function leave() {
    if (!saved) download(current.level)
    location.hash = ""
  }
  if (mode === "test" || mode === "outbreak")
    return <Test level={level} outbreak={mode === "outbreak"} exit={() => show("plan")} />
  const testWC = !issues.length && canTestBathroom(map)
  return (
    <div className="studio">
      <header className="studio-head">
        <button title="Wróć do gry" className="studio-brand" aria-label="Wróć do gry" onClick={leave}>
          <ArrowLeft />
          <Logo />
        </button>
        <button className="studio-name" aria-label="Zmień nazwę projektu" onClick={() => setDialog("rename")}>
          <small>Edytor biur</small>
          <span>
            <b>{level.name}</b> <Pencil />
          </span>
        </button>
        <div className="studio-modes">
          <button aria-pressed={plan} onClick={() => show("plan")}>
            <Grid2X2 />
            Plan 2D
          </button>
          <button
            aria-pressed={!plan}
            onClick={() => {
              setError(null)
              show("preview")
            }}
          >
            <Box />
            Widok 3D
          </button>
        </div>
        <div className="studio-files">
          <IconButton label="Nowy projekt" onClick={() => setDialog("new")}>
            <FilePlus2 />
          </IconButton>
          <IconButton label="Projekty i import" onClick={() => setDialog("files")}>
            <FolderOpen />
          </IconButton>
          <IconButton label="Eksportuj JSON" onClick={() => download(level)}>
            <Download />
          </IconButton>
        </div>
        <button
          className="button yellow try-level"
          onClick={() => (issues.length ? setDialog("issues") : show("test"))}
        >
          <Play fill="currentColor" />
          Testuj
        </button>
      </header>
      <div className={"studio-body" + (plan ? (expanded ? " reviewing expanded" : "") : " reviewing")}>
        {plan && (
          <Palette
            hasFloor={rooms.length > 0}
            key={"palette" + id}
            level={level}
            brush={brush}
            change={(b) => {
              setBrush(b)
              setError(null)
            }}
            apply={apply}
          />
        )}
        {plan ? (
          <Plan
            key={"plan" + id}
            level={level}
            expanded={expanded}
            toggle={() => expand(!expanded)}
            brush={brush}
            change={(b) => {
              setBrush(b)
              setError(null)
            }}
            apply={apply}
            analysis={analysis}
            undo={past.length ? undo : undefined}
            redo={future.length ? redo : undefined}
            modal={!!dialog || !!trim}
          />
        ) : (
          <Preview key={id} level={level} />
        )}
        {error && (
          <button className="editor-error" role="alert" onClick={() => setError(null)}>
            <AlertTriangle />
            {error.text}
          </button>
        )}
      </div>
      <footer className="studio-foot">
        <button
          className={nextTool ? "sketch" : issues.length ? "issues" : "ready"}
          onClick={() => {
            if (!nextTool) return setDialog("issues")
            show("plan")
            expand(false)
            setBrush({ ...brush, tool: nextTool, rotation: 0 })
            setError(null)
          }}
        >
          {nextTool ? (
            <>
              <Pencil />
              {nextTool === "door" ? "Dodaj wejście" : unfinished.length ? "Domknij obrys" : "Narysuj obrys"}
            </>
          ) : issues.length ? (
            <>
              <AlertTriangle />
              Do poprawy · {issues.length}
            </>
          ) : (
            <>
              <CheckCircle2 />
              Plan poprawny
            </>
          )}
        </button>
        {testWC && (
          <button
            className="test-wc"
            title="Symuluj jelitówkę i sprawdź kolejkę do łazienki"
            onClick={() => show("outbreak")}
          >
            <Toilet />
            Test WC
          </button>
        )}
        {rooms.length ? (
          <>
            <span>
              <Layers3 />
              {count(rooms.length, "pokój", "pokoje", "pokoi")}
            </span>
            <span title="Pola użytkowe bez ścian, drzwi i tarasu">
              <SquareDashed />
              {count(map.floor.size, "pole", "pola", "pól")}
            </span>
          </>
        ) : (
          <span title="Powierzchnia działki">
            <SquareDashed />
            {count(level.width * level.depth, "pole", "pola", "pól")}
          </span>
        )}
        <span className="studio-save">
          {saved ? (
            "Zapisano lokalnie"
          ) : (
            <button onClick={() => download(level)}>
              <AlertTriangle />
              Brak zapisu · pobierz JSON
            </button>
          )}
        </span>
        <button title="Instrukcja i skróty" aria-label="Pomoc" onClick={() => setDialog("help")}>
          <CircleHelp />
          <span>Pomoc</span>
        </button>
      </footer>
      {trim && (
        <Modal title="Przyciąć plan?" close={() => review(null)} className="editor-modal">
          <p>Po zmianie obrysu te elementy stracą miejsce na planie.</p>
          <ul className="cut-list">
            {trim.removed?.map(({ kind, point: { x, y } }) => (
              <li key={kind + x + "," + y}>
                {names[kind]} · ({x}, {y})
              </li>
            ))}
          </ul>
          <p className="subtle">Możesz cofnąć całą zmianę jednym krokiem.</p>
          <div className="modal-actions">
            <button type="button" className="button ghost" onClick={() => review(null)}>
              Anuluj
            </button>
            <button
              type="button"
              className="button danger"
              onClick={() => {
                apply({ ...trim, removed: [] })
                review(null)
              }}
            >
              Przytnij plan
            </button>
          </div>
        </Modal>
      )}
      {dialog === "help" ? (
        <Help close={close} />
      ) : dialog === "issues" ? (
        <Modal
          title={issues.length ? "Sprawdź przejścia" : "Plan gotowy do testu"}
          close={close}
          className="editor-modal"
        >
          {issues.length ? (
            <>
              {issues.some((i) => i.cells.length > 0 && i.cells !== unfinished) && (
                <p>Problemy z dojściem zaznaczono na planie czerwonym kolorem.</p>
              )}
              {[...new Set(issues.map((i) => i.message))].map((message) => (
                <p className="issue-row" key={message}>
                  <Waypoints />
                  {message}
                </p>
              ))}
            </>
          ) : (
            <p>
              Wejście, pokoje i miejsca korzystania z mebli są dostępne po zajęciu stanowisk. Możesz uruchomić
              poziom bez zmiany zapisu kampanii.
            </p>
          )}
          <button
            className="button yellow wide"
            onClick={() => {
              close()
              show(issues.length ? "plan" : "test")
            }}
          >
            {issues.length ? "Wróć do planu" : "Testuj poziom"}
          </button>
          {testWC && (
            <button
              className="button wide"
              onClick={() => {
                close()
                show("outbreak")
              }}
            >
              <Toilet />
              Symuluj jelitówkę
            </button>
          )}
        </Modal>
      ) : (
        dialog && (
          <ProjectDialog
            fresh={fresh}
            mode={dialog}
            current={current}
            open={open}
            close={close}
            rename={(name) => {
              apply({ level: { ...level, name }, cells: [] })
              close()
            }}
          />
        )
      )}
    </div>
  )
}
