import { expect, test, type Page } from "@playwright/test";

// Sağ tık menüleri (ADR 0083): tuval, katmanlar, klavye ve alt menüler.

async function openExample(page: Page, title = "Waving Arm") {
  await page.addInitScript(() => localStorage.setItem("kare.tourSeen", "true"));
  await page.goto("/");
  await page.getByRole("menuitem", { name: "Help", exact: true }).click();
  await page.getByRole("menuitem", { name: `Open Example: ${title}` }).click();
  await expect(page.getByText(`Opened the ${title} example`).first()).toBeVisible();
}

async function emptyProject(page: Page) {
  await page.addInitScript(() => localStorage.setItem("kare.tourSeen", "true"));
  await page.goto("/");
  await page.getByRole("navigation", { name: "Tools" }).waitFor();
}

const layer = (page: Page, name: string) =>
  page.locator(".layer-list [role=treeitem]").filter({ hasText: name }).first();
const pick = async (page: Page, name: string) =>
  page.locator(`.context-menu [data-label=${JSON.stringify(name)}]`).click();
const labels = (page: Page) =>
  page
    .locator(".context-menu")
    .first()
    .locator(":scope > [data-label]")
    .evaluateAll((all) => all.map((b) => (b as HTMLElement).dataset["label"]));

async function center(page: Page) {
  const box = await page.getByLabel("Drawing canvas").boundingBox();
  if (!box) throw new Error("tuval yok");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drag(page: Page, from: [number, number], to: [number, number]) {
  const c = await center(page);
  await page.mouse.move(c.x + from[0], c.y + from[1]);
  await page.mouse.down();
  await page.mouse.move(c.x + to[0], c.y + to[1], { steps: 6 });
  await page.mouse.up();
}
const rightClick = async (page: Page, x: number, y: number) => {
  const c = await center(page);
  await page.mouse.click(c.x + x, c.y + y, { button: "right" });
};
const tool = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Tools" })
    .getByRole("button", { name, exact: true })
    .click();

test("right-click a shape: it is selected and its commands work", async ({ page }) => {
  await emptyProject(page);
  await tool(page, "Rectangle");
  await drag(page, [-120, -40], [-40, 40]);
  await drag(page, [40, -40], [120, 40]);
  await tool(page, "Select");
  await rightClick(page, -80, 0);
  expect(await labels(page)).toEqual(
    expect.arrayContaining(["Cut", "Copy", "Duplicate", "Order", "Delete"]),
  );
  await expect(page.getByText("1 shape", { exact: true })).toBeVisible();
  await pick(page, "Delete");
  await expect(page.locator(".context-menu")).toHaveCount(0);
  // Silinen şeklin yerinde artık şekil menüsü değil, boş yer menüsü açılır.
  await rightClick(page, -80, 0);
  expect(await labels(page)).not.toContain("Order");
  expect(await labels(page)).toContain("New layer");
  await page.keyboard.press("Escape");
  await expect(page.locator(".context-menu")).toHaveCount(0);
});

test("an edge and a point have their own commands", async ({ page }) => {
  await emptyProject(page);
  await tool(page, "Rectangle");
  await drag(page, [-60, -40], [60, 40]);
  await tool(page, "Select");
  await rightClick(page, 0, -40);
  await pick(page, "Add point here");
  await expect(page.getByText("Points · 1 selected")).toBeVisible();
  await rightClick(page, 0, -40);
  expect(await labels(page)).toEqual(expect.arrayContaining(["Smooth", "Sharpen", "Open shape"]));
  await page.keyboard.press("Escape");
});

test("right-click a drawing on another layer and select its layer", async ({ page }) => {
  await openExample(page);
  await layer(page, "Body").click();
  const c = await center(page);
  const box = await page.getByLabel("Drawing canvas").boundingBox();
  if (!box) throw new Error("tuval yok");
  // Kolun üstü: bir satır aşağı doğru taranır (pencere boyutundan bağımsız).
  let found = false;
  for (let dx = 0; dx <= 200 && !found; dx += 12) {
    await page.mouse.click(c.x + dx, c.y - 60, { button: "right" });
    found = (await labels(page)).includes('Select layer "Arm"');
    if (!found) await page.keyboard.press("Escape");
  }
  expect(found).toBe(true);
  await pick(page, 'Select layer "Arm"');
  await expect(layer(page, "Arm")).toHaveAttribute("aria-selected", "true");
});

test("layer menu: select, rename, bind with a submenu and the keyboard", async ({ page }) => {
  await openExample(page);
  await layer(page, "Arm").click({ button: "right" });
  await expect(layer(page, "Arm")).toHaveAttribute("aria-selected", "true");
  // Klavye: B harfi "Bind to"ya gider, sağ ok alt menüyü açar, sol ok kapatır.
  await page.keyboard.press("b");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('.context-menu [data-label="Flexible (bends)"]')).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator('.context-menu [data-label="Bind to"]')).toBeFocused();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await page.locator(".layer-name-input").fill("Left arm");
  await page.keyboard.press("Enter");
  await expect(layer(page, "Left arm")).toBeVisible();

  // Alt menü fareyle de açılır; seçim tek geri alma adımıdır.
  await layer(page, "Left arm").click({ button: "right" });
  await page.locator('.context-menu [data-label="Bind to"]').hover();
  await pick(page, "Hand");
  await layer(page, "Left arm").click({ button: "right" });
  await page.locator('.context-menu [data-label="Bind to"]').hover();
  await expect(page.locator('.context-menu [data-label="Hand"]')).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("the empty part of the layer list adds layers", async ({ page }) => {
  await emptyProject(page);
  // Liste içeriği kadar uzundur: satırların altındaki boşluk panelin kendisidir.
  const panel = page.locator(".side-panel");
  const box = await panel.boundingBox();
  if (!box) throw new Error("panel yok");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 8, { button: "right" });
  await pick(page, "Bone layer");
  await expect(layer(page, "Skeleton 1")).toBeVisible();
});

test("bones: the same menu on the canvas and in the bone list", async ({ page }) => {
  await openExample(page);
  await layer(page, "Skeleton").click();
  const bone = (name: string) => page.locator(".bone-list .layer-row").filter({ hasText: name });
  await bone("Hand").click({ button: "right" });
  expect(await labels(page)).toEqual(
    expect.arrayContaining(["Rename", "Save pose", "Parent", "Pin bone", "Delete bone"]),
  );
  // 0. karede anahtar eklenmez: satır yok.
  expect(await labels(page)).not.toContain("Add key");
  await pick(page, "Delete bone");
  await expect(bone("Hand")).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(bone("Hand")).toHaveCount(1);
});

test("timeline: ruler, rows, markers and layer names have menus", async ({ page }) => {
  await openExample(page);
  const ruler = await page.locator(".ruler").boundingBox();
  if (!ruler) throw new Error("cetvel yok");
  const frameX = (n: number) => ruler.x + n * 12 + 6;
  await page.mouse.click(frameX(20), ruler.y + 6, { button: "right" });
  await expect(page.locator(".context-heading")).toHaveText("Frame 20");
  await pick(page, "Add marker here");
  await page.getByRole("textbox", { name: "Label" }).fill("Wave");
  await page.keyboard.press("Enter");
  const marker = page.locator(".marker", { hasText: "Wave" });
  await marker.click({ button: "right" });
  await pick(page, "Delete");
  await expect(marker).toHaveCount(0);

  await page.mouse.click(frameX(30), ruler.y + 6, { button: "right" });
  await pick(page, "End the animation here");
  await expect(page.locator(".frame-readout")).toContainText("30 / 30");

  // Boş satır: o satırın katmanı etkin olur ve anahtar oraya yazılır.
  const body = await page.locator(".track.summary").nth(1).boundingBox();
  if (!body) throw new Error("satır yok");
  await page.mouse.click(frameX(5), body.y + body.height / 2, { button: "right" });
  await pick(page, "Add key here");
  await expect(layer(page, "Body")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('.track.summary.active .key[title="Frame 5"]')).toHaveCount(1);
  await page.locator(".layer-label", { hasText: "Body" }).click({ button: "right" });
  expect(await labels(page)).toEqual(expect.arrayContaining(["Duplicate", "Hide", "Delete"]));
});

test("timeline keys: reverse, cut, insert frames and a playback range", async ({ page }) => {
  await openExample(page);
  const ruler = await page.locator(".ruler").boundingBox();
  if (!ruler) throw new Error("cetvel yok");
  const frameX = (n: number) => ruler.x + n * 12 + 6;
  const last = async () =>
    Number((await page.locator(".frame-readout").innerText()).split("/")[1]?.split("·")[0]);
  const before = await last();
  await page.mouse.click(frameX(10), ruler.y + 6, { button: "right" });
  await page.locator('.context-menu [data-label="Insert frames here"]').hover();
  await pick(page, "4 frames");
  expect(await last()).toBe(before + 4);

  await page.mouse.click(frameX(6), ruler.y + 6, { button: "right" });
  await pick(page, "Play from here");
  await expect(page.locator(".play-range")).toBeVisible();
  await page.mouse.click(frameX(12), ruler.y + 6, { button: "right" });
  await pick(page, "Play the whole animation");
  await expect(page.locator(".play-range")).toHaveCount(0);

  const keys = page.locator(".track.summary .key");
  const count = await keys.count();
  await keys.nth(1).click({ button: "right" });
  await pick(page, "Cut keys");
  await expect(keys).toHaveCount(count - 1);
  await page.keyboard.press("Control+z");
  await expect(keys).toHaveCount(count);
});

test("panels: scenes, poses, tools and number fields have menus", async ({ page }) => {
  await openExample(page);
  // Sahne: menüden çoğaltınca ikinci sahne gelir; ad satırında değişir.
  await page.locator(".scenes-menu-button").click();
  await page.locator(".scene-row").first().click({ button: "right" });
  await pick(page, "Duplicate");
  await expect(page.locator(".scene-row")).toHaveCount(2);
  await page.locator(".scene-row").nth(1).click({ button: "right" });
  await pick(page, "Rename");
  await page.getByRole("textbox", { name: "Scene name" }).fill("Second");
  await page.keyboard.press("Enter");
  await expect(page.locator(".scene-row").nth(1)).toContainText("Second");
  await page.keyboard.press("Escape");

  // Araç düğmesi: kısayol penceresi yalnızca bu araçla açılır.
  await page
    .getByRole("navigation", { name: "Tools" })
    .getByRole("button", { name: "Pencil", exact: true })
    .click({ button: "right" });
  await pick(page, "Change shortcut…");
  await expect(page.locator(".shortcuts-filter")).toHaveValue("Pencil");
  await page.keyboard.press("Escape");

  // Kemiğin açısı: menü anahtar ekler ve siler.
  await layer(page, "Skeleton").click();
  await page.locator(".bone-list .layer-row").filter({ hasText: "Hand" }).click();
  const ruler = await page.locator(".ruler").boundingBox();
  if (!ruler) throw new Error("cetvel yok");
  await page.mouse.click(ruler.x + 5 * 12 + 6, ruler.y + 6);
  const angle = page.locator(".prop-row", { hasText: "Angle" }).locator("label.axis-field").first();
  await expect(angle).not.toContainText("◆");
  await angle.locator("input").click({ button: "right" });
  await pick(page, "Add key here");
  await expect(angle).toContainText("◆");
  await angle.locator("input").click({ button: "right" });
  await pick(page, "Delete key");
  await expect(angle).not.toContainText("◆");
});
