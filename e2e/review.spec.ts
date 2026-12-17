import { expect, test, type Page } from "@playwright/test";

// Gözden geçirmede (v2.10.1) bulunan hataların düzeltmeleri.

async function open(page: Page, extra: Record<string, string> = {}) {
  await page.addInitScript((prefs) => {
    localStorage.setItem("kare.tourSeen", "true");
    for (const [k, v] of Object.entries(prefs)) localStorage.setItem(k, v);
  }, extra);
  await page.goto("/");
  await expect(page.getByRole("menubar")).toBeVisible();
}

async function menu(page: Page, title: string, item: string | RegExp) {
  await page.getByRole("menubar").getByRole("menuitem", { name: title, exact: true }).click();
  // Aç/kapat öğeleri onay işaretli (menuitemcheckbox).
  const popup = page.getByRole("menu");
  await popup
    .getByRole("menuitem", { name: item })
    .or(popup.getByRole("menuitemcheckbox", { name: item }))
    .click();
}

async function waving(page: Page) {
  await menu(page, "Help", "Open Example: Waving Arm");
  await expect(page.getByText("Opened the Waving Arm example.")).toBeVisible();
}

test("Esc closes a floating panel and dialogs right after they open", async ({ page }) => {
  await open(page, { "kare.tabletLayout": JSON.stringify("off") });
  await waving(page);
  await menu(page, "Layer", "Blend & Effects…");
  const panel = page.getByRole("dialog", { name: "Blend & Effects" });
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);

  await menu(page, "Help", /^Keyboard Shortcuts…/);
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toHaveCount(0);

  await menu(page, "File", "Export");
  await page.getByRole("menuitem", { name: /^Export Options…/ }).click();
  await expect(page.getByRole("dialog", { name: "Export" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Export" })).toHaveCount(0);
});

test("tools explain why they can't work on the active layer; Rotate doesn't", async ({ page }) => {
  await open(page, { "kare.tabletLayout": JSON.stringify("off") });
  await waving(page);
  const tools = page.getByRole("navigation", { name: "Tools" });
  const warning = page.locator(".options-bar .hint.warn");
  // Örnekte iskelet seçili: Blob ve Erase önceden sessizce hiçbir şey yapmıyordu.
  for (const name of ["Blob", "Erase", "Gradient", "Hide Edge", "Delete Edge", "Magnet"]) {
    await tools.getByRole("button", { name, exact: true }).click();
    await expect(warning, name).toContainText("Pick the layer inside Skeleton");
  }
  // Rotate katmanı döndürür: vektör katmanı uyarısı yok.
  await tools.getByRole("button", { name: "Rotate", exact: true }).click();
  await expect(warning).toHaveCount(0);
});

test.describe("tablet", () => {
  test.use({ hasTouch: true, viewport: { width: 1366, height: 1024 } });

  test("Window → Toggle History opens the drawer with the history", async ({ page }) => {
    await open(page, { "kare.tabletLayout": JSON.stringify("on") });
    await expect(page.locator(".history-panel")).toHaveCount(0);
    await menu(page, "Window", /^Toggle History/);
    await expect(page.locator(".panel-column.drawer .history-panel")).toBeVisible();
    await expect(page.getByRole("button", { name: "Layers and settings" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("fingers don't zoom while the pen is drawing", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Pen and touch go through Chrome's DevTools protocol");
    await open(page, { "kare.tabletLayout": JSON.stringify("off") });
    await page.getByRole("button", { name: "Pencil" }).click();
    const box = await page.getByLabel("Drawing canvas").boundingBox();
    if (!box) throw new Error("no canvas");
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const zoom = page.locator(".canvas-zoom");
    const before = await zoom.textContent();
    const cdp = await page.context().newCDPSession(page);
    const pen = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number) =>
      cdp.send("Input.dispatchMouseEvent", {
        type,
        x,
        y: cy - 150,
        button: "left",
        buttons: type === "mouseReleased" ? 0 : 1,
        clickCount: 1,
        pointerType: "pen",
        force: 0.5,
      });
    await pen("mousePressed", cx - 100);
    await pen("mouseMoved", cx - 60);
    for (let i = 0; i <= 8; i++) {
      const half = 50 + i * 20;
      await cdp.send("Input.dispatchTouchEvent", {
        type: i === 0 ? "touchStart" : "touchMove",
        touchPoints: [
          { id: 11, x: cx - half, y: cy + 100 },
          { id: 12, x: cx + half, y: cy + 100 },
        ],
      });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await pen("mouseMoved", cx);
    await pen("mouseReleased", cx);
    expect(await zoom.textContent()).toBe(before);
  });
});
