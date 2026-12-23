import { test, expect } from "@playwright/test"
import { newGame } from "../../src/engine"
import { finishArrival } from "../../src/engine/motion"
import { techRoles, type Tech } from "../../src/engine/types"
import { CHUNK, FIX, TEST } from "../../src/engine/util"
import { savedGame } from "./fixtures"
import { button, shot, assertFits, atRest } from "./play"
import { Player } from "../player"

function withIssues(roles: Tech[]) {
  const b = new Player(newGame(55))
  b.g.board = [16]
  b.act({ type: "accept", id: 16 })
  b.add("fe")
  b.assign()
  finishArrival(b.g)
  const p = b.g.projects[0]
  for (const key of techRoles) {
    const t = p.tech[key]
    t.done = key === "fe" ? t.need : 2 * CHUNK
    for (let i = 0; i < t.done / CHUNK; i++) {
      // Widoczny problem w wybranych rolach. Każda specjalizacja
      // ma jeszcze drugi, nieprzetestowany i nieujawniony błąd.
      const found = i === 0 && roles.includes(key)
      p.pieces.push({
        tech: key,
        bug: found || i === 1,
        found,
        tested: found ? TEST : 0,
        fixed: found && key === "fe" ? FIX / 2 : 0,
      })
    }
  }
  return b.s
}

test("Błędy prowadzą do stanowisk i obsadzenia potrzebnej roli. Nie zdradzają ukrytych błędów", async ({
  page,
}) => {
  await savedGame(page, withIssues([...techRoles]))
  const count = button(page, "Wykryte błędy · 4")
  await count.tap()
  const strip = page.locator(".repair-strip")
  await expect(strip).toContainText("Do naprawy · 4")
  await expect(strip.locator(".repair-note")).toContainText("po napisaniu swojej części kodu")
  await expect(strip.locator(".role-fe")).toContainText("Naprawa 50%")
  await expect(strip.locator(".role-be")).toContainText("Dobierz")
  await expect(page.locator(".work-tag.repairing")).toHaveCount(1)
  await expect(page.locator(".work-tag.repairing")).toContainText("FE")
  await assertFits(page)
  await shot(page, "naprawy")
  await page.locator(".work-tag.repairing").tap()
  await expect(page.locator(".person-bar")).toContainText("Naprawia błędy")
  await button(page, "Zamknij").tap()
  await count.tap()
  await strip.locator(".role-be").tap()
  await expect(page.locator(".shortlist h3")).toContainText("Backend")
  await page.locator(".pick .button").nth(1).tap()
  await count.tap()
  await expect(strip.locator(".role-be")).toContainText("Kod 2%")
  await expect(page.locator(".work-tag.repairing")).toHaveCount(2)
  await button(page, "Zamknij naprawy").tap()
  await expect(count).toBeVisible()
  await expect(page.locator(".sheet,.storage-alert")).toHaveCount(0)
})

test("Po ostatniej naprawie widać ponownie postęp projektu. Błędy ukryte pozostają niewidoczne", async ({
  page,
}) => {
  await savedGame(page, withIssues(["fe"]))
  await button(page, "Wykryte błędy · 1").tap()
  await expect(page.locator(".repair-roles button")).toHaveCount(1)
  await expect(page.locator(".repair-strip .role-fe")).toBeVisible()
  await button(page, "Tempo 4×").tap()
  await expect(page.locator(".scope-strip .role-fe")).toBeVisible()
  await button(page, "Pauza").tap()
  await atRest(page)
  await expect(page.locator(".scope-strip .red,.work-tag.repairing,.sheet,.storage-alert")).toHaveCount(0)
  await expect(page.locator(".scope-strip .role-fe")).toHaveText("Frontend100%")
  await page.reload()
  await button(page, "Kontynuuj").click()
  await expect(page.locator(".scope-strip .role-fe")).toBeVisible()
  await expect(page.locator(".scope-strip .red")).toHaveCount(0)
})
