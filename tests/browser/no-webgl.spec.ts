import { test, expect } from "@playwright/test"
import { assertFits, button } from "./play"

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

test("Bez WebGL 2 gra wyjaśnia wymagania i pozwala ponowić próbę", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto("./")
  await expect(page.locator(".title-photo")).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator(".title-scene")).toHaveCount(0)
  await button(page, "Nowa gra").click()
  const error = page.locator(".webgl-error")
  await expect(error).toBeVisible()
  await expect(error).toContainText("WebGL 2")
  await expect(page.locator("canvas")).toHaveCount(0)
  await button(page, "Spróbuj ponownie").tap()
  await expect(error).toBeVisible()
  await expect(page.locator("canvas")).toHaveCount(0)
  await assertFits(page)
})

test("Wycieczka bez WebGL 2 podaje poprawny adres gry", async ({ page }) => {
  await page.goto("./biura/#toaleta")
  const error = page.locator("#status")
  await expect(error).toBeVisible()
  await expect(error).toContainText("WebGL 2")
  await expect(error.getByRole("link", { name: "Otwórz grę" })).toHaveAttribute(
    "href",
    new URL("../", page.url()).href,
  )
})
