import { test, expect } from "@playwright/test"
import { pathToFileURL } from "node:url"
import { resolve } from "node:path"
import { existsSync } from "node:fs"
import { button } from "./play"

test("Wycieczka z pliku źródłowego otwiera biura 3D i czcionki gry offline", async ({ page, context }) => {
  const tour = pathToFileURL(resolve("portable/Biura-3D.html"))
  test.skip(!existsSync(tour), "Najpierw npm run portable")
  await context.setOffline(true)
  const entry = pathToFileURL(resolve("tools/podglad/viewer.html"))
  await page.goto(entry.href)
  await expect(page).toHaveURL(tour.href)
  await expect(page.locator("#status")).toBeHidden()
  await expect(page.locator("#host canvas")).toBeVisible()
  await expect(button(page, "Garaż")).toHaveAttribute("aria-pressed", "true")
  for (const [selector, family] of [
    [".brand strong", "baloo-2"],
    ["[data-room='0']", "nunito"],
  ]) {
    const loaded = await page.locator(selector).evaluate(async (node) => {
      const style = getComputedStyle(node)
      const fonts = await document.fonts.load(
        `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
        "Garaż",
      )
      return fonts.map((font) => font.family)
    })
    // „Garaż” korzysta zarówno z podstawowego, jak i rozszerzonego alfabetu łacińskiego.
    expect(loaded).toEqual([family, family])
  }
  await button(page, "Małe biuro").click()
  await expect(button(page, "Przerwa")).toBeVisible()
  await page.goto(entry.href + "#3")
  await expect(page).toHaveURL(tour.href + "#3")
  await expect(button(page, "Duże biuro")).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("#status")).toBeHidden()
  await button(page, "Toaleta").click()
  await expect(button(page, "Toaleta")).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("link", { name: "Zagraj" })).toHaveAttribute("href", "Sprint%20Happens!.html")
  await page.goto(entry.href + "#biurko")
  await expect(page).toHaveURL(tour.href + "#biurko")
  await expect(button(page, "Widok z góry")).toHaveAttribute("aria-pressed", "true")
})

test("Wersja jednoplikowa otwiera się, zapisuje i działa bez serwera", async ({ page, context }) => {
  const file = resolve("portable/Sprint Happens!.html")
  test.skip(!existsSync(file), "Najpierw npm run portable")
  await context.setOffline(true)
  const requests: string[] = []
  page.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.url())
  })
  await page.goto(pathToFileURL(file).href)
  await expect(page.getByRole("link", { name: "Zwiedź biura 3D" })).toHaveAttribute("href", "./Biura-3D.html")
  await button(page, "Nowa gra").click()
  await button(page, "Załóż firmę").click()
  expect(
    await page.locator(".story-art img").evaluate((img) => (img as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(300)
  await button(page, "Do garażu").click()
  await button(page, "Zobacz zlecenie").click()
  await button(page, "Przyjmij zlecenie").click()
  await button(page, "Menu").click()
  await expect(page.getByText("Wszystkie pliki w HTML")).toBeAttached()
  await button(page, "Zapisz teraz").click()
  await expect(page.getByText("Zapisano grę.")).toBeVisible()
  await page.reload()
  await button(page, "Kontynuuj").click()
  await expect(page.getByText("Krok 2/8")).toBeVisible()
  await expect(page.locator(".webgl-error")).toHaveCount(0)
  expect(requests).toEqual([])
})
