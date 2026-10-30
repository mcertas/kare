import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  build: {
    rollupOptions: {
      // Editör ve salt okunur oynatıcı iki ayrı sayfa (yollar packages/app'e göre).
      input: { main: "index.html", player: "player.html" },
    },
  },
});
