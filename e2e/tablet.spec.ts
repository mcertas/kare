import { expect, test } from "@playwright/test";

// Tablet düzeni (v2.10): dokunmatik cihazda kendiliğinden; araçlar seçicide, katman ve ayarlar
// çekmecede, zaman çizelgesi katlanır. View menüsünden masaüstü düzenine dönülür.

test.use({ hasTouch: true, viewport: { width: 1366, height: 1024 } });

test("tablet layout: tool picker, drawer, timeline and back to desktop", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("kare.tourSeen", "true");
    localStorage.setItem("kare.tabletLayout", JSON.stringify("on"));
  });
  await page.goto("/");
  const strip = page.getByRole("navigation", { name: "Tablet controls" });
  await expect(strip).toBeVisible();
  // Masaüstü araç çubuğu yok; yan panel kapalı.
  await expect(page.getByRole("navigation", { name: "Tools" })).toHaveCount(0);
  await expect(page.locator(".side-panel")).toHaveCount(0);

  // Araç seçici: Pencil seçilir, seçici kapanır, şerit Pencil'i gösterir.
  await strip.getByRole("button", { name: /^Tool:/ }).click();
  const picker = page.getByRole("dialog", { name: "Choose a tool" });
  await picker.getByRole("button", { name: "Pencil" }).click();
  await expect(picker).toHaveCount(0);
  await expect(strip.getByRole("button", { name: /^Tool: Pencil/ })).toBeVisible();

  // Kalınlık kaydırıcısı yeni şekillerin kalınlığını değiştirir (seçenek çubuğundaki Width).
  await strip.getByRole("slider", { name: "Line width" }).fill("12");
  await expect(page.getByRole("spinbutton", { name: "Width" })).toHaveValue("12");
  // + ve −: Pencil'in kendi boyu yok; çizgi kalınlığını değiştirir (v2.10.1).
  await strip.getByRole("button", { name: "Larger" }).click();
  await expect(page.getByRole("spinbutton", { name: "Width" })).toHaveValue("15");
  await strip.getByRole("button", { name: "Smaller" }).click();
  await expect(page.getByRole("spinbutton", { name: "Width" })).toHaveValue("12");

  // Çekmece: katmanlar ve ayarlar; düğmesi sağ üstte, Scenes menüsünün sağında (v2.10.1).
  const layers = page.getByRole("button", { name: "Layers and settings" });
  const scenes = await page.locator(".options-bar .scenes-menu").boundingBox();
  const layersBox = await layers.boundingBox();
  expect((layersBox?.x ?? 0) > (scenes?.x ?? Infinity)).toBe(true);
  await expect(strip.getByRole("button", { name: "Layers and settings" })).toHaveCount(0);
  await layers.click();
  await expect(page.locator(".panel-column.drawer .side-panel")).toBeVisible();
  await expect(layers).toHaveAttribute("aria-pressed", "true");
  await layers.click();
  await expect(page.locator(".side-panel")).toHaveCount(0);

  // Zaman çizelgesi açılıp kapanır.
  const timeline = page.locator(".timeline-area");
  const collapsed = (await timeline.boundingBox())?.height ?? 0;
  await page.getByRole("button", { name: "Expand timeline" }).click();
  await expect
    .poll(async () => (await timeline.boundingBox())?.height ?? 0)
    .toBeGreaterThan(collapsed + 100);
  await page.getByRole("button", { name: "Collapse timeline" }).click();

  // Solak düzeni: şerit tuvalin sağına geçer.
  await page.getByRole("menuitem", { name: "View" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Toggle Left-Handed Layout" }).click();
  const canvasBox = await page.getByLabel("Drawing canvas").boundingBox();
  const stripBox = await strip.boundingBox();
  expect((stripBox?.x ?? 0) > (canvasBox?.x ?? 0)).toBe(true);

  // View → Toggle Tablet Layout: masaüstü düzeni.
  await page.getByRole("menuitem", { name: "View" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Toggle Tablet Layout" }).click();
  await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();
  await expect(strip).toHaveCount(0);
  // Masaüstünde Layers düğmesi yok (yan panel hep açık).
  await expect(page.getByRole("button", { name: "Layers and settings" })).toHaveCount(0);
});
