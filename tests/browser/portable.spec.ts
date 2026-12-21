import { test, expect } from "@playwright/test"
import { pathToFileURL } from "node:url"
import { resolve } from "node:path"
import { existsSync } from "node:fs"
import { button } from "./play"

test("Wersja jednoplikowa otwiera się, zapisuje i działa bez serwera", async ({ page, context }) => {
  const file = resolve("portable/Sprint Happens!.html")
  test.skip(!existsSync(file), "Najpierw npm run portable")
  await context.setOffline(true)
  const requests: string[] = []
  page.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.url())
  })
  await page.goto(pathToFileURL(file).href)
  await expect(page.getByRole("dialog", { name: "Na swoim" })).toBeVisible()
  expect(
    await page.locator(".story-art img").evaluate((img) => (img as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(300)
  await button(page, "Do garażu").click()
  await button(page, "Zobacz zlecenie").click()
  await button(page, "Przyjmij zlecenie").click()
  await button(page, "Ustawienia").click()
  await expect(page.getByText("Wszystkie pliki w HTML")).toBeAttached()
  await button(page, "Zapisz teraz").click()
  await expect(page.getByText("Zapisano grę.")).toBeVisible()
  await page.reload()
  await expect(page.getByText("Krok 2/8")).toBeVisible()
  await expect(page.locator(".webgl-error")).toHaveCount(0)
  expect(requests).toEqual([])
})
