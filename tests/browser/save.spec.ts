import { test, expect, type Page } from "@playwright/test"
import { newGame, relocate } from "../../src/engine"
import { Player } from "../player"
import { moveIn, savedGame } from "./fixtures"
import { assertFits, button, getStarted, loadSmallOffice } from "./play"

test("Wczytuje przerwany dzień bez internetu, z fontami, ilustracją i czynnym biurem", async ({
  page,
  context,
}) => {
  await loadSmallOffice(page)
  await button(page, "Menu").click()
  await expect(page.getByText("Gra gotowa offline")).toBeVisible()
  await button(page, "Zamknij panel").click()
  await button(page, "Projekty").click()
  await page.locator(".offer .button").first().click()
  await button(page, "Tempo 4×").click()
  await expect(page.locator(".time-face strong")).not.toHaveText("9:00")
  await button(page, "Pauza").click()
  const at = await page.locator(".time-face strong").innerText()
  await button(page, "Menu").click()
  await button(page, "Zapisz teraz").click()
  await expect(page.getByText("Zapisano grę.")).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await button(page, "Kontynuuj").click()
  await expect(page.locator(".rail")).toContainText("R.I.P.")
  await expect(page.locator(".time-face strong")).toHaveText(at)
  await expect(button(page, "Pauza")).toHaveAttribute("aria-pressed", "true")
  await button(page, "Cel misji").click()
  await expect
    .poll(() =>
      page.locator(".mission-art img").evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(300)
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready
      return (
        document.fonts.check('16px "Baloo 2 Variable"', "Łódź") &&
        document.fonts.check('16px "Nunito Variable"', "żółć")
      )
    }),
  ).toBe(true)
  await expect(page.locator(".webgl-error")).toHaveCount(0)
  await assertFits(page)
})

test("Tylko aktywna karta zapisuje, przy przejęciu obie pauzują", async ({ context, page }) => {
  await loadSmallOffice(page)
  await button(page, "Tempo 4×").click()
  const other = await context.newPage()
  await other.goto("./")
  await expect(other.getByText("Gra jest otwarta w innej karcie")).toBeVisible()
  await expect(button(page, "Pauza")).toHaveAttribute("aria-pressed", "true")
  await button(other, "Graj tutaj").click()
  await expect(page.getByText("Gra jest otwarta w innej karcie")).toBeVisible()
  await expect(button(other, "Pauza")).toHaveAttribute("aria-pressed", "true")
  await button(other, "Projekty").click()
  await other.locator(".offer .button").first().click()
  await button(page, "Graj tutaj").click()
  await expect(page.locator(".rail")).toContainText("R.I.P.")
  await expect(other.getByText("Gra jest otwarta w innej karcie")).toBeVisible()
})
async function damageCurrent(page: Page) {
  // Uszkodzenie tylko w izolowanym kontekście tego testu, po zwolnieniu właściciela.
  await page.goto("./icon.svg")
  await page.evaluate(async () => {
    await new Promise<void>((ok, fail) => {
      const req = indexedDB.open("januszsoft-office-3d")
      req.onsuccess = () => {
        const tx = req.result.transaction("campaign", "readwrite")
        tx.objectStore("campaign").put({ version: 1, payload: "?" }, "current")
        tx.oncomplete = () => {
          req.result.close()
          ok()
        }
        tx.onabort = () => fail(tx.error)
      }
      req.onerror = () => fail(req.error)
    })
  })
  await page.goto("./")
  await expect(page.getByText("Nie można wczytać zapisu")).toBeVisible()
  await expect(page.locator(".world")).toHaveCount(0)
}
test("Uszkodzony zapis wymaga decyzji gracza, odzyskana kopia działa", async ({ page }) => {
  await getStarted(page)
  await button(page, "Do garażu").click()
  await button(page, "Zobacz zlecenie").click()
  await button(page, "Przyjmij zlecenie").click()
  await button(page, "Otwórz zespół").click()
  await page.locator(".person-bar .assign").click()
  await button(page, "Menu").click()
  await button(page, "Zapisz teraz").click()
  await expect(page.getByText("Zapisano grę.")).toBeVisible()
  await damageCurrent(page)
  await expect(page.getByRole("button", { name: /Wróć do początku rozdziału/ })).toHaveCount(0)
  await button(page, "Wczytaj kopię · dzień 1").click()
  await expect(page.getByText("Krok 2/8")).toBeVisible()
  await expect(page.locator(".storage-alert")).toHaveCount(0)
})
test("Punkt z poprzedniej kampanii nie pozwala przeskoczyć z garażu do dużego biura", async ({ page }) => {
  await savedGame(page, newGame(123, 0), moveIn())
  await expect(page.getByText("Krok 1/8")).toBeVisible()
  await button(page, "Menu").click()
  await button(page, "Zapisz teraz").click()
  await expect(page.getByText("Zapisano grę.")).toBeVisible()
  await damageCurrent(page)
  await expect(page.getByRole("button", { name: /Wróć do początku rozdziału/ })).toHaveCount(0)
})
for (const chapter of [1, 2]) {
  test("Po uszkodzeniu zapisu można wrócić do początku rozdziału " + chapter, async ({ page }) => {
    const b = new Player(newGame(123, 0))
    b.finishPrologue()
    const start = chapter === 1 ? relocate(b.s)! : moveIn()
    b.s = start
    b.unpack()
    await savedGame(page, b.s, start)
    await expect(page.locator(".world")).toBeVisible()
    await damageCurrent(page)
    await button(page, "Wróć do początku rozdziału " + chapter).click()
    await expect(page.locator(".unpack")).toContainText("Do ustawienia · " + start.game.storage.length)
    await page.reload()
    await button(page, "Kontynuuj").click()
    await expect(page.locator(".day-number")).toHaveText("Dzień " + start.game.day)
    await expect(page.locator(".time-face strong")).toHaveText("9:00")
  })
}
test("W razie braku dostępu do IndexedDB można świadomie wybrać grę w pamięci", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      get: () => {
        throw new Error("Wyłączona pamięć")
      },
    }),
  )
  await page.goto("./")
  await expect(page.getByText("Nie udało się otworzyć zapisu")).toBeVisible()
  await button(page, "Graj bez zapisu").click()
  await button(page, "Nowa gra").click()
  await button(page, "Załóż firmę").click()
  await button(page, "Do garażu").click()
  await expect(page.getByRole("alert")).toContainText("Gra bez zapisu")
})
