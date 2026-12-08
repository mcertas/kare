// Eski bölüm sayfalarının görüntüleri (yeni konu sayfalarına taşındıkça buradan çıkar).
import { writePsd } from "ag-psd";
import {
  canvasPoint,
  drag,
  example,
  frame,
  layerRow,
  menu,
  openApp,
  shot,
  shotAround,
  tool,
} from "../lib.mjs";

export default {
  async drawing(browser) {
    const page = await openApp(browser);
    await tool(page, "Rectangle");
    await drag(page, await canvasPoint(page, -260, -120), await canvasPoint(page, -60, 80));
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, 0, -110), await canvasPoint(page, 200, 90));
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page.waitForTimeout(150);
    await shot(page, "drawing-select", page.locator(".canvas-area"));
    // Fırça ayarları.
    await page.getByRole("button", { name: "Brushes…" }).click();
    // Bir fırça seçilince ayarları da görünür (panel canlı: seçili şekle hemen uygulanır).
    await page.getByRole("group", { name: "Built-in brushes" }).getByRole("button").nth(1).click();
    await page.waitForTimeout(200);
    await shot(page, "brush-dialog", page.locator(".floating-panel-brushes"), 0);
    await page.context().close();
  },

  async layers(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    await page.getByRole("button", { name: "More layer types" }).click();
    await page.waitForTimeout(150);
    await shotAround(page, "layers-add", [
      page.locator(".layer-list"),
      page.locator(".layer-actions"),
      page.locator(".side-panel .menu-popup"),
    ]);
    await page.keyboard.press("Escape");
    // Katman taşıma tutamakları.
    await page.locator(".layer-row").nth(1).click();
    await tool(page, "Transform Layer");
    await page.waitForTimeout(150);
    await shot(page, "transform-layer", page.locator(".canvas-area"));
    await page.context().close();
  },

  async animation(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await frame(page, 8);
    await page.keyboard.press("Shift+O");
    await page.waitForTimeout(200);
    await shot(page, "onion-skin", page.locator(".canvas-area"));
    await page.keyboard.press("Shift+O");
    await page.getByRole("button", { name: "Curves", exact: true }).click();
    await page.waitForTimeout(200);
    await shot(page, "curves", ".timeline-area");
    await page.getByRole("button", { name: "Keys", exact: true }).click();
    // Sahneler.
    await page.locator("button.scenes-button, .scenes-menu > button").first().click();
    await page.waitForTimeout(150);
    await shotAround(page, "scenes", [
      page.locator(".scenes-popover"),
      page.locator(".scenes-menu"),
    ]);
    await page.context().close();
  },

  async camera(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    await frame(page, 30);
    await shot(page, "camera");
    await page.context().close();
  },

  async bones(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await frame(page, 10);
    await layerRow(page, "Skeleton").click();
    await tool(page, "Manipulate Bones");
    await page.waitForTimeout(150);
    await shot(page, "bones", page.locator(".canvas-area"));
    // Lasso ile nokta seçip bağlama.
    await page.keyboard.press("Home");
    await tool(page, "Lasso");
    // Seçenek çubuğundaki düğme iskeletin içindeki çizimi seçer.
    await page.locator(".options-bar").getByRole("button", { name: "Arm", exact: true }).click();
    // Elin çevresi.
    const a = await canvasPoint(page, -30, -115);
    const pts = [
      [70, -115],
      [70, -30],
      [-30, -30],
    ];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (const [dx, dy] of pts) {
      const p = await canvasPoint(page, dx, dy);
      await page.mouse.move(p.x, p.y, { steps: 6 });
    }
    await page.mouse.move(a.x, a.y, { steps: 6 });
    await page.mouse.up();
    await page.getByRole("combobox", { name: "Bone", exact: true }).selectOption({ label: "Hand" });
    await page.waitForTimeout(150);
    await shot(page, "bind-bar", page.locator("body"), 0, {
      x: 0,
      y: 40,
      width: 1400,
      height: 620,
    });
    await page.context().close();
  },

  async actions(browser) {
    const page = await openApp(browser);
    await example(page, "Head Turn");
    await frame(page, 30);
    await menu(page, "Animation", /^Actions/);
    await page.waitForTimeout(200);
    await shot(page, "actions");
    await page.context().close();
  },

  async warp(browser) {
    const page = await openApp(browser);
    await example(page, "Head Turn");
    await layerRow(page, "Head").click();
    await tool(page, "Warp Mesh");
    await page.waitForTimeout(150);
    await shot(page, "warp", page.locator(".canvas-area"));
    await page.context().close();
  },

  async exportDialog(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await page.keyboard.press("Control+e");
    const dialog = page.getByRole("dialog", { name: "Export" });
    await dialog.waitFor();
    await shot(page, "export", dialog, 0);
    await page.context().close();
  },

  async psd(browser) {
    const page = await openApp(browser);
    const choosing = page.waitForEvent("filechooser");
    await menu(page, "File", /^Import PSD…/);
    await (
      await choosing
    ).setFiles({
      name: "hero.psd",
      mimeType: "image/vnd.adobe.photoshop",
      buffer: Buffer.from(taggedPsd()),
    });
    const dialog = page.getByRole("dialog", { name: "Import hero.psd" });
    await dialog.waitFor();
    await shot(page, "psd-import", dialog, 0);
    await dialog.getByRole("button", { name: "Import" }).click();
    await page.locator(".notice").getByRole("button", { name: "Close" }).click();
    await tool(page, "Manipulate Bones");
    await page.waitForTimeout(150);
    await shotAround(page, "psd-rig", [
      page.locator(".canvas-area"),
      page.locator(".side-panel .layer-list"),
    ]);
    await page.context().close();
  },
};

/** Etiketli örnek PSD: gövde, kafa, iki kemikli kol, ağız switch'i, yok sayılan eskiz. */
function taggedPsd() {
  const rect = (w, h, rgba) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) data.set(rgba, i * 4);
    return { width: w, height: h, data };
  };
  const ellipse = (w, h, rgba) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - w / 2) / (w / 2);
        const dy = (y + 0.5 - h / 2) / (h / 2);
        if (dx * dx + dy * dy <= 1) data.set(rgba, (y * w + x) * 4);
      }
    }
    return { width: w, height: h, data };
  };
  const layer = (name, left, top, imageData) => ({ name, left, top, imageData });
  return writePsd(
    {
      width: 800,
      height: 600,
      children: [
        layer("Body", 330, 260, ellipse(140, 260, [60, 110, 220, 255])),
        layer("Head", 340, 120, ellipse(120, 140, [240, 200, 160, 255])),
        {
          name: "Arm [bone]",
          children: [
            layer("shoulder [origin]", 448, 298, rect(4, 4, [255, 0, 0, 255])),
            layer("Upper arm [flex]", 445, 285, rect(130, 30, [240, 190, 150, 255])),
            {
              name: "Forearm [bone]",
              children: [
                layer("elbow [origin]", 573, 298, rect(4, 4, [255, 0, 0, 255])),
                layer("Forearm", 570, 287, rect(120, 26, [230, 180, 140, 255])),
              ],
            },
          ],
        },
        {
          name: "Mouth [switch]",
          children: [
            layer("Open", 385, 220, ellipse(30, 20, [120, 20, 20, 255])),
            layer("Closed", 380, 228, rect(40, 4, [80, 20, 20, 255])),
          ],
        },
        layer("Sketch [ignore]", 0, 0, rect(100, 100, [0, 0, 0, 80])),
      ],
    },
    { generateThumbnail: false },
  );
}
