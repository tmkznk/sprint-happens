import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import { renderTour } from "./tools/podglad/build.mjs"

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "office-tour",
      async generateBundle() {
        this.emitFile({ type: "asset", fileName: "biura/index.html", source: await renderTour() })
      },
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const path = req.url?.split("?")[0]
          if (path !== "/biura/" && path !== "/biura/index.html" && path !== "/biura") return next()
          try {
            res.setHeader("Content-Type", "text/html; charset=utf-8")
            res.end(await renderTour())
          } catch (error) {
            next(error)
          }
        })
      },
    },
  ],
  build: {
    target: "es2022",
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three"],
          react: ["react", "react-dom", "react-dom/client"],
          validation: ["zod"],
        },
      },
    },
  },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 45_000 },
})
