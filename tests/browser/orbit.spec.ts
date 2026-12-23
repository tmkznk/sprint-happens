import { test, expect, type Page } from "@playwright/test"
import { Vector3 } from "three"
import { atRest, assertFits, button, getStarted, shot, loadSmallOffice } from "./play"
import { OfficeCamera } from "../../src/scene/camera"
import { newGame } from "../../src/engine"
import { Player } from "../player"
import { moveIn, planning, savedGame } from "./fixtures"

const surface = (page: Page) => page.locator(".world canvas")
async function fit(page: Page) {
  await button(page, "Pokaż całe biuro").tap()
  await atRest(page)
  const area = (await page.locator(".world").boundingBox())!
  const view = new OfficeCamera(1)
  view.size(area.width, area.height)
  view.reset()
  return { area, view }
}
async function drag(page: Page, dx: number, dy: number, right = false) {
  const r = (await page.locator(".world").boundingBox())!
  const x = Math.round(r.x + r.width * 0.5 - dx * 0.5),
    y = Math.round(r.y + r.height * 0.5 - dy * 0.5)
  const button = right ? "right" : "left"
  await page.mouse.move(x, y)
  await page.mouse.down({ button })
  await page.mouse.move(x + dx, y + dy, { steps: 9 })
  await page.mouse.up({ button })
  await atRest(page)
}
async function pin(page: Page) {
  return page
    .locator(".desk-pin")
    .first()
    .evaluate((el) => parseFloat((el as HTMLElement).style.getPropertyValue("--x")))
}
test("Pełny obrót, pochylenie i przywrócenie kamery bez wybierania przedmiotów", async ({ page }) => {
  await loadSmallOffice(page)
  await expect(surface(page)).toHaveAttribute("data-mode", "3d")
  const { area, view } = await fit(page)
  const home = await pin(page)
  await drag(page, -92, 40, true)
  expect(Math.abs((await pin(page)) - home)).toBeGreaterThan(10)
  await expect(page.locator(".sheet,.detail,.person-bar,.floor-choice")).toHaveCount(0)
  await button(page, "Pokaż całe biuro").tap()
  await atRest(page)
  expect(await pin(page)).toBeCloseTo(home, 0)
  const orbit = button(page, "Obracaj biuro")
  await orbit.tap()
  await expect(orbit).toHaveAttribute("aria-pressed", "true")
  await expect(surface(page)).toHaveAttribute("data-orbit", "true")
  const dx = -125,
    dy = 36
  await drag(page, dx, dy)
  view.orbit(
    (-dx * Math.PI) / Math.max(230, area.width * 0.58),
    (dy * Math.PI) / Math.max(440, area.height * 1.42),
  )
  const pos = view.project(new Vector3(1.5, 2.035, 7))
  expect(Math.abs((await pin(page)) - pos.x)).toBeLessThan(2)
  await shot(page, "obrot")
  await surface(page).focus()
  await page.keyboard.press("Home")
  await atRest(page)
  expect(await pin(page)).toBeCloseTo(home, 0)
  for (let i = 0; i < 24; i++) await page.keyboard.press("ArrowLeft")
  await atRest(page)
  expect(await pin(page)).toBeCloseTo(home, 0)
  await button(page, "Pokaż całe biuro").tap()
  await expect(orbit).toHaveAttribute("aria-pressed", "false")
  await expect(page.locator(".wallet")).toHaveText(/15\s000/)
})
test("Po obróceniu dotyk trafia w mebel i w pracownika, a zamknięcie przywraca kadr", async ({ page }) => {
  const player = new Player(newGame(38))
  player.act({ type: "accept", id: 4 })
  player.add("fe")
  player.add("be")
  player.assign()
  player.play(302)
  await savedGame(page, player.s)
  const { view, area } = await fit(page)
  await surface(page).focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft")
  await page.keyboard.press("ArrowUp")
  await atRest(page)
  view.orbit((75 * Math.PI) / 180, (7.5 * Math.PI) / 180)
  const tap = async (pos: Vector3) => {
    const p = view.project(pos)
    await page.touchscreen.tap(p.x + area.x, p.y + area.y)
  }
  await tap(new Vector3(12, 1.22, 1))
  await expect(page.locator(".detail")).toContainText("Ekspres do kawy")
  await button(page, "Zamknij").tap()
  await atRest(page)
  await tap(new Vector3(2.435, 1.48, 7))
  await expect(page.locator(".person-summary")).toContainText("Pisze kod")
  await expect(page.locator(".person-tag.here")).toBeInViewport()
  await assertFits(page)
})

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1420, 875],
]) {
  test("Tylko biuro, podgląd i gest powrotu " + width + " × " + height, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await getStarted(page)
    await button(page, "Do garażu").tap()
    const canvas = surface(page)
    const start = (await page.locator(".world").boundingBox())!
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width, height })
    await button(page, "Tylko biuro").tap()
    await expect(page.locator(".top,.dock,.floating").first()).toBeHidden()
    await expect(button(page, "Wróć do gry")).toBeVisible()
    await expect(button(page, "Pauza")).toBeVisible()
    await expect(canvas).toHaveAttribute("data-orbit", "true")
    const room = (await canvas.boundingBox())!
    expect(room.width).toBeCloseTo(width, 0)
    expect(room.height).toBeCloseTo(height, 0)
    expect((await page.locator(".world").boundingBox())!.height).toBeGreaterThan(start.height)
    const aperture = button(page, "Głębia ostrości")
    const back = (await button(page, "Wróć do gry").boundingBox())!
    const area = (await aperture.boundingBox())!
    expect(area.x).toBeGreaterThanOrEqual(back.x + back.width)
    await expect(canvas).toHaveAttribute("data-photo", "true")
    await aperture.tap()
    await expect(aperture).toHaveAttribute("aria-pressed", "false")
    await expect(canvas).not.toHaveAttribute("data-photo", "true")
    await aperture.tap()
    await expect(canvas).toHaveAttribute("data-photo", "true")
    await button(page, "Widok z góry").tap()
    await expect(aperture).toBeDisabled()
    await expect(canvas).not.toHaveAttribute("data-photo", "true")
    await expect(canvas).toHaveAttribute("data-overhead", "true")
    await expect(button(page, "Widok z góry")).toHaveAttribute("aria-pressed", "true")
    await shot(page, "z-gory-" + width)
    await button(page, "Widok z góry").tap()
    await expect(canvas).not.toHaveAttribute("data-overhead", "true")
    await expect(aperture).toBeEnabled()
    await expect(canvas).toHaveAttribute("data-photo", "true")
    await drag(page, -108, 2)
    await expect(page.locator(".sheet,.detail,.person-bar")).toHaveCount(0)
    await shot(page, "tylko-" + width)
    await button(page, "Ukryj sterowanie").tap()
    await expect(button(page, "Pauza")).toBeHidden()
    await expect(page.locator(".world button:visible")).toHaveCount(0)
    await shot(page, "widok-" + width)
    await page.touchscreen.tap(width / 2, height / 2)
    await expect(button(page, "Wróć do gry")).toBeVisible()
    if (width > 900) await page.keyboard.press("Escape")
    else await button(page, "Wróć do gry").tap()
    await expect(button(page, "Tylko biuro")).toBeVisible()
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width, height })
    await expect(page.locator(".top")).toBeVisible()
    await expect(page.locator(".dock")).toBeVisible()
    await expect(canvas).not.toHaveAttribute("data-photo", "true")
    await expect(aperture).toHaveCount(0)
    await expect(button(page, "Pauza")).toHaveAttribute("aria-pressed", "true")
    await expect(page.locator(".sheet,.detail,.person-bar")).toHaveCount(0)
    await assertFits(page)
  })
}
test("Podgląd stołu, obrót nad salą i powrót do trwającego spotkania", async ({ page }) => {
  await savedGame(page, planning(), moveIn())
  await page.locator(".meeting-pin").tap()
  await button(page, "Tylko biuro").tap()
  await drag(page, 97, 11)
  await shot(page, "narada")
  await button(page, "Wróć do gry").tap()
  await expect(page.locator(".meeting-pin")).toBeInViewport()
  await assertFits(page)
})

test("Plan z góry podczas ustawiania obraca mebel niezależnie od kamery", async ({ page }) => {
  await loadSmallOffice(page)
  const { view, area } = await fit(page)
  const point = view.project(new Vector3(8, 0, 10))
  await page.touchscreen.tap(area.x + point.x, area.y + point.y)
  await button(page, "Ustaw tutaj · Stanowisko pracy").tap()
  await expect(button(page, "Obracaj biuro")).toHaveCount(0)
  await expect(button(page, "Tylko biuro")).toHaveCount(0)
  const top = button(page, "Widok z góry")
  await top.tap()
  await expect(surface(page)).toHaveAttribute("data-overhead", "true")
  await shot(page, "ustawianie-z-gory")
  for (let i = 0; i < 4; i++) await button(page, "Obróć").tap()
  await expect(surface(page)).toHaveAttribute("data-overhead", "true")
  await expect(page.locator(".placing .green")).toBeEnabled()
  await top.tap()
  await expect(surface(page)).not.toHaveAttribute("data-overhead", "true")
  await expect(page.locator(".placing .green")).toBeEnabled()
  await page.locator(".placing .green").tap()
  await expect(page.locator(".wallet")).toHaveText(/13\s000/)
  await expect(button(page, "Obracaj biuro")).toBeVisible()
  await expect(button(page, "Tylko biuro")).toBeVisible()
  await assertFits(page)
})
