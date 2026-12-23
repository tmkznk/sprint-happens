import { expect, test, type Page } from "@playwright/test"
import { Player } from "../player"
import { bankrupt, firstWin, moveIn, savedGame } from "./fixtures"
import { button, getStarted } from "./play"

const origin = "https://sprint-happens.fun"
const script = "https://gc.zgo.at/count.js"
const endpoint = "https://sprint-happens.goatcounter.com/count"
type Count = { path: string; event: boolean; title: string; no_session: boolean }

test("Lokalny podgląd gry i wycieczki nie pobiera licznika", async ({ page }) => {
  for (const url of ["./", "./biura/"]) {
    await page.goto(url)
    await expect(page.locator("script[data-goatcounter]")).toHaveCount(0)
  }
})

test.describe("GoatCounter", () => {
  test.use({ baseURL: origin, serviceWorkers: "block" })

  // Symuluj publiczną domenę z lokalnego pakietu. Żadne żądanie nie wychodzi do sieci.
  test.beforeEach(async ({ page }) => {
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) return route.abort()
      const path = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname
      return route.fulfill({ path: "dist" + path })
    })
  })

  async function capture(page: Page, delay?: Promise<void>) {
    const events: Count[] = []
    await page.exposeFunction("recordEvent", (event: Count) => events.push(event))
    await page.route(script, async (route) => {
      await delay
      await route.fulfill({
        contentType: "application/javascript",
        body: "window.goatcounter={count:recordEvent}",
      })
    })
    return events
  }

  test("Gra i wycieczka ładują jeden asynchroniczny licznik", async ({ page }) => {
    await capture(page)
    for (const url of ["./", "./biura/"]) {
      await page.goto(url)
      const tag = page.locator("script[data-goatcounter]")
      await expect(tag).toHaveCount(1)
      await expect(tag).toHaveAttribute("src", script)
      await expect(tag).toHaveAttribute("data-goatcounter", endpoint)
      await expect(tag).toHaveJSProperty("async", true)
    }
  })

  test("Potwierdzenie profilu i przyjęcie zlecenia nie wysyłają danych gracza", async ({ page }) => {
    const events = await capture(page)
    await page.goto("./")
    await button(page, "Nowa gra").click()
    await button(page, "Anuluj").click()
    await button(page, "Nowa gra").click()
    await page.getByLabel("Imię", { exact: true }).fill("Ania")
    await page.getByLabel("Nazwa firmy", { exact: true }).fill("Kod z garażu")
    await button(page, "Załóż firmę").click()
    await button(page, "Do garażu").click()
    await button(page, "Zobacz zlecenie").click()
    await button(page, "Przyjmij zlecenie").click()
    await expect
      .poll(() => events)
      .toEqual([
        { path: "campaign-started", title: "Rozpoczęto kampanię", event: true, no_session: false },
        {
          path: "prologue-first-accepted",
          title: "Przyjęto pierwsze zlecenie",
          event: true,
          no_session: false,
        },
      ])
  })

  test("Wznowienie wygranej misji i przeprowadzka nie powtarzają zwycięstwa", async ({ page }) => {
    const events = await capture(page)
    await savedGame(page, firstWin())
    await button(page, "Dalej: rozdział 2").click()
    await expect.poll(() => events.map((e) => e.path)).toEqual(["campaign-resumed", "chapter-2-started"])
  })

  test("Ponowienie rozdziału nie nalicza ponownie bankructwa z zapisu", async ({ page }) => {
    const events = await capture(page)
    await savedGame(page, bankrupt(new Player(moveIn())), moveIn())
    await button(page, "Ponów rozdział 2").click()
    await expect.poll(() => events.map((e) => e.path)).toEqual(["campaign-resumed", "chapter-2-retried"])
    expect(events[1].no_session).toBe(true)
  })

  test("Opóźniony licznik widzi otwarcie edytora, pomija zatrudnienie w próbie", async ({ page }) => {
    let release!: () => void
    const delay = new Promise<void>((resolve) => (release = resolve))
    const events = await capture(page, delay)
    await page.goto("./#edytor", { waitUntil: "domcontentloaded" })
    await button(page, "Szablony").click()
    release()
    await expect.poll(() => events.map((e) => e.path)).toEqual(["editor-opened"])
    await page.getByRole("button", { name: /Małe biuro/ }).click()
    await button(page, "Utwórz biuro").click()
    await button(page, "Testuj").click()
    await button(page, "Zespół").click()
    await button(page, "Rekrutacja").click()
    await button(page, "Zatrudnij").first().click()
    await button(page, "Wróć do edytora").click()
    await expect(button(page, "Testuj")).toBeVisible()
    expect(events.map((e) => e.path)).toEqual(["editor-opened"])
  })

  test("Blokada skryptu nie przeszkadza w założeniu firmy", async ({ page }) => {
    await getStarted(page)
    await button(page, "Do garażu").click()
    await expect(page.getByText("Krok 1/8")).toBeVisible()
  })
})
