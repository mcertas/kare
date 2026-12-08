import { expect, test } from "@playwright/test";

// Perspektif kılavuzu (v2.26): Perspective aracıyla iki noktalı kılavuz eklenir, Snap lines
// açılır; Kalem'le hafif eğik çizilen dikey çizgi kılavuzun dikeyine oturur.

test("Pencil lines snap to the perspective guide", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("kare.tourSeen", "true");
    // Pikseller Canvas2D tuvalinden okunur.
    localStorage.setItem("kare.gpuDrawing", "false");
  });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();
  await page.getByRole("button", { name: "Perspective" }).click();
  await page.getByRole("button", { name: "2 Points" }).click();
  await expect(page.getByRole("button", { name: "2 Points" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect
    .poll(() => page.getByRole("button", { name: "Undo" }).getAttribute("title"))
    .toContain("Add perspective");
  await page.getByLabel("Snap lines").check();

  await page.getByRole("button", { name: "Pencil" }).click();
  const box = await page.getByLabel("Drawing canvas").boundingBox();
  if (!box) throw new Error("no canvas");
  const x = box.x + box.width * 0.5;
  const y0 = box.y + box.height * 0.3;
  const y1 = box.y + box.height * 0.7;
  // El biraz sağa kayıyor (12 px); çizgi dikeye oturmalı.
  await page.mouse.move(x, y0);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) await page.mouse.move(x + (12 * i) / 30, y0 + ((y1 - y0) * i) / 30);
  await page.mouse.up();
  await expect
    .poll(() => page.getByRole("button", { name: "Undo" }).getAttribute("title"))
    .toContain("Add shape");

  const dark = await page.evaluate(
    ({ points, left, top }) => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        'canvas[aria-label="Drawing canvas"]',
      );
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return null;
      const scale = canvas.width / canvas.getBoundingClientRect().width;
      return points.map(([px, py]) => {
        const d = ctx.getImageData(
          Math.round((px - left) * scale),
          Math.round((py - top) * scale),
          1,
          1,
        ).data;
        return (d[0] ?? 255) < 100;
      });
    },
    {
      points: [
        [x, y1 - 10],
        [x + 11, y1 - 10],
      ] as [number, number][],
      left: box.x,
      top: box.y,
    },
  );
  // Çizginin sonu başladığı sütunda; elin gittiği yerde değil.
  expect(dark).toEqual([true, false]);
  await page.screenshot({ path: test.info().outputPath("perspective.png") });

  // Tek noktalıya geçince nokta ufukta, sayfanın ortasında; Perspective aracı tutamaç gösterir.
  await page.getByRole("button", { name: "Perspective" }).click();
  await page.getByRole("button", { name: "1 Point" }).click();
  await expect(page.getByRole("button", { name: "1 Point" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.screenshot({ path: test.info().outputPath("perspective-tool.png") });
});
