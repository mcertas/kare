import { expect, test } from "@playwright/test";

// Kalem (v2.9): Chrome'un geliştirici protokolüyle gerçek "pen" olayları (basınç ve eğimle)
// gönderilir; Pencil'in çizdiği çizgi basınçla kalınlaşmalı. Protokol yalnızca Chromium'da var.

test("pen pressure makes the Pencil line thicker", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Pen events are sent through Chrome's DevTools protocol");
  await page.addInitScript(() => {
    localStorage.setItem("kare.tourSeen", "true");
    // Pikseller Canvas2D tuvalinden okunur.
    localStorage.setItem("kare.gpuDrawing", "false");
  });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();
  await page.getByRole("button", { name: "Pencil" }).click();
  // Pen ayarları seçenek çubuğunda.
  await expect(page.getByLabel("Pen pressure")).toHaveValue("medium");
  const width = page.getByRole("spinbutton", { name: "Width" });
  await width.fill("24");
  await width.press("Enter");

  const box = await page.getByLabel("Drawing canvas").boundingBox();
  if (!box) throw new Error("no canvas");
  const y = box.y + box.height / 2;
  const x0 = box.x + box.width * 0.25;
  const x1 = box.x + box.width * 0.75;
  const cdp = await page.context().newCDPSession(page);
  const pen = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number, force: number) =>
    cdp.send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      button: "left",
      buttons: type === "mouseReleased" ? 0 : 1,
      clickCount: 1,
      pointerType: "pen",
      force,
      tiltX: 0,
      tiltY: 0,
    });
  await pen("mousePressed", x0, 0.05);
  for (let i = 1; i <= 40; i++)
    await pen("mouseMoved", x0 + ((x1 - x0) * i) / 40, 0.05 + (0.95 * i) / 40);
  await pen("mouseReleased", x1, 1);
  await expect
    .poll(() => page.getByRole("button", { name: "Undo" }).getAttribute("title"))
    .toContain("Add shape");

  // Çizginin başında ve sonunda dikey kesitteki koyu piksel sayısı.
  const thickness = await page.evaluate(
    ({ xa, xb, left }) => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        'canvas[aria-label="Drawing canvas"]',
      );
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return null;
      const scale = canvas.width / canvas.getBoundingClientRect().width;
      const column = (x: number) => {
        const px = Math.round((x - left) * scale);
        const data = ctx.getImageData(px, 0, 1, canvas.height).data;
        let dark = 0;
        for (let i = 0; i < data.length; i += 4) if ((data[i] ?? 255) < 100) dark++;
        return dark / scale;
      };
      return { start: column(xa), end: column(xb) };
    },
    { xa: x0 + (x1 - x0) * 0.1, xb: x0 + (x1 - x0) * 0.9, left: box.x },
  );
  expect(thickness).not.toBeNull();
  expect(thickness?.end ?? 0).toBeGreaterThan((thickness?.start ?? 0) * 2);
});

test.describe("pen and touch", () => {
  test.use({ hasTouch: true });

  test("after the pen is used, touch doesn't draw and the pen button pans", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Pen events are sent through Chrome's DevTools protocol");
    await page.addInitScript(() => {
      localStorage.setItem("kare.tourSeen", "true");
      localStorage.setItem("kare.tabletLayout", JSON.stringify("off"));
    });
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();
    await page.getByRole("button", { name: "Pencil" }).click();
    const box = await page.getByLabel("Drawing canvas").boundingBox();
    if (!box) throw new Error("no canvas");
    const y = box.y + box.height / 2;
    const x0 = box.x + box.width * 0.3;
    const x1 = box.x + box.width * 0.7;
    const cdp = await page.context().newCDPSession(page);
    const pen = (
      type: "mousePressed" | "mouseMoved" | "mouseReleased",
      x: number,
      button: "left" | "right" = "left",
    ) =>
      cdp.send("Input.dispatchMouseEvent", {
        type,
        x,
        y,
        button,
        buttons: type === "mouseReleased" ? 0 : button === "left" ? 1 : 2,
        clickCount: 1,
        pointerType: "pen",
        force: 0.5,
      });
    const stroke = async (button: "left" | "right", dy = 0) => {
      await pen("mousePressed", x0, button);
      for (let i = 1; i <= 10; i++) await pen("mouseMoved", x0 + ((x1 - x0) * i) / 10 + dy, button);
      await pen("mouseReleased", x1, button);
    };
    const undo = page.getByRole("button", { name: "Undo" });
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y: y + 80 }],
      });
    const swipe = async () => {
      await touch("touchStart", x0);
      for (let i = 1; i <= 10; i++) await touch("touchMove", x0 + ((x1 - x0) * i) / 10);
      await touch("touchEnd", x1);
    };

    // Kalem görülmeden parmak çizer.
    await swipe();
    await expect.poll(() => undo.getAttribute("title")).toContain("Add shape");

    await stroke("left");
    await expect.poll(() => undo.getAttribute("title")).toContain("Add shape");

    // Kalem görüldükten sonra parmakla sürükleme (avuç içi gibi): çizmez.
    await swipe();

    // Kalemin yan düğmesiyle sürükleme: kaydırır, çizmez.
    await stroke("right");

    // Yalnızca iki adım var (parmak ve kalem): iki geri alma ile hepsi gider.
    await undo.click();
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(undo).toBeDisabled();
  });
});

test("Add Point: a click makes a corner, a drag makes a smooth point", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kare.tourSeen", "true"));
  await page.goto("/");
  const tools = page.getByRole("navigation", { name: "Tools" });
  await tools.waitFor();
  await tools.getByRole("button", { name: "Add Point", exact: true }).click();
  const box = await page.locator(".canvas-area").boundingBox();
  if (!box) throw new Error("tuval yok");
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.click(c.x - 150, c.y);
  await page.mouse.move(c.x, c.y - 100);
  await page.mouse.down();
  await page.mouse.move(c.x + 80, c.y - 100, { steps: 5 });
  await page.mouse.up();
  await page.mouse.click(c.x + 150, c.y);
  // Nokta ve kıvrımı tek adım: üç nokta üç geri alma adımıdır.
  const undo = page.getByRole("button", { name: /^Undo/ });
  for (let i = 0; i < 3; i++) await undo.click();
  await expect(undo).toBeDisabled();
});

test("Paint Brush strokes stay on screen after release, also when drawn fast", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("kare.tourSeen", "true");
    localStorage.setItem("kare.gpuDrawing", "false");
  });
  await page.goto("/");
  const tools = page.getByRole("navigation", { name: "Tools" });
  await tools.waitFor();
  await page.getByRole("button", { name: /More layer types/ }).click();
  await page.getByRole("menuitem", { name: /Raster layer/ }).click();
  await tools.getByRole("button", { name: "Paint Brush", exact: true }).click();
  const size = page.getByRole("spinbutton", { name: "Size" });
  await size.fill("30");
  await size.press("Enter");
  await page.waitForTimeout(200);
  // Her karede çizilen yerlerin koyu olup olmadığı izlenir: iz hiç kaybolmamalı.
  const result = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[aria-label="Drawing canvas"]');
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return null;
    const box = canvas.getBoundingClientRect();
    const scale = canvas.width / box.width;
    const cx = box.width / 2;
    const cy = box.height / 2;
    const fire = (type: string, x: number, y: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 3,
          pointerType: "mouse",
          isPrimary: true,
          button: type === "pointermove" ? -1 : 0,
          buttons: type === "pointerup" ? 0 : 1,
          clientX: box.left + x,
          clientY: box.top + y,
        }),
      );
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    const dark = (y: number) =>
      (ctx.getImageData(Math.round(cx * scale), Math.round(y * scale), 1, 1).data[0] ?? 255) < 100;
    const rows: number[] = [];
    let missing = 0;
    for (const y of [cy - 60, cy, cy + 60]) {
      fire("pointerdown", cx - 80, y);
      for (let i = 1; i <= 8; i++) fire("pointermove", cx - 80 + i * 20, y);
      fire("pointerup", cx + 80, y);
      rows.push(y);
      await frame();
      await frame();
      if (!rows.every(dark)) missing++;
    }
    for (let i = 0; i < 60; i++) {
      await frame();
      if (!rows.every(dark)) missing++;
    }
    return missing;
  });
  expect(result).toBe(0);
});
