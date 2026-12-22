import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react"
import {
  Copy,
  Eraser,
  Footprints,
  Grid2X2,
  Hand,
  Maximize,
  Minus,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Redo2,
  RotateCw,
  SquareDashed,
  Trash2,
  Undo2,
  X,
} from "lucide-react"
import { cellAt, dimensions, xOf, yOf } from "../engine/grid"
import { edge, isDoor, isLand, isWall, type Level, type Point } from "../engine/level"
import { IconButton } from "../ui/atoms"
import { names } from "./art"
import { Blueprint, Overlay, type Analysis } from "./drawing"
import {
  edit,
  furnishing,
  inside,
  itemAt,
  nextRotation,
  rotate,
  tileAt,
  type Brush,
  type Edit,
} from "./model"

import { gardenAt, surfaceTool } from "./terrain"
import { fixtureAt, isFixture } from "./bathroom"

function hint({ tool, single }: Brush, { map, rooms, unfinished }: Analysis) {
  switch (tool) {
    case "wall":
      return "Przeciągnij w środku biura, aby postawić lub przemalować działówkę."
    case "building":
      return "Przeciągnij po ogrodzie lub tarasie, aby powiększyć budynek."
    case "grass":
      return "Przeciągnij trawnik przez narożnik, aby nadać biuru kształt L."
    case "deck":
      return "Wyznacz taras. Połącz go z biurem narzędziem Wyjście."
    case "ashtray":
      return "Kliknij taras. Obok zostaw wolne pole na przerwę."
    case "exit":
      return "Kliknij ścianę przy ogrodzie lub tarasie. R zmienia zawiasy."
    case "facade":
      if (unfinished.length) return "Dorysuj brakujące odcinki. Żółte kropki wskazują końce ścian."
      if (rooms.length && map.entry === -1)
        return "Obrys gotowy. Wybierz Drzwi i wskaż prosty odcinek elewacji."
      if (rooms.length)
        return "Przeciągnij po elewacji, żeby zmienić jej materiał, lub dorysuj nowe skrzydło."
      return "Przeciągnij od rogu do rogu. Domknij obrys, aby utworzyć podłogę."
    case "bush":
      return "Kliknij trawnik lub przeciągnij wzdłuż siatki, aby posadzić żywopłot."
    case "pine":
      return "Wskaż pole trawnika, aby posadzić sosnę."
    case "planter":
      return "Wskaż pole tarasu lub trawnika, aby ustawić skrzynkę z kwiatami."
    case "room":
      return "Przeciągnij od jednego rogu pokoju do przeciwległego."
    case "toilet":
      return "Wybierz dowolne pole w pokoju. Zostaw miejsce z przodu. R obraca toaletę."
    case "sink":
      return "Umywalkę z lustrem można zamontować tylko przy wolnej ścianie. R zmienia ścianę w rogu."
    case "floor":
      return single ? "Kliknij pole, aby zmienić posadzkę." : "Kliknij w pokoju, aby zmienić całą posadzkę."
    case "pan":
      return "Przeciągnij plan. Przybliż kółkiem myszy lub przyciskiem +."
    case "erase":
      return "Kliknij lub przeciągnij. Gumka najpierw usuwa wyposażenie."
    case "door":
      if (map.entry === -1) return "Wstaw wejście na prostym odcinku ściany zewnętrznej."
      return "Kliknij działówkę, aby dodać drzwi. Na obrysie przeniesiesz wejście."
    case "window":
      return "Kliknij ścianę lub przeciągnij wzdłuż niej, aby poszerzyć okno."
    case "select":
      return "Kliknij element, aby go zaznaczyć. Przeciągnij, aby przenieść."
    default:
      return furnishing(tool)
        ? "Kliknij podłogę, aby ustawić mebel. R obraca, Esc kończy."
        : "Wskaż prosty odcinek ściany. R zmienia stronę działówki."
  }
}

function useBounds() {
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 1, h: 1 })
  useLayoutEffect(() => {
    const svg = ref.current!
    const updated = () => setSize({ w: svg.clientWidth, h: svg.clientHeight })
    const observer = new ResizeObserver(updated)
    observer.observe(svg)
    updated()
    return () => observer.disconnect()
  }, [])
  return { ref, ...size }
}
interface Props {
  level: Level
  brush: Brush
  change: (b: Brush) => void
  apply: (result: Edit) => void
  analysis: Analysis
  undo?: () => void
  redo?: () => void
  modal: boolean
  expanded: boolean
  toggle: () => void
}
interface Gesture {
  id: number
  start: Point
  here: Point
  pan: Point | null
}

const zero = { x: 0, y: 0 }
const bounds = (v: number, max: number) => Math.max(-max, Math.min(v, max))
export function Plan({
  level: l,
  brush,
  change,
  analysis,
  apply,
  undo,
  redo,
  modal,
  expanded,
  toggle,
}: Props) {
  const { w, h, ref } = useBounds()
  const drawing = useRef<SVGGElement>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState(zero)
  const [hover, setHover] = useState<Point | null>(null)
  const [focus, setFocus] = useState<Point | null>(null)
  const [drag, setDrag] = useState<Gesture | null>(null)
  const [showGrid, setGrid] = useState(true)
  const [margins, setMargins] = useState(true)
  const [paths, setPaths] = useState(false)
  const space = useRef(false)
  const fingers = useRef(new Map<number, Point>())
  const pinch = useRef<{ x: number; y: number; span: number; pan: Point; zoom: number } | null>(null)
  const tiny = w < 600 || h < 450
  const side = w < 470 ? 10 : 24,
    top = tiny ? 56 : 66,
    bottom = tiny ? 48 : 64
  const left = analysis.map.entry !== -1 && xOf(analysis.map.entry) === 0 ? 2.45 : 1.88,
    right = 1.68
  const above = analysis.map.entry !== -1 && yOf(analysis.map.entry) === 0 ? 2.45 : 1.88,
    below = 1.68
  const cols = l.width - 1 + left + right,
    rows = l.depth - 1 + above + below
  const fit = Math.max(1, Math.min((w - 2 * side) / cols, (h - top - bottom) / rows, 96))
  const scale = fit * zoom
  const limitZoom = (z: number) => Math.min(Math.max(8, 44 / fit), Math.max(0.5, z))
  const a = (l.width - 1 + right - left) / 2,
    b = (l.depth - 1 + below - above) / 2
  const centerX = w / 2,
    centerY = (h + top - bottom) / 2
  const dx = centerX + pan.x - a * scale,
    dy = centerY + pan.y - b * scale
  const { tool } = brush
  function restrict(x: number, y: number, z = zoom) {
    return { x: bounds(x, cols * fit * z * 0.5), y: bounds(y, rows * fit * z * 0.5) }
  }
  function magnify(ratio: number, x = centerX, y = centerY) {
    const z = limitZoom(zoom * ratio)
    const f = z / zoom
    setZoom(z)
    setPan(restrict(pan.x * f + (x - centerX) * (1 - f), pan.y * f + (y - centerY) * (1 - f), z))
    setHover(null)
  }
  function reset() {
    setZoom(1)
    setPan(zero)
  }
  function twoFingers(e: PointerEvent<SVGSVGElement>) {
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.current.size !== 2) return
    const [a, b] = fingers.current.values()
    const { left, top } = e.currentTarget.getBoundingClientRect()
    return {
      x: (a.x + b.x) / 2 - left,
      y: (a.y + b.y) / 2 - top,
      span: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    }
  }
  function choose(b: Brush) {
    setFocus(null)
    setHover(null)
    setDrag(null)
    change(b)
  }
  useEffect(() => {
    setFocus(null)
    setHover(null)
    setDrag(null)
  }, [brush.tool])
  useEffect(() => {
    reset()
    setFocus(null)
    setDrag(null)
    setHover(null)
  }, [l.width, l.depth])
  useEffect(() => {
    if (modal) {
      setHover(null)
      setDrag(null)
    }
  }, [modal])
  function cell(e: PointerEvent<SVGSVGElement>) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(drawing.current!.getScreenCTM()!.inverse())
    return { x: Math.round(p.x), y: Math.round(p.y) }
  }
  const tile = focus ? tileAt(l, focus) : undefined
  const item = focus && itemAt(l, focus)
  const fixture = focus && fixtureAt(l, focus)
  const room =
    focus && !item && !fixture && typeof tile === "string"
      ? analysis.rooms.find((cells) => cells.has(cellAt(focus)))
      : undefined
  const roomSize = useMemo(() => {
    if (!room) return ""
    const x = [...room].map(xOf),
      y = [...room].map(yOf)
    const w = Math.max(...x) - Math.min(...x) + 1,
      d = Math.max(...y) - Math.min(...y) + 1
    return room.size === w * d ? `${w} × ${d}` : `Pola · ${room.size}`
  }, [room])
  const outdoor = focus ? gardenAt(l, focus) : undefined
  const selected =
    item?.kind ??
    fixture?.kind ??
    outdoor ??
    (isWall(tile) ? (tile.feature ?? tile.wall) : isLand(tile) ? (tile.line ?? tile.ground) : tile)
  const movable = !!(item || fixture || outdoor || (tile && isWall(tile) && tile.feature))
  const canRotate =
    item ||
    fixture ||
    (focus &&
      isWall(tile) &&
      tile.feature &&
      tile.feature !== "window" &&
      (isDoor(tile.feature) || !edge(l, focus.x, focus.y)))
  function commit(result: Edit) {
    apply(result)
    if (!result.error) {
      setFocus(tool === "select" ? (result.focus ?? null) : null)
      setHover(null)
    }
  }
  function start(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerType === "touch") {
      e.currentTarget.setPointerCapture(e.pointerId)
      const pair = twoFingers(e)
      if (pair) {
        pinch.current = { ...pair, pan, zoom }
        setDrag(null)
        setHover(null)
        return
      }
    }
    if (drag || !e.isPrimary || (e.button !== 0 && e.button !== 1 && e.button !== 2)) return
    const here = cell(e),
      t = tileAt(l, here)
    const panMode =
      tool === "pan" ||
      space.current ||
      e.button !== 0 ||
      !inside(l, here) ||
      (tool === "select" &&
        !itemAt(l, here) &&
        !fixtureAt(l, here) &&
        !gardenAt(l, here) &&
        !(isWall(t) && t.feature))
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ id: e.pointerId, here, start: { x: e.clientX, y: e.clientY }, pan: panMode ? pan : null })
    setHover(inside(l, here) ? here : null)
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (pinch.current && fingers.current.has(e.pointerId)) {
      const initial = pinch.current,
        pair = twoFingers(e)
      if (!pair) return
      const z = limitZoom((initial.zoom * pair.span) / initial.span)
      const ratio = z / initial.zoom
      setZoom(z)
      setPan(
        restrict(
          (initial.pan.x + centerX - initial.x) * ratio + pair.x - centerX,
          (initial.pan.y + centerY - initial.y) * ratio + pair.y - centerY,
          z,
        ),
      )
      return
    }
    if (!e.isPrimary || (drag && drag.id !== e.pointerId)) return
    if (drag?.pan) {
      setPan(restrict(drag.pan.x + e.clientX - drag.start.x, drag.pan.y + e.clientY - drag.start.y))
      setHover(null)
    } else {
      const p = cell(e)
      if (!hover || p.x !== hover.x || p.y !== hover.y) setHover(inside(l, p) ? p : null)
    }
  }
  function releaseFinger(e: PointerEvent<SVGSVGElement>) {
    fingers.current.delete(e.pointerId)
    if (fingers.current.size === 0) pinch.current = null
    if (drag?.id === e.pointerId) setDrag(null)
  }
  function finish(e: PointerEvent<SVGSVGElement>) {
    const scaling = !!pinch.current
    releaseFinger(e)
    if (scaling) return
    if (!drag || drag.id !== e.pointerId) return
    const p = cell(e)
    if (drag.pan) {
      if (Math.hypot(e.clientX - drag.start.x, e.clientY - drag.start.y) < 4 && tool === "select")
        setFocus(inside(l, p) ? p : null)
      return
    }
    if (!inside(l, p)) {
      setHover(null)
      return
    }
    commit(edit(l, brush, drag.here, p))
  }
  function turn() {
    if (focus && tool === "select") commit(rotate(l, focus))
    else
      change({
        ...brush,
        rotation:
          furnishing(tool) || isFixture(tool) ? nextRotation(brush.rotation) : brush.rotation === 0 ? 180 : 0,
      })
  }
  function remove() {
    if (focus) {
      const result = edit(l, { ...brush, tool: "erase" }, focus)
      apply(result)
      if (!result.error) setFocus(null)
    }
  }
  function duplicate() {
    if (item) choose({ ...brush, tool: item.kind, rotation: item.rotation })
    else if (fixture) choose({ ...brush, tool: fixture.kind, rotation: fixture.rotation })
    else if (outdoor) choose({ ...brush, tool: outdoor })
    else if (isWall(tile) && tile.feature)
      choose({ ...brush, tool: tile.feature, rotation: tile.flip ? 180 : 0 })
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        modal ||
        document.querySelector("dialog[open]") ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.altKey
      )
        return
      const k = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey
      if (mod) {
        if (k === "z" || k === "y") {
          e.preventDefault()
          setFocus(null)
          if (k === "y" || e.shiftKey) redo?.()
          else undo?.()
        }
        return
      }
      switch (k) {
        case "escape":
        case "v":
          choose({ ...brush, tool: "select" })
          break
        case "e":
          choose({ ...brush, tool: "erase" })
          break
        case "r":
          if (
            furnishing(tool) ||
            isFixture(tool) ||
            canRotate ||
            ["door", "exit", "poster", "lamp", "flowers", "ivy", "clock", "board"].includes(tool)
          )
            turn()
          break
        case "g":
          setGrid((v) => !v)
          break
        case "delete":
        case "backspace":
          remove()
          break
        case " ":
          if (e.target instanceof HTMLButtonElement) return
          space.current = true
          break
        case "+":
        case "=":
          magnify(1.25)
          break
        case "-":
          magnify(0.8)
          break
        case "0":
          reset()
          break
        case "arrowleft":
        case "arrowright":
        case "arrowup":
        case "arrowdown": {
          const origin = focus ?? hover ?? { x: 1, y: 1 }
          const p = {
            x: origin.x + Number(k === "arrowright") - Number(k === "arrowleft"),
            y: origin.y + Number(k === "arrowdown") - Number(k === "arrowup"),
          }
          if (!inside(l, p)) break
          if (tool === "select" && focus && movable) commit(edit(l, brush, focus, p))
          else setHover(p)
          break
        }
        case "enter":
          if (e.target !== ref.current || !hover) return
          commit(edit(l, brush, hover))
          break
        default:
          return
      }
      e.preventDefault()
    }
    const release = () => {
      space.current = false
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === " ") release()
    }
    window.addEventListener("keydown", keys)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", release)
    return () => {
      window.removeEventListener("keydown", keys)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", release)
    }
  })
  const proposal = useMemo(() => {
    if (!hover || tool === "pan" || drag?.pan || (tool === "select" && !drag)) return
    return edit(l, brush, drag?.here ?? hover, hover)
  }, [hover, l, brush, drag, tool])
  const preview = proposal && !proposal.error && !proposal.item && tool !== "erase" ? proposal.level : l
  const coords = hover ?? focus
  const issue = proposal?.error
  let message =
    issue ?? (paths ? "Zielone pola pozostają dostępne przy zajętych stanowiskach." : hint(brush, analysis))
  if (drag && proposal && hover && !issue) {
    if (["wall", "window", "facade", "bush", "erase"].includes(tool))
      message = `Długość · ${proposal.cells.length}`
    if (surfaceTool(tool))
      message = `${names[tool]} · ${Math.abs(hover.x - drag.here.x) + 1} × ${Math.abs(hover.y - drag.here.y) + 1}`
    if (tool === "room")
      message = `Wnętrze · ${Math.abs(hover.x - drag.here.x) - 1} × ${Math.abs(hover.y - drag.here.y) - 1}`
  }
  return (
    <section className="draft" aria-label="Rzut biura">
      <svg
        tabIndex={0}
        role="application"
        aria-label="Plan biura"
        ref={ref}
        className="blueprint"
        data-tool={drag?.pan ? "panning" : tool}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={releaseFinger}
        onLostPointerCapture={releaseFinger}
        onPointerLeave={() => {
          if (!drag) setHover(null)
        }}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) return
          const rect = e.currentTarget.getBoundingClientRect()
          magnify(Math.exp(-e.deltaY * 0.0019), e.clientX - rect.x, e.clientY - rect.y)
        }}
      >
        <g ref={drawing} data-plan="" transform={`translate(${dx} ${dy}) scale(${scale})`}>
          <Blueprint
            level={preview}
            analysis={analysis}
            grid={showGrid}
            margins={margins}
            paths={paths}
            small={tiny}
          />
          <Overlay
            level={l}
            focus={focus}
            room={room}
            hover={hover}
            edit={proposal}
            erase={tool === "erase"}
          />
        </g>
      </svg>
      <div className="plan-row tools-row">
        <div className="tool-group">
          <IconButton
            label="Cofnij (⌘/Ctrl Z)"
            disabled={!undo}
            onClick={() => {
              undo?.()
              setFocus(null)
            }}
          >
            <Undo2 />
          </IconButton>
          <IconButton
            label="Ponów (⌘/Ctrl ⇧ Z)"
            disabled={!redo}
            onClick={() => {
              redo?.()
              setFocus(null)
            }}
          >
            <Redo2 />
          </IconButton>
          <i />
          {(
            [
              ["select", "Zaznacz (V)", MousePointer2],
              ["pan", "Przesuń plan (spacja)", Hand],
              ["erase", "Gumka (E)", Eraser],
            ] as const
          ).map(([key, title, Icon]) => (
            <IconButton
              key={key}
              label={title}
              aria-pressed={tool === key}
              onClick={() => choose({ ...brush, tool: key })}
            >
              <Icon />
            </IconButton>
          ))}
        </div>
        <div className="tool-group">
          <IconButton label="Siatka (G)" aria-pressed={showGrid} onClick={() => setGrid(!showGrid)}>
            <Grid2X2 />
          </IconButton>
          <IconButton label="Marginesy ścian" aria-pressed={margins} onClick={() => setMargins(!margins)}>
            <SquareDashed />
          </IconButton>
          <IconButton label="Dostępne przejścia" aria-pressed={paths} onClick={() => setPaths(!paths)}>
            <Footprints />
          </IconButton>
        </div>
      </div>
      <div className="plan-row bottom-row">
        {focus && selected ? (
          <div className="tool-group selected-tool">
            <b>
              {room ? (
                <>
                  <span className="selected-material">{names[selected]} · </span>
                  {roomSize}
                </>
              ) : (
                names[selected]
              )}
              {item ? ` · ${dimensions(item).w} × ${dimensions(item).h}` : ""}
            </b>
            {canRotate && (
              <IconButton label="Obróć zaznaczenie (R)" onClick={turn}>
                <RotateCw />
              </IconButton>
            )}
            {movable && outdoor !== "ashtray" && (
              <IconButton label="Duplikuj element" onClick={duplicate}>
                <Copy />
              </IconButton>
            )}
            {(movable ||
              (isLand(tile) && (tile.ground === "deck" || tile.line)) ||
              (isWall(tile) && !tile.gap)) && (
              <IconButton label="Usuń zaznaczenie" onClick={remove}>
                <Trash2 />
              </IconButton>
            )}
            <IconButton label="Odznacz" onClick={() => setFocus(null)}>
              <X />
            </IconButton>
          </div>
        ) : (
          <div className={"plan-hint" + (issue ? " invalid" : "")}>
            {coords && (
              <span className="coord">
                {coords.x}, {coords.y}
              </span>
            )}
            {message}
          </div>
        )}
        <div className="tool-group zoom-tools">
          <IconButton label="Oddal" onClick={() => magnify(0.8)}>
            <Minus />
          </IconButton>
          <button title="Skala początkowa" onClick={reset}>
            {Math.round(zoom * 100)}%
          </button>
          <IconButton label="Przybliż" onClick={() => magnify(1.25)}>
            <Plus />
          </IconButton>
          <i />
          <IconButton label="Dopasuj plan (0)" onClick={reset}>
            <Maximize />
          </IconButton>
          <IconButton label={expanded ? "Pokaż przybornik" : "Ukryj przybornik"} onClick={toggle}>
            {expanded ? <PanelLeftOpen /> : <PanelLeftClose />}
          </IconButton>
        </div>
      </div>
    </section>
  )
}
