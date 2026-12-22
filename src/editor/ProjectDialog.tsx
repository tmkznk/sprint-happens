import { useState } from "react"
import { Check, Copy, Download, Trash2, Upload } from "lucide-react"
import { Modal } from "../ui/Modal"
import { IconButton } from "../ui/atoms"
import { emptyLevel, emptyPlot, example, gardenExample, maxSize, minSize, template } from "./model"
import { Dimensions } from "./Palette"
import {
  deleteProject,
  download,
  listProjects,
  maxFileSize,
  parseLevel,
  project,
  type Project,
} from "./projects"

export type ProjectMode = "new" | "files" | "rename"
const options = [
  ["Pusty budynek", "Własne wymiary"],
  ["Małe biuro", "19 × 15 pól z łazienką"],
  ["Duże biuro", "25 × 16 pól z łazienką"],
  ["Biuro projektowe", "25 × 16 z meblami i łazienką"],
  ["Biuro z ogrodem", "Działka 24 × 20 · budynek L i taras"],
] as const

function PlotPreview({ w, d }: { w: number; d: number }) {
  const valid = [w, d].every((n) => Number.isInteger(n) && n >= minSize && n <= maxSize)
  const width = valid ? w : 20,
    depth = valid ? d : 16
  return (
    <div className="plot-card">
      <svg viewBox={`-1 -1 ${width + 2} ${depth + 2}`} aria-hidden="true">
        <defs>
          <pattern id="plot-turf" width="1" height="1" patternUnits="userSpaceOnUse">
            <rect width="1" height="1" fill="#b0cc71" stroke="#719a4f" strokeWidth=".08" />
          </pattern>
        </defs>
        <rect width={width} height={depth} fill="url(#plot-turf)" stroke="#497b50" strokeWidth=".2" />
        {[0, width].flatMap((x) =>
          [0, depth].map((y) => (
            <circle
              key={x + "," + y}
              cx={x}
              cy={y}
              r=".45"
              fill="#fffdf3"
              stroke="#17675e"
              strokeWidth=".21"
            />
          )),
        )}
      </svg>
      <div>
        <b>{valid ? `${w} × ${d} pól` : "Wybierz rozmiar"}</b>
        <p>Całą działkę pokrywa trawa. Narysuj ściany, żeby wyznaczyć biuro.</p>
      </div>
    </div>
  )
}

export function ProjectDialog({
  current,
  mode,
  open,
  rename,
  close,
  fresh,
}: {
  current: Project
  mode: ProjectMode
  open: (p: Project) => void
  rename: (name: string) => void
  close: () => void
  fresh: boolean
}) {
  const [tab, setTab] = useState<ProjectMode | "templates">(mode)
  const [name, setName] = useState(mode === "rename" ? current.level.name : "Nowe biuro")
  const [base, setBase] = useState(0)
  const [size, setSize] = useState([20, 16])
  const [house, setHouse] = useState([16, 12])
  const [stored, setStored] = useState(listProjects)
  const [error, setError] = useState("")
  const [deleting, ask] = useState("")
  const [loading, setLoading] = useState(false)
  const [w, d] = tab === "templates" ? house : size
  function select(index: number) {
    setBase(index)
    setName(index === 0 ? "Nowe biuro" : options[index][0])
  }
  async function load(file: File) {
    setLoading(true)
    try {
      if (file.size > maxFileSize) throw new Error("Plik jest za duży.")
      open(project(parseLevel(await file.text())))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Błąd odczytu pliku.")
    } finally {
      setLoading(false)
    }
  }
  return (
    <Modal
      title={tab === "rename" ? "Nazwa projektu" : tab === "files" ? "Projekty biur" : "Nowy projekt"}
      close={close}
      className="editor-modal"
    >
      {tab !== "rename" && (
        <div className="project-tabs">
          {(
            [
              ["new", "Pusta działka"],
              ["templates", "Szablony"],
              ["files", "Moje biura"],
            ] as const
          ).map(([id, title]) => (
            <button
              key={id}
              aria-pressed={tab === id}
              onClick={() => {
                if (id === "new" && tab === "templates" && base !== 0) setName("Nowe biuro")
                if (id === "templates" && base !== 0) setName(options[base][0])
                setTab(id)
                setError("")
              }}
            >
              {title}
            </button>
          ))}
        </div>
      )}
      {tab === "files" ? (
        <>
          <div className="saved-files">
            {fresh && !stored.length && (
              <p className="subtle">
                Nie masz jeszcze zapisanych projektów. Utwórz działkę lub wczytaj plik JSON.
              </p>
            )}
            {(fresh ? stored : [current, ...stored.filter((p) => p.id !== current.id)]).map(
              ({ id, level }) => {
                const here = current.id === id
                return (
                  <div className="saved-project" key={id}>
                    <button disabled={loading} onClick={() => (here ? close() : open({ id, level }))}>
                      <span>
                        {level.name} {here && <Check />}
                        <small>
                          {level.width} × {level.depth} pól
                        </small>
                      </span>
                    </button>
                    {deleting === id ? (
                      <>
                        <button
                          className="danger button"
                          onClick={() => {
                            try {
                              deleteProject(id)
                              setStored(listProjects)
                              ask("")
                            } catch {
                              setError("Nie udało się usunąć projektu.")
                            }
                          }}
                        >
                          Usuń
                        </button>
                        <button onClick={() => ask("")}>Anuluj</button>
                      </>
                    ) : (
                      <>
                        <IconButton
                          label="Utwórz kopię"
                          onClick={() =>
                            open(project({ ...level, name: level.name.slice(0, 56) + " (kopia)" }))
                          }
                        >
                          <Copy />
                        </IconButton>
                        <IconButton label="Pobierz projekt" onClick={() => download(level)}>
                          <Download />
                        </IconButton>
                        {!here && (
                          <IconButton label="Usuń projekt" onClick={() => ask(id)}>
                            <Trash2 />
                          </IconButton>
                        )}
                      </>
                    )}
                  </div>
                )
              },
            )}
          </div>
          <p className="subtle">
            Projekty są przechowywane w tej przeglądarce. Pobierz plik JSON, żeby przenieść poziom lub
            zachować kopię.
          </p>
          <label className="button ghost file-import">
            <Upload />
            {loading ? "Wczytywanie…" : "Wczytaj plik JSON"}
            <input
              aria-label="Wczytaj plik JSON"
              disabled={loading}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void load(file)
                e.target.value = ""
              }}
            />
          </label>
        </>
      ) : (
        <form
          className="project-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) {
              setError("Podaj nazwę projektu.")
              return
            }
            if (tab === "rename") rename(name.trim())
            else {
              const level =
                tab === "new"
                  ? emptyPlot(w, d)
                  : base === 0
                    ? emptyLevel(w, d)
                    : base === 4
                      ? gardenExample()
                      : base === 3
                        ? example()
                        : template(base === 1 ? 1 : 2)
              open(project({ ...level, name: name.trim() }))
            }
          }}
        >
          {tab === "new" && <PlotPreview w={w} d={d} />}
          {tab === "templates" && (
            <div className="templates">
              {options.map(([title, description], i) => (
                <button type="button" key={i} aria-pressed={base === i} onClick={() => select(i)}>
                  <b>{title}</b>
                  <small>{description}</small>
                </button>
              ))}
            </div>
          )}
          <label>
            Nazwa projektu
            <input required maxLength={64} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {(tab === "new" || (tab === "templates" && base === 0)) && (
            <>
              <Dimensions
                width={w}
                depth={d}
                change={(a, b) => (tab === "new" ? setSize : setHouse)([a, b])}
              />
              {tab === "new" ? (
                <p className="subtle">
                  Każdy bok działki może mieć od {minSize} do {maxSize} pól.
                </p>
              ) : (
                <p className="subtle">
                  Wymiary obejmują ściany.{" "}
                  {w >= 5 && d >= 5 && `W środku pozostanie ${w - 2} × ${d - 2} pól użytkowych.`}
                </p>
              )}
            </>
          )}
          <button className="button yellow">
            {tab === "new" ? "Utwórz działkę" : tab === "templates" ? "Utwórz biuro" : "Zapisz nazwę"}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="bad">
          {error}
        </p>
      )}
    </Modal>
  )
}
