import { expect, test, type Page } from "@playwright/test";

// Kullanım incelemesinin düzeltmeleri (ADR 0085).

async function open(page: Page, title?: string) {
  await page.addInitScript(() => localStorage.setItem("kare.tourSeen", "true"));
  await page.goto("/");
  await page.getByRole("navigation", { name: "Tools" }).waitFor();
  if (!title) return;
  await page.getByRole("menuitem", { name: "Help", exact: true }).click();
  await page.getByRole("menuitem", { name: `Open Example: ${title}` }).click();
  await expect(page.getByText(`Opened the ${title} example`).first()).toBeVisible();
}
const layer = (page: Page, name: string) =>
  page.locator(".layer-list [role=treeitem]").filter({ hasText: name }).first();
const tool = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Tools" })
    .getByRole("button", { name, exact: true })
    .click();

test("the timeline follows the playhead and zooms", async ({ page }) => {
  await open(page);
  const scroll = page.locator(".timeline-scroll");
  const head = async () => {
    const [view, line] = [
      await scroll.boundingBox(),
      await page.locator(".playhead").boundingBox(),
    ];
    if (!view || !line) throw new Error("zaman çizelgesi yok");
    return line.x >= view.x && line.x <= view.x + view.width;
  };
  // Sayfa yeni açıldı: tuşlar dinlenmeye başlayana dek basış boşa gidebilir.
  await expect(async () => {
    await page.keyboard.press("End");
    expect(await scroll.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  }).toPass();
  await expect.poll(head).toBe(true);
  await page.keyboard.press("Home");
  await expect.poll(head).toBe(true);

  const width = () => page.locator(".timeline-content").evaluate((el) => el.clientWidth);
  const before = await width();
  await page.getByRole("button", { name: "Fit timeline" }).click();
  const view = await scroll.evaluate((el) => el.clientWidth);
  expect(Math.abs((await width()) - view)).toBeLessThan(3);
  await scroll.hover({ position: { x: 100, y: 10 } });
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -400);
  await page.keyboard.up("Control");
  await expect.poll(width).toBeGreaterThan(view);
  expect(before).toBeGreaterThan(view);
});

test("every tool fits in a short window", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await open(page);
  const bar = page.getByRole("navigation", { name: "Tools" });
  const [inner, outer] = await bar.evaluate((el) => [el.scrollHeight, el.clientHeight]);
  expect(inner).toBeLessThanOrEqual(outer ?? 0);
});

test("bone tools take you to the skeleton; clicking a drawing selects its layer", async ({
  page,
}) => {
  await open(page, "Waving Arm");
  await layer(page, "Arm").click();
  await tool(page, "Manipulate Bones");
  await expect(layer(page, "Skeleton")).toHaveAttribute("aria-selected", "true");

  await tool(page, "Select");
  const canvas = await page.getByLabel("Drawing canvas").boundingBox();
  if (!canvas) throw new Error("tuval yok");
  // Sayfanın ortasının altında gövde var.
  await page.mouse.click(canvas.x + canvas.width * 0.42, canvas.y + canvas.height * 0.7);
  await expect(layer(page, "Body")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".options-bar")).toContainText("1 shape");
});

test("a drawing outside the skeleton can be put in and bound; Shift+N offers frame-by-frame", async ({
  page,
}) => {
  await open(page);
  await tool(page, "Shapes");
  const canvas = await page.getByLabel("Drawing canvas").boundingBox();
  if (!canvas) throw new Error("tuval yok");
  const at = (x: number, y: number) =>
    [canvas.x + canvas.width * x, canvas.y + canvas.height * y] as const;
  await page.mouse.move(...at(0.35, 0.45));
  await page.mouse.down();
  await page.mouse.move(...at(0.65, 0.55), { steps: 5 });
  await page.mouse.up();

  await tool(page, "Add Bone");
  await page.getByRole("button", { name: /^New bone layer for/ }).click();
  await expect(layer(page, "Skeleton 1")).toHaveAttribute("aria-selected", "true");

  await layer(page, "Layer 1").click();
  await page.keyboard.press("Shift+N");
  await page.getByRole("button", { name: "Make it frame-by-frame" }).click();
  await expect(layer(page, "Frame by frame")).toBeVisible();
});

test("several layers: select with Ctrl and Shift, group and delete together", async ({ page }) => {
  await open(page, "Waving Arm");
  const rows = page.locator(".layer-list [role=treeitem]");
  await layer(page, "Body").click();
  await layer(page, "Skeleton").click({ modifiers: ["Control"] });
  await expect(page.locator(".layer-row.marked")).toHaveCount(2);
  await layer(page, "Body").click({ button: "right" });
  await expect(page.locator(".context-heading").first()).toHaveText("2 layers");
  await page.locator('.context-menu [data-label="Group"]').click();
  await expect(layer(page, "Group")).toHaveAttribute("aria-selected", "true");
  await expect(rows).toHaveCount(4);
  await page.keyboard.press("Control+z");
  await expect(rows).toHaveCount(3);

  await layer(page, "Skeleton").click();
  await layer(page, "Body").click({ modifiers: ["Shift"] });
  await expect(page.locator(".layer-row.marked")).toHaveCount(3);
  await layer(page, "Arm").click({ button: "right" });
  await page.locator('.context-menu [data-label="Delete"]').click();
  await expect(rows).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(rows).toHaveCount(3);
});

test("File → Import and Export open a submenu with the formats", async ({ page }) => {
  await open(page, "Bouncing Ball");
  const bar = page.getByRole("menubar");
  const item = (name: string | RegExp) => bar.getByRole("menuitem", { name, exact: true });
  const submenu = (name: string) => bar.getByRole("menu", { name, exact: true });

  // Fare: üzerine gelmek yeter; öteki alt menüye geçince ilki kapanır.
  await item("File").click();
  await item("Import").hover();
  await expect(submenu("Import").getByRole("menuitem")).toHaveCount(8);
  await item("Export").hover();
  await expect(submenu("Import")).toHaveCount(0);
  await submenu("Export")
    .getByRole("menuitem", { name: /^Sprite sheet/ })
    .click();
  const dialog = page.getByRole("dialog", { name: "Export" });
  await expect(dialog.getByRole("radio", { name: /^Sprite sheet/ })).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "Transparent background" })).toBeChecked();
  await page.keyboard.press("Escape");

  // Klavye: → alt menüyü açar, ← kapatır ve satıra döner; Enter seçer.
  await item("File").click();
  for (let i = 0; i < 20; i++) {
    if (await item("Export").evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("ArrowDown");
  }
  await page.keyboard.press("ArrowRight");
  // Tarayıcı video kodlayamıyorsa (WebKit) MP4 soluktur; odak ilk etkin satıra gelir.
  await expect(submenu("Export").locator("[role=menuitem]:enabled").first()).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(submenu("Export")).toHaveCount(0);
  await expect(item("Export")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await submenu("Export").getByRole("menuitem", { name: /^GIF/ }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("radio", { name: "GIF" })).toBeChecked();
});

test("the timeline reaches the right edge, under the side panel", async ({ page }) => {
  await open(page);
  const timeline = page.locator(".timeline");
  const panel = page.locator(".panel-column");
  const edges = async () => {
    const [t, p] = [await timeline.boundingBox(), await panel.boundingBox()];
    if (!t || !p) throw new Error("yerleşim yok");
    return { t, p };
  };
  const { t, p } = await edges();
  const width = page.viewportSize()?.width ?? 0;
  expect(Math.round(t.x + t.width)).toBe(width);
  expect(p.y + p.height).toBeLessThanOrEqual(t.y + 1);
  // Çizelge yükselince panel kısalır, üst üste binmezler.
  const splitter = page.getByRole("separator", { name: "Resize timeline" });
  await splitter.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowUp");
  const after = await edges();
  expect(after.t.height).toBeGreaterThan(t.height);
  expect(after.p.y + after.p.height).toBeLessThanOrEqual(after.t.y + 1);
});
