import { readFileSync } from "node:fs"
import * as T from "three"
import { describe, expect, it, vi } from "vitest"
import { B, offices } from "../src/data/balance"
import { people } from "../src/data/copy"
import { newGame } from "../src/engine"
import {
  at,
  facingAt,
  findPlacement,
  footprint,
  grid,
  layoutValid,
  placed,
  seats,
  xOf,
  yOf,
} from "../src/engine/grid"
import { aim, home, motion } from "../src/engine/motion"
import type { Cell, Employee, Furniture, Game, Session } from "../src/engine/types"
import { updateDoors } from "../src/scene/architecture"
import { character, poseAt } from "../src/scene/character"
import { halfCell } from "../src/scene/clearance"
import { blossoms, leafy, vine } from "../src/scene/garden"
import { wallLayers } from "../src/scene/glazing"
import { landscaping } from "../src/scene/ground"
import { alignModel, model, sofa, updateChairs } from "../src/scene/props"
import { buildLocation } from "../src/scene/rooms"
import { conferenceTop, station, type ChairStep } from "../src/scene/seat"

vi.mock("../src/scene/kit", async (original) => ({
  ...(await original<typeof import("../src/scene/kit")>()),
  texture: () => new T.Texture(),
  shadow: () => new T.Mesh(undefined, new T.MeshBasicMaterial({ transparent: true })),
  vapor: () => new T.Sprite(new T.SpriteMaterial()),
}))

const scenes: Session[] = JSON.parse(
  readFileSync(new URL("../tools/podglad/moments.json", import.meta.url), "utf8"),
)

// Mierzymy wierzchołki faktycznie wyświetlanych brył, także po scaleniu geometrii.
// Płaskie cienie, poświaty i para mogą wystawać poza zarezerwowane pola.
function vertices(root: T.Object3D, visit: (v: T.Vector3) => void) {
  root.updateWorldMatrix(true, true)
  const v = new T.Vector3()
  root.traverseVisible((o) => {
    if (!(o instanceof T.Mesh) || o.material.transparent) return
    const positions = o.geometry.getAttribute("position")
    for (let i = 0; i < positions.count; i++)
      visit(v.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld))
  })
}

function duringAnimation(g: Game, e: Employee, include = (_v: T.Vector3) => true) {
  const actor = character(people[e.id])
  const bounds = new T.Box3()
  for (let i = 0; i <= 64; i++) {
    actor.pose(g, e, 0, i / 8, false)
    vertices(actor.root, (v) => {
      if (include(v)) bounds.expandByPoint(v)
    })
  }
  expect(bounds.isEmpty()).toBe(false)
  return bounds
}

// Dwa polecenia w normalnej symulacji. Zachowujemy także ostatnią
// część kroku, kiedy pole źródłowe jest już zwolnione w silniku.
function roundTrip(
  game: Game,
  worker: Employee,
  neighbor: Cell,
  visit: (body: T.Group, turns: ReadonlyMap<Cell, ChairStep>) => void,
) {
  const e = { ...worker }
  const g = { ...game, staff: [e] }
  const actor = character(people[e.id])
  const turns = new Map<Cell, ChairStep>()
  actor.pose(g, e, 0, 0, false)
  let frame = 0
  for (const target of [neighbor, worker.cell!]) {
    if (target === neighbor) aim(e, "floor", target)
    else aim(e, worker.activity, target, worker.item)
    for (let i = 0; i < 48; i++) {
      if (i % 6 === 0) motion(g)
      const step = actor.pose(g, e, (i % 6) / 6, ++frame / 60, false)
      turns.clear()
      if (step) turns.set(step.cell, step)
      visit(actor.root, turns)
    }
    expect(e.cell).toBe(target)
  }
}

describe("Odstępy między bryłami w biurze", () => {
  it.each(["coffee", "plant", "couch", "desk", "table"] as const)(
    "%s mieści się na zarezerwowanych polach po każdym obrocie",
    (kind) => {
      const f: Furniture = { id: 1, kind, x: 1, y: 1, rotation: 0 }
      const root = model(f)
      const margin = 0.5 - halfCell - 1e-6
      const offsets = [-margin, margin]
      expect(margin).toBeGreaterThan(0)
      for (const rotation of [0, 90, 180, 270] as const) {
        const item = { ...f, rotation }
        alignModel(root, item)
        const cells = new Set(footprint(item))
        if (kind === "desk" || kind === "table") for (const c of seats(item)) cells.add(c)
        vertices(root, ({ x, z }) => {
          for (const dx of offsets)
            for (const dz of offsets)
              if (!cells.has(at(Math.round(x + dx), Math.round(z + dz))))
                throw Error(`${kind} ${rotation}° poza obrysem w (${x}, ${z})`)
        })
      }
    },
  )

  it.each([0, 1, 2] as const)("ściany i wyposażenie nie zajmują podłogi w lokacji %i", (chapter) => {
    const { root, doors } = buildLocation(chapter)
    const [w, d] = offices[chapter].size
    const inward = [
      (v: T.Vector3) => v.z,
      (v: T.Vector3) => v.x,
      (v: T.Vector3) => d - 1 - v.z,
      (v: T.Vector3) => w - 1 - v.x,
    ]
    for (const [i, layer] of wallLayers.entries()) {
      const wall = root.children.find((o) => o.layers.isEnabled(layer))!
      let depth = -Infinity
      vertices(wall, (v) => {
        if (v.y <= 2.5) depth = Math.max(depth, inward[i](v))
      })
      expect(depth).toBeGreaterThan(0)
      expect(depth).toBeLessThanOrEqual(halfCell + 1e-6)
    }

    // Nawet przy pierwszej wyrenderowanej klatce kroku w drzwiach.
    for (const door of doors) {
      const x = xOf(door.cell),
        z = yOf(door.cell)
      const e = { ...scenes[0].game.staff[0], cell: x ? at(x, z + 1) : at(1, z), next: door.cell }
      updateDoors(doors, [e], true)
      const opening = new T.Box3(
        new T.Vector3(x - halfCell, 0.04, z - halfCell),
        new T.Vector3(x + halfCell, 2.5, z + halfCell),
      )
      expect(opening.intersectsBox(new T.Box3().setFromObject(door.panel, true))).toBe(false)
    }
  })

  it.each([0, 1, 2] as const)("przejścia od tarasu po pokoje są wolne w lokacji %i", (chapter) => {
    const { root, doors } = buildLocation(chapter)
    const { walk } = grid({ chapter, furniture: [] })
    const staff = doors.map(({ cell }) => ({ ...scenes[0].game.staff[0], cell, next: null }))
    updateDoors(doors, staff, false)
    // Sprawdzamy całe przejście, łącznie z ościeżnicami i narożnikami
    // balustrady. Podłoga kończy się tuż pod podeszwami (y = 0,004).
    vertices(root, ({ x, y, z }) => {
      if (y < 0.004 || y > 2.5) return
      const i = Math.round(x),
        j = Math.round(z)
      if (Math.max(Math.abs(x - i), Math.abs(z - j)) >= 0.5 - 1e-6) return
      if (walk.has(at(i, j))) throw Error(`Przeszkoda na polu (${i}, ${j}) w punkcie (${x}, ${y}, ${z})`)
    })
  })

  it("rośliny na parapetach i półkach zostawiają miejsce na ramę, ścianę i przednią krawędź półki", () => {
    const root = new T.Group()
    // Najgłębsze okno, półka nad tablicą i węższa półka na listwach.
    leafy(root, 4.434, 0, 0.38, 0.564, undefined, 0.18)
    blossoms(root, 1.217, 0, 0.38, 0.56)
    const board = vine(root, 8.895, 0, 0.38, 0.782)
    const trim = vine(root, 6, 0, 0.39, 0.689, 0.11)
    const all = new T.Box3().setFromObject(root, true)
    expect(all.min.z).toBeGreaterThan(0.198)
    expect(all.max.z).toBeLessThan(0.66)
    expect(new T.Box3().setFromObject(trim, true).min.z).toBeGreaterThan(0.279)
    const trailing = new T.Box3()
    vertices(board, (v) => {
      if (v.y < 0 && v.y > -0.081) trailing.expandByPoint(v)
    })
    expect(trailing.isEmpty()).toBe(false)
    expect(trailing.min.z).toBeGreaterThan(0.33 + 0.378 / 2)
  })

  it.each([0, 1, 2] as const)("zieleń przed budynkiem omija elewację w lokacji %i", (chapter) => {
    const [w, d] = offices[chapter].size
    const garden = new T.Group()
    landscaping(garden, chapter, w, d)
    let gap = Infinity
    vertices(garden, ({ x, y, z }) => {
      if (y > 0.1) gap = Math.min(gap, Math.max(-x, -z, x - (w - 1), z - (d - 1)))
    })
    expect(gap).toBeGreaterThan(0.1)
    expect(gap).toBeLessThan(0.5)
  })

  it("poduszka dotyka siedziska i omija oparcie oraz obie osoby podczas przerwy", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "couch"))!.game
    const f = g.furniture.find((item) => item.kind === "couch")!
    const root = new T.Group()
    alignModel(root, f)
    const parts = sofa(root)
    root.updateMatrixWorld(true)
    const pillow = new T.Box3().setFromObject(parts.pillow, true)
    expect(pillow.min.y).toBeCloseTo(new T.Box3().setFromObject(parts.seats, true).max.y, 5)
    expect(pillow.intersectsBox(new T.Box3().setFromObject(parts.backs, true))).toBe(false)
    const table = new T.Box3()
    // Blat i nogi stolika, bez filiżanki stojącej wyżej.
    vertices(parts.table, (v) => {
      if (v.y < 0.6) table.expandByPoint(v)
    })
    const team = g.staff.filter((e) => e.item === f.id)
    expect(team).toHaveLength(2)
    for (const e of team) {
      const legs = new T.Box3()
      const body = duringAnimation(g, e, (v) => {
        if (v.y <= table.max.y) legs.expandByPoint(v)
        return v.y >= pillow.min.y && v.y <= pillow.max.y
      })
      expect(pillow.intersectsBox(body)).toBe(false)
      expect(table.intersectsBox(legs)).toBe(false)
    }
  })

  it("przy zejściu z obu stron kanapy skręt następuje poza stolikiem", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "couch"))!.game
    const f = g.furniture.find((item) => item.kind === "couch")!
    const root = new T.Group()
    alignModel(root, f)
    const { table, pillow } = sofa(root)
    root.updateMatrixWorld(true)
    const cushion = new T.Box3().setFromObject(pillow, true)
    const top = new T.Box3()
    vertices(table, (v) => {
      if (v.y > 0.45 && v.y < 0.55) top.expandByPoint(v)
    })
    const center = top.getCenter(new T.Vector3())
    const radius = top.max.x - center.x
    let nearest = Infinity
    for (const e of g.staff.filter((e) => e.item === f.id))
      roundTrip(g, e, at(f.x + 1, f.y + 2), (body) => {
        vertices(body, (v) => {
          if (cushion.containsPoint(v)) throw Error("Postać weszła w poduszkę")
          if (v.y >= top.min.y && v.y <= top.max.y)
            nearest = Math.min(nearest, Math.hypot(v.x - center.x, v.z - center.z))
        })
      })
    expect(nearest).toBeGreaterThan(radius)
    expect(nearest).toBeLessThan(1)
  })

  it.each(["desk", "meeting"] as const)("przy siadaniu i wstawaniu fotel omija tułów (%s)", (activity) => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === activity))!.game
    const e = g.staff.find((e) => e.activity === activity && (activity === "desk" || e.cell === at(10, 1)))!
    const f = g.furniture.find((item) => item.id === e.item)!
    const furniture = model(f)
    const pose = poseAt(g, e, 0)
    const seat = furniture.children.find((o) => {
      if (o.name !== "chair") return false
      const p = o.getWorldPosition(new T.Vector3())
      return Math.hypot(pose.x - p.x, pose.z - p.z) < 0.001
    })!
    // Oparcie mierzymy we własnych osiach i obracamy razem z fotelem.
    const back = new T.Box3()
    const local = seat.matrixWorld.clone().invert()
    const center = seat.getWorldPosition(new T.Vector3())
    let radius = 0
    vertices(seat, (v) => {
      radius = Math.max(radius, Math.hypot(v.x - center.x, v.z - center.z))
      v.applyMatrix4(local)
      if (v.y > 0.62 && v.z > 0.29) back.expandByPoint(v)
    })
    // Cały obrót, także między badanymi klatkami.
    expect(radius).toBeLessThanOrEqual(halfCell)
    expect(back.isEmpty()).toBe(false)
    const parked = seat.position.clone()
    const yaw = seat.rotation.y
    let turn = 0
    const neighbor = activity === "desk" ? at(2, 4) : at(9, 1)
    roundTrip(g, e, neighbor, (body, turns) => {
      updateChairs(furniture, turns)
      seat.updateWorldMatrix(true, false)
      local.copy(seat.matrixWorld).invert()
      turn = Math.max(turn, Math.abs(seat.rotation.y - yaw))
      vertices(body, (v) => {
        if (v.y < 0.0029) throw Error("But poniżej podłogi")
        if (v.z < 0.5) throw Error("Postać na polu ściany")
        if (back.containsPoint(v.applyMatrix4(local))) throw Error("Postać w oparciu")
      })
    })
    expect(turn).toBeCloseTo(Math.PI)
    expect(seat.position).toEqual(parked)
    expect(seat.rotation.y).toBe(yaw)
  })

  it("w podglądzie zespołu Paweł siedzi przy biurku proponowanym w prologu", () => {
    const start = newGame(21, 0).game
    const desk = placed(start, findPlacement(start, { kind: "desk" }))
    const [cell] = seats(desk)
    const team = scenes[0].game
    expect(team.furniture).toEqual([...start.furniture, desk])
    expect(team.staff.find((e) => e.desk === desk.id)).toMatchObject({
      cell,
      target: cell,
      facing: facingAt(desk, cell),
    })
  })

  it("w garażu rękawy przechodzą nad krawędzią biurka", () => {
    const g = scenes.find(({ game }) => game.chapter === 0)!.game
    const edge = station.chairZ - (station.centerZ + station.depth / 2)
    for (const e of g.staff) {
      const { x, z, rot } = poseAt(g, e, 0)
      const dx = Math.sin(rot),
        dz = Math.cos(rot)
      const sleeve = duringAnimation(g, e, (v) => v.y > 0.75 && (v.x - x) * dx + (v.z - z) * dz > edge)
      expect(sleeve.min.y).toBeGreaterThan(station.top)
    }
  })

  it("w zapisanym planowaniu sprintu głowy i ręce omijają tablicę w całym cyklu gestów", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "meeting"))!.game
    const north = buildLocation(g.chapter).root.children.find((o) => o.layers.isEnabled(wallLayers[0]))!
    const board = new T.Box3()
    vertices(north, (v) => {
      if (v.x > 9.5 && v.x < 13.1 && v.y > 0.9 && v.y < 2.3) board.expandByPoint(v)
    })
    expect(board.isEmpty()).toBe(false)
    const team = g.staff.filter((e) => e.activity === "meeting")
    expect(team.filter((e) => yOf(e.cell!) === 1)).toHaveLength(2)
    for (const e of team) {
      let sleeve = Infinity
      const edge = 1.5 - conferenceTop.depth / 2
      const x = xOf(e.cell!)
      const bounds = duringAnimation(g, e, (v) => {
        if (v.y > 0.74 && Math.abs(v.x - x) > edge) sleeve = Math.min(sleeve, v.y)
        return true
      })
      expect(sleeve).toBeGreaterThan(conferenceTop.top)
      expect(sleeve).toBeLessThan(1.1)
      expect(bounds.min.z).toBeGreaterThan(board.max.z)
      expect(bounds.min.z).toBeGreaterThan(yOf(e.cell!) - 0.5)
      expect(bounds.max.z).toBeLessThan(yOf(e.cell!) + 0.5)
    }
  })

  it("zespół mija się w drzwiach po planowaniu i wraca na miejsca bez kolizji", () => {
    const g = structuredClone(
      scenes.find(({ game }) => game.staff.some((e) => e.activity === "meeting"))!.game,
    )
    expect(g.staff.filter((e) => e.activity === "meeting")).toHaveLength(8)
    const team = g.staff.map((e) => ({
      e,
      actor: character(people[e.id]),
      seat: e.cell,
      table: e.item,
      // Jedna bryła dla całego ciała dawałaby fałszywe kolizje,
      // np. między wysuniętym butem jednej osoby i ramieniem drugiej.
      bands: Array.from({ length: 10 }, () => new T.Box3()),
    }))
    let tick = 0
    for (const returning of [false, true]) {
      for (const { e, seat, table } of team) {
        if (returning) aim(e, "meeting", seat, table)
        else home(g, e)
      }
      // Po zwolnieniu ostatniego pola dokończ animację siadania.
      let settled = 0
      for (let i = 0; i < 300 && settled < 5; i++) {
        motion(g)
        tick++
        for (const [j, { e, actor, bands }] of team.entries()) {
          actor.pose(g, e, 0, (tick * B.stepMs) / 1000, false)
          for (const box of bands) box.makeEmpty()
          vertices(actor.root, (v) => bands[Math.floor(v.y * 4)].expandByPoint(v))
          for (let k = 0; k < j; k++)
            if (bands.some((box, level) => box.intersectsBox(team[k].bands[level])))
              throw Error(`Kolizja osób ${e.id} i ${team[k].e.id} w kroku ${tick}`)
        }
        settled = g.staff.every((e) => e.cell === e.target) ? settled + 1 : 0
      }
      expect(settled).toBe(5)
    }
  })

  it("kubek i dłoń omijają ekspres podczas podnoszenia i opuszczania", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "coffee"))!.game
    const e = g.staff.find((e) => e.activity === "coffee")!
    const f = g.furniture.find((item) => item.id === e.item)!
    // Przekroje na wysokości szafki, kolby, pokręteł i filiżanek.
    // Kubek może znaleźć się nad blatem, ale nie wewnątrz ekspresu.
    const levels = [1.1, 1.3, 1.47, 1.55, Infinity]
    const fronts = levels.map(() => -Infinity)
    const level = (v: T.Vector3) => levels.findIndex((height) => v.y < height)
    vertices(model(f), (v) => {
      const i = level(v)
      fronts[i] = Math.max(fronts[i], v.z)
    })
    let gap = Infinity
    const check = (v: T.Vector3) => {
      gap = Math.min(gap, v.z - fronts[level(v)])
      return true
    }
    const body = duringAnimation(g, e, check)
    let serving = false
    roundTrip(g, e, at(f.x + 1, f.y + 1), (actor) => {
      if (!actor.getObjectByName("mug")!.visible) return
      serving = true
      vertices(actor, (v) => {
        check(v)
        body.expandByPoint(v)
      })
    })
    expect(serving).toBe(true)
    expect(gap).toBeGreaterThan(0)
    expect(body.min.x).toBeGreaterThan(f.x - 0.5)
    expect(body.max.x).toBeLessThan(f.x + 0.5)
  })

  it("na tarasie postać i przedmiot w dłoni mieszczą się między sąsiadami", () => {
    const g = scenes.find(({ game }) => game.staff.some((e) => e.activity === "smoke"))!.game
    const worker = g.staff.find((e) => e.activity === "smoke")!
    const cell = worker.target!
    for (const id of [worker.id, 17]) {
      const body = duringAnimation(g, { ...worker, id, cell, next: null, moving: 0 })
      expect(body.min.x).toBeGreaterThan(xOf(cell) - 0.5)
      expect(body.max.x).toBeLessThan(xOf(cell) + 0.5)
      expect(body.min.z).toBeGreaterThan(yOf(cell) - 0.5)
      expect(body.max.z).toBeLessThan(yOf(cell) + 0.5)
    }
  })

  it.each([1, 4])("skraca wykrok przy skręcie pod oknem garażu przy prędkości %i×", (speed) => {
    const { game: g } = newGame(52, 0)
    const e = g.staff[0]
    // Jedyne dojście do celu prowadzi przez (4,1), a potem w prawo wzdłuż ściany.
    g.furniture = [...g.furniture, { id: 3, kind: "plant", x: 5, y: 2, rotation: 0 }]
    e.cell = at(5, 5)
    aim(e, "floor", at(5, 1))
    const actor = character(people[e.id])
    const bounds = new T.Box3()
    let tick = -1
    for (let frame = 0; frame <= 180; frame += speed) {
      const time = frame / 60
      const step = (time * 1000) / B.stepMs
      while (tick < Math.floor(step)) {
        motion(g)
        tick++
      }
      actor.pose(g, e, step - tick, time, false)
      vertices(actor.root, (v) => bounds.expandByPoint(v))
    }
    expect(e.cell).toBe(at(5, 1))
    expect(bounds.min.z).toBeGreaterThan(0.5)
    expect(bounds.min.x).toBeGreaterThan(3.5)
    expect(bounds.max.x).toBeLessThan(5.5)
  })

  it("ustala pozycję z mebla także przy nieaktualnym kierunku w zapisie", () => {
    for (const { game: g } of scenes) {
      expect(layoutValid(g.chapter, g.furniture, g.staff)).toBe(true)
      for (const e of g.staff) {
        if (e.cell === null || (!grid(g).chairs.has(e.cell) && e.activity !== "couch")) continue
        const pose = poseAt(g, e, 0)
        expect(pose.sitting).toBe(true)
        for (const facing of [0, 90, 180, 270] as const) expect(poseAt(g, { ...e, facing }, 0)).toEqual(pose)
      }
    }
  })
})
