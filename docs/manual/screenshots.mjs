// Kullanım kılavuzunun ekran görüntüleri: kare'yi geliştirme sunucusunda açar, örnek
// durumları kurar ve docs/guide/images/ altına PNG kaydeder.
//
//   node docs/manual/screenshots.mjs            → hepsi
//   node docs/manual/screenshots.mjs overview   → yalnızca adı verilenler
//
// Görüntüler İngilizce arayüzle ve açık temayla alınır; kılavuz (docs/guide) ve PDF onları kullanır.
import { chromium } from "@playwright/test";
import { writePsd } from "ag-psd";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OUT = fileURLToPath(new URL("../guide/images/", import.meta.url));
const PORT = 5176;
const VIEWPORT = { width: 1400, height: 860 };

mkdirSync(OUT, { recursive: true });

// Vite uygulama paketinin bağımlılığı; oradan yüklenir.
const vitePath = createRequire(`${ROOT}packages/app/`).resolve("vite");
const { createServer } = await import(pathToFileURL(vitePath).href);

// ---------------------------------------------------------------------------------------------
// Yardımcılar

/** Yeni, boş bir sayfa (otomatik kayıt yok, tur görülmüş). */
async function openApp(browser, { tour = false } = {}) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    colorScheme: "light",
    // Kılavuz İngilizce arayüzü gösterir; Türkçe sistemde kare Türkçe açılırdı (v2.23).
    locale: "en-US",
  });
  const page = await context.newPage();
  await page.addInitScript((tourSeen) => {
    if (tourSeen) localStorage.setItem("kare.tourSeen", "true");
  }, !tour);
  await page.goto(`http://localhost:${PORT}/`);
  await page.getByRole("navigation", { name: "Tools" }).waitFor();
  return page;
}

async function menu(page, top, item) {
  await page.getByRole("menuitem", { name: top, exact: true }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

async function example(page, title) {
  await menu(page, "Help", `Open Example: ${title}`);
  await page.getByText(`Opened the ${title} example.`).waitFor();
  // Bildirim görüntüye girmesin.
  await page.locator(".notice").getByRole("button", { name: "Close" }).click();
}

/** Tuvalin ortasına göre (dx, dy) piksel kaydırılmış nokta. */
async function canvasPoint(page, dx, dy) {
  const box = await page.getByLabel("Drawing canvas").boundingBox();
  return { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy };
}

async function drag(page, from, to, steps = 8) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}

/** Katman listesinde adı tam olarak `name` olan satır. */
function layerRow(page, name) {
  return page.locator(".layer-row").filter({ has: page.getByText(name, { exact: true }) });
}

async function tool(page, name) {
  await page.getByRole("button", { name, exact: true }).click();
}

async function frame(page, n) {
  await page.keyboard.press("Home");
  for (let i = 0; i < n; i++) await page.keyboard.press(".");
}

/** Sayfanın tamamı ya da bir öğenin çevresi (kenar boşluğuyla). */
async function shot(page, name, target, pad = 0, area) {
  const path = `${OUT}${name}.png`;
  if (area) {
    await page.screenshot({ path, clip: area });
  } else if (!target) {
    await page.screenshot({ path });
  } else {
    const locator = typeof target === "string" ? page.locator(target).first() : target;
    const box = await locator.boundingBox();
    const clip = {
      x: Math.max(0, box.x - pad),
      y: Math.max(0, box.y - pad),
      width: Math.min(VIEWPORT.width - Math.max(0, box.x - pad), box.width + pad * 2),
      height: Math.min(VIEWPORT.height - Math.max(0, box.y - pad), box.height + pad * 2),
    };
    await page.screenshot({ path, clip });
  }
  console.log("  ", name);
}

/** Birkaç öğeyi birlikte kapsayan alan. */
async function shotAround(page, name, locators, pad = 12) {
  const boxes = await Promise.all(locators.map((l) => l.first().boundingBox()));
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad);
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - pad);
  const right = Math.min(VIEWPORT.width, Math.max(...boxes.map((b) => b.x + b.width)) + pad);
  const bottom = Math.min(VIEWPORT.height, Math.max(...boxes.map((b) => b.y + b.height)) + pad);
  await shot(page, name, null, 0, { x, y, width: right - x, height: bottom - y });
}

// ---------------------------------------------------------------------------------------------
// Görüntüler

const SHOTS = {
  async overview(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await frame(page, 12);
    await shot(page, "overview");
    await page.context().close();
  },

  async tour(browser) {
    const page = await openApp(browser, { tour: true });
    await page.locator(".tour").waitFor();
    await shot(page, "tour", ".tour", 16);
    await page.context().close();
  },

  async interface(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await frame(page, 6);
    await shot(page, "toolbar", ".toolbar");
    await shot(page, "options-bar", ".options-bar");
    await shot(page, "side-panel", ".side-panel");
    // Menü açıkken.
    await page.getByRole("menuitem", { name: "File", exact: true }).click();
    await page.waitForTimeout(150);
    await shotAround(page, "menu-file", [page.locator(".topbar .logo"), page.getByRole("menu")], 8);
    await page.keyboard.press("Escape");
    // Komut paleti.
    await page.keyboard.press("Control+Space");
    await page.getByRole("dialog", { name: "Command palette" }).waitFor();
    await page.keyboard.type("onion");
    await page.waitForTimeout(150);
    await shot(page, "command-palette", page.getByRole("dialog", { name: "Command palette" }), 12);
    await page.keyboard.press("Escape");
    // Kısayollar.
    await page.keyboard.press("Control+/");
    await page.waitForTimeout(200);
    await shot(page, "shortcuts", page.getByRole("dialog").first(), 0);
    await page.context().close();
  },

  async drawing(browser) {
    const page = await openApp(browser);
    await tool(page, "Rectangle");
    await drag(page, await canvasPoint(page, -260, -120), await canvasPoint(page, -60, 80));
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, 0, -110), await canvasPoint(page, 200, 90));
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page.waitForTimeout(150);
    await shot(page, "drawing-select", page.locator(".canvas-area"));
    // Fırça ayarları.
    await page.getByRole("button", { name: "Brushes…" }).click();
    // Bir fırça seçilince ayarları da görünür (panel canlı: seçili şekle hemen uygulanır).
    await page.getByRole("group", { name: "Built-in brushes" }).getByRole("button").nth(1).click();
    await page.waitForTimeout(200);
    await shot(page, "brush-dialog", page.locator(".floating-panel-brushes"), 0);
    await page.context().close();
  },

  async layers(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    await page.getByRole("button", { name: "More layer types" }).click();
    await page.waitForTimeout(150);
    await shotAround(page, "layers-add", [
      page.locator(".layer-list"),
      page.locator(".layer-actions"),
      page.locator(".side-panel .menu-popup"),
    ]);
    await page.keyboard.press("Escape");
    // Katman taşıma tutamakları.
    await page.locator(".layer-row").nth(1).click();
    await tool(page, "Transform Layer");
    await page.waitForTimeout(150);
    await shot(page, "transform-layer", page.locator(".canvas-area"));
    // Layer menüsü ve yüzen panel.
    await menu(page, "Layer", /^Blend & Effects/);
    await page.waitForTimeout(200);
    await shot(page, "floating-panel");
    await page.context().close();
  },

  async animation(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await frame(page, 8);
    await page.keyboard.press("Shift+O");
    await page.waitForTimeout(200);
    await shot(page, "onion-skin", page.locator(".canvas-area"));
    await page.keyboard.press("Shift+O");
    await shot(page, "timeline-keys", ".timeline-area");
    await page.getByRole("button", { name: "Curves", exact: true }).click();
    await page.waitForTimeout(200);
    await shot(page, "curves", ".timeline-area");
    await page.getByRole("button", { name: "Keys", exact: true }).click();
    // Sahneler.
    await page.locator("button.scenes-button, .scenes-menu > button").first().click();
    await page.waitForTimeout(150);
    await shotAround(page, "scenes", [
      page.locator(".scenes-popover"),
      page.locator(".scenes-menu"),
    ]);
    await page.context().close();
  },

  async camera(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    await frame(page, 30);
    await shot(page, "camera");
    await page.context().close();
  },

  async bones(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await frame(page, 10);
    await layerRow(page, "Skeleton").click();
    await tool(page, "Manipulate Bones");
    await page.waitForTimeout(150);
    await shot(page, "bones", page.locator(".canvas-area"));
    // Lasso ile nokta seçip bağlama.
    await page.keyboard.press("Home");
    await tool(page, "Lasso");
    // Seçenek çubuğundaki düğme iskeletin içindeki çizimi seçer.
    await page.locator(".options-bar").getByRole("button", { name: "Arm", exact: true }).click();
    // Elin çevresi.
    const a = await canvasPoint(page, -30, -115);
    const pts = [
      [70, -115],
      [70, -30],
      [-30, -30],
    ];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (const [dx, dy] of pts) {
      const p = await canvasPoint(page, dx, dy);
      await page.mouse.move(p.x, p.y, { steps: 6 });
    }
    await page.mouse.move(a.x, a.y, { steps: 6 });
    await page.mouse.up();
    await page.getByRole("combobox", { name: "Bone", exact: true }).selectOption({ label: "Hand" });
    await page.waitForTimeout(150);
    await shot(page, "bind-bar", page.locator("body"), 0, {
      x: 0,
      y: 40,
      width: 1400,
      height: 620,
    });
    await page.context().close();
  },

  async actions(browser) {
    const page = await openApp(browser);
    await example(page, "Head Turn");
    await frame(page, 30);
    await menu(page, "Animation", /^Actions/);
    await page.waitForTimeout(200);
    await shot(page, "actions");
    await page.context().close();
  },

  async warp(browser) {
    const page = await openApp(browser);
    await example(page, "Head Turn");
    await layerRow(page, "Head").click();
    await tool(page, "Warp Mesh");
    await page.waitForTimeout(150);
    await shot(page, "warp", page.locator(".canvas-area"));
    await page.context().close();
  },

  async exportDialog(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await page.keyboard.press("Control+e");
    const dialog = page.getByRole("dialog", { name: "Export" });
    await dialog.waitFor();
    await shot(page, "export", dialog, 0);
    await page.context().close();
  },

  async psd(browser) {
    const page = await openApp(browser);
    const choosing = page.waitForEvent("filechooser");
    await menu(page, "File", /^Import PSD…/);
    await (
      await choosing
    ).setFiles({
      name: "hero.psd",
      mimeType: "image/vnd.adobe.photoshop",
      buffer: Buffer.from(taggedPsd()),
    });
    const dialog = page.getByRole("dialog", { name: "Import hero.psd" });
    await dialog.waitFor();
    await shot(page, "psd-import", dialog, 0);
    await dialog.getByRole("button", { name: "Import" }).click();
    await page.locator(".notice").getByRole("button", { name: "Close" }).click();
    await tool(page, "Manipulate Bones");
    await page.waitForTimeout(150);
    await shotAround(page, "psd-rig", [
      page.locator(".canvas-area"),
      page.locator(".side-panel .layer-list"),
    ]);
    await page.context().close();
  },
};

/** Etiketli örnek PSD: gövde, kafa, iki kemikli kol, ağız switch'i, yok sayılan eskiz. */
function taggedPsd() {
  const rect = (w, h, rgba) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) data.set(rgba, i * 4);
    return { width: w, height: h, data };
  };
  const ellipse = (w, h, rgba) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - w / 2) / (w / 2);
        const dy = (y + 0.5 - h / 2) / (h / 2);
        if (dx * dx + dy * dy <= 1) data.set(rgba, (y * w + x) * 4);
      }
    }
    return { width: w, height: h, data };
  };
  const layer = (name, left, top, imageData) => ({ name, left, top, imageData });
  return writePsd(
    {
      width: 800,
      height: 600,
      children: [
        layer("Body", 330, 260, ellipse(140, 260, [60, 110, 220, 255])),
        layer("Head", 340, 120, ellipse(120, 140, [240, 200, 160, 255])),
        {
          name: "Arm [bone]",
          children: [
            layer("shoulder [origin]", 448, 298, rect(4, 4, [255, 0, 0, 255])),
            layer("Upper arm [flex]", 445, 285, rect(130, 30, [240, 190, 150, 255])),
            {
              name: "Forearm [bone]",
              children: [
                layer("elbow [origin]", 573, 298, rect(4, 4, [255, 0, 0, 255])),
                layer("Forearm", 570, 287, rect(120, 26, [230, 180, 140, 255])),
              ],
            },
          ],
        },
        {
          name: "Mouth [switch]",
          children: [
            layer("Open", 385, 220, ellipse(30, 20, [120, 20, 20, 255])),
            layer("Closed", 380, 228, rect(40, 4, [80, 20, 20, 255])),
          ],
        },
        layer("Sketch [ignore]", 0, 0, rect(100, 100, [0, 0, 0, 80])),
      ],
    },
    { generateThumbnail: false },
  );
}

// ---------------------------------------------------------------------------------------------

const only = process.argv.slice(2);
const server = await createServer({
  root: `${ROOT}packages/app`,
  configFile: `${ROOT}packages/app/vite.config.ts`,
  server: { port: PORT, strictPort: true },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch();
try {
  for (const [name, take] of Object.entries(SHOTS)) {
    if (only.length > 0 && !only.includes(name)) continue;
    await take(browser);
  }
} finally {
  await browser.close();
  await server.close();
}
