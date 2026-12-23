import { startAnalytics } from "game/src/platform/analytics"
import { stage } from "./stage"
startAnalytics()

const get = (sel) => document.querySelector(sel)
const every = (sel, fn) => document.querySelectorAll(sel).forEach(fn)
const click = (sel, fn) => get(sel).addEventListener("click", fn)
const pressed = (button, on) => button.setAttribute("aria-pressed", String(on))
const icon = (el, key) => (el.innerHTML = ICONS[key])
const popup = get("#status")
const quiet = () => document.body.hasAttribute("data-quiet")
const tips = get(".hint")
function interact() {
  tips.hidden = true
}
every("[data-icon]", (el) => icon(el, el.dataset.icon))
const words = [
  ["Zespół", "Narzędzia", "team", "drill"],
  ["Zespół", "Przerwa", "team", "coffee"],
  ["Planowanie", "Toaleta", "kanban", "toilet"],
]
const frames = [
  [
    [45, 34.8],
    [132, 32, 3.5, 1.1, 3, 144, 1280],
    [54, 25, 1.362, 1.72, 1.814, 182],
  ],
  [
    [45, 37],
    [128, 23, 6.14, 1.212, 8.574, 145],
    [-24, 22, 10.384, 1.241, 1.867, 173],
  ],
  [
    [45, 37],
    [34, 25, 11.38, 1.228, 2.646, 159],
    [-34, 33, 21.88, 1.3, 1.19, 161, 804],
  ],
]
const narrow = [
  [
    [45, 34.8],
    [76, 43, 3.5, 1.05, 2.7, 98],
    [61, 25, 1.029, 1.888, 1.663, 191],
  ],
  [
    [45, 37],
    [128, 23, 5.21, 1.241, 8.773, 157],
    [-29, 22, 10.62, 1.231, 1.937, 126],
  ],
  [
    [45, 37],
    [35, 25, 11.439, 1.127, 2.847, 121],
    [-34, 34, 21.9, 1.33, 1.24, 145],
  ],
]

let room = 0,
  look = 0,
  spin = false,
  stopped = matchMedia("(prefers-reduced-motion: reduce)").matches
let minute = Number(get("#hour").value)
let override = minute * 12.5
let startMove = false
const surface = stage(get("#host"), {
  orbit: true,
  photo: true,
  autoRevealMirrors: true,
  overheadChanged: updateCameraButtons,
  tap: (hit) => {
    if (quiet()) {
      setClean(false)
      return
    }
    if (hit && "bathroom" in hit && room === 2) return show(2, 2)
    if (hit && "mirror" in hit) surface.office.showMirror(hit.mirror)
    else if (hit && "person" in hit) surface.office.focus(hit.person)
    else if (hit && "item" in hit) {
      const f = surface.frame.game.furniture.find((j) => j.id === hit.item)
      if (f) surface.office.showItem(f)
    } else return
    activeView(-1)
  },
})
function updateCameraButtons(isTop) {
  pressed(get("#top"), isTop)
  const lens = get("#lens")
  lens.disabled = isTop
  pressed(lens, surface.ui.photo && !isTop)
  lens.title = isTop
    ? "W widoku z góry cały plan jest ostry"
    : surface.ui.photo
      ? "Pokaż całą scenę ostro"
      : "Rozmyj tło i pierwszy plan"
}
function setClean(on) {
  document.body.toggleAttribute("data-quiet", on)
  if (room === 2 && look === 2) show(room, look)
  if (on) surface.canvas.focus({ preventScroll: true })
  interact()
}
function activeView(num) {
  look = num
  every("[data-look]", (el) => pressed(el, Number(el.dataset.look) === look))
}
function timeOfDay() {
  minute = Number(get("#hour").value)
  override = minute * 12.5
  const label =
    String(9 + Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0")
  get("#clock").value = label
  get("#hour").setAttribute("aria-valuetext", label)
  const dusk = Math.pow(Math.max(0, minute / 480 - 0.55) / 0.45, 1.46)
  const warm = 1 - Math.sin((minute / 480) * Math.PI)
  function mix(a, b, t) {
    return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",") + ")"
  }
  const style = document.body.style
  style.setProperty("--sky", mix([170, 222, 244], [136, 155, 201], dusk))
  style.setProperty("--horizon", mix([197, 236, 237], [253, 198, 168], dusk))
  style.setProperty("--grass", mix([214, 240, 225], [242, 215, 186], warm * 0.585 + dusk * 0.415))
  icon(get(".daylight [data-icon]"), dusk > 0.42 ? "night" : "sun")
  surface.animate(0, override)
}
function changeMode(on) {
  spin = on
  pressed(get("#spin"), spin)
  if (on) {
    surface.office.zoom(1)
    if (surface.view.overhead) surface.office.toggleTop()
    activeView(-1)
  }
}
function pauseMode(on) {
  stopped = on
  const control = get("#pause")
  const text = stopped ? "Wznów animacje" : "Wstrzymaj animacje"
  control.title = text
  control.setAttribute("aria-label", text)
  icon(control, stopped ? "play" : "pause")
}
function show(m, n) {
  room = m
  changeMode(false)
  activeView(n)
  every("[data-room]", (el) => pressed(el, Number(el.dataset.room) === room))
  const [a, b, ic1, ic2] = words[m]
  get("#middle").textContent = a
  get("#last").textContent = b
  icon(get('[data-look="1"] [data-icon]'), ic1)
  icon(get('[data-look="2"] [data-icon]'), ic2)
  // Tylko „Zespół” pokazuje garaż po zakupie biurka i zatrudnieniu Pawła.
  const current = m === 0 && n !== 1 ? "start" : m === 1 && n === 2 ? 3 : m
  const replaced = !surface.canvas || surface.frame?.game.chapter !== m
  surface.load(current)
  if (replaced) {
    const c = surface.canvas
    c.addEventListener("webglcontextlost", (e) => {
      if (c === surface.canvas && c.isConnected) {
        e.preventDefault()
        fallback()
      }
    })
    c.addEventListener("pointerdown", () => {
      changeMode(false)
      interact()
      startMove = true
    })
    c.addEventListener("pointermove", (e) => {
      if (startMove && e.buttons) activeView(-1)
    })
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      c.addEventListener(event, () => (startMove = false))
    c.addEventListener(
      "wheel",
      () => {
        changeMode(false)
        interact()
        activeView(-1)
      },
      { passive: true },
    )
    c.addEventListener("keydown", (e) => {
      if (e.key !== "Home" && e.key !== "Escape") activeView(-1)
    })
  }
  const specs = surface.view.width < 620 && surface.view.height > surface.view.width ? narrow : frames
  if (m === 0 && n === 3) {
    // Bezpośrednie wejście na stanowisko. Po naciśnięciu T przejdź
    // na wysokość twarzy przy tym samym biurku.
    interact()
    const { view, office } = surface
    const scale = Math.min(view.width / 4.15, view.height / 3.55, Math.max(1, view.height - 172) / 2.45)
    view.orient((124 * Math.PI) / 180, (31 * Math.PI) / 180)
    view.focus(view.width < 375 ? 2.163 : 2.075, 1.076, 1.805, 0)
    office.toggleTop()
    office.zoom(scale / view.scale)
  } else {
    surface.shotAt(specs[room][n], true)
    if (room === 2 && n === 2 && !quiet()) {
      // Paski mogą mieć po dwa rzędy. Od górnej krawędzi lustra do
      // stóp Janusza podczas kroku potrzebujemy 3,8 pola w rzucie.
      const { view } = surface
      const top = get("nav").getBoundingClientRect().bottom
      const bottom = get("#poses").getBoundingClientRect().top
      const scale = (bottom - top - 14) / 3.8
      if (scale > 0 && scale < view.scale) view.magnify(scale / view.scale)
      view.shift(0, Math.trunc((top + bottom - view.height) / 2))
    }
    if (n === 0 && innerHeight <= 500) surface.view.magnify(0.831)
    else if (n === 0 && surface.view.width >= 580) surface.view.magnify(0.892)
  }
  updateCameraButtons(surface.view.overhead)
  surface.animate(0, override)
  surface.office.draw(performance.now())
  popup.hidden = true
}
function fallback() {
  popup.innerHTML =
    '<img alt="" src="' +
    get(".brand img").src +
    '"><h1>Podgląd 3D potrzebuje WebGL 2</h1><p>Otwórz go w przeglądarce z włączonym przyspieszeniem grafiki.</p><a>Otwórz grę</a>'
  popup.querySelector("a").href = get(".start").href
  popup.hidden = false
}
every(
  "[data-room]",
  (el) =>
    (el.onclick = () => {
      interact()
      show(+el.dataset.room, 0)
    }),
)
every(
  "[data-look]",
  (el) =>
    (el.onclick = () => {
      interact()
      show(room, +el.dataset.look)
    }),
)
click("#hide", () => setClean(true))
click("#reset", () => {
  interact()
  show(room, 0)
})
click("#hand", () => {
  surface.ui.orbit = !surface.ui.orbit
  pressed(get("#hand"), !surface.ui.orbit)
  get("#hand").title = surface.ui.orbit ? "Przesuwaj widok" : "Obracaj widok"
  changeMode(false)
  interact()
})
click("#lens", () => {
  interact()
  surface.ui.photo = !surface.ui.photo
  updateCameraButtons(surface.view.overhead)
  surface.office.invalidate()
})
click("#spin", () => {
  interact()
  changeMode(!spin)
})
click("#top", () => {
  interact()
  changeMode(false)
  surface.office.toggleTop()
  activeView(-1)
})
click("#pause", () => {
  interact()
  pauseMode(!stopped)
})
for (const [id, delta] of [
  ["#plus", 1.3],
  ["#minus", 1 / 1.3],
])
  click(id, () => {
    interact()
    surface.office.zoom(delta)
    activeView(-1)
  })
get("#hour").addEventListener("input", () => {
  interact()
  timeOfDay()
})
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || !surface.canvas) return
  if (e.key === "Escape") {
    if (quiet()) setClean(false)
    else if (spin) changeMode(false)
    else show(room, 0)
    return
  }
  if (e.target instanceof HTMLInputElement) return
  if (e.key === "Home" || ["1", "2", "3"].includes(e.key)) interact()
  if (e.key === "Home") {
    show(room, 0)
    e.preventDefault()
  }
  if (["1", "2", "3"].includes(e.key)) show(+e.key - 1, 0)
  if (e.key.toLowerCase() === "t" && e.target !== surface.canvas && !e.repeat) get("#top").click()
})
// Przy obrocie telefonu zachowaj wybrane ujęcie. Własny kadr gracza
// przeskalowuje kamera bez przestawiania celu.
let resizeId = 0
// Podczas zmiany orientacji Office aktualizuje rozmiary w ResizeObserver.
// Następna klatka może już bezpiecznie obliczyć kadr według nowego płótna.
const viewport = new ResizeObserver(() => {
  cancelAnimationFrame(resizeId)
  if (look < 0 || !popup.hidden) return
  resizeId = requestAnimationFrame(() => {
    if (look >= 0 && popup.hidden) show(room, look)
  })
})
viewport.observe(get("#host"))
let previous = 0
function play(now) {
  if (document.hidden) {
    previous = 0
    requestAnimationFrame(play)
    return
  }
  const ms = previous ? now - previous : 0
  if (previous && ms < (spin ? 13 : 29)) {
    requestAnimationFrame(play)
    return
  }
  previous = now
  const seconds = Math.min(0.09, ms / 1000)
  if (!stopped) {
    // Zachowujemy kadry pracy i spotkania. Idący członek zespołu
    // w małym biurze może dokończyć drogę zgodnie z regułami gry.
    const advance = surface.shot === 1 && surface.frame.time < 18
    surface.animate(seconds, override, advance)
  }
  if (spin) {
    surface.view.orbit(0.196 * seconds, 0)
    surface.office.invalidate()
  }
  requestAnimationFrame(play)
}
function openAddress() {
  const index = Number(location.hash.at(1)) - 1
  if (location.hash === "#biurko") show(0, 3)
  else if (location.hash === "#toaleta") {
    interact()
    show(2, 2)
  } else show([0, 1, 2].includes(index) ? index : 0, 0)
}
try {
  openAddress()
  window.addEventListener("hashchange", openAddress)
  timeOfDay()
  pauseMode(stopped)
  requestAnimationFrame(play)
} catch (error) {
  console.error(error)
  fallback()
}
