import { furnitureSpec } from "../data/balance"
import { book } from "./economy"
import { blockedTarget, grid, placed, placementError, resale } from "./grid"
import { home } from "./motion"
import { interruptBreaks } from "./needs"
import { changeDesk, owner } from "./staff"
import type { Game, Placement, Refusal } from "./types"

function release(g: Game, id: number, sale: boolean) {
  interruptBreaks(g, id)
  const user = owner(g, id)
  if (user) {
    if (sale) user.desk = null
    if (user.activity === "desk") home(g, user)
  }
  const map = grid(g)
  for (const e of g.staff) {
    if ((e.activity === "meeting" && e.item === id) || blockedTarget(map, e)) home(g, e)
  }
}

export function place(g: Game, p: Placement): Refusal | undefined {
  const invalid = placementError(g, p)
  if (invalid) return invalid
  const f = placed(g, p)
  if (p.move === undefined && p.storage === undefined) {
    const error = book(g, "buy-" + f.id, "buy", -furnitureSpec[p.kind].price, f.id)
    if (error) return error
    g.nextFurniture++
  }
  if (p.storage !== undefined) g.storage = g.storage.filter((item) => item.id !== p.storage)
  g.furniture = [...g.furniture.filter((item) => item.id !== f.id), f]
  release(g, f.id, false)
  if (f.kind === "desk" && p.move === undefined) {
    const next = g.staff.find((e) => e.desk === null)
    if (next) changeDesk(g, next, f.id)
  }
}
export function sell(g: Game, id: number, storage = false): Refusal | undefined {
  const f = (storage ? g.storage : g.furniture).find((a) => a.id === id)
  if (!f) return storage ? "notInStorage" : "unknownFurniture"
  const error = book(g, "sale-" + id, "sale", resale(f), id)
  if (error) return error
  if (storage) g.storage = g.storage.filter((a) => a.id !== id)
  else {
    g.furniture = g.furniture.filter((a) => a.id !== id)
    release(g, id, true)
  }
}
