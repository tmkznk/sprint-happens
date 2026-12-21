import { test, expect, type Page } from "@playwright/test"
import { newGame } from "../../src/engine/index"
import { placementError } from "../../src/engine/grid"
import type { Placement } from "../../src/engine/types"
import { needsRole } from "../../src/engine/projects"
import { people } from "../../src/data/copy"
import { moveIn, savedGame } from "./fixtures"
import { Player } from "../player"
import { assertFits, atRest, button, shot } from "./play"

function setPiece(b: Player, placement: Placement) {
  if (b.s.speed) b.act({ type: "speed", speed: 0 })
  if (!placementError(b.g, placement)) b.act({ type: "place", placement })
}

async function pinsFit(page: Page) {
  await atRest(page)
  const bounds = (await page.locator(".world").boundingBox())!
  expect(bounds.height).toBeGreaterThan(190)
  const pins = page.locator(
    ".offer-pin,.meeting-pin,.crew-toggle,.crew-recruit,.preview-mode:visible,.camera-tools button:visible",
  )
  for (const pin of await pins.all()) {
    const r = (await pin.boundingBox())!
    expect(r.x).toBeGreaterThanOrEqual(bounds.x)
    expect(r.x + r.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1)
    expect(r.y).toBeGreaterThanOrEqual(bounds.y)
    expect(r.y + r.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1)
  }
  expect(
    await pins.evaluateAll((elements) => {
      const rects = elements.map((e) => e.getBoundingClientRect())
      return rects.every((a, i) =>
        rects
          .slice(i + 1)
          .every((b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top),
      )
    }),
  ).toBe(true)
}
function garage() {
  const b = new Player(newGame(21, 0))
  b.act({ type: "accept", id: 19 })
  b.assign()
  b.play(5600)
  b.send()
  b.buy({ kind: "desk" })
  b.add("be", "mid")
  b.act({ type: "accept", id: 20 })
  b.assign()
  b.play(6500)
  b.act({ type: "settle" })
  b.act({ type: "nextDay" })
  b.play(2040)
  return b.s
}
function small() {
  const b = new Player(newGame(123))
  for (let i = 0; i < 4; i++) b.day()
  b.decide()
  while (b.g.phase === "arrival") b.play(1)
  b.plan()
  b.assign()
  for (const [x, y] of [
    [5, 1],
    [1, 13],
    [13, 13],
    [13, 1],
    [13, 6],
  ])
    setPiece(b, { kind: "plant", x, y, rotation: 0 })
  b.play(1920)
  b.decide()
  return b
}
function headquarters() {
  const b = new Player(moveIn())
  const desk = b.g.storage.find((f) => f.kind === "desk")!
  setPiece(b, { kind: "desk", storage: desk.id, x: 2, y: 1, rotation: 0 })
  b.setupLarge()
  for (const [x, y] of [
    [5, 4],
    [1, 1],
    [8, 1],
    [19, 5],
    [1, 14],
    [19, 7],
    [1, 7],
    [19, 14],
  ])
    setPiece(b, { kind: "plant", x, y, rotation: 0 })
  setPiece(b, { kind: "couch", x: 1, y: 7, rotation: 270 })
  setPiece(b, { kind: "coffee", x: 1, y: 14, rotation: 270 })
  b.day()
  b.decide()
  while (b.g.phase === "arrival") b.play(1)
  for (const e of b.g.staff) {
    const role = people[e.id].role
    const project = b.g.projects.find((p) => needsRole(p, role))
    if (role !== "sm" && e.project === null && project)
      b.act({ type: "assign", id: e.id, project: project.id })
  }
  b.play(1020)
  return b.s
}

test.use({ deviceScaleFactor: 2 })
async function portraitAndLandscape(page: Page, name: string) {
  await expect(page.locator(".world-title,.life,[data-under-title]")).toHaveCount(0)
  await expect(page.locator("main")).not.toContainText("Klawiatury stukają")
  await expect(page.locator(".day")).toBeVisible()
  // Galeria zawsze porównuje te same dwa kadry. Najmniejszy ekran ma
  // oddzielne sprawdzenia rozmieszczenia przycisków poniżej.
  await page.setViewportSize({ width: 390, height: 844 })
  await atRest(page)
  const canvas = page.locator(".world canvas")
  await expect(canvas).toHaveAttribute("data-mode", "3d")
  await expect(page.locator(".storage-alert")).toHaveCount(0)
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await button(page, "Pokaż całe biuro").tap()
  await assertFits(page)
  expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 })
  const bounds = await page.locator(".world").boundingBox()
  expect(bounds!.height).toBeGreaterThan(300)
  await shot(page, name + "-telefon")
  await page.setViewportSize({ width: 1440, height: 960 })
  await expect(page.locator(".plan")).toBeVisible()
  expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 960 })
  await assertFits(page)
  await shot(page, name)
}

test("Garaż z drugim stanowiskiem i przydzielonym zleceniem", async ({ page }) => {
  await savedGame(page, garage())
  await expect(page.locator(".rail")).toContainText("Mirek przyjmuje zapisy")
  await portraitAndLandscape(page, "01-garaz")
  await page.setViewportSize({ width: 320, height: 568 })
  await assertFits(page)
  await pinsFit(page)
  await shot(page, "01-kieszonkowe")
})
test("Małe biuro w ciągu dnia oraz w ostatniej godzinie pracy", async ({ page }) => {
  const b = small()
  await savedGame(page, b.s)
  await portraitAndLandscape(page, "02-male-biuro")
  const crew = button(page, "Pokaż role i energię nad zespołem")
  await crew.tap()
  await expect(page.locator(".work-tag:visible").first()).toBeVisible()
  await expect(page.locator(".toast")).toBeHidden()
  await shot(page, "02-sklad")
  await page.setViewportSize({ width: 390, height: 844 })
  await assertFits(page)
  await shot(page, "02-sklad-telefon")
  await page.setViewportSize({ width: 1440, height: 960 })
  while (b.g.phase === "work" && b.g.tick < 5740) {
    b.decide()
    b.play(5740 - b.g.tick)
  }
  await savedGame(page, b.s)
  await expect(page.locator(".time-face strong")).toHaveText("16:39")
  await shot(page, "02-po-poludniu")
  await page.setViewportSize({ width: 320, height: 568 })
  await assertFits(page)
  await pinsFit(page)
  await shot(page, "02-kieszonkowe")
  await crew.tap()
  await pinsFit(page)
  await shot(page, "02-sklad-kieszonkowe")
  await page.locator(".crew-recruit").tap()
  await expect(page.locator(".role-menu")).toBeVisible()
  await assertFits(page)
  await shot(page, "02-role")
})
test("Duża siedziba, zbliżenie na planowanie i wąski ekran", async ({ page }) => {
  const s = headquarters()
  await savedGame(page, s, moveIn())
  await expect(page.locator(".meeting-pin")).toBeVisible()
  await expect(page.locator(".meeting-pin")).toContainText("Planowanie")
  await portraitAndLandscape(page, "03-duze-biuro")
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator(".meeting-pin").tap()
  await shot(page, "03-planowanie")
  await button(page, "Pokaż całe biuro").tap()
  await page.setViewportSize({ width: 320, height: 568 })
  await assertFits(page)
  await shot(page, "03-kieszonkowe")
  await pinsFit(page)
  await page.locator(".crew-toggle").tap()
  await pinsFit(page)
})
test("Rozpakowanie mebli dostępne również obok planu dnia na desktopie", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await savedGame(page, moveIn(), moveIn())
  await expect(button(page, "Rozstaw")).toBeInViewport()
  await assertFits(page)
})
test("Tablica i spotkanie pozostają dostępne dookoła biura i po zmianie skali", async ({ page }) => {
  const s = headquarters()
  await page.setViewportSize({ width: 320, height: 568 })
  await savedGame(page, s, moveIn())
  await expect(page.locator(".meeting-pin")).toBeVisible()
  await expect(page.locator(".offer-pin")).toBeVisible()
  const canvas = page.locator(".world canvas")
  await canvas.focus()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    if (i === 2 || i === 7) await page.keyboard.press("=")
    if (i === 5 || i === 9) await page.keyboard.press("ArrowUp")
    await pinsFit(page)
  }
  await page.locator(".offer-pin").tap()
  await expect(page.locator(".offer-pin")).toBeHidden()
  await assertFits(page)
})
