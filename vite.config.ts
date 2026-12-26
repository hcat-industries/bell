import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    proxy: {
      // Local dev: the Relay runs on the same paths as on the deployed site.
      "/v1": "http://127.0.0.1:8787",
      "/admin": "http://127.0.0.1:8787",
    },
  },
})
