import { defineConfig } from "@playwright/test"

const webkit = process.env.PW_BROWSER === "webkit"
const screen = process.env.PW_SCREEN
const viewport =
  screen === "pocket"
    ? { width: 320, height: 568 }
    : screen === "desktop"
      ? { width: 1280, height: 720 }
      : { width: 390, height: 844 }
const variant = screen === "pocket" || screen === "desktop" ? "-" + screen : ""
const port = (webkit ? 5185 : 5184) + (variant ? 2 : 0)
const baseURL = "http://127.0.0.1:" + port
export default defineConfig({
  testDir: "./tests/browser",
  outputDir: (webkit ? "test-results-webkit" : "test-results") + variant,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 65_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    browserName: webkit ? "webkit" : "chromium",
    channel: webkit ? undefined : (process.env.PW_CHANNEL ?? "chrome"),
    isMobile: webkit,
    headless: true,
    viewport,
    hasTouch: true,
    deviceScaleFactor: 1,
    screenshot: "only-on-failure",
    actionTimeout: 12_000,
  },
  webServer:
    process.env.PW_PORTABLE === "1"
      ? undefined
      : {
          command: "npm run preview -- --port " + port + " --strictPort",
          url: baseURL,
          reuseExistingServer: false,
          timeout: 30_000,
        },
})
