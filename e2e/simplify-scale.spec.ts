import { expect, test, type Page } from "@playwright/test";

// Simplify gücü ve Scale aracı (ADR 0087).

async function open(page: Page) {
  await page.addInitScript(() => localStorage.setItem("kare.tourSeen", "true"));
  await page.goto("/");
  await page.getByRole("navigation", { name: "Tools" }).waitFor();
}
const tool = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Tools" })
    .getByRole("button", { name, exact: true })
    .click();
async function center(page: Page) {
  const box = await page.locator(".canvas-area").boundingBox();
  if (!box) throw new Error("tuval yok");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("Simplify: Strength updates the clicked shape and brings points back", async ({ page }) => {
  await open(page);
  const c = await center(page);
  await tool(page, "Pencil");
  await page.mouse.move(c.x - 200, c.y);
  await page.mouse.down();
  for (let i = 0; i <= 80; i++) {
    await page.mouse.move(c.x - 200 + i * 5, c.y + Math.sin(i / 5) * 60);
  }
  await page.mouse.up();
  await expect(page.getByRole("button", { name: /^Undo/ })).toBeEnabled();
  await tool(page, "Simplify");
  const options = page.getByRole("toolbar", { name: "Tool options" });
  const status = options.getByRole("status");
  await expect(status).toHaveText("Click a shape");
  // Araç değişince çubuğun boyu değişebilir; tuval yerine oturana dek tıklama kaçabilir.
  await expect(async () => {
    await page.mouse.click(c.x - 200, c.y);
    await expect(status).toHaveText(/^\d+ → \d+ points$/, { timeout: 500 });
  }).toPass();
  const left = async () => Number(/→ (\d+)/.exec((await status.textContent()) ?? "")?.[1]);
  const slider = options.getByRole("slider", { name: "Simplify strength" });
  await slider.fill("0");
  const all = await left();
  await slider.fill("90");
  const few = await left();
  expect(few).toBeLessThan(all);
  await slider.fill("0");
  expect(await left()).toBe(all);
});

test("Scale: handles and the size fields resize the clicked shape", async ({ page }) => {
  await open(page);
  const c = await center(page);
  await tool(page, "Shapes");
  await page.getByRole("button", { name: "Ellipse", exact: true }).click();
  await page.mouse.move(c.x - 60, c.y - 40);
  await page.mouse.down();
  await page.mouse.move(c.x + 60, c.y + 40, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press("Escape");
  await tool(page, "Scale");
  await page.mouse.click(c.x, c.y);
  const options = page.getByRole("toolbar", { name: "Tool options" });
  const width = options.getByRole("textbox", { name: "W" }).or(options.getByLabel("W"));
  const height = options.getByRole("textbox", { name: "H" }).or(options.getByLabel("H"));
  const w = Number(await width.first().inputValue());
  const h = Number(await height.first().inputValue());
  await page.mouse.move(c.x + 60, c.y + 40);
  await page.mouse.down();
  await page.mouse.move(c.x + 120, c.y + 80, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Number(await width.first().inputValue()) / w).toBeCloseTo(2, 1);
  await expect.poll(async () => Number(await height.first().inputValue()) / h).toBeCloseTo(2, 1);
  await width.first().fill(String(w));
  await width.first().press("Enter");
  await expect.poll(async () => Number(await width.first().inputValue())).toBeCloseTo(w, 1);
  expect(Number(await height.first().inputValue()) / h).toBeCloseTo(2, 1);
});
