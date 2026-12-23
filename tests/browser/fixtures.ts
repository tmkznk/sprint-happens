import type { Page } from "@playwright/test"
import { advance, newGame, relocate } from "../../src/engine/index"
import type { Session } from "../../src/engine/types"
import { encode, decode } from "../../src/platform/schema"
import { DB_NAME, STORE } from "../../src/platform/vault"
import { Player } from "../player"

let first: Session, large: Session, meeting: Session, retro: Session, final: Session
export function firstWin() {
  if (!first) first = new Player(newGame(123)).chapter()
  return first
}
export function moveIn() {
  return relocate(firstWin())!
}
export function larger() {
  if (large) return large
  const b = new Player(moveIn())
  b.setupLarge()
  b.day()
  large = b.s
  if (!large.game.sprint?.pending) throw Error("Brak sprintu")
  return large
}
export function planning() {
  if (meeting) return meeting
  const b = new Player(larger())
  b.decide()
  while (b.g.phase === "arrival") b.play(1)
  meeting = advance(b.s, 910)
  if (!meeting.game.meeting) throw Error("Brak spotkania")
  return meeting
}
export function lastDay() {
  if (retro) return retro
  const b = new Player(larger())
  for (let i = 0; i < 4; i++) b.day()
  for (let i = 0; i < 10 && !b.g.retro; i++) {
    b.decide()
    b.play(7000)
    if (b.g.phase === "closed" && !b.g.retro) throw Error("Brak retro")
  }
  retro = b.s
  return retro
}
export function victory() {
  if (!final) final = new Player(larger()).chapter()
  return final
}
export function bankrupt(b: Player) {
  while (!b.g.result && b.g.day < 170) {
    while (b.g.phase !== "closed") {
      b.decide()
      b.play(6600)
    }
    b.act({ type: "settle" })
    if (!b.g.result) b.act({ type: "nextDay" })
  }
  if (b.g.result !== "lost") throw Error("Firma nie zbankrutowała")
  return b.s
}
export async function openSavedMenu(page: Page, s: Session, checkpoint?: Session) {
  const current = encode({ session: s, story: null, delivery: null })
  if (!decode(current)) throw Error("Niewłaściwy stan początkowy testu")
  const start = checkpoint && encode({ session: checkpoint, story: null, delivery: null })
  // Wypełnij czystą bazę odizolowanego kontekstu stanem uzyskanym przez bota.
  // Kod produkcyjny nie udostępnia przyspieszania czasu ani pomijania misji.
  await page.goto("./icon.svg")
  await page.evaluate(
    async ({ db, store, current, start }) => {
      await new Promise<void>((ok, fail) => {
        const req = indexedDB.open(db)
        req.onupgradeneeded = () => req.result.createObjectStore(store)
        req.onsuccess = () => {
          const tx = req.result.transaction(store, "readwrite")
          tx.objectStore(store).put(current, "current")
          if (start) tx.objectStore(store).put(start, "chapterStart")
          tx.oncomplete = () => {
            req.result.close()
            ok()
          }
          tx.onabort = () => fail(tx.error)
        }
        req.onerror = () => fail(req.error)
      })
    },
    { db: DB_NAME, store: STORE, current, start },
  )
  await page.goto("./")
}

export async function savedGame(page: Page, s: Session, checkpoint?: Session) {
  await openSavedMenu(page, s, checkpoint)
  await page.getByRole("button", { name: "Kontynuuj", exact: true }).click()
}

export async function readSave(page: Page, key: "current" | "chapterStart") {
  const payload = await page.evaluate(
    ({ db, store, key }) =>
      new Promise<unknown>((ok, fail) => {
        const req = indexedDB.open(db)
        req.onsuccess = () => {
          const get = req.result.transaction(store).objectStore(store).get(key)
          get.onsuccess = () => {
            req.result.close()
            ok(get.result)
          }
          get.onerror = () => fail(get.error)
        }
        req.onerror = () => fail(req.error)
      }),
    { db: DB_NAME, store: STORE, key },
  )
  return decode(payload)
}
