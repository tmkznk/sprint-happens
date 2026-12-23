import { test, expect } from "@playwright/test"
import { newGame } from "../../src/engine"
import { defaultProfile } from "../../src/engine/profile"
import { pawel } from "../../src/engine/staff"
import { Player } from "../player"
import { savedGame } from "./fixtures"
import { assertFits, button, getStarted, shot } from "./play"

test("Po odejściu Pawła przed oddaniem projektu można powtórzyć prolog z tym samym profilem", async ({
  page,
}) => {
  const b = new Player(newGame(123, 0))
  b.g.profile = { ...defaultProfile, name: "Łucja", gender: "female", company: "Kod z garażu" }
  b.losePrologueTeammate(pawel)
  await savedGame(page, b.s)
  await expect(button(page, "Powtórz prolog")).toBeVisible()
  await expect(button(page, "Oddaj projekt")).toHaveCount(0)
  await assertFits(page)
  await shot(page, "garage-retry")
  for (const tab of ["Projekty", "Cel misji"]) {
    await button(page, tab).click()
    await expect(button(page, "Powtórz prolog")).toBeVisible()
    await expect(button(page, "Oddaj projekt")).toHaveCount(0)
  }
  await button(page, "Powtórz prolog").click()
  await page.getByRole("dialog").getByRole("button", { name: "Nowa gra" }).click()
  await button(page, "Do garażu").click()
  await expect(page.getByText("Krok 1/8")).toBeVisible()
  await expect(page.getByRole("main", { name: "Garaż · Kod z garażu" })).toBeVisible()
  await button(page, "Zobacz zlecenie").click()
  await button(page, "Przyjmij zlecenie").click()
  await button(page, "Zespół").click()
  await expect(page.locator(".employee h3")).toHaveText(["Łucja"])
})

test("Po prologu założycielka i Paweł rozpakowują meble z garażu bez opłat", async ({ page }) => {
  const b = new Player(newGame(123, 0))
  b.g.profile = { ...defaultProfile, name: "Łucja", gender: "female", company: "Kod z garażu" }
  b.finishPrologue()
  await savedGame(page, b.s)
  await button(page, "Zakończ prolog").click()
  await expect(button(page, "Do biura")).toBeVisible()
  await page.reload()
  await button(page, "Kontynuuj").click()
  await expect(page.getByRole("dialog")).toContainText("Łucja i Paweł")
  await shot(page, "garage-move-story")
  await button(page, "Do biura").click()
  await expect(page.getByRole("main", { name: "Małe biuro · Kod z garażu" })).toBeVisible()
  await expect(page.locator(".unpack")).toContainText("Do ustawienia · 3")
  await assertFits(page)
  await shot(page, "garage-move")
  await expect(page.locator(".wallet")).toContainText("15 000 zł")
  await button(page, "Magazyn").click()
  await expect(page.locator(".sheet .card h3")).toHaveText([
    "Stanowisko pracy #1",
    "Ekspres do kawy #2",
    "Stanowisko pracy #3",
  ])
  await button(page, "Sklep").click()
  await expect(page.locator(".shop-item").first()).toBeVisible()
  await button(page, "Magazyn 3").click()
  await button(page, "Rozstaw · 3").click()
  for (let i = 0; i < 3; i++) await button(page, "Ustaw").click()
  await expect(page.locator(".placing")).toHaveCount(0)
  await expect(page.locator(".wallet")).toContainText("15 000 zł")
  await page.reload()
  await button(page, "Kontynuuj").click()
  await button(page, "Zespół").click()
  await expect(page.locator(".employee h3")).toHaveText(["Łucja", "Paweł Schematowski"])
  await expect(page.getByLabel("Biurko · Łucja")).toHaveValue("1")
  await expect(page.getByLabel("Biurko · Paweł Schematowski")).toHaveValue("3")
})

test("Wszystkie kroki od Mirka do małego biura w rzeczywistym tempie gry", async ({ page }) => {
  test.setTimeout(520_000)
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await getStarted(page)
  await page.evaluate(() => {
    document.documentElement.dataset.panels = "0"
    new MutationObserver(() => {
      if (document.querySelector(".sheet")) document.documentElement.dataset.panels = "1"
    }).observe(document.body, { childList: true, subtree: true })
  })
  await button(page, "Do garażu").click()
  await button(page, "Zobacz zlecenie").click()
  await button(page, "Przyjmij zlecenie").click()
  await button(page, "Otwórz zespół").click()
  await page.locator(".person-bar .assign").click()
  await button(page, "Tempo 4×").click()
  const deliver = async () => {
    await expect(page.locator(".rail .green")).toBeVisible({ timeout: 205_000 })
    await button(page, "Pauza").click()
    await page.locator(".rail .green").click()
    await page.getByRole("dialog").getByRole("button", { name: "Oddaj projekt" }).click()
    await expect(page.getByRole("dialog", { name: "Raport z projektu" })).toBeVisible()
    await button(page, "Dalej").click()
  }
  await deliver()
  await button(page, "Urządź biuro").click()
  await expect(page.locator(".placing .green")).toBeEnabled()
  await shot(page, "buy-desk")
  await page.locator(".placing .green").click()
  await button(page, "Poznaj kandydata").click()
  await expect(page.getByText("Paweł Schematowski", { exact: true })).toBeVisible()
  await shot(page, "pawel")
  await button(page, "Zatrudnij").click()
  await button(page, "Zobacz zlecenie").click()
  await button(page, "Przyjmij zlecenie").click()
  await button(page, "Otwórz zespół").click()
  await page.locator(".person-bar .assign").click()
  await page.locator(".person-bar .assign").click()
  await assertFits(page)
  await expect(page.locator(".project-help")).toContainText("Pierwszy projekt zespołowy w toku.")
  await button(page, "Tempo 4×").click()
  await expect(button(page, "Rozlicz dzień")).toBeVisible({ timeout: 80_000 })
  await button(page, "Rozlicz dzień").click()
  await shot(page, "report")
  await button(page, "Następny dzień").click()
  await expect(button(page, "Pauza")).toHaveAttribute("aria-pressed", "true")
  await button(page, "Tempo 4×").click()
  await expect(page.locator(".time-face strong")).not.toHaveText("9:00")
  await shot(page, "garage-team")
  await deliver()
  await button(page, "Zakończ prolog").click()
  await button(page, "Do biura").click()
  await expect(page.locator(".time-face strong")).toHaveText("9:00")
  await expect(page.locator(".wallet")).toContainText("15 000 zł")
  await expect(page.locator(".storage-alert")).toHaveCount(0)
  await expect(page.locator("html")).toHaveAttribute("data-panels", "0")
  expect(errors).toEqual([])
})
