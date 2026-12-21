import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"

export default defineConfig({
  base: "./",
  plugins: [react()],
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
