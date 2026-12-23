import { test, expect } from "@playwright/test"
import { readFileSync, readdirSync } from "node:fs"
import { createServer } from "node:http"
import { extname, resolve } from "node:path"
import { button, getStarted } from "./play"

const types: Record<string, string> = {
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".js": "application/javascript",
  ".css": "text/css",
  ".html": "text/html",
}

/** Dwa wydania wystawione kolejno pod tym samym, lokalnym adresem.
 * Zmieniają się adresy ikon, tytuł karty i sygnatura bufora. Nie edytujemy plików w dist. */
test("Nowe wydanie czeka na zgodę oraz poprawny zapis nawet po zamknięciu ostatniej karty", async ({
  page,
  context,
}) => {
  const files = new Map<string, Buffer>()
  for (const name of readdirSync("dist", { recursive: true, withFileTypes: true })) {
    if (!name.isFile()) continue
    const path = resolve(name.parentPath, name.name)
    files.set(path.slice(resolve("dist").length).replaceAll("\\", "/"), readFileSync(path))
  }
  let newer = false
  const server = createServer((req, res) => {
    const url = req.url?.split("?")[0]
    const path = url && url !== "/" ? url : "/index.html"
    const file = files.get(path)
    if (!file) {
      res.writeHead(404).end()
      return
    }
    res.setHeader("Content-Type", types[extname(path)] ?? "application/octet-stream")
    res.setHeader("Cache-Control", "no-store")
    if (newer && path === "/sw.js")
      res.end(
        file.toString().replace(/(const version\s*=\s*prefix\s*\+\s*")([0-9a-f]{16})"/, '$1wydanie-testowe"'),
      )
    else if (!newer && path === "/manifest.webmanifest")
      res.end(file.toString().replace(/\?v=[0-9a-f]+/g, ""))
    else if (newer && path === "/index.html") res.end(file.toString().replace("</title>", " v2</title>"))
    else res.end(file)
  })
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok))
  try {
    const address = server.address()
    if (!address || typeof address === "string") throw Error("Brak lokalnego adresu testu PWA")
    const url = "http://127.0.0.1:" + address.port + "/"
    await getStarted(page, url)
    await button(page, "Do garażu").click()
    await button(page, "Zobacz zlecenie").click()
    await button(page, "Przyjmij zlecenie").click()
    await button(page, "Menu").click()
    await expect(page.getByText("Gra gotowa offline")).toBeVisible()
    await expect(button(page, "Dostępna aktualizacja")).toHaveCount(0)
    newer = true
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update()
    })
    await expect(button(page, "Dostępna aktualizacja")).toBeVisible()
    await button(page, "Dostępna aktualizacja").click()
    await button(page, "Anuluj").click()
    await expect(page).not.toHaveTitle(/v2/)
    await page.close()
    const reopened = await context.newPage()
    await reopened.goto(url)
    await expect(button(reopened, "Kontynuuj")).toBeVisible()
    await expect(reopened).not.toHaveTitle(/v2/)
    const manifest = () => reopened.evaluate(async () => (await fetch("./manifest.webmanifest")).text())
    expect(await manifest()).not.toContain("?v=")
    await button(reopened, "Dostępna aktualizacja").click()
    await reopened.evaluate(() => {
      // Tylko ten kontekst przeglądarki. Symuluj chwilowo zajętą pamięć.
      const original = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function () {
        IDBObjectStore.prototype.put = original
        throw new DOMException("Test", "QuotaExceededError")
      }
    })
    await button(reopened, "Zaktualizuj").click()
    await expect(reopened.getByRole("dialog", { name: "Aktualizacja nie powiodła się" })).toBeVisible()
    await button(reopened, "Zamknij").click()
    await expect(reopened).not.toHaveTitle(/v2/)
    await button(reopened, "Dostępna aktualizacja").click()
    await button(reopened, "Zaktualizuj").click()
    await expect(reopened).toHaveTitle(/v2/)
    await button(reopened, "Kontynuuj").click()
    await expect(reopened.getByText("Krok 2/8")).toBeVisible()
    await button(reopened, "Menu").click()
    await expect(reopened.getByText("Gra gotowa offline")).toBeVisible()
    await expect(button(reopened, "Dostępna aktualizacja")).toHaveCount(0)
    await context.setOffline(true)
    await reopened.reload()
    await expect(reopened).toHaveTitle(/v2/)
    expect(await manifest()).toBe(files.get("/manifest.webmanifest")!.toString())
    await button(reopened, "Kontynuuj").click()
    await expect(reopened.getByText("Krok 2/8")).toBeVisible()
  } finally {
    server.close()
    server.closeAllConnections()
  }
})
