import { expect, test, type Page } from "@playwright/test";

// Çizilen warp ağı (ADR 0089): resmin üstüne çizgi çiz, sonra bük.

const tool = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Tools" })
    .getByRole("button", { name, exact: true })
    .click();

test("draw a mesh over an imported picture and bend it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kare.tourSeen", "true"));
  await page.goto("/");
  await page.getByRole("navigation", { name: "Tools" }).waitFor();
  // 400 × 200 saydam zeminde yatay bir kol.
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 400;
    const g = canvas.getContext("2d") as CanvasRenderingContext2D;
    const paint = g.createLinearGradient(0, 0, 800, 0);
    paint.addColorStop(0, "#2a6df4");
    paint.addColorStop(1, "#f45d2a");
    g.fillStyle = paint;
    g.beginPath();
    g.roundRect(20, 150, 760, 100, 50);
    g.fill();
    g.fillStyle = "#fff";
    for (let x = 80; x < 760; x += 60) g.fillRect(x, 170, 8, 60);
    return canvas.toDataURL().split(",")[1] ?? "";
  });
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "Import", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Image \(/ }).click();
  await (
    await chooser
  ).setFiles({ name: "arm.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(
    page.locator(".layer-list [role=treeitem]").filter({ hasText: "arm" }),
  ).toBeVisible();

  const bar = page.getByRole("toolbar", { name: "Tool options" });
  await tool(page, "Warp");
  await expect(bar).toContainText("Click along the parts");
  const box = await page.locator(".canvas-area").boundingBox();
  if (!box) throw new Error("tuval yok");
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  // Üst kenar, sonra alt kenar; aralarında çapraz çizgi gerekmez.
  for (const [dx, dy] of [
    [-190, -30],
    [-60, -30],
    [60, -30],
    [190, -30],
    [190, 30],
    [60, 30],
    [-60, 30],
    [-190, 30],
    [-190, -30],
  ] as const) {
    await page.mouse.click(c.x + dx, c.y + dy);
    await page.waitForTimeout(30);
  }
  await expect(bar).toContainText("8 points");
  // Aynı araçla ileri karede: sürüklemek büker ve anahtar yazar.
  await page.keyboard.press("Escape");
  for (let i = 0; i < 12; i++) await page.keyboard.press(".");
  await expect(bar.getByRole("spinbutton", { name: "Soft radius" })).toBeVisible();
  const drag = async (from: [number, number], to: [number, number]) => {
    await page.mouse.move(c.x + from[0], c.y + from[1]);
    await page.mouse.down();
    await page.mouse.move(c.x + to[0], c.y + to[1], { steps: 5 });
    await page.mouse.up();
  };
  await drag([190, -30], [90, -160]);
  await drag([190, 30], [150, -160]);
  const undo = page.getByRole("button", { name: /^Undo/ });
  await expect.poll(() => undo.getAttribute("title")).toContain("Move mesh points");
  await expect(page.locator(".timeline")).toContainText("Warp");
  // 0. karede resim düz durur, ağ yeniden çizilebilir.
  await page.keyboard.press("Home");
  await expect(bar).toContainText("8 points");
});

test("More layer types → Warp starts with drawn lines; the grid is a choice", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kare.tourSeen", "true"));
  await page.goto("/");
  await page.getByRole("navigation", { name: "Tools" }).waitFor();
  const bar = page.getByRole("toolbar", { name: "Tool options" });
  await page.getByRole("button", { name: /More layer types/ }).click();
  await page.getByRole("menuitem", { name: /^Warp/ }).click();
  await expect(bar).toContainText("Click along the parts of Layer 1");
  const box = await page.locator(".canvas-area").boundingBox();
  if (!box) throw new Error("tuval yok");
  for (const dx of [-100, 0, 100]) {
    await page.mouse.click(box.x + box.width / 2 + dx, box.y + box.height / 2);
  }
  await expect(bar).toContainText("3 points");
  // Izgara panelden gelir; üst çubuktan yeniden çizime dönülür.
  await page.getByRole("button", { name: "Use a grid" }).click();
  await expect(page.getByRole("spinbutton", { name: "Columns" })).toBeVisible();
  await bar.getByRole("button", { name: "Draw lines instead of the grid" }).click();
  await expect(bar).toContainText("Click along the parts of Layer 1");
});
