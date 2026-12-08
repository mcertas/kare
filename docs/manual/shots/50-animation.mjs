// "Animation" bölümünün görüntüleri: anahtarlar, geçiş türleri, eğri düzenleyici, hareket yolu,
// şekil geçişi, soğan kabuğu, işaretçiler ve pozlama tablosu, sahneler, kamera ve derinlik.
import {
  areaOf,
  closeNotice,
  canvasPoint,
  drag,
  example,
  frame,
  layerRow,
  menu,
  openApp,
  shot,
  shotMarked,
  tool,
} from "../lib.mjs";

async function ball(browser) {
  const page = await openApp(browser);
  await example(page, "Bouncing Ball");
  await layerRow(page, "Ball").click();
  return page;
}

export default {
  async keys(browser) {
    const page = await ball(browser);
    await frame(page, 10);
    const track = page.locator(".track.active");
    // Kutuyla iki anahtar seç.
    const k10 = await track.locator('.key[title="Frame 10"]').boundingBox();
    const k14 = await track.locator('.key[title="Frame 14"]').boundingBox();
    const row = await track.boundingBox();
    if (k10 && k14 && row) {
      // Satırın boş yerinden başlayan kutu (e2e'deki gibi).
      const y = row.y + row.height / 2;
      const half = (k14.x - k10.x) / 8;
      await page.mouse.move(k10.x - half, y - 6);
      await page.mouse.down();
      await page.mouse.move(k14.x + k14.width + 2, y + 6, { steps: 6 });
      await page.mouse.up();
    }
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "anim-select-keys",
      [
        { target: track.locator(".key.selected").first(), n: 1, at: "top" },
        { target: page.getByRole("button", { name: "Ripple" }), n: 2, at: "top" },
        { target: page.locator(".scale-field"), n: 3, at: "bottom" },
      ],
      null,
      0,
      await areaOf(page, page.locator(".timeline-area"), 30),
    );
    await track.locator('.key[title="Frame 12"]').click({ button: "right" });
    const context = page.getByRole("menu").last();
    await context.waitFor();
    await context.getByRole("menuitemradio", { name: "Elastic", exact: true }).click();
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "anim-interp-settings",
      [
        {
          target: page.locator(".timeline-controls").getByText("Amplitude", { exact: true }),
          n: 1,
          at: "bottom",
        },
      ],
      null,
      0,
      await areaOf(page, page.locator(".timeline-area"), 30),
    );
    await page.context().close();
  },

  async curves(browser) {
    const page = await ball(browser);
    await frame(page, 8);
    await page.getByRole("button", { name: "Curves", exact: true }).click();
    await page.waitForTimeout(250);
    await shot(page, "curves", ".timeline-area");
    await page.locator(".speed-toggle").click();
    await page.waitForTimeout(250);
    await shot(page, "anim-speed", ".timeline-area");
    await page.context().close();
  },

  async motionPath(browser) {
    const page = await ball(browser);
    await frame(page, 6);
    await page.keyboard.press("Shift+P");
    await closeNotice(page);
    await page.waitForTimeout(300);
    await shot(page, "anim-motion-path", page.locator(".canvas-area"));
    await page.context().close();
  },

  async onion(browser) {
    const page = await ball(browser);
    await frame(page, 8);
    await page.keyboard.press("Shift+O");
    await closeNotice(page);
    await page.waitForTimeout(200);
    await shot(page, "onion-skin", page.locator(".canvas-area"));
    await page.getByRole("button", { name: "Onion skin settings" }).first().click();
    await page.waitForTimeout(200);
    const popover = page
      .getByRole("radiogroup", { name: "Count" })
      .locator("xpath=ancestor::*[contains(@class,'popover') or contains(@class,'menu')][1]");
    await shot(
      page,
      "anim-onion-settings",
      null,
      0,
      await areaOf(page, [popover, page.getByRole("button", { name: "Onion skin" })], 12),
    );
    await page.context().close();
  },

  async shapeTween(browser) {
    const page = await openApp(browser);
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, -250, -100), await canvasPoint(page, -50, 100));
    await tool(page, "Polygon");
    await drag(page, await canvasPoint(page, 60, -110), await canvasPoint(page, 280, 110));
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page.waitForTimeout(200);
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ has: page.getByRole("button", { name: "Create tween" }) });
    await shotMarked(
      page,
      "anim-shape-tween",
      [{ target: section, n: 1, at: "left", frame: true }],
      null,
      0,
      { x: 0, y: 44, width: 1400, height: 620 },
    );
    await page.context().close();
  },

  async markersAndSheet(browser) {
    const page = await openApp(browser);
    await example(page, "Talking Head");
    // Üç işaretçi; sonuncusu düzenleme penceresinde.
    for (const [at, label] of [
      [12, "Hello"],
      [40, "smile"],
      [70, "blink"],
    ]) {
      await frame(page, at);
      await page.keyboard.press("Shift+M");
      // Shift+M işaretçiyi ekler ve düzenleme penceresini açar.
      const dialog = page.getByRole("dialog").last();
      await dialog.waitFor();
      const field = dialog.getByRole("textbox").first();
      await field.fill(label);
      if (label !== "blink") await field.press("Enter");
    }
    await page.waitForTimeout(200);
    await shot(
      page,
      "anim-markers",
      null,
      0,
      await areaOf(page, [page.locator(".timeline-area"), page.getByRole("dialog").last()], 8),
    );
    await page.keyboard.press("Escape");
    await menu(page, "Animation", /^Exposure Sheet/);
    const dialog = page.getByRole("dialog").first();
    await dialog.waitFor();
    await page.waitForTimeout(250);
    await shot(page, "anim-xsheet", dialog, 0);
    await page.context().close();
  },

  async scenes(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await page.locator("button.scenes-button, .scenes-menu > button").first().click();
    await page.waitForTimeout(150);
    await shot(
      page,
      "scenes",
      null,
      0,
      await areaOf(page, [page.locator(".scenes-popover"), page.locator(".scenes-menu")], 12),
    );
    await page.context().close();
  },

  async camera(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    await frame(page, 30);
    await shot(page, "camera");
    await tool(page, "Camera");
    await page.waitForTimeout(200);
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ has: page.getByRole("button", { name: /Reset camera/ }) });
    await shotMarked(
      page,
      "anim-camera",
      [
        {
          target: page.locator(".toolbar").getByRole("button", { name: "Camera", exact: true }),
          n: 1,
          at: "right",
        },
        { target: section, n: 2, at: "left", frame: true },
      ],
      null,
      0,
      { x: 0, y: 44, width: 1400, height: 620 },
    );
    await layerRow(page, "Far hills").click();
    await menu(page, "Layer", /^Depth/);
    const panel = page.locator(".floating-panel").first();
    await panel.waitFor();
    await page.waitForTimeout(200);
    await shot(page, "anim-parallax", null, 0, await areaOf(page, [panel], 12));
    await page.context().close();
  },
};
