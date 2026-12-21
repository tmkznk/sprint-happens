import { test, expect, type Page } from "@playwright/test"
import { newGame } from "../../src/engine/index"
import { moveIn, planning, savedGame } from "./fixtures"
import { atRest, button, getStarted, projection, shot } from "./play"
// WebKit w trybie mobilnym nie obsługuje przełącznika Chromium.
if (process.env.PW_BROWSER === "webkit") {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const previous = HTMLCanvasElement.prototype.getContext
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        value: function (kind: string, ...args: unknown[]) {
          if (kind.startsWith("webgl")) return null
          return Reflect.apply(previous, this, [kind, ...args])
        },
      })
    })
  })
} else test.use({ launchOptions: { args: ["--disable-webgl"] } })
async function glass(page: Page, chapter: 0 | 1 | 2, x: number) {
  await button(page, "Pokaż całe biuro").tap()
  await atRest(page)
  const point = (await projection(page, chapter))(x, 1.8, 0.625)
  const opacity = await page.locator("canvas").evaluate((el: HTMLCanvasElement, point) => {
    const rect = el.getBoundingClientRect()
    const ctx = el.getContext("2d")!
    return ctx.getImageData(
      Math.round(((point.x - rect.x) * el.width) / rect.width),
      Math.round(((point.y - rect.y) * el.height) / rect.height),
      1,
      1,
    ).data[3]
  }, point)
  expect(opacity).toBeGreaterThan(0)
  expect(opacity).toBeLessThan(35)
}

test("Otwiera garaż i przyjmuje zlecenie w trybie 2D", async ({ page }) => {
  await getStarted(page)
  await button(page, "Do garażu").tap()
  await expect(page.locator("canvas")).toHaveAttribute("data-mode", "2d")
  await expect(button(page, "Obracaj biuro")).toHaveCount(0)
  await expect(button(page, "Tylko biuro")).toHaveCount(0)
  await shot(page, "plan-garage")
  await glass(page, 0, 4.64)
  await page.locator(".offer-pin").tap()
  await button(page, "Przyjmij zlecenie").tap()
  await expect(page.getByText("Krok 2/8")).toBeVisible()
})
test("W małym biurze 2D przez szyby widać tło sceny", async ({ page }) => {
  await savedGame(page, newGame(123))
  await expect(page.locator("canvas")).toHaveAttribute("data-mode", "2d")
  await glass(page, 1, 10.4)
})

test("Spotkanie w siedzibie zachowuje dostęp do stołu i podglądu", async ({ page }) => {
  await savedGame(page, planning(), moveIn())
  await expect(page.locator("canvas")).toHaveAttribute("data-mode", "2d")
  await shot(page, "plan-big")
  await glass(page, 2, 17.4)
  await page.locator(".meeting-pin").tap()
  await shot(page, "plan-meeting")
  await expect(page.locator(".meeting-pin")).toBeInViewport()
})
