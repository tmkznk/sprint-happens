import { useLayoutEffect, useRef, useState } from "react"
import { Grid2X2, Hand, House, Maximize, Minus, Plus, Rotate3D, Sun } from "lucide-react"
import type { Level } from "../engine/level"
import { DAY, formattedTime } from "../engine/util"
import { Office } from "../scene/office"
import { IconButton } from "../ui/atoms"
import { levelSession } from "./session"

export function Preview({ level }: { level: Level }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const office = useRef<Office | null>(null)
  const [unavailable, fail] = useState(false)
  const [overhead, setTop] = useState(false)
  const [orbit, setOrbit] = useState(true)
  const [facades, setFacades] = useState(false)
  const [time, setTime] = useState(0.35)
  const [session] = useState(() => levelSession(level))
  const state = useRef({ orbit, facades, game: session.game })
  state.current = { orbit, facades, game: { ...session.game, tick: Math.round(time * DAY) } }
  useLayoutEffect(() => {
    const canvas = ref.current!
    const onLoss = () => fail(true)
    canvas.addEventListener("webglcontextlost", onLoss)
    try {
      office.current = new Office(
        canvas,
        2,
        () => ({ game: state.current.game, time: 0, fraction: 0, playing: false }),
        () => ({
          selected: null,
          item: null,
          placement: null,
          floor: null,
          orbit: state.current.orbit,
          showFacades: state.current.facades,
          overheadChanged: setTop,
          setPosition: () => {},
          tap: (hit) => {
            if (hit && "mirror" in hit) office.current?.showMirror(hit.mirror)
            if (hit && "bathroom" in hit) office.current?.showBathroom(hit.bathroom)
            if (hit && "item" in hit) {
              const f = level.furniture.find((f) => f.id === hit.item)
              if (f) office.current?.showItem(f)
            }
          },
        }),
      )
    } catch (error) {
      console.error(error)
      fail(true)
    }
    return () => {
      canvas.removeEventListener("webglcontextlost", onLoss)
      office.current?.dispose()
      office.current = null
    }
  }, [level])
  return (
    <section className="draft preview-3d" aria-label="Podgląd biura">
      <canvas ref={ref} tabIndex={0} aria-label="Biuro 3D" style={{ cursor: orbit ? "grab" : "move" }} />
      {unavailable ? (
        <p role="alert">Nie udało się uruchomić WebGL 2. Plan 2D i zapis projektu są nadal dostępne.</p>
      ) : (
        <>
          <div className="plan-row tools-row">
            <div className="tool-group">
              <IconButton label="Obracaj kamerę" aria-pressed={orbit} onClick={() => setOrbit(true)}>
                <Rotate3D />
              </IconButton>
              <IconButton label="Przesuwaj kamerę" aria-pressed={!orbit} onClick={() => setOrbit(false)}>
                <Hand />
              </IconButton>
              <IconButton
                label="Widok z góry (T)"
                aria-pressed={overhead}
                onClick={() => office.current?.toggleTop()}
              >
                <Grid2X2 />
              </IconButton>
              <IconButton
                label="Pokaż wszystkie elewacje"
                aria-pressed={facades}
                onClick={() => setFacades(!facades)}
              >
                <House />
              </IconButton>
            </div>
            <label className="tool-group time-slider">
              <Sun />
              <input
                aria-label="Pora dnia"
                type="range"
                min="0"
                max="1"
                step=".01"
                value={time}
                onChange={(e) => setTime(+e.target.value)}
              />
              {formattedTime(state.current.game)}
            </label>
          </div>
          <div className="plan-row bottom-row">
            <span className="plan-hint">
              Przeciągnij, aby {orbit ? "obrócić" : "przesunąć"} kamerę.{" "}
              {facades
                ? "Ikona domu ponownie odsłania wnętrze."
                : level.fixtures?.some((f) => f.kind === "sink")
                  ? "Kliknij lustro, żeby je przybliżyć. Kliknij ponownie, żeby wrócić."
                  : level.furniture.length
                    ? "Kliknij mebel, aby go przybliżyć."
                    : "Wróć do planu 2D, aby kontynuować budowę."}
            </span>
            <div className="tool-group zoom-tools">
              <IconButton label="Oddal" onClick={() => office.current?.zoom(0.8)}>
                <Minus />
              </IconButton>
              <IconButton label="Przybliż" onClick={() => office.current?.zoom(1.25)}>
                <Plus />
              </IconButton>
              <IconButton label="Dopasuj kadr" onClick={() => office.current?.reset()}>
                <Maximize />
              </IconButton>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
