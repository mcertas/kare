// README'nin vitrin görüntüleri (docs/media): "Waving Arm" örneğini koyu temada kare kare
// oynatan kare-demo.gif ve örnek projelerden işaretsiz, uyarısız dört ekran görüntüsü
// (kılavuz görüntüleriyle aynı sunucu ve yardımcılar).
//
//   node docs/manual/readme-media.mjs
//
// GIF küçük kalsın diye her karede yalnızca değişen pikseller yazılır; geri kalanı saydamdır
// ve önceki kare görünür. Tek bir ortak palet titremeyi önler.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PORT, closeNotice, example, frame, menu, openApp } from "./lib.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OUT_DIR = fileURLToPath(new URL("../media/", import.meta.url));
const appRequire = createRequire(`${ROOT}packages/app/`);
const { createServer } = await import(pathToFileURL(appRequire.resolve("vite")).href);
const gifenc = await import(pathToFileURL(appRequire.resolve("gifenc")).href);
// gifenc CommonJS paketidir; içe aktarınca işlevler default altında gelir.
const { GIFEncoder, quantize, applyPalette } = gifenc.default ?? gifenc;

const VIEWPORT = { width: 1200, height: 720 };
const FRAMES = 48;
const STEP = 2;
const DELAY_MS = 80;

/** Vitrin ekran görüntüleri: dosya adı, örnek proje, kare, koyu tema. */
const STILLS = [
  { name: "showcase-bones", example: "Cat Tail", frame: 10, dark: false },
  { name: "showcase-actions", example: "Head Turn", frame: 24, dark: true },
  { name: "showcase-frame-by-frame", example: "Candle Flame", frame: 6, dark: true },
  { name: "showcase-switch", example: "Dress Up", frame: 1, dark: false },
];

/** Ekran görüntüsünü (PNG, 2x) sayfanın içinde çözüp görünüm boyutuna küçültür, RGBA döndürür. */
async function pixels(page) {
  const png = (await page.screenshot()).toString("base64");
  const data = await page.evaluate(
    async ([b64, w, h]) => {
      const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, w, h);
      const rgba = ctx.getImageData(0, 0, w, h).data;
      let s = "";
      for (let i = 0; i < rgba.length; i += 0x8000) {
        s += String.fromCharCode(...rgba.subarray(i, i + 0x8000));
      }
      return btoa(s);
    },
    [png, VIEWPORT.width, VIEWPORT.height],
  );
  return new Uint8Array(Buffer.from(data, "base64"));
}

const server = await createServer({
  root: `${ROOT}packages/app`,
  configFile: `${ROOT}packages/app/vite.config.ts`,
  server: { port: PORT, strictPort: true },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await openApp(browser, { viewport: VIEWPORT });
  await page.context().setDefaultTimeout(15000);
  await example(page, "Waving Arm");
  await menu(page, "View", /^Toggle Light\/Dark Theme/);
  await closeNotice(page);
  // 0. kare kurulum pozudur ve bir uyarı gösterir; gösterim 1. kareden başlar.
  await frame(page, 1);
  await page.waitForTimeout(400);

  for (const still of STILLS) {
    const p = await openApp(browser);
    await example(p, still.example);
    if (still.dark) await menu(p, "View", /^Toggle Light\/Dark Theme/);
    await closeNotice(p);
    await frame(p, still.frame);
    await p.waitForTimeout(400);
    mkdirSync(OUT_DIR, { recursive: true });
    await p.screenshot({ path: `${OUT_DIR}${still.name}.png`, scale: "css" });
    console.log("  ", still.name);
    await p.context().close();
  }

  const shots = [];
  for (let f = 0; f < FRAMES; f += STEP) {
    await page.waitForTimeout(120);
    shots.push(await pixels(page));
    for (let i = 0; i < STEP; i++) await page.keyboard.press(".");
  }
  await page.context().close();

  // Ortak palet: bütün karelerden örnek alınır; 255 renk + 1 saydam.
  const sample = new Uint8Array(shots.reduce((n, s) => n + s.length / 8, 0));
  let o = 0;
  for (const s of shots) {
    for (let i = 0; i < s.length; i += 32) {
      sample.set(s.subarray(i, i + 4), o);
      o += 4;
    }
  }
  const palette = quantize(sample.subarray(0, o), 255);
  const transparentIndex = palette.length;
  palette.push([255, 0, 255]);

  const gif = GIFEncoder();
  let prev = null;
  for (const s of shots) {
    const index = applyPalette(s, palette.slice(0, transparentIndex));
    if (prev) {
      for (let p = 0; p < index.length; p++) {
        if (index[p] === prev[p]) index[p] = transparentIndex;
      }
    }
    gif.writeFrame(index, VIEWPORT.width, VIEWPORT.height, {
      palette,
      delay: DELAY_MS,
      transparent: prev !== null,
      transparentIndex,
      dispose: 1,
      repeat: 0,
    });
    prev = applyPalette(s, palette.slice(0, transparentIndex));
  }
  gif.finish();
  mkdirSync(OUT_DIR, { recursive: true });
  const bytes = gif.bytes();
  writeFileSync(`${OUT_DIR}kare-demo.gif`, bytes);
  console.log(`kare-demo.gif: ${shots.length} kare, ${(bytes.length / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
  await server.close();
}
