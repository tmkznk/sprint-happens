import * as T from "three"
import { defaultIdentity, people } from "../data/copy"
import { player } from "../engine/profile"
import { completed, technical } from "../engine/projects"
import type { Game, Role } from "../engine/types"
import { ready } from "../engine/util"
import { jobFor, type Job, type NoJob } from "../engine/work"
import { panel, texture, TAU } from "./kit"

type Mode = "code" | "design" | "coordinate" | "repair" | "test"
export function displayMode(role: Role | undefined, job: Job | NoJob): Mode {
  if (job === "repair") return "repair"
  if (role === "design") return "design"
  if (role === "qa") return "test"
  if (role === "pm" || role === "sm") return "coordinate"
  return "code"
}
function paint(c: CanvasRenderingContext2D, id: number, mode: Mode, company: string) {
  const grad = c.createLinearGradient(0, 0, 465, 327)
  grad.addColorStop(0, "#153047")
  grad.addColorStop(0.68, "#101a32")
  grad.addColorStop(1, "#213752")
  c.fillStyle = grad
  c.fillRect(0, 0, 500, 282)
  c.fillStyle = "#2a4358"
  c.fillRect(0, 0, 500, 23)
  c.fillStyle = "#215d77"
  c.fillRect(0, 270, 500, 12)
  c.fillStyle = "#142339"
  c.fillRect(0, 23, 72, 247)
  c.fillStyle = "#62758a"
  c.fillRect(72, 24, 1, 242)
  const colors = ["#ff8560", "#ffcd38", "#65dcb0"]
  for (let j = 0; j < 3; j++) {
    c.beginPath()
    c.arc(14 + 14 * j, 12, 4, 0, TAU)
    c.fillStyle = colors[j]
    c.fill()
  }
  c.fillStyle = "#c7dce5"
  c.font = "600 11px monospace"
  c.fillText(
    { code: "sprint.ts", design: "Projekt", coordinate: "Sprint", test: "Testy", repair: "Naprawa" }[mode],
    88,
    16,
  )
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 3 === 0 ? "#63c9ba" : "#475d71"
    c.fillRect(12, 40 + i * 18, 7, 7)
    c.fillStyle = i === id % 9 ? "#dbefef" : "#839aae"
    c.fillRect(24, 41 + i * 18, 24 + ((i * 7) % 16), 4)
  }
  if (mode === "design") {
    c.fillStyle = "#233f54"
    c.fillRect(73, 24, 427, 242)
    for (let j = 0; j < 4; j++) {
      c.fillStyle = ["#68dbc3", "#ffba58", "#e68563", "#fff2b6"][j]
      c.fillRect(94 + j * 28, 38, 21, 21)
    }
    c.fillStyle = "#f1eed9"
    c.fillRect(95, 69, 298, 169)
    c.fillStyle = "#1a6571"
    c.fillRect(95, 69, 298, 21)
    c.fillStyle = "#1f4257"
    c.fillRect(111, 107, 115, 16)
    for (let j = 0; j < 4; j++) c.fillRect(111, 136 + 9 * j, 117 - j * 10, 3)
    c.fillStyle = "#ffb238"
    c.fillRect(111, 184, 68, 24)
    c.beginPath()
    c.arc(310, 163, 53, 0, TAU)
    c.fill()
    c.fillStyle = "#ed7960"
    c.fillRect(273, 147, 75, 53)
    c.fillStyle = "#2e8a88"
    c.fillRect(263, 120, 51, 52)
    c.strokeStyle = "#88d5ff"
    c.lineWidth = 3
    c.strokeRect(257, 104, 101, 110)
    for (const x of [257, 358]) for (const y of [104, 214]) c.fillRect(x - 4, y - 4, 9, 9)
    c.fillStyle = "#8ed8de"
    for (let j = 0; j < 9; j++) c.fillRect(419, 61 + j * 18, j % 3 ? 34 : 49, 6)
    return
  }
  if (mode === "coordinate") {
    for (let j = 0; j < 3; j++) {
      const x = 89 + j * 136
      c.fillStyle = "#223c55"
      c.fillRect(x, 42, 123, 206)
      c.fillStyle = ["#f88b77", "#ffd150", "#6cc6b3"][j]
      c.fillRect(x, 42, 123, 12)
      for (let i = 0; i < [3, 2, 3][j]; i++) {
        c.fillStyle = "#e0e9df"
        c.fillRect(x + 8, 69 + i * 59, 107, 46)
        c.fillStyle = "#32465f"
        c.fillRect(x + 15, 78 + i * 59, 48 + i * 14, 7)
        c.fillRect(x + 15, 91 + i * 59, 81 - i * 9, 4)
        c.fillStyle = "#e89857"
        c.fillRect(x + 15, 101 + i * 59, 26, 6)
      }
    }
    return
  }
  if (mode === "test") {
    c.font = "600 16px monospace"
    const cases = ["sprint", "kawa", "zlecenie", "ekipa", "biurko", "termin", "budżet"]
    for (let j = 0; j < 7; j++) {
      const y = 49 + 31 * j
      c.fillStyle = "#29445c"
      c.fillRect(94, y - 13, 375, 23)
      c.fillStyle = "#88dace"
      c.fillRect(105, y - 8, 11, 11)
      c.fillStyle = "#fff3de"
      c.fillText(cases[j] + ".test.ts", 130, y + 3)
      c.fillStyle = "#fbbe67"
      c.fillRect(347, y - 7, 36 + (j % 4) * 16, 9)
      c.fillStyle = "#50afc5"
      c.fillRect(449, y - 7, 12, 9)
    }
    return
  }
  if (mode === "repair") {
    c.fillStyle = "#903e3f"
    c.fillRect(114, 76, 293, 39)
    c.fillStyle = "#146d5d"
    c.fillRect(114, 119, 293, 39)
    c.fillStyle = "#f99176"
    c.fillRect(78, 77, 4, 36)
    c.fillStyle = "#81d491"
    c.fillRect(78, 122, 4, 36)
  }
  const lines = [
    ["const ", "sprint ", "= ", "async () => {"],
    ["  const ", "kawa ", "= ", "await ", "parz()"],
    ["  if (", "kawa", ") {"],
    ["    return ", "start", "(plan)"],
    ["  }"],
    ["  return ", "jutro()"],
    ["}"],
    [],
    ["// " + company],
    ["export ", "default ", "sprint"],
  ]
  c.font = "600 16px monospace"
  for (let j = 0; j < lines.length; j++) {
    const line = lines[j]
    c.fillStyle = "#7693ad"
    c.fillText(String(j + 1), 83, j * 22 + 51)
    let x = 118
    for (const [k, s] of line.entries()) {
      c.fillStyle =
        j === 8
          ? "#719eb7"
          : ["#82f5ed", "#ffcb54", "#69b7ff", "#ff8b79", "#dd9efd"][(k + ((j * 2 + id) % 4)) % 5]
      c.fillText(s, x, 51 + j * 22)
      x += c.measureText(s).width
    }
    for (let i = 0; i < line.length; i++) {
      c.fillStyle = ["#3c9699", "#be944e", "#458cb6"][i % 3]
      c.fillRect(442 + i * 8, 43 + j * 7, 7, 4)
    }
  }
}

// Zmieniamy zawartość tylko przy zmianie zadania. Kursor i pasek projektu
// są animowane w materiale ekranu, bez przesyłania co klatkę nowej tekstury.
type Update = (
  mode: Mode,
  amount: number,
  t: number,
  working: boolean,
  present: boolean,
  company: string,
) => void
const displays = new WeakMap<T.Group, Update>()
export function codeDisplay(owner: T.Group, p: T.Group, id: number, w: number, h: number) {
  let current: Mode = "code"
  let company: string = defaultIdentity.company
  const tex = texture(500, 282, (c) => paint(c, id, current, company))
  const display = panel(p, tex, 0, 0.015, 0.059, w, h)
  const material = display.material
  material.depthWrite = true
  material.transparent = false
  material.side = T.FrontSide
  const activity = { value: new T.Vector4(-1, 0, 0, 1) }
  material.customProgramCacheKey = () => "monitor-1"
  material.onBeforeCompile = (shader) => {
    shader.uniforms.activity = activity
    shader.fragmentShader =
      "uniform vec4 activity;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
     vec2 st=vec2(vMapUv.x,1.-vMapUv.y);
     if(activity.x>=0.&&st.y>.958&&st.x<activity.x)outgoingLight=vec3(.09,.87,.56);
     if(activity.z>0.){
        float y=(44.+22.*floor(mod(activity.y*.72,6.)))/282.;
        float line=1.-smoothstep(.028,.047,abs(st.y-y));
        if(st.x>.217&&st.x<.82)outgoingLight+=vec3(.012,.036,.053)*line;
        if(st.x>.781 && st.x<.789 && line>.7 && fract(activity.y*2.)<.6)
          outgoingLight=vec3(.46,1.,.79);
     }
     outgoingLight*=activity.w;
     float sheen=1.-smoothstep(.0,.26,abs(.19+.345*st.y-st.x));
     outgoingLight+=vec3(.028,.034,.049)*sheen;
     #include <opaque_fragment>
   `,
      )
  }
  displays.set(owner, (mode, amount, t, working, present, name) => {
    if (current !== mode || company !== name) {
      current = mode
      company = name
      const canvas = tex.image as HTMLCanvasElement
      paint(canvas.getContext("2d")!, id, mode, company)
      tex.needsUpdate = true
    }
    const cursor = working && (mode === "code" || mode === "repair")
    activity.value.set(amount, t + id * 0.43, cursor ? 1 : 0, present ? 1 : 0.644)
  })
}

export function updateDisplay(owner: T.Group, id: number, g: Game, time: number) {
  const update = displays.get(owner)
  if (!update) return
  const employee = g.staff.find((e) => e.desk === id)
  const p = employee ? g.projects.find((p) => p.id === employee.project) : undefined
  const job = employee ? jobFor(g, employee, p) : "noDesk"
  const mode = displayMode(employee ? people[employee.id].role : undefined, job)
  const present = !!employee && ready(employee) && employee.activity === "desk"
  update(
    mode,
    p ? completed(p) / Math.max(1, technical(p)) : -1,
    time,
    job === mode,
    present,
    player(g).company,
  )
}
