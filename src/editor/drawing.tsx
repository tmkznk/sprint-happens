import { memo } from "react"
import { adjacent, at, cellAt, footprint, seats, xOf, yOf } from "../engine/grid"
import {
  doorways,
  drawnWall,
  floorStrips,
  floors,
  isDoor,
  isLand,
  isWall,
  mounting,
  walls,
  yardOf,
  type Level,
  type Point,
  type Strip,
} from "../engine/level"
import type { Cell } from "../engine/types"
import { colors, FeatureArt, FixtureArt, GardenArt, Piece } from "./art"
import { itemAt, point, tileAt, type Edit, type inspect } from "./model"

function Inks({ inside }: { inside: string }) {
  return (
    <defs>
      <clipPath id="inside">
        <path d={inside} />
      </clipPath>
      {floors.map((f) => {
        const plank = f === "oak" || f === "honey"
        return (
          <pattern
            key={f}
            id={f}
            x="-.5"
            y="-.5"
            width={plank ? 3 : 1}
            height="1"
            patternUnits="userSpaceOnUse"
          >
            <rect width="3" height="1" fill={colors[f]} />
            {plank ? (
              <g fill="none">
                <rect
                  y=".332"
                  width="3"
                  height=".335"
                  fill={f === "oak" ? "#ffd99b" : "#b46630"}
                  opacity=".13"
                />
                <path
                  d="M0 0H3M0 .33H3M0 .66H3M.42 0V.33M1.66 .33V.66M2.53 .66V1"
                  stroke="#864f2d"
                  strokeWidth=".022"
                  opacity=".23"
                />
                <path
                  d="M.12 .46Q1 .56 1.51 .41M1.85 .85Q2.46 .8 2.51 .83M.55 .13Q1.44 .02 2.72 .17"
                  stroke="#fff1d2"
                  strokeWidth=".029"
                  opacity=".38"
                />
              </g>
            ) : f === "aqua" ? (
              <>
                <path d="M0 0H.5V.5H0Z M.5 .5H1V1H.5Z" fill="#d6eeea" />
                <path d="M0 0H1V1H0ZM.5 0V1M0 .5H1" stroke="#f6fff7" strokeWidth=".027" fill="none" />
              </>
            ) : f === "carpet" ? (
              <path
                d="M0 .2L.2 0M0 .6L.6 0M0 1L1 0M.4 1L1 .4M.8 1L1 .8"
                stroke="#e9fff0"
                strokeWidth=".035"
                opacity=".17"
              />
            ) : (
              <path d="M0 1V0H1" fill="none" stroke="#fff8e6" strokeWidth=".061" opacity=".61" />
            )}
          </pattern>
        )
      })}
      <pattern id="margin" width=".22" height=".22" patternUnits="userSpaceOnUse">
        <path d="M0 .22L.22 0" stroke="#1b4852" opacity=".32" strokeWidth=".04" />
      </pattern>
      <pattern id="deck" width="3" height="1" patternUnits="userSpaceOnUse">
        <rect width="3" height="1" fill="#c38755" />
        <path d="M0 .16H3" stroke="#d99d63" strokeWidth=".32" />
        <path
          d="M0 0H3M0 .33H3M0 .66H3M.42 0V.33M1.66 .33V.66M2.53 .66V1"
          stroke="#764930"
          strokeWidth=".039"
        />
        <path
          d="M.12 .46Q1 .56 1.51 .41M1.85 .85Q2.46 .8 2.51 .83"
          stroke="#f4d5a5"
          strokeWidth=".026"
          fill="none"
        />
      </pattern>
      <pattern id="grass" width="2.4" height="2.3" patternUnits="userSpaceOnUse">
        <rect width="2.4" height="2.3" fill="#b2cd7a" />
        <path
          d="M0 0L2.4 2.3M-1.2 1.15L1.2 3.45M1.2 -1.15L3.6 1.15"
          stroke="#729740"
          strokeWidth=".77"
          opacity=".11"
        />
        <path
          d="M.26.42L.36.55L.43.39M1.76 1.49L1.82 1.61L1.93 1.49M1.1 .89l.06 .09"
          stroke="#689543"
          strokeWidth=".039"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M.55 1.7L.62 1.81L.68 1.69M1.86 .39L1.95 .54L2.04 .41"
          stroke="#dcebab"
          strokeWidth=".044"
          fill="none"
        />
      </pattern>
    </defs>
  )
}

export function areas(cells: Iterable<Cell>) {
  let d = ""
  for (const c of cells) d += `M${xOf(c) - 0.5} ${yOf(c) - 0.5}h1v1h-1Z`
  return d
}

// Kontur po granicach pól, również dla wnęk i nieprostokątnych pomieszczeń.
function outline(cells: Iterable<Cell>) {
  const shape = new Set(cells)
  let d = ""
  for (const c of shape) {
    const x = xOf(c) - 0.5,
      y = yOf(c) - 0.5
    const [right, down, left, up] = adjacent(c)
    if (!shape.has(up)) d += `M${x} ${y}h1`
    if (!shape.has(left)) d += `M${x} ${y}v1`
    if (!shape.has(right)) d += `M${x + 1} ${y}v1`
    if (!shape.has(down)) d += `M${x} ${y + 1}h1`
  }
  return d
}

export type Analysis = ReturnType<typeof inspect>
function Walls({ l }: { l: Level }) {
  const paths = Object.fromEntries(walls.map((w) => [w, ""]))
  const fittings = []
  const ends = []
  for (const [y, row] of l.tiles.entries())
    for (const [x, tile] of row.entries()) {
      const t = drawnWall(tile)
      if (!t || isDoor(t.feature)) continue
      const c = at(x, y)
      let path = ""
      let links = 0
      for (const n of adjacent(c)) {
        const p = point(n),
          neighbor = drawnWall(tileAt(l, p))
        if (!neighbor) continue
        links++
        const length = isDoor(neighbor.feature) ? 0.2 : 0.5
        path += `M${x} ${y}l${(p.x - x) * length} ${(p.y - y) * length}`
      }
      paths[t.wall] += path || `M${x - 0.02} ${y}h.04`
      if (isLand(tile) && links < 2)
        ends.push(
          <circle
            key={c}
            data-wall-end=""
            cx={x}
            cy={y}
            r=".24"
            fill="#ffda63"
            stroke="#154d58"
            strokeWidth=".075"
          />,
        )
      if (!t.feature) continue
      const axis = mounting(l, x, y)!
      const window = t.feature === "window"
      const face = !axis.exterior && t.flip ? -1 : 1
      fittings.push(
        <g key={c} transform={`translate(${x} ${y}) rotate(${window ? (-axis.angle * 180) / Math.PI : 0})`}>
          <g transform={window ? undefined : `translate(${axis.nx * 0.15 * face} ${axis.ny * 0.15 * face})`}>
            <FeatureArt type={t.feature} />
          </g>
        </g>,
      )
    }
  return (
    <g>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={Object.values(paths).join("")} stroke="#25434d" strokeWidth=".37" />
        {walls.map((w) => (
          <path key={w} d={paths[w]} stroke={colors[w]} strokeWidth={w === "glass" ? 0.19 : 0.235} />
        ))}
        <path d={paths.brick} stroke="#914832" strokeWidth=".194" strokeDasharray=".034 .391" />
        <path d={paths.timber} stroke="#ffca81" strokeWidth=".18" strokeDasharray=".015 .227" />
        <path d={paths.glass} stroke="#ecffff" strokeWidth=".037" />
      </g>
      {fittings}
      {ends}
      {doorways(l).map((d) => (
        <g key={cellAt(d)} transform={`translate(${d.x} ${d.y}) rotate(${(-d.angle * 180) / Math.PI})`}>
          <g transform={`scale(${d.side} ${d.swing})`}>
            <FeatureArt type="door" />
          </g>
          {d.entry && (
            <g data-entry="true">
              <circle cy="-.54" r=".336" fill="#0c665e" stroke="#fffcdd" strokeWidth=".046" />
              <path
                d="M-.15-.55L0-.4 .15-.55M0-.74V-.4"
                stroke="#fffdeb"
                strokeWidth=".075"
                fill="none"
                strokeLinecap="round"
              />
            </g>
          )}
        </g>
      ))}
    </g>
  )
}

export const Blueprint = memo(function Blueprint({
  level: l,
  analysis,
  grid,
  margins,
  paths,
  small,
}: {
  level: Level
  analysis: Analysis
  grid: boolean
  margins: boolean
  paths: boolean
  small: boolean
}) {
  const { map, issues } = analysis
  const bands = floorStrips(l)
  const { ashtray, plants } = yardOf(l)
  const stripPath = (parts: Strip[]) => parts.map((p) => `M${p.x} ${p.y}h${p.width}v.5h-${p.width}Z`).join("")
  const inside = floors.map((f) => stripPath(bands.get(f) ?? [])).join("")
  const wallCells: Cell[] = []
  l.tiles.forEach((row, y) =>
    row.forEach((t, x) => {
      if (isWall(t)) wallCells.push(at(x, y))
    }),
  )
  const w = l.width - 1,
    d = l.depth - 1
  const gridD =
    Array.from({ length: w }, (_, i) => `M${i + 0.5} -.5v${d + 1}`).join("") +
    Array.from({ length: d }, (_, i) => `M-.5 ${i + 0.5}h${w + 1}`).join("")
  const dims = (width: number, turn: boolean) => {
    const y = map.entry !== -1 && (turn ? xOf(map.entry) : yOf(map.entry)) === 0 ? -1.98 : -1.24
    const font = Math.min(0.99, Math.max(small ? 0.71 : 0.41, Math.max(w, d) * 0.02))
    return (
      <g transform={turn ? `translate(0 ${d}) rotate(-90)` : undefined}>
        <path
          d={`M-.49 ${y - 0.18}v.36M${width + 0.49} ${y - 0.18}v.36M-.49 ${y}h${width * 0.5 + 0.49 - font * 1.1}M${width / 2 + font * 1.1} ${y}H${width + 0.49}`}
          stroke="#739391"
          strokeWidth=".037"
          fill="none"
        />
        <text
          x={width / 2}
          y={y}
          fontSize={font}
          dominantBaseline="central"
          textAnchor="middle"
          fill="#345962"
          fontWeight="950"
        >
          {width + 1}
        </text>
      </g>
    )
  }
  return (
    <>
      <Inks inside={inside} />
      {dims(w, false)}
      {dims(d, true)}
      <rect
        x="-.5"
        y="-.5"
        width={w + 1}
        height={d + 1}
        fill="#cedfd4"
        stroke="#669080"
        strokeWidth=".045"
        rx=".08"
      />
      {[...bands].map(([material, parts]) => (
        <path key={material} data-surface={material} d={stripPath(parts)} fill={`url(#${material})`} />
      ))}
      {margins && (
        <g clipPath="url(#inside)">
          <path d={areas(wallCells)} fill="#183548" opacity=".105" />
          <path d={areas(wallCells)} fill="url(#margin)" />
        </g>
      )}
      {paths && <path d={areas(map.lanes)} fill="#40dcb2" opacity=".48" />}
      {grid && <path d={gridD} strokeWidth=".022" stroke="#354d53" opacity=".32" fill="none" />}
      <Walls l={l} />
      {plants.map((p) => (
        <g key={cellAt(p)} data-item={p.kind} transform={`translate(${p.x} ${p.y})`}>
          <GardenArt kind={p.kind} />
        </g>
      ))}
      {ashtray && (
        <g data-item="ashtray" transform={`translate(${ashtray.x} ${ashtray.y})`}>
          <GardenArt kind="ashtray" />
        </g>
      )}
      {issues.map(({ cells }, i) =>
        cells === analysis.unfinished ? (
          <path
            data-outline="draft"
            key={i}
            d={outline(cells)}
            fill="none"
            stroke="#1b5b69"
            strokeWidth=".045"
            strokeDasharray=".16 .09"
          />
        ) : (
          <path
            key={i}
            d={areas(cells)}
            stroke="#b62932"
            strokeWidth=".04"
            strokeDasharray=".13 .08"
            fill="#fa4642"
            fillOpacity=".32"
          />
        ),
      )}
      {grid &&
        [...map.seats.keys()].map((c) => (
          <g key={c} transform={`translate(${xOf(c)} ${yOf(c)})`}>
            <rect
              x="-.45"
              y="-.45"
              width=".9"
              height=".9"
              rx=".18"
              fill="#ffefaf"
              fillOpacity=".34"
              stroke="#835723"
              strokeDasharray=".1 .075"
              strokeWidth=".038"
            />
            {!map.chairs.has(c) && <circle r=".098" fill="#8f5e29" />}
          </g>
        ))}
      <g className="plan-objects">
        {l.fixtures?.map((f) => (
          <g key={cellAt(f)} data-item={f.kind} transform={`translate(${f.x} ${f.y}) rotate(${f.rotation})`}>
            {grid && (
              <rect
                x="-.425"
                y=".575"
                width=".85"
                height=".85"
                rx=".15"
                fill="#fffefa"
                fillOpacity=".3"
                stroke="#156572"
                strokeDasharray=".11 .075"
                strokeWidth=".04"
              />
            )}
            <FixtureArt kind={f.kind} />
          </g>
        ))}
        {l.furniture.map((f) => (
          <Piece item={f} key={f.id} />
        ))}
      </g>
    </>
  )
})

export function Overlay({
  level,
  focus,
  room,
  edit,
  hover,
  erase,
}: {
  level: Level
  focus: Point | null
  room?: Set<Cell>
  edit?: Edit
  hover: Point | null
  erase: boolean
}) {
  const selected = focus && itemAt(level, focus)
  const border =
    focus && (selected ? [...footprint(selected), ...seats(selected)] : (room ?? [cellAt(focus)]))
  const color = edit?.error || erase ? "#c02b33" : "#007962"
  const ghost = hover && (edit?.cells ?? [cellAt(hover)])
  return (
    <g strokeLinecap="round">
      {border && (
        <>
          <path d={areas(border)} fill="#fff5ac" fillOpacity=".24" />
          <path d={outline(border)} fill="none" stroke="#0a5864" strokeWidth=".073" />
        </>
      )}
      {edit?.item && (
        <g opacity=".74">
          <Piece item={edit.item} />
        </g>
      )}
      {ghost && (
        <>
          <path d={areas(ghost)} fill={color} fillOpacity={edit?.error?.length ? 0.26 : 0.12} />
          <path d={outline(ghost)} stroke={color} fill="none" strokeWidth=".064" />
        </>
      )}
    </g>
  )
}
