import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { version } from "./package.json";

export default defineConfig({
  plugins: [react()],
  // Hata raporu sürümü yazar.
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { port: 5173 },
  build: {
    rollupOptions: {
      // Editör ve salt okunur oynatıcı iki ayrı sayfa (yollar packages/app'e göre).
      input: { main: "index.html", player: "player.html" },
    },
  },
});
