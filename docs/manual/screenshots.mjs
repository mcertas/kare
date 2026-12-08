// Kullanım kılavuzunun ekran görüntüleri: kare'yi geliştirme sunucusunda açar, örnek
// durumları kurar ve docs/guide/images/ altına PNG kaydeder. Görüntüler bölüm bölüm
// docs/manual/shots/*.mjs dosyalarındadır (her biri ad → işlev nesnesi döndürür).
//
//   node docs/manual/screenshots.mjs              → hepsi
//   node docs/manual/screenshots.mjs overview     → yalnızca adı verilenler
//   node docs/manual/screenshots.mjs workspace/   → yalnızca o dosyadakiler
//
// Görüntüler İngilizce arayüzle ve açık temayla alınır; kılavuz (docs/guide) ve PDF onları kullanır.
import { chromium } from "@playwright/test";
import { mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OUT, PORT } from "./lib.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHOTS_DIR = fileURLToPath(new URL("./shots/", import.meta.url));

mkdirSync(OUT, { recursive: true });

// Vite uygulama paketinin bağımlılığı; oradan yüklenir.
const vitePath = createRequire(`${ROOT}packages/app/`).resolve("vite");
const { createServer } = await import(pathToFileURL(vitePath).href);

const groups = [];
for (const file of readdirSync(SHOTS_DIR)
  .filter((n) => n.endsWith(".mjs"))
  .sort()) {
  const shots = (await import(pathToFileURL(SHOTS_DIR + file).href)).default;
  groups.push([file.replace(/\.mjs$/, ""), shots]);
}

const only = process.argv.slice(2);
const wanted = (group, name) =>
  only.length === 0 || only.includes(name) || only.includes(`${group}/`);

const server = await createServer({
  root: `${ROOT}packages/app`,
  configFile: `${ROOT}packages/app/vite.config.ts`,
  server: { port: PORT, strictPort: true },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch();
try {
  for (const [group, shots] of groups) {
    for (const [name, take] of Object.entries(shots)) {
      if (wanted(group, name)) await take(browser);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
