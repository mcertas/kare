import { expect, test, type Page } from "@playwright/test";

// Seçenek çubuğu: her araçta yalnızca aracın kullandığı ayarlar.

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

test("the options bar shows only what the tool uses", async ({ page }) => {
  await open(page);
  const bar = page.getByRole("toolbar", { name: "Tool options" });
  const shown = async () => {
    const parts: [string, number][] = [
      ["fill", await bar.getByRole("button", { name: /^Fill:/ }).count()],
      ["stroke", await bar.getByRole("button", { name: /^Stroke:/ }).count()],
      ["width", await bar.getByRole("spinbutton", { name: "Width", exact: true }).count()],
      ["brush", await bar.getByRole("group", { name: "Brush", exact: true }).count()],
      ["size", await bar.getByRole("spinbutton", { name: "Size", exact: true }).count()],
      ["soft", await bar.getByRole("spinbutton", { name: "Soft radius" }).count()],
    ];
    return parts
      .filter(([, n]) => n > 0)
      .map(([name]) => name)
      .join(" ");
  };
  const all = "fill stroke width brush";
  for (const [name, expected] of [
    ["Pencil", all],
    ["Add Point", all],
    ["Rectangle", all],
    ["Paint Bucket", "fill stroke width"],
    ["Blob", "fill size"],
    ["Erase", "size"],
    ["Magnet", "size"],
    ["Liquify", "size"],
    ["Line Width", "soft"],
    ["Gradient", ""],
    ["Simplify", ""],
    ["Weld", ""],
    ["Hide Edge", ""],
    ["Delete Edge", ""],
    ["Select", ""],
  ] as const) {
    await tool(page, name);
    await expect(bar).toContainText(name);
    expect(await shown(), name).toBe(expected);
  }
});

test("Liquify size, point thickness and gradient type", async ({ page }) => {
  await open(page);
  const bar = page.getByRole("toolbar", { name: "Tool options" });
  await tool(page, "Liquify");
  await bar.getByRole("slider", { name: "Brush size" }).fill("250");
  await expect(bar.getByRole("spinbutton", { name: "Size" })).toHaveValue("250");
  await page.keyboard.press("Escape");

  const box = await page.locator(".canvas-area").boundingBox();
  if (!box) throw new Error("tuval yok");
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const drag = async (dx: number) => {
    await page.mouse.move(c.x - dx, c.y - 60);
    await page.mouse.down();
    await page.mouse.move(c.x + dx, c.y + 60, { steps: 5 });
    await page.mouse.up();
  };
  await tool(page, "Rectangle");
  await drag(100);

  await tool(page, "Line Width");
  const thickness = bar.getByRole("spinbutton", { name: "Thickness %" });
  await expect(thickness).toHaveValue("100");
  await thickness.fill("300");
  await thickness.press("Enter");
  await expect(thickness).toHaveValue("300");

  await tool(page, "Gradient");
  await expect(async () => {
    await drag(40);
    await expect(bar.getByRole("button", { name: "Linear" })).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 500 },
    );
  }).toPass();
  await bar.getByRole("button", { name: "Radial" }).click();
  await expect(bar.getByRole("button", { name: "Radial" })).toHaveAttribute("aria-pressed", "true");
  await expect(bar.getByRole("button", { name: /^Fill:/ })).toBeVisible();
  await tool(page, "Liquify");
  await page.mouse.move(c.x, c.y);
});

test("pieces cut with Erase move on their own", async ({ page }) => {
  await open(page);
  const box = await page.locator(".canvas-area").boundingBox();
  if (!box) throw new Error("tuval yok");
  const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const drag = async (from: [number, number], to: [number, number]) => {
    await page.mouse.move(c.x + from[0], c.y + from[1]);
    await page.mouse.down();
    await page.mouse.move(c.x + to[0], c.y + to[1], { steps: 8 });
    await page.mouse.up();
  };
  const bar = page.getByRole("toolbar", { name: "Tool options" });
  await tool(page, "Blob");
  await bar.getByRole("slider", { name: "Brush size" }).fill("60");
  await drag([-150, 0], [150, 0]);
  await tool(page, "Erase");
  await drag([0, -80], [0, 80]);
  await tool(page, "Select");
  // Sağ parçaya tıklamak yalnızca onu seçer; ikisini birden kutuyla seçince iki şekildir.
  await page.mouse.click(c.x + 100, c.y);
  await expect(bar).toContainText("1 shape");
  await drag([100, 0], [100, 120]);
  await page.keyboard.press("Escape");
  await page.mouse.click(c.x - 100, c.y);
  await expect(bar).toContainText("1 shape");
  await page.keyboard.press("Control+a");
  await expect(bar).toContainText("2 shapes");
});
