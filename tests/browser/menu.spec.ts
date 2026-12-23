import { test, expect, type Page } from "@playwright/test"
import { newGame } from "../../src/engine"
import { defaultProfile } from "../../src/engine/profile"
import { version } from "../../src/data/labels"
import { moveIn, openSavedMenu, planning, readSave } from "./fixtures"
import { atRest, button, loadSmallOffice, shot } from "./play"

async function checkTitle(page: Page, saved: boolean) {
  const title = page.getByRole("main", { name: "Menu główne" })
  await expect(title).toBeVisible()
  await expect(title.locator(".title-brand .logo")).toHaveCSS("transform", "none")
  await expect(title.locator(".title-actions :is(a,button)")).toHaveText([
    ...(saved ? ["Kontynuuj"] : []),
    "Nowa gra",
    ...(saved ? ["Edytuj profil"] : []),
    "Edytor biur",
    "Zwiedź biura 3D",
    "FAQ",
    "O grze",
  ])
  await expect(title.locator(".title-save")).toHaveCount(saved ? 1 : 0)
  await expect(title.locator("footer")).toContainText(version)
  await expect(page.locator(".shell")).toHaveCount(0)
}

test("Pierwsze wejście, pomoc i anulowanie kreatora nie tworzą zapisu", async ({ page }) => {
  await page.goto("./")
  await checkTitle(page, false)
  await button(page, "FAQ").click()
  const faq = page.getByRole("dialog", { name: "FAQ" })
  await faq.locator("summary").first().click()
  await expect(faq.locator("details p").first()).toBeVisible()
  await shot(page, "title-faq")
  await page.keyboard.press("Escape")
  await button(page, "O grze").click()
  await expect(page.getByRole("dialog", { name: "O grze" })).toContainText(version)
  await button(page, "Zamknij").click()
  await button(page, "Nowa gra").click()
  await page.getByLabel("Imię", { exact: true }).fill("Ania")
  await button(page, "Anuluj").click()
  await page.reload()
  await checkTitle(page, false)
  expect(await readSave(page, "current")).toBeNull()
})

test.describe("Obsługa menu myszą", () => {
  test.use({ isMobile: false, hasTouch: false })

  test("Podświetlenie nie przesuwa przycisków i odnośników spod kursora", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto("./")
    await expect(button(page, "FAQ")).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const controls = page.locator(".title-actions :is(a, button), .title-footer button, .title-orbit")
    for (const control of await controls.all()) {
      const before = await control.boundingBox()
      await control.hover()
      await control.evaluate(async (el) => {
        await Promise.all(el.getAnimations().map((animation) => animation.finished))
      })
      expect(await control.boundingBox()).toEqual(before)
    }
  })

  for (const name of ["FAQ", "O grze"]) {
    test(`Przewijanie okna „${name}” kółkiem myszy`, async ({ page }) => {
      await page.goto("./")
      await button(page, name).click()
      const dialog = page.getByRole("dialog", { name })
      await dialog.locator("summary").first().click()
      await dialog.hover()
      const remaining = () => dialog.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)
      const distance = await remaining()
      expect(distance).toBeGreaterThan(0)
      await page.mouse.wheel(0, distance)
      await expect.poll(remaining).toBeLessThanOrEqual(1)
      await expect(button(page, "Zamknij")).toBeInViewport({ ratio: 1 })
      await button(page, "Zamknij").click()
      await expect(dialog).toHaveCount(0)
    })
  }
})

test("Menu główne na małym i dużym ekranie, bez zapisu i z biurem", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto("./")
  for (const saved of [false, true]) {
    if (saved) await openSavedMenu(page, planning(), moveIn())
    await checkTitle(page, saved)
    for (const [width, height, preview] of [
      [1440, 900, true],
      [1440, 701, true],
      [1280, 720, true],
      [390, 844, false],
      [390, 600, false],
      [320, 568, false],
      [320, 480, false],
      [480, 320, false],
      [375, 541, false],
      [844, 390, false],
      [768, 1024, false],
      [568, 320, false],
      [640, 360, false],
      [360, 740, false],
      [375, 667, false],
      [430, 932, false],
      [932, 430, false],
      [899, 700, false],
      [900, 600, true],
      [1024, 600, true],
    ] as const) {
      await page.setViewportSize({ width, height })
      await atRest(page)
      const scene = page.locator(".title-scene")
      if (preview) {
        await expect(scene).toHaveAttribute("data-chapter", saved ? "2" : "0")
        await expect(scene.locator("canvas")).toBeVisible()
      } else {
        await expect(scene).toHaveCount(0)
      }
      const size = width + "x" + height
      await shot(page, "title-" + (saved ? "save-" : "new-") + size)
      const metrics = await page.locator(".title-screen").evaluate((el) => {
        const pane = el.querySelector(".title-pane")!
        return {
          fullWidth: pane.clientWidth === el.clientWidth,
          fullHeight: pane.clientHeight + el.querySelector("footer")!.offsetHeight - el.clientHeight,
          h: el.clientHeight - window.innerHeight,
          x: el.scrollWidth - el.clientWidth,
          y: el.scrollHeight - el.clientHeight,
          straight: [null, "::before", "::after"].every(
            (part) => getComputedStyle(pane, part).clipPath === "none",
          ),
        }
      })
      expect.soft(metrics.fullWidth, size).toBe(!preview)
      expect.soft(Math.abs(metrics.fullHeight), size).toBeLessThanOrEqual(1)
      expect.soft(metrics.straight, "Prosta krawędź menu przy " + size).toBe(true)
      expect.soft(metrics.h, size).toBe(0)
      expect.soft(metrics.x, size).toBeLessThanOrEqual(1)
      expect.soft(metrics.y, size).toBeLessThanOrEqual(1)
    }
  }
  expect(errors).toEqual([])
})

test("Telefon nie uruchamia WebGL w menu nawet po obrocie ekranu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype
    canvas.getContext = new Proxy(canvas.getContext, {
      apply(target, el, args) {
        if (args[0].startsWith("webgl")) document.documentElement.dataset.webgl = "1"
        return Reflect.apply(target, el, args)
      },
    })
  })
  await page.goto("./")
  await checkTitle(page, false)
  await atRest(page)
  const root = page.locator("html")
  await expect(root).not.toHaveAttribute("data-webgl")
  const session = planning()
  await openSavedMenu(page, session, moveIn())
  await checkTitle(page, true)
  await page.setViewportSize({ width: 844, height: 390 })
  await atRest(page)
  await expect(root).not.toHaveAttribute("data-webgl")
  await expect(page.locator(".title-scene")).toHaveCount(0)
  expect((await readSave(page, "current"))?.session).toEqual(session)
  await button(page, "Kontynuuj").tap()
  await expect(page.locator(".world canvas")).toBeVisible()
  await expect(root).toHaveAttribute("data-webgl", "1")
})

test("Powrót do menu zatrzymuje czas i zapisuje bieżącą klatkę firmy", async ({ page }) => {
  await loadSmallOffice(page)
  await button(page, "Tempo 4×").click()
  await expect(page.locator(".time-face strong")).not.toHaveText("9:00")
  await button(page, "Menu").click()
  await expect(page.locator(".sheet")).not.toContainText(/Nowa gra|Edytor biur|Wycieczka/)
  await button(page, "Wróć do menu głównego").click()
  await checkTitle(page, true)
  const saved = await readSave(page, "current")
  expect(saved?.session.speed).toBe(0)
  expect(saved?.session.game.tick).toBeGreaterThan(0)
  await expect(page.locator(".title-save")).toContainText("Rozdział 1")
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(page.locator(".title-scene")).toHaveAttribute("data-chapter", "1")
  await shot(page, "title-small-office")
  await button(page, "Kontynuuj").click()
  await expect(button(page, "Pauza")).toHaveAttribute("aria-pressed", "true")
  await button(page, "Menu").click()
  await button(page, "Wróć do menu głównego").click()
  await checkTitle(page, true)
  expect(await readSave(page, "current")).toEqual(saved)
})

test("Edycja i anulowanie nowej kampanii chronią postęp i kopię rozdziału", async ({ page }) => {
  const current = planning(),
    start = moveIn()
  await openSavedMenu(page, current, start)
  await button(page, "Edytuj profil").click()
  await page.getByLabel("Imię", { exact: true }).fill("Tomek")
  await page.getByLabel("Nazwa firmy", { exact: true }).fill("Kod z garażu")
  await button(page, "Zapisz zmiany").click()
  await expect(page.locator(".title-save")).toContainText("Kod z garażu")
  await page.reload()
  await expect(page.locator(".title-save")).toContainText("Tomek")
  await expect(page.locator(".title-save")).toContainText("Rozdział 2")
  await button(page, "Nowa gra").click()
  await expect(page.getByLabel("Imię", { exact: true })).toHaveValue("Tomek")
  await page.getByLabel("Imię", { exact: true }).fill("Adam")
  await button(page, "Załóż firmę").click()
  await page.getByRole("dialog").getByRole("button", { name: "Anuluj" }).click()
  await button(page, "Anuluj").click()
  await checkTitle(page, true)
  const profile = { ...defaultProfile, name: "Tomek", company: "Kod z garażu" }
  expect((await readSave(page, "current"))?.session.game).toEqual({ ...current.game, profile })
  expect((await readSave(page, "chapterStart"))?.session.game).toEqual({ ...start.game, profile })
  await button(page, "Kontynuuj").click()
  await expect(page.locator(".meeting-pin")).toBeVisible()
})

test("Błąd zapisu zatrzymuje powrót, a po ponowieniu można kontynuować", async ({ page }) => {
  await openSavedMenu(page, newGame(1, 0))
  await button(page, "Kontynuuj").click()
  await button(page, "Menu").click()
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === "current") {
        IDBObjectStore.prototype.put = original
        throw new DOMException("Test", "QuotaExceededError")
      }
      return original.call(this, value, key)
    }
  })
  await button(page, "Wróć do menu głównego").click()
  await expect(page.locator(".sheet [role=alert]")).toContainText("Nie udało się zapisać gry")
  await button(page, "Wróć do menu głównego").click()
  await checkTitle(page, true)
})

test("Kamera porusza się bez zmiany zapisu, przy pauzie i ograniczeniu ruchu stoi", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 720 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  const session = newGame(1, 0)
  await openSavedMenu(page, session)
  const frame = () => page.locator(".title-scene canvas").screenshot()
  const first = await frame()
  await expect.poll(async () => first.equals(await frame())).toBe(false)
  await button(page, "Zatrzymaj obrót kamery").click()
  const still = await frame()
  expect(still.equals(await frame())).toBe(true)
  await button(page, "Wznów obrót kamery").click()
  await expect.poll(async () => still.equals(await frame())).toBe(false)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect(button(page, "Zatrzymaj obrót kamery")).toBeHidden()
  const reduced = await frame()
  expect(reduced.equals(await frame())).toBe(true)
  expect((await readSave(page, "current"))?.session).toEqual(session)
})

test("Strzałki wybierają opcję, a po zamknięciu pomocy fokus wraca do menu", async ({ page }) => {
  await page.goto("./")
  await checkTitle(page, false)
  await page.keyboard.press("ArrowDown")
  await expect(button(page, "Nowa gra")).toBeFocused()
  await page.keyboard.press("ArrowUp")
  await expect(button(page, "O grze")).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("dialog", { name: "O grze" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(button(page, "O grze")).toBeFocused()
  await page.keyboard.press("ArrowDown")
  await expect(button(page, "Nowa gra")).toBeFocused()
})

test("Zasady, informacje i finanse pozostają dostępne z menu biura", async ({ page }) => {
  await loadSmallOffice(page)
  await button(page, "Menu").click()
  const panel = page.locator(".sheet")
  await expect(panel).toBeVisible()
  await shot(page, "title-in-game")
  for (const name of ["Zasady gry", "O grze"]) {
    await panel.getByRole("button", { name }).click()
    await expect(panel).toHaveAccessibleName(name)
    await button(page, "Wróć").click()
    await expect(panel).toHaveAccessibleName("Menu")
  }
  await panel.getByRole("button", { name: "Finanse" }).click()
  await expect(panel).toHaveAccessibleName("Finanse")
  await expect(panel).toContainText("Księga operacji")
})

test("Instalacja gry w stopce nie zakłada firmy", async ({ page }) => {
  await page.goto("./")
  await checkTitle(page, false)
  await page.evaluate(() => {
    const offer = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: async () => {
        window.dispatchEvent(new Event("appinstalled"))
      },
      userChoice: Promise.resolve({ outcome: "accepted" }),
    })
    window.dispatchEvent(offer)
  })
  const install = button(page, "Zainstaluj grę")
  await install.click()
  await expect(install).toHaveCount(0)
  expect(await readSave(page, "current")).toBeNull()
})

test("Po utracie widoku 3D można bezpiecznie wrócić do menu i wznowić grę", async ({ page }) => {
  await loadSmallOffice(page)
  await page.locator(".world canvas").evaluate((canvas) => {
    canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }))
  })
  await expect(page.locator(".webgl-error")).toBeVisible()
  await button(page, "Wróć do menu głównego").click()
  await checkTitle(page, true)
  await button(page, "Kontynuuj").click()
  await expect(page.locator(".world canvas")).toBeVisible()
  await expect(button(page, "Pauza")).toHaveAttribute("aria-pressed", "true")
})
