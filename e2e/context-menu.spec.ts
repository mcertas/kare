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
