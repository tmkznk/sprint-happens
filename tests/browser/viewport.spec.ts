import { test, expect } from "@playwright/test"
import { newGame } from "../../src/engine"
import { Player } from "../player"
import { savedGame } from "./fixtures"
import { atRest, assertFits, button, projection, shot, loadSmallOffice } from "./play"

test("Ekspres poza dawną krawędzią kadru można wskazać dotykiem", async ({ page }) => {
  const size = { width: 1440, height: 960 }
  await page.setViewportSize(size)
  await loadSmallOffice(page)
  const canvas = page.locator(".world canvas")
  const full = { x: 0, y: 0, ...size }
  expect(await canvas.boundingBox()).toEqual(full)
  await button(page, "Pokaż całe biuro").tap()
  await atRest(page)
  const bounds = (await page.locator(".world").boundingBox())!
  const project = await projection(page)
  const machine = project(12, 1, 1)
  const x = Math.round(bounds.x + bounds.width + 5)
  const dx = x - machine.x
  expect(dx).toBeGreaterThan(0)
  const center = project(7, 0, 9)
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + dx, center.y, { steps: 8 })
  await page.mouse.up()
  await atRest(page)
  expect(
    await canvas.evaluate((el, p) => document.elementFromPoint(p.x, p.y) === el, { x, y: machine.y }),
  ).toBe(true)
  await page.touchscreen.tap(x, machine.y)
  await expect(page.locator(".detail")).toContainText("Ekspres do kawy")
  expect(await canvas.boundingBox()).toEqual(full)
  await button(page, "Zamknij").tap()
  await button(page, "Menu").tap()
  await expect(page.locator(".sheet")).toBeVisible()
  expect(await canvas.boundingBox()).toEqual(full)
  await assertFits(page)
})

test("Zbliżenie w zwykłej grze sięga krawędzi bez banera nad biurem", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await loadSmallOffice(page)
  const canvas = page.locator("canvas")
  const clouds = page.locator(".clouds")
  await expect(clouds).toHaveCSS("background-repeat", "no-repeat")
  await button(page, "Przybliż").tap()
  await button(page, "Przybliż").tap()
  await expect(page.locator(".world-title,.life,[data-under-title]")).toHaveCount(0)
  await expect(page.locator(".top")).toBeVisible()
  await expect(page.locator(".day")).toBeVisible()
  await expect(page.getByText("Sprint trwa", { exact: true })).toHaveCount(0)
  await shot(page, "pelne-okno")
  await button(page, "Obracaj biuro").tap()
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await atRest(page)
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width, height })
    await expect(button(page, "Pokaż całe biuro")).toBeInViewport()
    await assertFits(page)
  }
  await button(page, "Pokaż całe biuro").tap()
  await expect(button(page, "Obracaj biuro")).toHaveAttribute("aria-pressed", "false")
})

test("W poziomie oferta i pasek projektu zajmują miejsce obok sceny", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await loadSmallOffice(page)
  const verify = async (width: number, height: number) => {
    await page.setViewportSize({ width, height })
    await atRest(page)
    const area = (await page.locator(".world").boundingBox())!
    const card = (await page.locator(".floating > .float-card").boundingBox())!
    expect(card.x).toBeGreaterThanOrEqual(area.x + area.width)
    expect(area.height).toBeGreaterThan(height * 0.6)
    expect(card.y + card.height).toBeLessThanOrEqual((await page.locator(".dock").boundingBox())!.y)
    expect(await page.locator("canvas").boundingBox()).toEqual({ x: 0, y: 0, width, height })
    await assertFits(page)
  }
  await verify(844, 390)
  await page.locator(".offer-pin").tap()
  await verify(844, 390)
  const accept = button(page, "Przyjmij zlecenie")
  await expect(accept).toBeInViewport({ ratio: 1 })
  await shot(page, "biuro-w-poziomie")
  await verify(667, 375)
  await expect(accept).toBeInViewport({ ratio: 1 })
  await verify(568, 320)
  await accept.tap()
  await expect(page.locator(".rail")).toBeVisible()
  await verify(568, 320)
  await verify(844, 390)
  await button(page, "Obracaj biuro").tap()
  await expect(page.locator("canvas")).toHaveAttribute("data-orbit", "true")
})

test("Karta projektu i zegar są obok siebie, a tempo nie zasłania godzin pracy", async ({ page }) => {
  const player = new Player(newGame(38))
  player.act({ type: "accept", id: 4 })
  await savedGame(page, player.s)
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator(".floating > .rail")).toBeVisible()
  for (const width of [960, 1024, 1199, 1200, 1280, 1366, 1400, 1512, 1920]) {
    await page.setViewportSize({ width, height: 720 })
    await atRest(page)
    const project = (await page.locator(".rail").boundingBox())!
    const day = (await page.locator(".day").boundingBox())!
    expect(project.x + project.width).toBeLessThan(day.x)
    expect(project.y + project.height).toBeCloseTo(day.y + day.height, 0)
    const speeds = (await page.locator(".speeds").boundingBox())!
    for (const label of [".timeline > .split:first-child span:last-child", ".clock-ends span:last-child"]) {
      const field = (await page.locator(label).boundingBox())!
      expect(field.x + field.width, String(width)).toBeLessThanOrEqual(speeds.x - 4)
    }
    await assertFits(page)
  }
})
