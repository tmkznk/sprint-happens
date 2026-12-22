import { memo } from "react"
import { furnitureSpec } from "../data/balance"
import type { Feature, FixtureKind, Floor, Wall } from "../engine/level"
import { isFixture } from "./bathroom"
import { dimensions } from "../engine/grid"
import type { Furniture, Item } from "../engine/types"
import { furnishing, type Tool } from "./model"
import { gardenTool, surfaceTool, type Landscape } from "./terrain"

export const names: Record<Floor | Wall | Tool, string> = {
  oak: "Dąb",
  honey: "Miodowe deski",
  carpet: "Wykładzina",
  slate: "Łupek",
  kitchen: "Płytki",
  aqua: "Morska mozaika",
  glass: "Szkło",
  warm: "Tynk",
  brick: "Cegła",
  teal: "Turkus",
  timber: "Lamele",
  select: "Zaznacz",
  pan: "Przesuń plan",
  erase: "Gumka",
  wall: "Ściana działowa",
  room: "Pokój",
  toilet: "Toaleta",
  sink: "Umywalka z lustrem",
  floor: "Podłoga",
  door: "Drzwi",
  window: "Okno",
  desk: "Biurko",
  table: "Stół spotkań",
  coffee: "Ekspres",
  couch: "Kanapa",
  plant: "Monstera",
  ivy: "Bluszcz",
  flowers: "Kwiaty",
  clock: "Zegar",
  poster: "Plakat",
  lamp: "Kinkiet",
  board: "Tablica",
  facade: "Ściana zewnętrzna",
  building: "Budynek",
  deck: "Taras",
  grass: "Trawnik",
  exit: "Wyjście",
  ashtray: "Popielniczka",
  pine: "Sosna",
  bush: "Krzew",
  planter: "Skrzynka",
}
export const colors: Record<Floor | Wall, string> = {
  oak: "#dba46e",
  honey: "#f0c48e",
  carpet: "#91bbb0",
  slate: "#c9bfb1",
  kitchen: "#efdfc2",
  aqua: "#87c9cc",
  glass: "#9fe6e9",
  warm: "#f4e3c9",
  brick: "#ce734a",
  teal: "#338886",
  timber: "#ba8046",
}

function Plant({ flowers = false }: { flowers?: boolean }) {
  return (
    <g>
      <circle r=".43" cy=".03" fill="#204839" opacity=".21" />
      <circle r=".308" fill="#ac633f" stroke="#f1b272" strokeWidth=".055" />
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 137}) scale(${1 - i * 0.045})`}>
          <path
            d="M0 0Q-.26-.24-.02-.47Q.22-.38.14-.18L.07-.2L.116-.135Z"
            fill={["#17624f", "#398754", "#6ebd5f", "#379449", "#94cd54"][i % 5]}
            stroke="#235b40"
            strokeWidth=".018"
          />
          <path d="M0 0L-.022-.36" stroke="#c3e87e" strokeWidth=".018" />
          {flowers && i % 2 === 0 && <circle cy="-.28" r=".093" fill={i % 4 ? "#ffb428" : "#fff7da"} />}
        </g>
      ))}
    </g>
  )
}
function Chair() {
  return (
    <g stroke="#203c45" strokeWidth=".045">
      <rect x="-.38" y="-.34" width=".76" height=".74" rx=".15" fill="#3c5961" />
      <rect x="-.305" y="-.34" width=".61" height=".6" rx=".13" fill="#56717a" />
      <path d="M-.37.22Q0 .33 .37.22L.35.387Q0 .5-.35.387Z" fill="#36525f" />
      <path d="M-.31.31Q0 .39 .31.31" stroke="#7d9996" strokeWidth=".03" fill="none" />
    </g>
  )
}

function Top({ kind }: { kind: Item }) {
  switch (kind) {
    case "plant":
      return <Plant />
    case "coffee":
      return (
        <>
          <rect
            x="-.46"
            y="-.43"
            width=".92"
            height=".86"
            fill="#edb86e"
            rx=".076"
            stroke="#875232"
            strokeWidth=".045"
          />
          <rect x="-.386" y="-.36" width=".772" height=".65" rx=".08" fill="#243f49" />
          <rect x="-.326" y="-.31" width=".652" height=".313" fill="#59717a" rx=".04" />
          <path d="M-.31.12H.31M-.31.196H.31" stroke="#93a7a5" strokeWidth=".038" />
          <circle r=".08" cy=".16" fill="#844732" stroke="#fff9dc" strokeWidth=".042" />
          <circle r=".052" cx=".2" cy="-.14" fill="#fbbe46" />
        </>
      )
    case "desk":
      return (
        <>
          <rect
            x="-1.44"
            y="-.91"
            width="2.88"
            height="1.84"
            rx=".12"
            fill="#966246"
            stroke="#573e32"
            strokeWidth=".045"
          />
          <rect
            x="-1.43"
            y="-.94"
            width="2.86"
            height="1.77"
            rx=".09"
            fill="#ebaf68"
            stroke="#b17443"
            strokeWidth=".037"
          />
          <path d="M-1.34-.82H1.32M-1.34-.58H1.32M-1.34.53H1.32" stroke="#f3c987" strokeWidth=".021" />
          <rect x="-.91" y="-.07" width="1.89" height=".78" rx=".07" fill="#226760" />
          <rect x="-.718" y=".068" width="1.05" height=".445" rx=".065" fill="#183c48" />
          {Array.from({ length: 3 }, (_, i) => (
            <path
              key={i}
              d={`M-.656 ${0.16 + i * 0.117}h.927`}
              stroke="#a9b5b4"
              strokeDasharray=".074 .032"
              strokeWidth=".072"
            />
          ))}
          <ellipse
            cx=".66"
            cy=".278"
            rx=".119"
            ry=".166"
            fill="#faf6e5"
            stroke="#183c48"
            strokeWidth=".034"
          />
          <rect x="-.318" y="-.719" width=".636" height=".474" rx=".065" fill="#4b5960" />
          <rect x="-.77" y="-.49" width="1.54" height=".19" rx=".04" fill="#172f40" />
          <path d="M-.694-.317H.694" stroke="#7dbcc5" strokeWidth=".047" />
          <circle cx="1.054" cy="-.54" r=".206" fill="#384852" />
          <path d="M1.05-.54l-.13.38" stroke="#243441" strokeWidth=".08" />
          <circle cx=".92" cy="-.16" r=".199" fill="#ffc334" stroke="#92542f" strokeWidth=".03" />
          <rect
            x="-1.275"
            y="-.6"
            width=".43"
            height=".51"
            rx=".035"
            fill="#faf1d5"
            transform="rotate(-9 -1 -.34)"
          />
          <circle cx="-1.14" cy=".45" r=".119" fill="#673f32" stroke="#fcf1d8" strokeWidth=".047" />
          <g transform="translate(0 1.5)">
            <Chair />
          </g>
        </>
      )
    case "couch":
      return (
        <>
          <ellipse cy=".077" rx="1.39" ry=".896" fill="#f3ce88" stroke="#ffe0a6" strokeWidth=".08" />
          <rect
            x="-1.43"
            y="-.88"
            width="2.86"
            height="1.22"
            rx=".18"
            fill="#db643b"
            stroke="#92422d"
            strokeWidth=".052"
          />
          {[-1, 1].map((s) => (
            <g key={s}>
              <rect
                x={s * 0.56 - 0.54}
                y="-.62"
                width="1.08"
                height=".89"
                rx=".126"
                fill="#ff9953"
                stroke="#c66037"
                strokeWidth=".04"
              />
              <rect
                x={s * 1.287 - 0.167}
                y="-.819"
                width=".334"
                height="1.12"
                rx=".12"
                fill="#f18446"
                stroke="#b55331"
                strokeWidth=".032"
              />
            </g>
          ))}
          <rect
            x="-1.15"
            y="-.867"
            width="2.3"
            height=".428"
            fill="#ffa766"
            stroke="#c36339"
            strokeWidth=".036"
            rx=".156"
          />
          <rect
            x="-.94"
            y="-.5"
            width=".471"
            height=".49"
            rx=".08"
            fill="#ffe2a5"
            transform="rotate(18 -.73 -.3)"
          />
          <path d="M.89-.45L1.41-.33V.26H.81Z" fill="#298e7e" />
          <circle cx="0" cy=".567" r=".361" fill="#d99857" stroke="#87512c" strokeWidth=".044" />
          <circle cx="-.099" cy=".548" r=".093" fill="#8f5842" stroke="white" strokeWidth=".044" />
        </>
      )
    case "table":
      return (
        <>
          {[-1, 1].flatMap((s) =>
            [-1.5, -0.5, 0.5, 1.5].map((x) => (
              <g key={s + "-" + x} transform={`translate(${x} ${1.5 * s}) scale(1 ${s})`}>
                <Chair />
              </g>
            )),
          )}
          <rect
            x="-1.946"
            y="-.944"
            width="3.892"
            height="1.888"
            rx=".233"
            fill="#e7ac6b"
            stroke="#995833"
            strokeWidth=".064"
          />
          <rect
            x="-1.88"
            y="-.873"
            width="3.76"
            height="1.746"
            rx=".205"
            fill="none"
            stroke="#ffca86"
            strokeWidth=".057"
          />
          <path d="M-1.83 0H1.83" stroke="#a6673a" strokeWidth=".026" />
          <rect x="-.61" y="-.08" width="1.22" height=".16" fill="#46646c" rx=".059" />
          {[-1, 1].map((s) => (
            <g key={s} transform={`scale(${s} ${s})`}>
              <rect
                x="-1.70"
                y=".295"
                width=".43"
                height=".347"
                fill="#fff5df"
                transform="rotate(9 -1.5 .5)"
              />
              <circle cx=".82" cy=".54" r=".104" fill="#87502e" stroke="#fff1d2" strokeWidth=".042" />
              <rect x="-.06" y=".23" width=".21" height=".18" fill="#ffdc44" />
              <rect x=".18" y=".23" width=".21" height=".18" fill="#329987" />
            </g>
          ))}
        </>
      )
  }
}

export const Piece = memo(function Piece({ item: f }: { item: Furniture }) {
  const { w, h } = dimensions(f)
  return (
    <g
      data-item={f.kind}
      transform={`translate(${f.x + (w - 1) / 2} ${f.y + (h - 1) / 2}) rotate(${f.rotation})`}
    >
      <Top kind={f.kind} />
    </g>
  )
})

export function GardenArt({ kind }: { kind: Landscape }) {
  switch (kind) {
    case "ashtray":
      return (
        <>
          <circle r=".375" cy=".03" fill="#573e32" opacity=".39" />
          <circle r=".31" fill="#19313e" stroke="#374854" strokeWidth=".089" />
          <circle r=".287" fill="#345263" stroke="#e1e2d5" strokeWidth=".058" />
          <path d="M-.14.12L.19-.11" stroke="#fff9ee" strokeWidth=".094" />
          <path d="M-.16.138L-.064.07" stroke="#fd8e35" strokeWidth=".094" />
          <path
            d="M.2-.15Q.33-.22.21-.34T.25-.49"
            fill="none"
            stroke="#fffef0"
            strokeWidth=".047"
            strokeLinecap="round"
          />
        </>
      )
    case "planter":
      return (
        <>
          <rect
            x="-.48"
            y="-.34"
            width=".96"
            height=".69"
            rx=".049"
            fill="#614330"
            stroke="#8f4928"
            strokeWidth=".042"
          />
          <rect
            x="-.435"
            y="-.288"
            width=".87"
            height=".56"
            fill="#674635"
            stroke="#ecad65"
            strokeWidth=".061"
          />
          {[-1, 1].map((s) => (
            <g key={s} transform={`translate(${s * 0.21} 0) scale(.57)`}>
              <Plant flowers />
            </g>
          ))}
        </>
      )
    case "pine":
      return (
        <>
          <circle cy=".059" r=".442" fill="#2c4c42" opacity=".25" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`rotate(${i * 25}) scale(${1 - i * 0.246})`}>
              {Array.from({ length: 9 }, (_, j) => (
                <path
                  key={j}
                  d="M0-.508L.056-.327L.093-.363L.084-.249L.147-.27L.032-.019L0 .064L-.146-.261L-.095-.233L-.108-.347L-.054-.318Z"
                  transform={`rotate(${j * 40})`}
                  fill={["#1b5947", "#278154", "#6ea84b"][i]}
                  stroke="#245f4b"
                  strokeWidth=".015"
                />
              ))}
            </g>
          ))}
          <circle r=".069" fill="#b9d578" />
        </>
      )
    case "bush":
      return (
        <>
          <ellipse cy=".073" rx=".48" ry=".395" fill="#1e5938" opacity=".32" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 137}) translate(0 ${-0.302 + i * 0.022})`}>
              <circle
                r=".188"
                fill={["#3f803b", "#558f32", "#699e38", "#589d4a", "#91b949", "#a8c94a"][Math.floor(i / 2)]}
              />
              {i % 3 === 2 && <circle cy="-.087" r=".053" fill={i % 2 ? "#ffe06d" : "#fbfff0"} />}
            </g>
          ))}
        </>
      )
  }
}

export function FeatureArt({ type }: { type: Feature }) {
  switch (type) {
    case "window":
      return (
        <>
          <rect
            x="-.53"
            y="-.132"
            width="1.06"
            height=".264"
            fill="#dcfbff"
            stroke="#215265"
            strokeWidth=".052"
          />
          <path d="M-.5 0H.5" stroke="#48b4e1" strokeWidth=".083" />
        </>
      )
    case "exit":
    case "door":
      return (
        <g stroke="#654124" strokeWidth=".055">
          <path
            d="M-.75 0 A1.5 1.5 0 0 0 .75 1.5L.75 0Z"
            fill="#fff9ec"
            fillOpacity=".42"
            strokeDasharray=".11 .064"
          />
          <path d="M.75 0V1.46" stroke="#9c5d2f" strokeWidth=".153" />
          <path d="M.72 .04V1.42" stroke="#ffc85b" strokeWidth=".071" />
          <path d="M-.83 0h.16M.67 0h.16" stroke="#533a31" strokeWidth=".33" />
        </g>
      )
    case "clock":
      return (
        <>
          <circle r=".35" fill="#ffffec" stroke="#23404c" strokeWidth=".081" />
          <path d="M0-.23V0L.19.09" stroke="#194353" fill="none" strokeWidth=".057" />
        </>
      )
    case "board":
      return (
        <>
          <rect
            x="-.433"
            y="-.309"
            width=".866"
            height=".618"
            fill="#c2874d"
            stroke="#7d4a25"
            strokeWidth=".061"
            rx=".048"
          />
          {["#fff7dd", "#ffb441", "#a7dabe", "#ffd651", "#ed846a", "#fdf4d7"].map((fill, i) => (
            <rect
              key={i}
              x={-0.345 + (i % 3) * 0.249}
              y={i < 3 ? -0.209 : 0.032}
              width=".176"
              height=".165"
              fill={fill}
            />
          ))}
        </>
      )
    case "lamp":
      return (
        <>
          <path d="M-.26.19L-.13-.21H.13L.26.19Z" fill="#ffc24a" stroke="#674427" strokeWidth=".05" />
          <circle cy=".212" r=".112" fill="#ffea8b" />
          <path d="M0-.39V-.21" stroke="#27414c" strokeWidth=".07" />
        </>
      )
    case "poster":
      return (
        <>
          <rect
            x="-.35"
            y="-.37"
            width=".70"
            height=".74"
            rx=".02"
            fill="#ffdaa3"
            stroke="#854929"
            strokeWidth=".069"
          />
          <circle cx=".1" cy="-.13" r=".107" fill="#ec7245" />
          <path d="M-.26.06L-.09-.128 .08.067 .26-.016V.267H-.26Z" fill="#247879" />
        </>
      )
    case "ivy":
    case "flowers":
      return <Plant flowers={type === "flowers"} />
  }
}

export function FixtureArt({ kind }: { kind: FixtureKind }) {
  return (
    <g fill="#fffdf7" stroke="#264955" strokeWidth=".044" strokeLinejoin="round">
      {kind === "toilet" ? (
        <>
          <path d="M-.31-.26 H.31 V.098 A.31.346 0 0 1-.31.098Z" fill="#d2e3e3" />
          <ellipse cy=".073" rx=".315" ry=".33" fill="white" />
          <rect x="-.36" y="-.45" width=".72" height=".252" rx=".062" />
          <circle cy="-.326" r=".055" fill="#abc2c5" strokeWidth=".028" />
        </>
      ) : (
        <>
          <rect x="-.45" y="-.36" width=".9" height=".7" rx=".115" fill="white" />
          <ellipse cy=".044" rx=".359" ry=".204" strokeWidth=".031" stroke="#90a5ab" fill="white" />
          <circle cy=".065" r=".043" fill="#365360" stroke="none" />
          <rect x="-.368" y="-.467" width=".736" height=".13" rx=".025" fill="#74d2da" />
          <path d="M-.21-.373L-.11-.434 M-.1-.373L0-.434" stroke="white" strokeWidth=".032" />
          <rect x="-.047" y="-.3" width=".094" height=".28" rx=".033" fill="#cadbd7" strokeWidth=".03" />
          <rect x=".24" y="-.31" width=".112" height=".116" rx=".033" fill="#ffb448" strokeWidth=".026" />
        </>
      )}
    </g>
  )
}

export function Sample({ tool }: { tool: Tool }) {
  if (isFixture(tool))
    return (
      <svg viewBox="-.65 -.53 1.3 1.06" aria-hidden="true">
        <FixtureArt kind={tool} />
      </svg>
    )
  if (gardenTool(tool))
    return (
      <svg viewBox="-.57 -.57 1.14 1.14" aria-hidden="true">
        <GardenArt kind={tool} />
      </svg>
    )
  if (surfaceTool(tool))
    return (
      <svg viewBox="0 0 60 46" aria-hidden="true" stroke="#304753" strokeWidth="2" strokeLinejoin="round">
        <path d="M4 23L30 9L56 23V29L30 43L4 29Z" fill={tool === "deck" ? "#965637" : "#78903b"} />
        <path d="M4 23L30 9L56 23L30 37Z" fill={tool === "deck" ? "#efb578" : "#a8cd65"} />
        {tool === "building" ? (
          <>
            <path d="M11 23V11L30 2L48 11V23L30 33Z" fill="#fff3d4" />
            <path d="M11 11L30 20L48 11M30 20V33M21 7L38 16" fill="none" />
            <path d="M36 28V21L42 18V25Z" fill="#278679" />
          </>
        ) : tool === "grass" ? (
          <path
            d="M16 19L13 13M18 19L19 10M29 27L27 19M30 26L34 20M40 17L38 11M42 17L45 10"
            strokeLinecap="round"
            strokeWidth="2.8"
            stroke="#418444"
          />
        ) : (
          <path d="M10 26L36 12M16 30L42 15M23 33L49 19" stroke="#995c3c" />
        )}
      </svg>
    )
  if (tool === "facade")
    return (
      <svg viewBox="0 0 60 46" aria-hidden="true" stroke="#304753" strokeWidth="2.1" strokeLinejoin="round">
        <rect x="8" y="7" width="44" height="33" fill="#ffdfaa" />
        <rect x="5" y="4" width="50" height="6" fill="#28736c" />
        <path d="M14 16H26V31H14ZM34 16H46V31H34Z" fill="#a4e7ef" />
        <path d="M6 39H54M14 23H26M34 23H46" />
      </svg>
    )
  if (tool === "exit")
    return (
      <svg viewBox="0 0 60 46" aria-hidden="true" stroke="#304753" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M8 40H49M11 40V5H40V40" fill="#db985e" />
        <path d="M15 39V9H36V39Z" fill="#c6eef4" />
        <path d="M25 9V39M15 23H36" stroke="#358887" />
        <path d="M28 20H43V14L54 24L43 34V28H28Z" fill="#ffd158" />
      </svg>
    )
  if (furnishing(tool)) {
    const { w } = furnitureSpec[tool]
    const size = tool === "table" ? 4.36 : w + 0.2
    return (
      <svg
        viewBox={`${-size / 2} ${-size / 2 - (tool === "desk" ? 0.5 : 0)} ${size} ${size}`}
        aria-hidden="true"
      >
        <Top kind={tool} />
      </svg>
    )
  }
  if (tool === "room" || tool === "wall" || tool === "window" || tool === "door")
    return (
      <svg viewBox="0 0 60 46" aria-hidden="true" stroke="#304753" strokeWidth="2.3" strokeLinejoin="round">
        {tool === "room" ? (
          <g>
            <rect x="8" y="6" width="44" height="34" fill="#ffdb9c" rx="2" />
            <path d="M12 37V10H48V37H35M22 37H10" strokeWidth="5" fill="none" />
            <path d="M35 37V24L22 37" fill="#fef8ec" strokeWidth="1.4" />
          </g>
        ) : tool === "wall" ? (
          <g>
            <path d="M8 16L42 5L53 11L19 23Z" fill="#ffe7c0" />
            <path d="M8 16L19 23V42L8 35Z" fill="#ad5839" />
            <path d="M19 23L53 11V30L19 42Z" fill="#e08053" />
            <path d="M19 32L53 20M29 20V28M43 15V24M36 26V36" stroke="#984b32" strokeWidth="1.6" />
          </g>
        ) : tool === "window" ? (
          <g>
            <rect x="10" y="5" width="40" height="34" rx="2" fill="#b3e8f4" />
            <path d="M14 23L25 12M36 31L46 21" stroke="white" strokeWidth="3" />
            <path d="M30 5V39M10 19H50" />
            <path d="M6 38H54V42H6Z" fill="#e0a368" />
          </g>
        ) : (
          <g>
            <path d="M14 40V5H44V40" fill="#e4b578" />
            <path d="M17 39V8H41V39Z" fill="#1e766e" />
            <path d="M21 12H37V24H21Z" fill="#b3e8f4" />
            <path d="M9 40H50" strokeLinecap="round" />
            <circle cx="35" cy="29" r="2" fill="#ffcc5d" stroke="none" />
          </g>
        )}
      </svg>
    )
  if (tool === "floor" || tool === "erase" || tool === "pan" || tool === "select") return null
  return (
    <svg viewBox="-.57 -.57 1.14 1.14" aria-hidden="true">
      <FeatureArt type={tool} />
    </svg>
  )
}
