import { Office } from "game/src/scene/office"
import { advance, newGame } from "game/src/engine/index"
import { B } from "game/src/data/balance"
import { bathroomLoop } from "./bathroom"
import images from "./moments.json"

export function stage(host, controls) {
  let office,
    frame,
    canvas,
    shot = -1
  let seconds = 0,
    lastTick = 0,
    session,
    loop
  const get = () => frame
  const ui = { floor: null, selected: null, item: null, placement: null, setPosition: () => {}, ...controls }
  function load(m) {
    if (m === shot) return
    session = m === "start" ? newGame(21, 0) : images[m]
    loop = m === 2 ? bathroomLoop(session.game) : null
    if (loop) session = { ...session, game: loop.game }
    lastTick = 0
    seconds = 0
    const same = session.game.chapter === frame?.game.chapter
    frame = { game: session.game, fraction: 0, time: 0, playing: false }
    if (!same) {
      if (office) {
        office.dispose()
        // Podgląd nie przywraca poprzedniej lokacji z tego samego płótna.
        canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()
        canvas.remove()
      }
      canvas = document.createElement("canvas")
      canvas.setAttribute(
        "aria-label",
        "Biuro JanuszSoft. Przeciągnij, aby obrócić. Przybliż dwoma palcami lub kółkiem myszy.",
      )
      canvas.tabIndex = 0
      host.append(canvas)
      office = new Office(canvas, session.game.chapter, get, () => ui)
    } else office.reset()
    shot = m
    office.invalidate()
  }
  function animate(dt, day, play = false) {
    seconds += dt
    const ticks = (seconds * 1000) / B.stepMs
    const count = Math.floor(ticks) - lastTick
    if (count > 0 && (loop || play)) {
      if (loop) for (let i = 0; i < count; i++) loop.step()
      else session = advance(session, count)
      lastTick += count
    }
    frame.time = seconds
    frame.fraction = loop || play ? ticks - lastTick : 0
    frame.game = day === null ? session.game : { ...session.game, tick: day }
    office.invalidate()
  }
  // Punktem odniesienia jest wysokość 720 pikseli, skala obiektu zaś
  // pozostaje ograniczona przez przybliżenie dopuszczalne w samej grze.
  function shotAt(spec, preview = false) {
    const [angle, pitch, x, y, z, scale, referenceWidth = 609] = spec
    office.reset()
    const view = office.view
    view.orient((angle * Math.PI) / 180, (pitch * Math.PI) / 180)
    const fit = preview ? Math.min(view.height / 790, view.width / referenceWidth) : view.height / 720
    if (scale > 0) {
      view.magnify((fit * scale) / view.scale)
      view.focus(x, y, z, 0)
    } else if (preview) {
      const phone = view.width < 580 && view.height > view.width
      const zoom = phone ? [1.022, 0.99, 0.99][frame.game.chapter] : 0.927
      view.magnify(zoom)
    }
    office.invalidate()
  }
  return {
    get office() {
      return office
    },
    get view() {
      return office.view
    },
    get frame() {
      return frame
    },
    get canvas() {
      return canvas
    },
    get shot() {
      return shot
    },
    ui,
    load,
    animate,
    shotAt,
  }
}
