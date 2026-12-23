import { Vector3 } from "three"
import { newGame } from "../../src/engine"
import { OfficeCamera } from "../../src/scene/camera"
import { expect, type Page } from "@playwright/test"
import { savedGame } from "./fixtures"

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
export const getStarted = async (page: Page, address = "./") => {
  await page.goto(address)
  await button(page, "Nowa gra").click()
  await button(page, "Załóż firmę").click()
  await expect(page.getByRole("dialog", { name: "Na swoim" })).toBeVisible()
  await expect(page.locator(".webgl-error")).toHaveCount(0)
  await expect(page.locator("canvas")).toBeAttached()
}
// Stały układ małego biura do testów kamery, rekrutacji i wyposażenia.
export const loadSmallOffice = async (page: Page) => {
  await savedGame(page, newGame(123, 1))
  await expect(page.getByRole("main", { name: "Małe biuro · JanuszSoft" })).toBeVisible()
  await expect(button(page, "Zobacz zlecenia na tablicy")).toBeVisible()
}
export async function assertFits(page: Page) {
  const failed = await page
    .locator(".top,.dock,.sheet-body,.floating,.float-card,.day,.modal[open],.guide-card,.shell")
    .evaluateAll((nodes) =>
      nodes
        .filter((n) => n.scrollWidth > n.clientWidth + 1 && n.getBoundingClientRect().width > 0)
        .map((n) => n.className + " " + n.scrollWidth + "/" + n.clientWidth),
    )
  expect(failed).toEqual([])
}
export async function shot(page: Page, name: string) {
  if (process.env.SHOTS !== "1") return
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  })
  await page.screenshot({
    path:
      (process.env.PW_BROWSER === "webkit" ? "test-results-webkit" : "test-results") +
      (process.env.PW_SCREEN === "pocket" || process.env.PW_SCREEN === "desktop"
        ? "-" + process.env.PW_SCREEN
        : "") +
      "/views/" +
      name +
      ".png",
    animations: "disabled",
  })
}

export async function projection(page: Page, chapter: 0 | 1 | 2 = 1) {
  const bounds = (await page.locator(".world").boundingBox())!
  const camera = new OfficeCamera(chapter)
  camera.size(bounds.width, bounds.height)
  camera.reset()
  return (x: number, y: number, z: number) => {
    const at = camera.project(new Vector3(x, y, z))
    return { x: Math.round(at.x + bounds.x), y: Math.round(at.y + bounds.y) }
  }
}
export async function atRest(page: Page) {
  await page.evaluate(
    () => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))),
  )
}
