import { expect, test, type Page } from "@playwright/test";
import { writePsd } from "ag-psd";

// Temel iş akışı her tarayıcıda: çiz, anahtar kare oluştur, .kare olarak kaydet, yeni bir
// pencerede aç, PNG dışa aktar. Dosya penceresi (File System Access API) otomatikleşemediği
// için yalnızca Chromium'da olan bu API kapatılır; tüm tarayıcılar indirme/dosya seçme yolunu
// kullanır (Firefox ve Safari'de zaten böyledir). İndirilen dosya, kare'nin indirmeyi başlattığı
// yerde (indirme bağlantısının tıklanması) sayfanın içinde yakalanır: WebDriver BiDi ile
// sürülen Firefox Playwright'ın indirme denetimini desteklemiyor.

async function openApp(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w["showSaveFilePicker"];
    delete w["showOpenFilePicker"];
    localStorage.setItem("kare.tourSeen", "true");
    const downloads: { name: string; base64: string }[] = [];
    w["__downloads"] = downloads;
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (!this.download) return click.call(this);
      const name = this.download;
      void fetch(this.href)
        .then((r) => r.arrayBuffer())
        .then((buffer) => {
          let binary = "";
          for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
          downloads.push({ name, base64: btoa(binary) });
        });
    };
  });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();
}

/** Tuvalin ortasına göre (dx, dy) piksel kaydırılmış nokta. */
async function canvasPoint(page: Page, dx: number, dy: number) {
  const box = await page.getByLabel("Drawing canvas").boundingBox();
  if (!box) throw new Error("canvas not visible");
  return { x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 + dy };
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

/** `action` sırasında kare'nin indirdiği dosya. */
async function download(page: Page, action: () => Promise<void>) {
  const count = () =>
    page.evaluate(() => (window as unknown as { __downloads: unknown[] }).__downloads.length);
  const before = await count();
  await action();
  await expect.poll(count, { timeout: 30_000 }).toBeGreaterThan(before);
  const file = await page.evaluate(
    (i) =>
      (window as unknown as { __downloads: { name: string; base64: string }[] }).__downloads[i],
    before,
  );
  if (!file) throw new Error("no download");
  return { name: file.name, buffer: Buffer.from(file.base64, "base64") };
}

const undoTitle = (page: Page) => page.getByRole("button", { name: "Undo" }).getAttribute("title");

test("draw, animate, save, reopen and export", async ({ page, browser }) => {
  await openApp(page);

  // Dikdörtgen çiz.
  await page.getByRole("button", { name: "Rectangle" }).click();
  await drag(page, await canvasPoint(page, -80, -60), await canvasPoint(page, 80, 60));
  await expect.poll(() => undoTitle(page)).toContain("Add shape");

  // 12. karede katmanı taşı: otomatik anahtar.
  for (let i = 0; i < 12; i++) await page.keyboard.press(".");
  await page.getByRole("button", { name: "Transform Layer" }).click();
  // Ortadaki pivot tutamacından uzakta, şeklin içinden tut.
  await drag(page, await canvasPoint(page, 40, 30), await canvasPoint(page, 160, 70));
  await expect.poll(() => undoTitle(page)).toContain("Transform layer");
  await expect(page.locator(".timeline .key").first()).toBeVisible();
  const keysBefore = await page.locator(".timeline .key").count();
  expect(keysBefore).toBeGreaterThan(0);

  // Kaydet (.kare indirilir).
  const saved = await download(page, () => page.keyboard.press("Control+S"));
  expect(saved.name).toMatch(/\.kare$/);

  // Yeni bir pencerede (boş otomatik kayıt) dosyayı aç.
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const other = await context.newPage();
  await openApp(other);
  const choosing = other.waitForEvent("filechooser");
  await other.getByRole("menuitem", { name: "File" }).click();
  await other.getByRole("menuitem", { name: /^Open…/ }).click();
  await (
    await choosing
  ).setFiles({
    name: saved.name,
    mimeType: "application/zip",
    buffer: saved.buffer,
  });
  await expect(other.getByText(`Opened ${saved.name}.`)).toBeVisible();
  await expect(other.locator(".timeline .key")).toHaveCount(keysBefore);

  // PNG dizisi olarak dışa aktar: yalnızca canlandırılan kareler. Varsayılan belgenin 240 karesi
  // (1920×1080) GitHub'ın makinesinde Firefox ile 30 saniyeye sığmıyor.
  await other.getByRole("menuitem", { name: "File" }).click();
  await other.getByRole("menuitem", { name: "Export", exact: true }).click();
  await other.getByRole("menuitem", { name: /^Export Options…/ }).click();
  const exportDialog = other.getByRole("dialog", { name: "Export" });
  await exportDialog.getByLabel("PNG sequence (.zip)").check();
  await exportDialog.getByLabel("Frames").selectOption("range");
  await exportDialog.getByRole("spinbutton", { name: "From" }).fill("1");
  await exportDialog.getByRole("spinbutton", { name: "From" }).press("Enter");
  await exportDialog.getByRole("spinbutton", { name: "To" }).fill("13");
  await exportDialog.getByRole("spinbutton", { name: "To" }).press("Enter");
  await expect(exportDialog.getByText(/13 frames \(1–13\)/)).toBeVisible();
  const exported = await download(other, () =>
    exportDialog.getByRole("button", { name: "Export" }).click(),
  );
  expect(exported.name).toMatch(/\.zip$/);
  // Zip dosyası "PK" ile başlar.
  expect(exported.buffer.subarray(0, 2).toString()).toBe("PK");
  await context.close();
});

test("example projects open from the Help menu", async ({ page }) => {
  await openApp(page);
  for (const title of ["Bouncing Ball", "Waving Arm", "Head Turn", "Camera Pan"]) {
    await page.getByRole("menuitem", { name: "Help" }).click();
    await page.getByRole("menuitem", { name: `Open Example: ${title}` }).click();
    await expect(page.getByText(`Opened the ${title} example.`)).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(title));
  }
});

test("New asks in the app (not a browser dialog) and starts an empty document", async ({
  page,
}) => {
  await openApp(page);
  // Tarayıcı penceresi açılırsa test başarısız olsun: bazı gömülü tarayıcılar onları hiç göstermez.
  page.on("dialog", (dialog) => {
    throw new Error(`Unexpected browser dialog: ${dialog.message()}`);
  });
  await page.getByRole("button", { name: "New vector layer" }).click();
  await expect(page.locator(".layer-panel .layer-row")).toHaveCount(2);
  await page.getByRole("menuitem", { name: "File" }).click();
  await page.getByRole("menuitem", { name: "New", exact: true }).click();
  const ask = page.getByRole("alertdialog");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".layer-panel .layer-row")).toHaveCount(2);
  await page.getByRole("menuitem", { name: "File" }).click();
  await page.getByRole("menuitem", { name: "New", exact: true }).click();
  await ask.getByRole("button", { name: "Discard changes" }).click();
  await expect(page.locator(".layer-panel .layer-row")).toHaveCount(1);
  await expect(page).toHaveTitle(/^Untitled project — kare$/);
});

test("Import SVG adds its groups as layers in a group", async ({ page }) => {
  await openApp(page);
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100">' +
    '<g id="Body"><rect width="80" height="60" fill="#3a7"/></g>' +
    '<g id="Head"><circle cx="150" cy="40" r="30" fill="#fc4"/></g></svg>';
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "File" }).click();
  await page.getByRole("menuitem", { name: "Import", exact: true }).click();
  await page.getByRole("menuitem", { name: /^SVG Drawing/ }).click();
  await (
    await choosing
  ).setFiles({ name: "robot.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg) });
  await expect(page.getByText("Imported robot.svg.")).toBeVisible();
  const rows = page.locator(".layer-panel .layer-row");
  await expect(rows.filter({ hasText: "robot" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Body" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Head" })).toHaveCount(1);
  expect(await undoTitle(page)).toContain("Import SVG");
});

test("Import PSD shows what it will add, builds bones from tags and adds the layers", async ({
  page,
}) => {
  await openApp(page);
  const px = (w: number, h: number) =>
    ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4).fill(200),
    }) as unknown as ImageData;
  const psd = writePsd(
    {
      width: 200,
      height: 100,
      children: [
        { name: "Sky", left: 0, top: 0, imageData: px(200, 100) },
        {
          name: "Hero [bone]",
          children: [{ name: "Arm", left: 20, top: 30, imageData: px(40, 10) }],
        },
      ],
    },
    { generateThumbnail: false },
  );
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "File" }).click();
  await page.getByRole("menuitem", { name: "Import", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Photoshop Layers/ }).click();
  await (
    await choosing
  ).setFiles({
    name: "scene.psd",
    mimeType: "image/vnd.adobe.photoshop",
    buffer: Buffer.from(psd),
  });
  // Pencere neyin kurulacağını gösterir (v2.3).
  const dialog = page.getByRole("dialog", { name: "Import scene.psd" });
  await expect(dialog.getByText("2 pictures")).toBeVisible();
  await expect(dialog.getByText("1 bone")).toBeVisible();
  await dialog.getByRole("button", { name: "Import" }).click();
  await expect(page.getByText(/Imported scene.psd. It has 1 bone/)).toBeVisible();
  const rows = page.locator(".layer-panel .layer-row");
  for (const name of ["scene", "Sky", "Hero", "Arm"]) {
    await expect(rows.filter({ hasText: name })).not.toHaveCount(0);
  }
  expect(await undoTitle(page)).toContain("Import PSD");
});

test("export a frame range, and each layer comp as its own file", async ({ page }) => {
  await openApp(page);
  // İki katman, iki düzen: "Back" yalnız alttaki, "All" ikisi.
  await page.getByRole("button", { name: "New vector layer" }).click();
  // Katman düzenleri Layer menüsünden açılan yüzen panelde (v2.2).
  await page.getByRole("menuitem", { name: "Layer", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Layer Comps…/ }).click();
  await page.getByRole("button", { name: "Save visible layers as comp" }).click();
  await page.keyboard.press("Enter");
  const top = page.locator(".layer-panel .layer-row").first();
  await top.getByRole("button", { name: "Hide" }).click();
  await page.getByRole("button", { name: "Save visible layers as comp" }).click();
  await page.keyboard.press("Enter");

  await page.getByRole("menuitem", { name: "File" }).click();
  await page.getByRole("menuitem", { name: "Export", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export Options…/ }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  await dialog.getByLabel("PNG sequence (.zip)").check();
  await dialog.getByLabel("Frames").selectOption("range");
  await dialog.getByRole("spinbutton", { name: "From" }).fill("2");
  await dialog.getByRole("spinbutton", { name: "From" }).press("Enter");
  await dialog.getByRole("spinbutton", { name: "To" }).fill("4");
  await dialog.getByRole("spinbutton", { name: "To" }).press("Enter");
  await expect(dialog.getByText(/3 frames \(2–4\)/)).toBeVisible();
  const range = await download(page, () => dialog.getByRole("button", { name: "Export" }).click());
  expect(range.name).toMatch(/-frames-2-4-png\.zip$/);
  // Her dosya adı zip'te iki kez geçer (yerel başlık ve merkezi dizin).
  const names = range.buffer.toString("latin1").match(/kare_\d+\.png/g) ?? [];
  expect(new Set(names)).toEqual(new Set(["kare_0002.png", "kare_0003.png", "kare_0004.png"]));

  const count = () =>
    page.evaluate(() => (window as unknown as { __downloads: unknown[] }).__downloads.length);
  const before = await count();
  await dialog.getByLabel("Layers").selectOption("each");
  await dialog.getByRole("button", { name: "Export" }).click();
  await expect(dialog.getByText(/Downloaded 2 files/)).toBeVisible({ timeout: 30_000 });
  await expect.poll(count).toBe(before + 2);
});

test("export a single-file web page that plays, and a Lottie file", async ({ page, browser }) => {
  await openApp(page);
  await page.getByRole("menuitem", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "Open Example: Bouncing Ball" }).click();
  await page.getByRole("menuitem", { name: "File" }).click();
  await page.getByRole("menuitem", { name: "Export", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export Options…/ }).click();
  const dialog = page.getByRole("dialog", { name: "Export" });

  await dialog.getByLabel("Web page (.html, with player)").check();
  const html = await download(page, () => dialog.getByRole("button", { name: "Export" }).click());
  expect(html.name).toBe("Bouncing Ball.html");

  // İndirilen sayfa ayrı bir sekmede, sunucusuz açılır ve oynar.
  const context = await browser.newContext();
  const viewer = await context.newPage();
  const errors: string[] = [];
  viewer.on("pageerror", (e) => errors.push(e.message));
  await viewer.setContent(html.buffer.toString("utf8"));
  await expect(viewer).toHaveTitle("Bouncing Ball — kare player");
  await expect(viewer.locator(".player-message")).toBeHidden();
  await expect(viewer.locator(".player-time")).not.toHaveText("0 / 0");
  // Tuvalde boya var (top çizildi).
  const painted = await viewer.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return 0;
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 0) count++;
    return count;
  });
  expect(painted).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await context.close();

  await dialog.getByLabel("Lottie (.json)").check();
  const lottie = await download(page, () => dialog.getByRole("button", { name: "Export" }).click());
  expect(lottie.name).toBe("Bouncing Ball-lottie.json");
  const json = JSON.parse(lottie.buffer.toString("utf8")) as { op: number; layers: unknown[] };
  // 1..47 (0. kare kurulum karesi dışarıda; örneğin son karesi 47, v2.27).
  expect(json.op).toBe(47);
  expect(json.layers).toHaveLength(2);
});

test("every control has an accessible name and keyboard focus is visible", async ({ page }) => {
  await openApp(page);
  const unnamed = await page
    .locator("button:visible, input:visible, select:visible, textarea:visible")
    .evaluateAll((elements) =>
      elements
        .filter((el) => {
          const labelled =
            el.getAttribute("aria-label") ||
            el.getAttribute("aria-labelledby") ||
            el.getAttribute("title") ||
            (el as HTMLInputElement).labels?.length ||
            el.closest("label") ||
            (el.textContent ?? "").trim();
          return !labelled;
        })
        .map((el) => el.outerHTML.slice(0, 120)),
    );
  expect(unnamed).toEqual([]);

  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const el = document.activeElement;
    return el && el !== document.body ? getComputedStyle(el).outlineStyle : null;
  });
  expect(outline).not.toBe("none");
});

test("Space plays and pauses, like Enter", async ({ page }) => {
  await openApp(page);
  // Gerçek kullanımdaki gibi önce sayfaya tıklanır (WebKit, odaksız sayfaya tuş iletmez).
  const empty = await canvasPoint(page, 300, 200);
  await page.mouse.click(empty.x, empty.y);
  const play = page.locator('[aria-label="Play"], [aria-label="Pause"]').first();
  await page.keyboard.press("Space");
  await expect(play).toHaveAttribute("aria-label", "Pause");
  await page.keyboard.press("Space");
  await expect(play).toHaveAttribute("aria-label", "Play");
  // Odaktaki düğmede de Space yalnızca oynatır (düğmeye ayrıca basılmaz).
  await play.click();
  await expect(play).toHaveAttribute("aria-label", "Pause");
  await page.keyboard.press("Space");
  await expect(play).toHaveAttribute("aria-label", "Play");
});
