// Kılavuz ekran görüntülerinin ortak yardımcıları (screenshots.mjs ve shots/*.mjs kullanır):
// uygulamayı açma, menü, örnek proje, tuval noktaları, sürükleme, görüntü alma ve görüntünün
// üstüne numaralı işaretler (callout) ya da çerçeve koyma.
import { fileURLToPath } from "node:url";

export const OUT = fileURLToPath(new URL("../guide/images/", import.meta.url));
export const PORT = 5176;
export const VIEWPORT = { width: 1400, height: 860 };

/** Yeni, boş bir sayfa (otomatik kayıt yok, tur görülmüş). */
export async function openApp(browser, { tour = false, viewport = VIEWPORT } = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    colorScheme: "light",
    // Kılavuz İngilizce arayüzü ve tarih/saat biçimini gösterir.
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

/** Menüden komut; alt menüdeyse adı araya yazılır: `menu(page, "File", "Import", /^SVG/)`. */
export async function menu(page, top, ...path) {
  const item = path.pop();
  for (const name of [top, ...path])
    await page.getByRole("menuitem", { name, exact: true }).click();
  // Aç/kapat komutları onay işaretli (menuitemcheckbox).
  const plain = page.getByRole("menuitem", { name: item });
  const check = page.getByRole("menuitemcheckbox", { name: item });
  await plain.or(check).first().click();
}

/** Menüyü açık bırakır (görüntüsü alınacak). */
export async function openMenu(page, top) {
  await page.getByRole("menuitem", { name: top, exact: true }).click();
  await page.getByRole("menu").first().waitFor();
  await page.waitForTimeout(150);
}

export async function closeNotice(page) {
  const close = page.locator(".notice").getByRole("button", { name: "Close" });
  if (await close.count()) await close.first().click();
}

export async function example(page, title) {
  await menu(page, "Help", `Open Example: ${title}`);
  await page.getByText(`Opened the ${title} example`).first().waitFor();
  // Bildirim görüntüye girmesin.
  await closeNotice(page);
}

/** Tuvalin ortasına göre (dx, dy) piksel kaydırılmış nokta. */
export async function canvasPoint(page, dx, dy) {
  const box = await page.getByLabel("Drawing canvas").boundingBox();
  return { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy };
}

export async function drag(page, from, to, steps = 8) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}

/** Noktalardan geçen sürükleme (serbest çizim). */
export async function stroke(page, points, steps = 4) {
  const [first, ...rest] = points;
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const p of rest) await page.mouse.move(p.x, p.y, { steps });
  await page.mouse.up();
}

/** Katman listesinde adı tam olarak `name` olan satır. */
export function layerRow(page, name) {
  return page.locator(".layer-row").filter({ has: page.getByText(name, { exact: true }) });
}

/** Araç çubuğundan araç; hazır şekiller Shapes düğmesinden sonra seçenek çubuğunda seçilir. */
export async function tool(page, name) {
  const shape = ["Rectangle", "Ellipse", "Triangle", "Polygon"].includes(name);
  await page
    .locator(".toolbar")
    .getByRole("button", { name: shape ? "Shapes" : name, exact: true })
    .click();
  if (shape) {
    await page.locator(".options-bar").getByRole("button", { name, exact: true }).click();
  }
}

export async function frame(page, n) {
  await page.keyboard.press("Home");
  for (let i = 0; i < n; i++) await page.keyboard.press(".");
}

/** Sayfanın tamamı ya da bir öğenin çevresi (kenar boşluğuyla). */
export async function shot(page, name, target, pad = 0, area) {
  const path = `${OUT}${name}.png`;
  const viewport = page.viewportSize();
  if (area) {
    await page.screenshot({ path, clip: area });
  } else if (!target) {
    await page.screenshot({ path });
  } else {
    const locator = typeof target === "string" ? page.locator(target).first() : target;
    const box = await locator.boundingBox();
    const x = Math.max(0, box.x - pad);
    const y = Math.max(0, box.y - pad);
    const clip = {
      x,
      y,
      width: Math.min(viewport.width - x, box.width + pad * 2),
      height: Math.min(viewport.height - y, box.height + pad * 2),
    };
    await page.screenshot({ path, clip });
  }
  console.log("  ", name);
}

/** Birkaç öğeyi birlikte kapsayan alan. */
export async function shotAround(page, name, locators, pad = 12) {
  const viewport = page.viewportSize();
  const boxes = (await Promise.all(locators.map((l) => l.first().boundingBox()))).filter(Boolean);
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad);
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - pad);
  const right = Math.min(viewport.width, Math.max(...boxes.map((b) => b.x + b.width)) + pad);
  const bottom = Math.min(viewport.height, Math.max(...boxes.map((b) => b.y + b.height)) + pad);
  await shot(page, name, null, 0, { x, y, width: right - x, height: bottom - y });
}

/**
 * Görüntünün üstüne numaralı işaretler koyar: her öğe için `{ target, n, at }`; `at` işaretin
 * öğeye göre yeri ("left", "right", "top", "bottom", "center", "top-left"...). `box: true`
 * öğenin çevresine çerçeve de çizer. Görüntüden sonra `clearMarks` ile kaldırılır.
 */
export async function mark(page, items) {
  const resolved = [];
  for (const item of items) {
    const locator = typeof item.target === "string" ? page.locator(item.target) : item.target;
    const box = item.point
      ? { x: item.point.x, y: item.point.y, width: 0, height: 0 }
      : await locator.first().boundingBox();
    if (!box) throw new Error(`mark: no box for ${item.n ?? "frame"}`);
    resolved.push({ ...item, target: undefined, box });
  }
  await page.evaluate((list) => {
    const layer = document.createElement("div");
    layer.className = "guide-marks";
    layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
    const R = 12;
    for (const item of list) {
      const { x, y, width: w, height: h } = item.box;
      if (!item.point && (item.frame || item.n === undefined)) {
        const f = document.createElement("div");
        f.style.cssText = `position:absolute;left:${x - 3}px;top:${y - 3}px;width:${w + 6}px;height:${h + 6}px;border:2.5px solid #e8590c;border-radius:6px;box-shadow:0 0 0 2px rgba(255,255,255,.8)`;
        layer.appendChild(f);
      }
      if (item.n === undefined) continue;
      const at = item.at ?? "left";
      const cx = at.includes("left") ? x - R - 4 : at.includes("right") ? x + w + R + 4 : x + w / 2;
      const cy = at.startsWith("top")
        ? y - R - 4
        : at.startsWith("bottom")
          ? y + h + R + 4
          : y + h / 2;
      const c = document.createElement("div");
      c.textContent = String(item.n);
      c.style.cssText = `position:absolute;left:${Math.max(2, cx - R)}px;top:${Math.max(2, cy - R)}px;width:${2 * R}px;height:${2 * R}px;border-radius:50%;background:#e8590c;color:#fff;font:700 13px/24px Segoe UI,Arial,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff,0 1px 4px rgba(0,0,0,.35)`;
      layer.appendChild(c);
    }
    document.body.appendChild(layer);
  }, resolved);
}

export async function clearMarks(page) {
  await page.evaluate(() => document.querySelectorAll(".guide-marks").forEach((e) => e.remove()));
}

/** İşaretleyip görüntü alır, sonra işaretleri kaldırır. */
export async function shotMarked(page, name, items, target, pad = 0, area) {
  await mark(page, items);
  await shot(page, name, target, pad, area);
  await clearMarks(page);
}

/** Bir öğeyi kenar boşluğuyla kapsayan alan (shot'a `area` olarak). */
export async function areaOf(page, locators, pad = 12) {
  const viewport = page.viewportSize();
  const list = Array.isArray(locators) ? locators : [locators];
  const boxes = (await Promise.all(list.map((l) => l.first().boundingBox()))).filter(Boolean);
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad);
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - pad);
  const right = Math.min(viewport.width, Math.max(...boxes.map((b) => b.x + b.width)) + pad);
  const bottom = Math.min(viewport.height, Math.max(...boxes.map((b) => b.y + b.height)) + pad);
  return { x, y, width: right - x, height: bottom - y };
}
