import { expect, test, type Page } from "@playwright/test"
import { assertFits, atRest, button, getStarted, shot } from "./play"

async function anchored(page: Page, target: string) {
  const button = page.locator("button[data-guide=" + target + "]").first()
  await expect(button.locator(":scope > .glow")).toHaveCount(1)
  await expect(page.locator(".glow")).toHaveCount(1)
  const error = await button.evaluate((element) => {
    const b = element.getBoundingClientRect()
    const g = element.querySelector(".glow")!.getBoundingClientRect()
    return Math.max(
      Math.abs(b.left - g.left - 3),
      Math.abs(b.top - g.top - 3),
      Math.abs(g.right - b.right - 3),
      Math.abs(g.bottom - b.bottom - 3),
    )
  })
  expect(error).toBeLessThan(1)
}

// Porównaj piksele wewnątrz tego samego akapitu. Sam kolor czcionki
// w CSS nie wystarcza, bo poprzednio cały tekst zasłaniała inna warstwa.
async function readable(page: Page, selector: string, label: string) {
  const paragraph = page.locator(selector + " .more[open] > p").first()
  await paragraph.scrollIntoViewIfNeeded()
  const shade = () => page.locator(".world").evaluate((el) => Number(getComputedStyle(el, "::after").opacity))
  await expect(page.locator(".glow.dim")).toHaveCount(1)
  await expect.poll(shade).toBeGreaterThan(0.25)
  await shot(page, label)
  const box = (await paragraph.boundingBox())!
  const clip = {
    x: Math.ceil(box.x + 2),
    y: Math.floor(box.y + box.height * 0.5 - 9),
    width: Math.floor(box.width - 4),
    height: 18,
  }
  expect(
    await paragraph.evaluate((p) => {
      const { x, y, width, height } = p.getBoundingClientRect()
      return p.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    }),
  ).toBe(true)
  const before = await page.screenshot({ clip, scale: "css" })
  await page.keyboard.press("Shift")
  await expect.poll(shade).toBe(0)
  const after = await page.screenshot({ clip, scale: "css" })
  expect(before.equals(after), "Opis zmienił się przy przyciemnieniu biura").toBe(true)
}

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1280, 800],
]) {
  test(
    "Ramka podąża za przyciskiem, a opisy pozostają jasne · " + width + " × " + height,
    async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ reducedMotion: "reduce" })
      await getStarted(page)
      await button(page, "Do garażu").tap()
      await expect(page.locator(".world-title,.life")).toHaveCount(0)
      await page.evaluate(() => document.fonts.ready)
      for (const board of ["panel", "skrót"]) {
        await button(page, board === "panel" ? "Projekty" : "Zobacz zlecenie").tap()
        const accept = button(page, "Przyjmij zlecenie")
        const expand = page.locator(".offer summary").first()
        await expect(accept).toBeVisible()
        await atRest(page)
        await anchored(page, "accept")
        await expand.tap()
        await atRest(page)
        await anchored(page, "accept")
        if (width >= 390) await expect(accept).toBeInViewport({ ratio: 1 })
        await readable(page, ".offer", (board === "panel" ? "opis-panel-" : "opis-skrot-") + width)
        await accept.scrollIntoViewIfNeeded()
        await anchored(page, "accept")
        await expect(accept).toBeInViewport({ ratio: 1 })
        await assertFits(page)
        await expand.tap()
        await expect(page.locator(".offer .more")).not.toHaveAttribute("open")
        await atRest(page)
        await anchored(page, "accept")
        if (board === "panel") await button(page, "Biuro").tap()
      }
      await button(page, "Przyjmij zlecenie").tap()
      await button(page, "Otwórz zespół").tap()
      await page.locator(".person-bar .person-summary").tap()
      await page.locator(".person-bar .more summary").first().tap()
      await readable(page, ".person-bar", "opis-osoby-" + width)
      await anchored(page, "assign")
      await page.locator(".person-bar .assign").tap()
      await expect(page.locator(".rail")).toContainText("Mirek w internecie")
    },
  )
}
