import react from "@vitejs/plugin-react";
import { build } from "esbuild";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { CONTENT_SECURITY_POLICY, PLAYER_POLICY } from "./csp";
import { version } from "./package.json";

/** CSP'yi derlenmiş sayfalara ekler (v2.21.1); geliştirme sunucusunda yok. */
function contentSecurityPolicy(): Plugin {
  return {
    name: "kare-csp",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler: (_html, ctx) => [
        {
          tag: "meta",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: ctx.path.endsWith("player.html") ? PLAYER_POLICY : CONTENT_SECURITY_POLICY,
          },
          injectTo: "head-prepend",
        },
      ],
    },
  };
}

/**
 * `virtual:kare-player-bundle`: salt okunur oynatıcının (src/player/main.ts) tek parça IIFE
 * kodu, dizi olarak. Tek dosyalık HTML dışa aktarma bunu sayfaya gömer (v1.13). Geliştirmede ve
 * derlemede aynı biçimde üretilir; uygulama onu yalnızca HTML dışa aktarırken yükler.
 */
function playerBundle(): Plugin {
  const id = "virtual:kare-player-bundle";
  const resolved = "\0" + id;
  const entry = fileURLToPath(new URL("./src/player/main.ts", import.meta.url));
  return {
    name: "kare-player-bundle",
    resolveId: (source) => (source === id ? resolved : null),
    async load(source) {
      if (source !== resolved) return null;
      const result = await build({
        entryPoints: [entry],
        bundle: true,
        format: "iife",
        platform: "browser",
        target: "es2022",
        minify: true,
        write: false,
        legalComments: "none",
        metafile: true,
        define: { __APP_VERSION__: JSON.stringify(version) },
      });
      const code = result.outputFiles[0]?.text ?? "";
      // Paketin bağlı olduğu dosyalar değişince yeniden üretilsin.
      for (const file of Object.keys(result.metafile?.inputs ?? {})) {
        this.addWatchFile(resolve(file));
      }
      return `export default ${JSON.stringify(code)};`;
    },
  };
}

export default defineConfig({
  // Sitenin adresteki yeri: kendi sunucusunda ve masaüstünde "/", GitHub Pages'te "/kare/"
  // (.github/workflows/pages.yml KARE_BASE verir). Göreli yollar import.meta.env.BASE_URL kullanır.
  base: process.env.KARE_BASE ?? "/",
  plugins: [react(), playerBundle(), contentSecurityPolicy()],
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
