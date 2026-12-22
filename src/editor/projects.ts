import { z } from "zod"
import { features, fixtureKinds, floors, walls, plants, yardOf, type Level } from "../engine/level"
import { maxSize, minSize, structureError } from "./model"

const side = z.int().min(minSize).max(maxSize)
const tile = z.union([
  z.enum(floors),
  z.strictObject({
    wall: z.enum(walls),
    feature: z.enum(features).optional(),
    flip: z.boolean().optional(),
    gap: z.literal(true).optional(),
  }),
  z.strictObject({ ground: z.enum(["grass", "deck"]), line: z.enum(walls).optional() }),
])
const coord = z
  .int()
  .min(0)
  .max(maxSize - 1)
const point = z.strictObject({ x: coord, y: coord })
const area = maxSize ** 2
const position = z
  .int()
  .min(1)
  .max(maxSize - 2)
const schema = z.strictObject({
  version: z.literal(1),
  name: z.string().trim().min(1).max(64),
  width: side,
  depth: side,
  tiles: z.array(z.array(tile).max(maxSize)).max(maxSize),
  fixtures: z
    .array(point.extend({ kind: z.enum(fixtureKinds), rotation: z.literal([0, 90, 180, 270]) }))
    .max(area)
    .optional(),
  yard: z
    .strictObject({
      ashtray: point.optional(),
      plants: z.array(point.extend({ kind: z.enum(plants) })).max(area),
    })
    .optional(),
  furniture: z
    .array(
      z.strictObject({
        id: z.int().positive().max(1_000_000_000),
        kind: z.enum(["desk", "table", "coffee", "plant", "couch"]),
        x: position,
        y: position,
        rotation: z.literal([0, 90, 180, 270]),
      }),
    )
    .max(maxSize * maxSize),
})

export const maxFileSize = 512_000
export function parseLevel(text: string): Level {
  if (text.length > maxFileSize) throw new Error("Plik jest za duży.")
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error("Plik nie zawiera poprawnego JSON.")
  }
  const parsed = schema.safeParse(json)
  if (!parsed.success) throw new Error("Nieprawidłowy projekt biura lub nieobsługiwana wersja pliku.")
  const level = parsed.data
  if (level.tiles.length !== level.depth || level.tiles.some((row) => row.length !== level.width))
    throw new Error("Rozmiar siatki nie zgadza się z wymiarami działki.")
  level.yard = yardOf(level)
  const error = structureError(level)
  if (error) throw new Error(error)
  return level
}

export function download(level: Level) {
  const blob = new Blob([JSON.stringify(level)], { type: "application/json" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = level.name.replace(/[^\p{L}\d_-]+/gu, "-") + ".json"
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// Każdy projekt ma swój klucz. Zapis szkicu nie otwiera bazy kampanii.
const prefix = "sprint-happens:office:"
const active = "sprint-happens:last-office"
export type Project = { id: string; level: Level }
export const project = (level: Level): Project => ({
  id: Array.from(crypto.getRandomValues(new Uint32Array(3))).join("-"),
  level,
})
export function loadProject(id: string): Project {
  const text = localStorage.getItem(prefix + id)
  if (!text) throw new Error("Nie znaleziono projektu.")
  return { id, level: parseLevel(text) }
}
export function initialProject() {
  try {
    const current = localStorage.getItem(active)
    if (current) return loadProject(current)
  } catch {
    /* Nie nadpisuj uszkodzonego szkicu. */
  }
  return null
}
export function listProjects() {
  const projects: Project[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith(prefix)) continue
      try {
        projects.push(loadProject(key.slice(prefix.length)))
      } catch {
        /* Pomiń wadliwy wpis. */
      }
    }
  } catch {
    /* Edycja i eksport działają również bez pamięci witryny. */
  }
  return projects.sort((a, b) => a.level.name.localeCompare(b.level.name, "pl"))
}
export function saveProject({ id, level }: Project) {
  try {
    localStorage.setItem(prefix + id, JSON.stringify(level))
    localStorage.setItem(active, id)
    return true
  } catch {
    return false
  }
}
export function deleteProject(id: string) {
  localStorage.removeItem(prefix + id)
}
