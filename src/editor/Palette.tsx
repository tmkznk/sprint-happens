import { useEffect, useState } from "react"
import { Armchair, Blocks, Check, Flower2, Image, RotateCw, Trees } from "lucide-react"
import { gardenTool } from "./terrain"
import { isFixture } from "./bathroom"
import { furnitureSpec } from "../data/balance"
import { buildingBounds, floors, walls, type Floor, type Level, type Wall } from "../engine/level"
import { colors, names, Sample } from "./art"
import {
  furnishing,
  maxSize,
  minSize,
  nextRotation,
  resize,
  resizePlot,
  type Brush,
  type Edit,
  type Tool,
} from "./model"

export function Dimensions({
  width,
  depth,
  change,
}: {
  width: number
  depth: number
  change: (w: number, d: number) => void
}) {
  return (
    <div className="dimension-fields">
      <label>
        Szerokość
        <input
          required
          type="number"
          min={minSize}
          max={maxSize}
          step="1"
          value={width || ""}
          placeholder="np. 16"
          onChange={(e) => change(Number(e.target.value), depth)}
        />
      </label>
      <span>×</span>
      <label>
        Głębokość
        <input
          required
          type="number"
          min={minSize}
          max={maxSize}
          step="1"
          value={depth || ""}
          placeholder="np. 12"
          onChange={(e) => change(width, Number(e.target.value))}
        />
      </label>
    </div>
  )
}

function BuildingSize({ level, apply }: { level: Level; apply: (e: Edit) => void }) {
  const bounds = buildingBounds(level)
  const [usePlot, choosePlot] = useState(!bounds.width)
  const plot = usePlot || !bounds.width
  const { width, depth } = plot ? level : bounds
  const [[w, d], set] = useState([width, depth])
  useEffect(() => set([width, depth]), [width, depth, plot])
  const changed = width !== w || depth !== d
  function submit() {
    if (changed) apply(plot ? resizePlot(level, w, d) : resize(level, w, d))
  }
  return (
    <form
      className="building-size"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="size-tabs">
        <button
          type="button"
          aria-label="Wymiary działki"
          aria-pressed={plot}
          onClick={() => choosePlot(true)}
        >
          Działka
        </button>
        <button
          type="button"
          aria-label="Wymiary budynku"
          disabled={!bounds.width}
          title={bounds.width ? "Wymiary budynku" : "Najpierw domknij obrys"}
          aria-pressed={!plot}
          onClick={() => choosePlot(false)}
        >
          Budynek
        </button>
        <span>
          {minSize}–{maxSize} pól
        </span>
      </div>
      <div className="size-row">
        <Dimensions width={w} depth={d} change={(a, b) => set([a, b])} />
        <button
          className="size-apply"
          disabled={!changed}
          aria-label="Zastosuj wymiary"
          title="Zastosuj wymiary"
        >
          <Check />
        </button>
      </div>
      {changed && (
        <div className="pending-size">
          {plot
            ? "Rozmiar całej działki."
            : bounds.width === level.width && bounds.depth === level.depth
              ? "Ze ścianami."
              : "W granicach działki."}{" "}
          <button type="button" onClick={() => set([width, depth])}>
            Anuluj
          </button>
        </div>
      )}
    </form>
  )
}

const groups = [
  { title: "Budowa", icon: Blocks, tools: ["facade", "wall", "room", "window", "door", "exit"] },
  { title: "Meble", icon: Armchair, tools: ["desk", "couch", "table", "coffee", "toilet", "sink"] },
  { title: "Dekoracje", icon: Image, tools: ["poster", "clock", "board", "lamp"] },
  { title: "Rośliny", icon: Flower2, tools: ["plant", "ivy", "flowers", "bush", "pine", "planter"] },
  { title: "Teren", icon: Trees, tools: ["building", "grass", "deck", "ashtray", "exit", "facade"] },
] as const
function Swatches({
  type,
  items,
  select,
  chosen,
  active,
}: {
  type: string
  items: readonly (Floor | Wall)[]
  select: (s: Floor | Wall) => void
  chosen: Floor | Wall
  active: boolean
}) {
  return (
    <div className="swatch-set">
      <div className="palette-title">
        <h3>{type}</h3>
        <span>{names[chosen]}</span>
      </div>
      <div className="swatches">
        {items.map((style) => (
          <button
            key={style}
            title={names[style]}
            aria-label={names[style]}
            aria-pressed={chosen === style && active}
            className={chosen === style ? "current" : ""}
            onClick={() => select(style)}
          >
            <span className={"swatch " + style} style={{ backgroundColor: colors[style] }} />
            {style === chosen && <Check />}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Palette({
  hasFloor,
  level,
  brush,
  change,
  apply,
}: {
  hasFloor: boolean
  level: Level
  brush: Brush
  change: (b: Brush) => void
  apply: (e: Edit) => void
}) {
  const [tab, setTab] = useState(0)
  const { tool, rotation } = brush
  useEffect(() => {
    const index = groups.findIndex((g) => g.tools.some((t) => t === tool))
    if (index >= 0) setTab((old) => (groups[old].tools.some((t) => t === tool) ? old : index))
  }, [tool])
  const group = groups[tab]
  function choose(t: Tool) {
    change({ ...brush, tool: t, rotation: 0 })
  }
  const rotate =
    furnishing(tool) ||
    isFixture(tool) ||
    tool === "door" ||
    tool === "exit" ||
    ((tab === 2 || tab === 3) && !gardenTool(tool) && group.tools.some((t) => t === tool))
  return (
    <aside aria-label="Przybornik" className="palette">
      <BuildingSize level={level} apply={apply} />
      <div className="categories">
        {groups.map(({ title, icon: Icon }, i) => (
          <button
            key={i}
            aria-pressed={tab === i}
            onClick={() => {
              setTab(i)
              change({ ...brush, tool: "select", rotation: 0 })
            }}
          >
            <Icon />
            {title}
          </button>
        ))}
      </div>
      <div className="palette-content" key={tab}>
        <div className="card-tools">
          {group.tools.map((t) => {
            const spec = furnishing(t) && furnitureSpec[t]
            return (
              <button aria-pressed={tool === t} aria-label={names[t]} key={t} onClick={() => choose(t)}>
                <Sample tool={t} />
                <span>
                  {t === "facade" || t === "wall" ? (
                    <>
                      Ściana <small>{t === "facade" ? "zewnętrzna" : "działowa"}</small>
                    </>
                  ) : t === "sink" ? (
                    <>
                      Umywalka<small>z lustrem</small>
                    </>
                  ) : t === "toilet" ? (
                    <>
                      Toaleta<small>1 × 1</small>
                    </>
                  ) : (
                    names[t]
                  )}
                  {spec ? (
                    <small>
                      {spec.w} × {spec.h}
                    </small>
                  ) : tab === 4 ? null : gardenTool(t) ? (
                    <small>{t === "planter" ? "Na zewnątrz" : "Na trawnik"}</small>
                  ) : tab > 1 ? (
                    <small>Na ścianę</small>
                  ) : null}
                </span>
              </button>
            )
          })}
        </div>
        {rotate && (
          <button
            className="rotate-tool"
            onClick={() =>
              change({
                ...brush,
                rotation:
                  furnishing(tool) || isFixture(tool) ? nextRotation(rotation) : rotation === 0 ? 180 : 0,
              })
            }
          >
            <RotateCw />
            {furnishing(tool) || isFixture(tool) ? "Obróć" : "Zmień stronę"} · {rotation}° <kbd>R</kbd>
          </button>
        )}
        {tab === 4 ? (
          <div className="terrain-tools">
            <Swatches
              type="Elewacja"
              items={walls}
              chosen={brush.wall}
              active={tool === "facade" || tool === "building"}
              select={(wall) =>
                change({ ...brush, tool: tool === "building" ? "building" : "facade", wall: wall as Wall })
              }
            />
            <p className="palette-note">
              Wyznacz taras na trawniku i połącz go z biurem wyjściem. Narzędzia Budynek i Trawnik pozwalają
              zmienić obrys.
            </p>
          </div>
        ) : tab === 0 ? (
          <div className="finish-tools">
            <Swatches
              type="Ściany"
              items={walls}
              chosen={brush.wall}
              active={tool === "wall" || tool === "room" || tool === "facade"}
              select={(wall) =>
                change({
                  ...brush,
                  tool: tool === "room" || tool === "facade" ? tool : hasFloor ? "wall" : "facade",
                  wall: wall as Wall,
                })
              }
            />
            <Swatches
              type="Podłogi"
              items={floors}
              chosen={brush.floor}
              active={tool === "floor" || (!hasFloor && tool === "facade")}
              select={(floor) =>
                change({ ...brush, tool: hasFloor ? "floor" : "facade", floor: floor as Floor })
              }
            />
            {hasFloor ? (
              <div className="brush-target">
                {[false, true].map((single) => (
                  <button
                    key={String(single)}
                    aria-pressed={brush.single === single}
                    onClick={() => change({ ...brush, tool: "floor", single })}
                  >
                    {single ? "Jedno pole" : "Cały pokój"}
                  </button>
                ))}
              </div>
            ) : (
              <p className="palette-note floor-note">Wybrana podłoga pojawi się po zamknięciu obrysu.</p>
            )}
          </div>
        ) : (
          <p className="palette-note">
            {tab === 1
              ? "Przerywana ramka oznacza miejsce potrzebne do korzystania z mebla. Obracaj klawiszem R."
              : tab === 2
                ? "Dekoracje mieszczą się w pasie przy ścianie. Pierwsza tablica wyznacza miejsce ofert w grze."
                : "Sosny i krzewy rosną na trawniku. Skrzynkę możesz też ustawić na tarasie. Zieleń wyznaczysz w zakładce Teren."}
          </p>
        )}
      </div>
    </aside>
  )
}
