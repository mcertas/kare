import { expect, test, type Page } from "@playwright/test";

// Zaman çizelgesinde anahtarlar (v2.22): kutu seçimi, sağ tık menüsü (ara değerleme,
// kopyala, yapıştır), yalnızca cetvelde gezinme.

async function open(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("kare.tourSeen", "true");
    localStorage.setItem("kare.tabletLayout", JSON.stringify("off"));
  });
  await page.goto("/");
  await page.getByRole("menubar").getByRole("menuitem", { name: "Help", exact: true }).click();
  await page.getByRole("menuitem", { name: "Open Example: Bouncing Ball" }).click();
  await expect(page.getByText("Opened the Bouncing Ball example.")).toBeVisible();
  await page.locator(".layer-row", { hasText: "Ball" }).click();
}

const box = async (page: Page, selector: string) => {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`${selector} not visible`);
  return b;
};

test("keys: box select, right-click interpolation, copy and paste; ruler scrubs", async ({
  page,
}) => {
  await open(page);
  const track = ".track.active";
  const k10 = await box(page, `${track} .key[title="Frame 10"]`);
  const k12 = await box(page, `${track} .key[title="Frame 12"]`);
  const frameWidth = (k12.x - k10.x) / 2;
  const row = await box(page, track);
  const y = row.y + row.height / 2;

  // Kutu: 10. ile 12. karenin anahtarları (14. karenin dışında).
  await page.mouse.move(k10.x - frameWidth / 2, y - 6);
  await page.mouse.down();
  await page.mouse.move(k12.x + k12.width + 2, y + 6, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(`${track} .key.selected`)).toHaveCount(2);

  // Sağ tık: ara değerleme seçilen anahtarlara uygulanır.
  await page.locator(`${track} .key[title="Frame 12"]`).click({ button: "right" });
  const menu = page.getByRole("menu", { name: "Keys" });
  await menu.getByRole("menuitemradio", { name: "Bounce" }).click();
  await expect(page.locator(`${track} .key.interp-bounce`)).toHaveCount(2);

  // Kopyala, boş yere sağ tıkla (o kareye gider), yapıştır.
  await page.locator(`${track} .key[title="Frame 12"]`).click({ button: "right" });
  await menu.getByRole("menuitem", { name: "Copy keys" }).click();
  const at30 = row.x + (k10.x - row.x) + 20 * frameWidth + frameWidth / 2;
  await page.mouse.click(at30, y, { button: "right" });
  await menu.getByRole("menuitem", { name: "Paste keys" }).click();
  await expect(page.locator(`${track} .key.interp-bounce`)).toHaveCount(4);

  // Satırda sürüklemek kareyi değiştirmez; cetvelde sürüklemek değiştirir.
  const readout = page.locator(".frame-readout");
  const before = await readout.textContent();
  const ruler = await box(page, ".ruler");
  await page.mouse.move(ruler.x + 5 * frameWidth, ruler.y + ruler.height / 2);
  await page.mouse.down();
  await page.mouse.move(ruler.x + 20 * frameWidth + frameWidth / 2, ruler.y + ruler.height / 2, {
    steps: 5,
  });
  await page.mouse.up();
  await expect(readout).toHaveText(/^20 \//);
  expect(before).not.toMatch(/^20 \//);
});
