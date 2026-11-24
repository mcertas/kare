import { expect, test } from "@playwright/test";

// WebGPU çizicisi (v2.8): ölçüm sayfasının karşılaştırma kipi her sahnenin 30. karesini Canvas2D
// ve WebGPU ile çizer. WebGPU'nun çizebildiği sahnelerde pikseller neredeyse aynı olmalı.
// WebGPU'su olmayan tarayıcıda (ör. Playwright WebKit, Windows) test atlanır.

test.describe("WebGPU drawing", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/bench.html");
    const available = await page.evaluate(async () => {
      const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
      return !!gpu && (await gpu.requestAdapter()) !== null;
    });
    test.skip(!available, "WebGPU isn't available in this browser");
  });

  test("matches Canvas2D on the benchmark scenes", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/bench.html?run=1&compare=1&timing=0");
    await page.waitForFunction(
      () => {
        const w = window as unknown as { __bench?: unknown; __benchError?: string };
        return w.__bench || w.__benchError;
      },
      null,
      { timeout: 170_000 },
    );
    const result = await page.evaluate(() => {
      const w = window as unknown as {
        __bench?: {
          compare: {
            id: string;
            meanDiff: number;
            differentPercent: number;
            unsupported: string | null;
          }[];
        };
        __benchError?: string;
      };
      return { error: w.__benchError ?? null, compare: w.__bench?.compare ?? [] };
    });
    expect(result.error).toBeNull();
    // 2.8'den beri WebGPU her sahneyi çizer: efektler, karışım modları, maskeler, metin ve
    // onion skin dahil.
    expect(result.compare.length).toBeGreaterThanOrEqual(11);
    for (const c of result.compare) {
      expect.soft(c.unsupported, `${c.id}: drawn by WebGPU`).toBeNull();
      expect.soft(c.meanDiff, `${c.id}: mean difference`).toBeLessThan(1);
      // Metin doku olarak basıldığı için kenarlarında biraz daha fark olur.
      expect.soft(c.differentPercent, `${c.id}: different pixels (%)`).toBeLessThan(1);
    }
  });

  test("the editor draws with WebGPU and falls back to Canvas2D when switched off", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("kare.tourSeen", "true");
      localStorage.setItem("kare.perfStats", "true");
    });
    await page.goto("/");
    const stats = page.locator(".perf-stats");
    await expect(stats).toContainText("WebGPU");
    await page.getByRole("menuitem", { name: "Help" }).click();
    await page.getByRole("menuitem", { name: "Open Example: Head Turn" }).click();
    await expect(stats).toContainText("WebGPU");
    await page.getByRole("menuitem", { name: "View" }).click();
    await page.getByRole("menuitem", { name: "Toggle GPU Drawing (WebGPU)" }).click();
    await expect(stats).toContainText("Canvas2D (WebGPU is off)");
  });
});
