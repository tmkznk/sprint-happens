import { test, expect } from "@playwright/test"
import { assertFits, button, getStarted, skipGarage } from "./play"

test("Wczytuje przerwany dzień bez internetu, z fontami, ilustracją i czynnym biurem", async ({
  page,
  context,
}) => {
  await skipGarage(page)
  await button(page, "Ustawienia").click()
  await expect(page.getByText("Gra gotowa offline")).toBeVisible()
  await button(page, "Zamknij panel").click()
  await button(page, "Projekty").click()
  await page.locator(".offer .button").first().click()
  await button(page, "Tempo 4×").click()
  await expect(page.locator(".time-face strong")).not.toHaveText("9:00")
  await button(page, "Pauza").click()
  const at = await page.locator(".time-face strong").innerText()
  await button(page, "Ustawienia").click()
  await button(page, "Zapisz teraz").click()
  await expect(page.getByText("Zapisano grę.")).toBeVisible()
  await context.setOffline(true)
  await page.reload()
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
  await skipGarage(page)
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
test("Uszkodzony zapis wymaga decyzji gracza, odzyskana kopia działa", async ({ page }) => {
  await getStarted(page)
  await button(page, "Do garażu").click()
  await button(page, "Zobacz zlecenie").click()
  await button(page, "Przyjmij zlecenie").click()
  await button(page, "Otwórz zespół").click()
  await page.locator(".person-bar .assign").click()
  await button(page, "Ustawienia").click()
  await button(page, "Zapisz teraz").click()
  await expect(page.getByText("Zapisano grę.")).toBeVisible()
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
  await button(page, "Wczytaj kopię · dzień 1").click()
  await expect(page.getByText("Krok 2/8")).toBeVisible()
  await expect(page.locator(".storage-alert")).toHaveCount(0)
})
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
  await button(page, "Załóż firmę").click()
  await button(page, "Do garażu").click()
  await expect(page.getByRole("alert")).toContainText("Gra bez zapisu")
})
