import { chromium } from "@playwright/test"
import { createServer } from "vite"

// Użyj logo i hasła z menu razem z ich fontami, kolorami oraz smugami.
const server = await createServer({ server: { host: "127.0.0.1" } })
await server.listen()
let browser
try {
  browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" })
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.goto(server.resolvedUrls.local[0])
  await page.locator(".title-brand").evaluate((brand) => {
    document.body.removeAttribute("style")
    document.body.replaceChildren(brand)
  })
  await page.addStyleTag({
    content: `
      body {
        display: grid;
        place-items: center;
        background:
          radial-gradient(ellipse at center, #092b40f5 3%, #0c3045c9 42%, #1034492b 82%),
          url("/biuro.jpg") center / cover;
      }
      .title-brand .logo { font-size: 143px }
      .title-brand p { margin: 26px 0 0; color: #fff9e8; font-size: 43px; text-shadow: 0 3px 4px #08283c }
    `,
  })
  await page.evaluate(async () => {
    const office = new Image()
    office.src = "/biuro.jpg"
    await Promise.all([office.decode(), document.querySelector(".logo img").decode(), document.fonts.ready])
  })
  await page.screenshot({ path: "public/og-image.jpg", quality: 92 })
} finally {
  await browser?.close()
  await server.close()
}
