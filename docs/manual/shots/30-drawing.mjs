// "Drawing" bölümünün görüntüleri: araçlar, kalem, seçme, noktalar ve eğriler, renkler, palet,
// geçişler, çizgi biçimleri, ızgara ve perspektif, raster boyama, fırçalar.
import {
  areaOf,
  canvasPoint,
  closeNotice,
  drag,
  menu,
  openApp,
  shot,
  shotMarked,
  stroke,
  tool,
} from "../lib.mjs";

/** Tuval ve çevresi (araç çubuğu ve seçenek çubuğu dahil), sol üstten. */
const WORK = { x: 0, y: 44, width: 1100, height: 620 };

async function wave(page, dx, dy, width = 360, height = 60) {
  const points = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    points.push(
      await canvasPoint(page, dx + t * width, dy + Math.sin(t * Math.PI * 2) * (height / 2)),
    );
  }
  return points;
}

/** Dört hazır şekil. */
async function shapes(page) {
  await tool(page, "Rectangle");
  await drag(page, await canvasPoint(page, -330, -140), await canvasPoint(page, -190, 0));
  await tool(page, "Ellipse");
  await drag(page, await canvasPoint(page, -150, -140), await canvasPoint(page, -10, 0));
  await tool(page, "Triangle");
  await drag(page, await canvasPoint(page, 30, -140), await canvasPoint(page, 170, 0));
  await tool(page, "Polygon");
  await drag(page, await canvasPoint(page, 210, -140), await canvasPoint(page, 350, 0));
}

export default {
  async drawBasics(browser) {
    const page = await openApp(browser);
    // Add Point: üç nokta ve önizleme çizgisi.
    await tool(page, "Add Point");
    for (const [dx, dy] of [
      [-200, 60],
      [-80, -120],
      [60, 40],
    ]) {
      const p = await canvasPoint(page, dx, dy);
      await page.mouse.click(p.x, p.y);
    }
    const next = await canvasPoint(page, 160, -90);
    await page.mouse.move(next.x, next.y, { steps: 4 });
    await page.waitForTimeout(150);
    await shot(page, "draw-add-point", null, 0, WORK);
    // Basılı tutup sürükleyince kollar çıkar; görüntü sürüklerken alınır.
    const held = await canvasPoint(page, 230, -60);
    await page.mouse.move(held.x, held.y);
    await page.mouse.down();
    await page.mouse.move(held.x + 70, held.y + 70, { steps: 6 });
    await page.waitForTimeout(150);
    await shot(page, "draw-add-curve", null, 0, WORK);
    await page.mouse.up();
    await page.keyboard.press("Escape");
    await page.context().close();

    const shapesPage = await openApp(browser);
    await shapes(shapesPage);
    await shapesPage.waitForTimeout(150);
    await shotMarked(
      shapesPage,
      "draw-shapes",
      [
        {
          target: shapesPage.getByRole("spinbutton", { name: "Sides" }),
          n: 1,
          at: "bottom",
          frame: true,
        },
      ],
      null,
      0,
      WORK,
    );
    await shapesPage.context().close();
  },

  async pencil(browser) {
    const page = await openApp(browser);
    await tool(page, "Pencil");
    await stroke(page, await wave(page, -300, -60));
    // Kapalı şekil: başladığı yere dönen çizim.
    const loop = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      loop.push(await canvasPoint(page, 220 + Math.cos(a) * 90, 60 + Math.sin(a) * 70));
    }
    await stroke(page, loop);
    await tool(page, "Select");
    await page.waitForTimeout(150);
    await tool(page, "Pencil");
    await shot(page, "draw-pencil", null, 0, WORK);
    // Blob ve Erase.
    await tool(page, "Blob");
    await stroke(page, await wave(page, -300, 150, 300, 40));
    await page.waitForTimeout(150);
    await shot(page, "draw-blob", page.locator(".canvas-area"));
    await tool(page, "Erase");
    await stroke(page, [await canvasPoint(page, 220, -60), await canvasPoint(page, 220, 180)], 10);
    await page.waitForTimeout(150);
    await shot(page, "draw-erase", page.locator(".canvas-area"));
    await page.context().close();
  },

  async selecting(browser) {
    const page = await openApp(browser);
    await shapes(page);
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page.waitForTimeout(150);
    await shot(page, "drawing-select", page.locator(".canvas-area"));
    await page.keyboard.press("Escape");
    await tool(page, "Lasso");
    await page.getByRole("button", { name: "Rectangular" }).click();
    await drag(page, await canvasPoint(page, -360, -160), await canvasPoint(page, -90, 20));
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "draw-lasso",
      [{ target: page.getByRole("group", { name: "Selection shape" }), n: 1, at: "bottom" }],
      null,
      0,
      WORK,
    );
    await tool(page, "Rotate");
    await drag(page, await canvasPoint(page, -80, 20), await canvasPoint(page, -150, 80));
    await page.waitForTimeout(150);
    await shot(page, "draw-rotate", page.locator(".canvas-area"));
    await page.context().close();
  },

  async scale(browser) {
    const page = await openApp(browser);
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, -120, -80), await canvasPoint(page, 120, 80));
    await page.keyboard.press("Escape");
    await tool(page, "Scale");
    const c = await canvasPoint(page, 0, 0);
    await page.mouse.click(c.x, c.y);
    await page.waitForTimeout(150);
    await shot(page, "draw-scale", null, 0, WORK);
    await page.context().close();
  },

  async simplify(browser) {
    const page = await openApp(browser);
    await tool(page, "Pencil");
    const at = (i) => canvasPoint(page, -240 + i * 6, Math.sin(i / 6) * 70);
    const start = await at(0);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (let i = 1; i <= 80; i++) {
      const p = await at(i);
      await page.mouse.move(p.x, p.y);
    }
    await page.mouse.up();
    await tool(page, "Simplify");
    await page.mouse.click(start.x, start.y);
    await page.getByRole("slider", { name: "Simplify strength" }).fill("60");
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "draw-simplify",
      [
        { target: page.getByRole("slider", { name: "Simplify strength" }), n: 1, at: "bottom" },
        { target: page.locator(".options-bar [role=status]"), n: 2, at: "bottom" },
      ],
      null,
      0,
      WORK,
    );
    await page.context().close();
  },

  async curves(browser) {
    const page = await openApp(browser);
    await tool(page, "Add Point");
    for (const [dx, dy] of [
      [-250, 40],
      [-100, -100],
      [50, 40],
      [200, -100],
    ]) {
      const p = await canvasPoint(page, dx, dy);
      await page.mouse.click(p.x, p.y);
    }
    await page.keyboard.press("Escape");
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page.getByRole("button", { name: "Smooth" }).click();
    await tool(page, "Curve");
    await page.waitForTimeout(150);
    await shotMarked(page, "draw-curve", [
      { target: page.getByRole("button", { name: "Smooth" }), n: 1, at: "left" },
    ]);
    // Magnet: çizginin ortasını yukarı çek; daire basılıyken görünür.
    await tool(page, "Magnet");
    await page.getByRole("slider", { name: "Brush size" }).fill("260");
    const from = await canvasPoint(page, -25, -30);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 10, from.y - 90, { steps: 6 });
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "draw-magnet",
      [{ target: page.getByRole("slider", { name: "Brush size" }), n: 1, at: "bottom" }],
      null,
      0,
      WORK,
    );
    await page.mouse.up();
    await page.context().close();
  },

  async colors(browser) {
    const page = await openApp(browser);
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, -100, -120), await canvasPoint(page, 100, 80));
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    const fill = page.locator(".options-bar").getByRole("button", { name: /^Fill:/ });
    await fill.click();
    const hex = page.getByRole("textbox", { name: "Hex code" });
    await hex.waitFor();
    await page.waitForTimeout(150);
    const picker = hex.locator(
      "xpath=ancestor::*[contains(@class,'popover') or contains(@class,'picker')][1]",
    );
    await shotMarked(
      page,
      "draw-color-picker",
      [
        { target: page.getByText("Solid", { exact: true }), n: 1, at: "left" },
        { target: page.getByRole("slider", { name: "Hue" }), n: 2, at: "left" },
        { target: hex, n: 3, at: "bottom" },
        {
          target: page.getByRole("button", { name: "Pick a color from the screen" }),
          n: 4,
          at: "bottom",
        },
        { target: page.getByRole("button", { name: "None", exact: true }), n: 5, at: "right" },
      ],
      null,
      0,
      await areaOf(page, [picker, page.getByText("Solid", { exact: true })], 34),
    );
    await page.keyboard.press("Escape");
    await page.context().close();
  },

  async bucket(browser) {
    const page = await openApp(browser);
    await tool(page, "Pencil");
    // Kesişen çizgiler; arada küçük bir boşluk.
    await stroke(
      page,
      [await canvasPoint(page, -260, -120), await canvasPoint(page, 40, -150)],
      10,
    );
    await stroke(page, [await canvasPoint(page, 0, -180), await canvasPoint(page, 60, 120)], 10);
    await stroke(page, [await canvasPoint(page, 90, 90), await canvasPoint(page, -230, 110)], 10);
    await stroke(
      page,
      [await canvasPoint(page, -200, 150), await canvasPoint(page, -240, -160)],
      10,
    );
    await tool(page, "Paint Bucket");
    const fill = page.locator(".options-bar").getByRole("button", { name: /^Fill:/ });
    const inside = await canvasPoint(page, -90, -10);
    await page.mouse.click(inside.x, inside.y);
    await page.waitForTimeout(200);
    await closeNotice(page);
    await shotMarked(
      page,
      "draw-bucket",
      [
        { target: fill, n: 1, at: "bottom" },
        { target: page.getByLabel("Close gaps"), n: 2, at: "bottom" },
        { point: inside, n: 3, at: "center" },
      ],
      null,
      0,
      WORK,
    );
    await page.context().close();
  },

  async palette(browser) {
    const page = await openApp(browser);
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, -100, -120), await canvasPoint(page, 100, 80));
    await menu(page, "Window", /^Color Palette/);
    const panel = page.locator(".floating-panel-palette");
    await panel.waitFor();
    await panel.getByRole("button", { name: "Add color" }).click();
    await page.waitForTimeout(150);
    await panel.getByRole("button", { name: "Add color" }).click();
    await page.waitForTimeout(200);
    await shotMarked(
      page,
      "draw-palette",
      [
        { target: panel.getByRole("combobox", { name: "Color set" }), n: 1, at: "top" },
        { target: panel.locator(".palette-list"), n: 2, at: "left" },
        { target: panel.getByRole("button", { name: "Add color" }), n: 3, at: "left" },
      ],
      null,
      0,
      await areaOf(page, [panel], 34),
    );
    await page.context().close();
  },

  async gradient(browser) {
    const page = await openApp(browser);
    await tool(page, "Rectangle");
    await drag(page, await canvasPoint(page, -220, -140), await canvasPoint(page, 220, 120));
    await tool(page, "Gradient");
    await drag(page, await canvasPoint(page, -200, 0), await canvasPoint(page, 200, 0));
    await page.waitForTimeout(150);
    await shot(page, "draw-gradient", null, 0, WORK);
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page
      .locator(".options-bar")
      .getByRole("button", { name: /^Fill:/ })
      .click();
    await page.getByText("Linear", { exact: true }).first().waitFor();
    await page.waitForTimeout(200);
    const hex = page.getByRole("textbox", { name: "Hex code" });
    const picker = page
      .getByText("Linear", { exact: true })
      .first()
      .locator("xpath=ancestor::*[contains(@class,'popover') or contains(@class,'picker')][1]");
    void hex;
    await shot(page, "draw-gradient-fill", null, 0, await areaOf(page, [picker], 12));
    await page.context().close();
  },

  async lineStyles(browser) {
    const page = await openApp(browser);
    // Bilinen noktalarla açık bir çizgi (Add Point).
    await tool(page, "Add Point");
    const width = page.locator(".options-bar").getByRole("spinbutton", { name: "Width" });
    await width.fill("10");
    await width.press("Enter");
    const pts = [
      [-300, 0],
      [-150, -80],
      [0, 0],
      [150, -80],
      [300, 0],
    ];
    for (const [dx, dy] of pts) {
      const q = await canvasPoint(page, dx, dy);
      await page.mouse.click(q.x, q.y);
    }
    await page.keyboard.press("Escape");
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page.getByRole("button", { name: "Smooth" }).click();
    await page.keyboard.press("Escape");
    await tool(page, "Line Width");
    // Ortadaki nokta sağa (kalınlaşır), baştaki sola (incelir).
    const mid = await canvasPoint(page, 0, 0);
    await page.mouse.move(mid.x, mid.y);
    await drag(page, mid, { x: mid.x + 220, y: mid.y });
    const start = await canvasPoint(page, -300, 0);
    await page.mouse.move(start.x, start.y);
    await drag(page, start, { x: start.x - 100, y: start.y });
    await page.waitForTimeout(150);
    await shot(page, "draw-line-width", page.locator(".canvas-area"));
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page.waitForTimeout(150);
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ has: page.getByRole("button", { name: "To front" }) });
    await shot(page, "draw-shape-section", null, 0, await areaOf(page, [section], 8));
    await page.context().close();
  },

  async guides(browser) {
    const page = await openApp(browser);
    await shapes(page);
    await page.keyboard.press("'");
    await closeNotice(page);
    await page.waitForTimeout(150);
    await shot(page, "draw-grid", page.locator(".canvas-area"));
    await page.keyboard.press("'");
    await closeNotice(page);
    await tool(page, "Perspective");
    await page.getByRole("button", { name: "2 Points" }).click();
    await page.getByLabel("Snap lines").check();
    await tool(page, "Pencil");
    const a = await canvasPoint(page, -100, -60);
    await stroke(page, [a, await canvasPoint(page, -98, 150)], 12);
    await stroke(page, [a, await canvasPoint(page, -300, 0)], 12);
    await stroke(page, [a, await canvasPoint(page, 150, 10)], 12);
    await tool(page, "Perspective");
    await page.waitForTimeout(200);
    await shotMarked(
      page,
      "draw-perspective",
      [
        { target: page.getByRole("group", { name: "Vanishing points" }), n: 1, at: "bottom" },
        { target: page.getByLabel("Snap lines"), n: 2, at: "bottom" },
      ],
      null,
      0,
      WORK,
    );
    await page.context().close();
  },

  async raster(browser) {
    const page = await openApp(browser);
    await page.getByRole("button", { name: "More layer types" }).click();
    await page.waitForTimeout(150);
    const popup = page.locator(".side-panel .menu-popup");
    await shotMarked(
      page,
      "draw-raster-add",
      [{ target: popup.getByRole("menuitem", { name: /Raster layer/ }), n: 1, at: "left" }],
      null,
      0,
      await areaOf(page, [page.locator(".layer-list"), popup], 30),
    );
    await popup.getByRole("menuitem", { name: /Raster layer/ }).click();
    await closeNotice(page);
    await page.waitForTimeout(200);
    const size = page.getByRole("spinbutton", { name: /Size/ }).first();
    await size.fill("40");
    await size.press("Enter");
    await stroke(page, await wave(page, -300, -40, 540, 100), 6);
    await page.waitForTimeout(600);
    await shotMarked(
      page,
      "draw-raster-paint",
      [
        {
          target: page
            .locator(".toolbar")
            .getByRole("button", { name: "Paint Brush", exact: true }),
          n: 1,
          at: "right",
        },
        { target: size, n: 2, at: "top" },
      ],
      null,
      0,
      { ...WORK, y: 0, height: 664 },
    );
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ has: page.getByRole("button", { name: /New drawing/ }) });
    if (await section.count()) {
      await shot(page, "draw-raster-section", null, 0, await areaOf(page, [section], 8));
    }
    await page.context().close();
  },

  async brushes(browser) {
    const page = await openApp(browser);
    await tool(page, "Pencil");
    const brushes = page.getByRole("group", { name: "Built-in brushes" }).first();
    const names = ["Plain line", "Soft Round", "Pencil", "Ink"];
    for (let i = 0; i < names.length; i++) {
      const button = page
        .locator(".options-bar")
        .getByRole("button", { name: names[i], exact: true });
      if (await button.count()) await button.first().click();
      const width = page.locator(".options-bar").getByRole("spinbutton", { name: "Width" });
      await width.fill("14");
      await width.press("Enter");
      await stroke(page, await wave(page, -300, -150 + i * 90, 520, 40));
    }
    void brushes;
    await tool(page, "Select");
    await page.keyboard.press("Escape");
    await tool(page, "Pencil");
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "draw-brush-strokes",
      [
        {
          target: page.locator(".options-bar .brush-button").first(),
          n: 1,
          at: "bottom",
        },
        {
          target: page.locator(".options-bar").getByRole("button", { name: "Brushes…" }),
          n: 2,
          at: "bottom",
        },
      ],
      null,
      0,
      WORK,
    );
    await page.locator(".options-bar").getByRole("button", { name: "Brushes…" }).click();
    const panel = page.locator(".floating-panel-brushes");
    await panel.waitFor();
    await panel.getByRole("group", { name: "Built-in brushes" }).getByRole("button").nth(1).click();
    await page.waitForTimeout(250);
    await shot(page, "brush-dialog", panel, 0);
    // Kütüphane.
    // Kütüphane listesi arkada yüklenir.
    const library = panel.locator(".brush-library-title").filter({ hasText: "Brush library" });
    await library.waitFor({ timeout: 15000 });
    const tiles = panel.getByRole("group", { name: "Brush library" });
    await tiles.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await shot(page, "draw-brush-library", null, 0, await areaOf(page, [library, tiles], 10));
    await page.context().close();
  },
};
