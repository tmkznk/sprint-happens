import { expect, test } from "@playwright/test"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"

function versioned(file: string) {
  const hash = createHash("sha256")
    .update(readFileSync("public/" + file))
    .digest("hex")
  return file + "?v=" + hash.slice(0, 12)
}

test("PWA udostępnia aktualne ikony także offline", async ({ page, context }) => {
  await page.goto("./")
  await expect(page.getByText("Gra gotowa offline")).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "./manifest.webmanifest")
  const icons = await page.evaluate(async () => {
    const manifest: { icons: { src: string; purpose: string }[] } = await (
      await fetch("./manifest.webmanifest")
    ).json()
    const apple = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')!
    const entries = [...manifest.icons, { src: apple.getAttribute("href")!, purpose: "apple" }]
    return Promise.all(
      entries.map(async ({ src, purpose }) => {
        const img = new Image()
        img.src = src
        await img.decode()
        return [purpose, src, img.naturalWidth, img.naturalHeight]
      }),
    )
  })
  expect(icons).toEqual([
    ["any", "./" + versioned("icon-192.png"), 192, 192],
    ["any", "./" + versioned("icon-512.png"), 512, 512],
    ["maskable", "./" + versioned("maskable-512.png"), 512, 512],
    ["apple", "./" + versioned("apple-touch-icon.png"), 180, 180],
  ])
})

test("Gra i wycieczka mają wspólne favicony i podgląd linku", async ({ page, baseURL }) => {
  const preview = "https://sprint-happens.fun/" + versioned("og-image.jpg")
  const svg = readFileSync("public/icon.svg", "utf8")
  expect(svg).toContain(readFileSync("src/ui/mug.svg", "utf8").trim())
  for (const route of ["./", "./biura/"]) {
    await page.goto(route)
    await expect(page.locator('[property="og:image"]')).toHaveAttribute("content", preview)
    await expect(page.locator('[name="twitter:image"]')).toHaveAttribute("content", preview)
    const links = await page
      .locator('link[rel="icon"],link[rel="apple-touch-icon"]')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLLinkElement).href))
    expect(links).toContain(new URL(versioned("favicon.ico"), baseURL).href)
    expect(links).toContain(new URL(versioned("apple-touch-icon.png"), baseURL).href)
    const icon = page.locator('link[type="image/svg+xml"]')
    expect(await icon.evaluate(async (node) => (await fetch((node as HTMLLinkElement).href)).text())).toBe(
      svg,
    )
  }
})
