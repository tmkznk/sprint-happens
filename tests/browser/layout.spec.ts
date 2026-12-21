import { test, expect } from "@playwright/test"
import { contracts, steps } from "../../src/data/copy"
import { book } from "../../src/engine/economy"
import { newGame } from "../../src/engine/index"
import { savedGame } from "./fixtures"
import { assertFits, atRest, button, getStarted, projection, shot, skipGarage } from "./play"

test("W garażu gracz widzi biuro i dostaje zlecenie bez przewijania", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await getStarted(page)
  await shot(page, "intro")
  await button(page, "Do garażu").click()
  await expect(button(page, "Zobacz zlecenie")).toBeVisible()
  await assertFits(page)
  await shot(page, "garage")
  await button(page, "Zespół").click()
  await expect(page.locator(".toast")).toContainText("Najpierw przyjmij zlecenie")
  await button(page, "Zobacz zlecenie").click()
  await expect(button(page, "Przyjmij zlecenie")).toBeInViewport({ ratio: 1 })
  await assertFits(page)
  await shot(page, "mirek")
  await button(page, "Przyjmij zlecenie").click()
  await button(page, "Otwórz zespół").click()
  await shot(page, "janusz")
  await page.locator('[data-guide="assign"]').click()
  await assertFits(page)
  await expect(page.locator(".rail")).toContainText("Mirek w internecie")
  await button(page, "Tempo 4×").click()
  await expect(page.locator(".time-face strong")).not.toHaveText("9:00")
  await button(page, "Pauza").click()
  await shot(page, "garage-run")
  expect(errors).toEqual([])
})
test("Podpowiedź wskazuje zakładkę, a po chwili przycisk w biurze. Uruchomienie pracy zwalnia miejsce na planszę", async ({
  page,
}) => {
  await getStarted(page)
  await button(page, "Do garażu").tap()
  const guideOn = async (target: string) => {
    await expect
      .poll(async () =>
        page.evaluate((key) => {
          const t = document.querySelector('[data-guide="' + key + '"]')?.getBoundingClientRect()
          const g = document.querySelector(".glow")?.getBoundingClientRect()
          return (
            !!t &&
            !!g &&
            Math.abs(t.x - 3 - g.x) < 1 &&
            Math.abs(t.y - 3 - g.y) < 1 &&
            Math.abs(t.width + 6 - g.width) < 1 &&
            Math.abs(t.height + 6 - g.height) < 1
          )
        }, target),
      )
      .toBe(true)
  }
  await guideOn("projects")
  await expect(page.locator(".glow.dim")).toBeVisible()
  await guideOn("step")
  await shot(page, "guide-shortcut")
  await button(page, "Zobacz zlecenie").tap()
  await guideOn("accept")
  await button(page, "Przyjmij zlecenie").tap()
  await button(page, "Otwórz zespół").tap()
  await page.locator(".person-bar .assign").tap()
  await expect(page.locator(".project-help")).toContainText(steps[2].body[0])
  await guideOn("run")
  const help = page.locator(".project-help .guide-copy")
  expect(await help.evaluate((n) => n.scrollHeight - n.clientHeight)).toBeLessThanOrEqual(1)
  await assertFits(page)
  await shot(page, "guide-speed")
  const board = page.locator(".world")
  const height = (await board.boundingBox())!.height
  await page.locator(".project-help .guide-head").tap()
  await expect(page.locator(".project-help .guide-copy")).toBeHidden()
  await button(page, "Tempo 4×").tap()
  await expect(page.locator(".project-help,.glow,.sheet")).toHaveCount(0)
  expect((await board.boundingBox())!.height).toBeGreaterThan(height)
})
test("Umowa, rekrutacja i wybór projektu w małym biurze", async ({ page }) => {
  await skipGarage(page)
  await shot(page, "office")
  await button(page, "Zobacz zlecenia na tablicy").click()
  const first = page.locator(".offer").first()
  await expect(first).toContainText("R.I.P.")
  await shot(page, "offer")
  await expect(first.getByRole("button")).toBeInViewport({ ratio: 1 })
  await first.getByRole("button").click()
  await assertFits(page)
  await shot(page, "rail")
  await page.locator(".quick-hire").click()
  await expect(page.locator(".pick")).toHaveCount(3)
  await shot(page, "shortlist")
  await button(page, "Pełna lista").click()
  await expect(page.locator(".candidate")).toHaveCount(3)
  await shot(page, "hiring")
  await page.locator(".candidate .button").nth(1).click()
  await expect(page.locator(".person-bar .assign")).toBeVisible()
  await assertFits(page)
  await shot(page, "person")
  await page.locator(".person-bar .assign").click()
  await assertFits(page)
  await shot(page, "assigned")
  await expect(page.locator(".storage-alert")).toHaveCount(0)
})
test("Na 320 px ekspres otwiera kartę, a każdą umowę widać bez przewijania", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  // Trzy zlecenia z tablicy, łącznie wszystkie szablony poza garażem.
  for (let first = 0; first < 19; first += 3) {
    const s = newGame(123)
    s.game.day = 382
    s.game.rep = 100
    const amount = [0, 84_999, -113_923, 940_600, -658_123, 1_003_000, -1_345_000][first / 3]
    book(s.game, "test-saldo", "event", amount)
    s.game.board = [first, (first + 1) % 19, (first + 2) % 19]
    await savedGame(page, s)
    await expect(page.locator(".offer-pin")).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await assertFits(page)
    const sizes = first === 9 || first === 12 ? [381, 385, 390, 320] : [320]
    for (const width of sizes) {
      await page.setViewportSize({ width, height: 568 })
      const gear = await button(page, "Ustawienia").boundingBox()
      expect(gear!.x + gear!.width, String(s.game.cash)).toBeLessThanOrEqual(width - 4)
    }
    if (first === 0) {
      await button(page, "Pokaż całe biuro").tap()
      await atRest(page)
      const coffee = (await projection(page))(12, 1, 1)
      await page.touchscreen.tap(coffee.x, coffee.y)
      await atRest(page)
      await expect(page.locator(".detail")).toContainText("Ekspres do kawy")
      await button(page, "Zamknij").tap()
    }
    await page.locator(".offer-pin").tap()
    for (const id of s.game.board) {
      await expect(page.locator(".offer h3")).toHaveText(contracts[id].name)
      await expect(button(page, "Przyjmij zlecenie")).toBeInViewport({ ratio: 1 })
      const overflow = await page.locator(".quick-board").evaluate((n) => n.scrollHeight - n.clientHeight)
      expect(overflow, contracts[id].name).toBeLessThanOrEqual(1)
      await button(page, "Następne zlecenie").tap()
    }
  }
})

for (const [width, height] of [
  [320, 568],
  [360, 740],
  [414, 896],
  [899, 1024],
  [900, 768],
  [1280, 720],
  [1600, 900],
]) {
  test("Ekran " + width + " × " + height + ", obszar gry i oferta", async ({ page }) => {
    await page.setViewportSize({ width, height })
    await getStarted(page)
    await button(page, "Do garażu").click()
    await assertFits(page)
    await shot(page, "garage-" + width)
    await button(page, "Ustawienia").click()
    await button(page, "Pomiń prolog").click()
    await page.getByRole("dialog").getByRole("button", { name: "Pomiń prolog" }).click()
    await button(page, "Do biura").click()
    await assertFits(page)
    await shot(page, "office-" + width)
    await button(page, "Projekty").click()
    await page.locator(".offer .button").first().click()
    await assertFits(page)
    await page.locator(".quick-hire").click()
    await assertFits(page)
    await shot(page, "team-" + width)
    await page.locator(".pick .button").first().click()
    await assertFits(page)
    await expect(page.locator(".quick-hire")).toContainText("Backend")
    await button(page, "Urządź").click()
    await page.locator(".shop-item button").first().click()
    await assertFits(page)
    await shot(page, "place-" + width)
  })
}
