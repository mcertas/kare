// "Workspace" bölümünün görüntüleri: pencerenin bölümleri, menüler, araçlar ve seçenek çubuğu,
// tuval, yan panel ve yüzen paneller, zaman çizelgesi, komut paleti ve kısayollar, geçmiş ve
// kütüphane, tema ve tablet düzeni.
import {
  areaOf,
  canvasPoint,
  closeNotice,
  drag,
  example,
  frame,
  layerRow,
  menu,
  openApp,
  openMenu,
  shot,
  shotAround,
  shotMarked,
  tool,
} from "../lib.mjs";

const MENUS = ["File", "Edit", "Layer", "Animation", "View", "Window", "Help"];

export default {
  async overview(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await frame(page, 12);
    await shot(page, "overview");
    // Numaralar alanların içinde, boş bir yerde (çerçeveler bölümleri gösterir).
    const inside = async (selector, fx, fy) => {
      const b = await page.locator(selector).first().boundingBox();
      return { x: b.x + b.width * fx, y: b.y + b.height * fy };
    };
    await shotMarked(page, "ws-overview", [
      { target: ".topbar", frame: true },
      { point: await inside(".topbar", 0.8, 0.5), n: 1, at: "center" },
      { target: ".toolbar", frame: true },
      { point: await inside(".toolbar", 0.5, 0.97), n: 2, at: "center" },
      { target: ".options-bar", frame: true },
      { point: await inside(".options-bar", 0.6, 0.5), n: 3, at: "center" },
      { target: ".canvas-area", frame: true },
      { point: await inside(".canvas-area", 0.2, 0.3), n: 4, at: "center" },
      { target: ".side-panel", frame: true },
      { point: await inside(".side-panel", 0.5, 0.75), n: 5, at: "center" },
      { target: ".timeline-area", frame: true },
      { point: await inside(".timeline-area", 0.85, 0.75), n: 6, at: "center" },
    ]);
    await page.context().close();
  },

  async topBar(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await page.getByRole("textbox", { name: "Document name" }).click();
    await page.keyboard.press("Escape");
    await shotMarked(
      page,
      "ws-topbar",
      [
        { target: page.getByRole("menubar"), n: 1, at: "bottom", frame: true },
        { target: ".topbar-actions", n: 2, at: "bottom", frame: true },
        { target: ".doc-name", n: 3, at: "bottom", frame: true },
        { target: ".file-name", n: 4, at: "bottom", frame: true },
      ],
      null,
      0,
      { x: 0, y: 0, width: 1400, height: 96 },
    );
    for (const name of MENUS) {
      await openMenu(page, name);
      await shot(
        page,
        `ws-menu-${name.toLowerCase()}`,
        null,
        0,
        await areaOf(
          page,
          [page.getByRole("menuitem", { name, exact: true }), page.getByRole("menu").first()],
          8,
        ),
      );
      await page.keyboard.press("Escape");
    }
    // Alt menü: biçimler yana açılır.
    await openMenu(page, "File");
    const importItem = page.getByRole("menuitem", { name: "Import", exact: true });
    await importItem.click();
    const formats = page.getByRole("menu", { name: "Import", exact: true });
    await formats.waitFor();
    await page.waitForTimeout(150);
    await shot(
      page,
      "ws-menu-import",
      null,
      0,
      await areaOf(page, [page.getByRole("menu").first(), formats], 8),
    );
    await page.keyboard.press("Escape");
    await menu(page, "File", /^Document Settings/);
    const dialog = page.getByRole("dialog").first();
    await dialog.waitFor();
    await page.waitForTimeout(150);
    await shot(page, "ws-document-settings", dialog, 0);
    await page.keyboard.press("Escape");
    await page.context().close();
  },

  async toolsAndOptions(browser) {
    const page = await openApp(browser);
    await shot(page, "ws-toolbar", ".toolbar");
    // Seçim aracı, seçili şekil.
    await tool(page, "Rectangle");
    await drag(page, await canvasPoint(page, -200, -120), await canvasPoint(page, 0, 60));
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "ws-options-select",
      [
        { target: ".options-tool-name", n: 1, at: "bottom" },
        {
          target: page.locator(".options-bar").getByRole("button", { name: /^Fill:/ }),
          n: 2,
          at: "bottom",
        },
        { target: page.getByRole("button", { name: /^Scene/ }), n: 3, at: "bottom" },
      ],
      null,
      0,
      await areaOf(page, page.locator(".options-bar"), 30),
    );
    await tool(page, "Pencil");
    await page.waitForTimeout(100);
    await shot(page, "ws-options-pencil", ".options-bar");
    await tool(page, "Transform Layer");
    await page.waitForTimeout(100);
    await shot(page, "ws-options-transform", ".options-bar");
    // Raster aracı vektör katmanında: turuncu uyarı.
    await tool(page, "Paint Brush");
    await page.waitForTimeout(100);
    await shot(page, "ws-options-warning", ".options-bar");
    await page.context().close();
  },

  async canvas(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    await shotMarked(
      page,
      "ws-zoom",
      [{ target: ".canvas-zoom", n: 1, at: "left", frame: true }],
      null,
      0,
      await areaOf(page, page.locator(".canvas-zoom"), 60),
    );
    await page.keyboard.press("Shift+4");
    await page.keyboard.press("Shift+4");
    await page.waitForTimeout(250);
    await shot(page, "ws-rotated", page.locator(".canvas-area"));
    await page.context().close();
  },

  async panels(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await layerRow(page, "Arm").click();
    await page.waitForTimeout(150);
    const sections = page.locator(".side-panel .panel-section");
    const marks = [];
    const count = await sections.count();
    for (let i = 0; i < Math.min(count, 4); i++) {
      marks.push({ target: sections.nth(i).locator(".section-toggle"), n: i + 1, at: "left" });
    }
    await shotMarked(
      page,
      "ws-side-panel",
      marks,
      null,
      0,
      await areaOf(page, page.locator(".side-panel"), 30),
    );
    await menu(page, "Layer", /^Blend & Effects/);
    await page.waitForTimeout(250);
    const panel = page.locator(".floating-panel").first();
    await shotMarked(
      page,
      "ws-floating-panel",
      [
        { target: panel.locator(".floating-panel-header"), n: 1, at: "left" },
        { target: panel.locator(".floating-panel-header .icon-button").last(), n: 2, at: "right" },
      ],
      null,
      0,
      await areaOf(page, [panel], 30),
    );
    await page.context().close();
  },

  async timeline(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await layerRow(page, "Ball").click();
    await frame(page, 8);
    const controls = page.locator(".timeline-controls");
    await shotMarked(
      page,
      "ws-timeline",
      [
        { target: page.getByRole("button", { name: "Go to start" }), n: 1, at: "top" },
        { target: page.getByRole("button", { name: "Onion skin" }), n: 2, at: "top" },
        { target: page.getByRole("group", { name: "Timeline view" }), n: 3, at: "top" },
        { target: ".frame-readout", n: 4, at: "top" },
        { target: page.getByRole("button", { name: /Add key/ }), n: 5, at: "top" },
        { target: page.getByRole("spinbutton", { name: "Duration" }), n: 6, at: "right" },
        { target: ".timeline-labels", n: 7, at: "right", frame: true },
        { target: ".track.active", n: 8, at: "bottom" },
      ],
      null,
      0,
      await areaOf(page, page.locator(".timeline-area"), 32),
    );
    void controls;
    await page.context().close();
  },

  async commands(browser) {
    const page = await openApp(browser);
    await page.keyboard.press("Control+Space");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    await palette.waitFor();
    await page.keyboard.type("onion");
    await page.waitForTimeout(150);
    await shot(page, "command-palette", palette, 12);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+/");
    const dialog = page.getByRole("dialog").first();
    await dialog.waitFor();
    await page.waitForTimeout(200);
    await shot(page, "shortcuts", dialog, 0);
    const change = dialog.getByRole("button", { name: /^Change/ }).first();
    if (await change.count()) {
      await change.click();
      await page.waitForTimeout(150);
      await shotMarked(
        page,
        "ws-shortcut-change",
        [{ target: dialog.locator(".shortcut-row").first(), n: 1, at: "left", frame: true }],
        null,
        0,
        await areaOf(page, dialog.locator(".shortcut-row").first(), 40),
      );
      await page.keyboard.press("Escape");
    }
    await page.context().close();
  },

  async historyAndLibrary(browser) {
    const page = await openApp(browser);
    await tool(page, "Rectangle");
    await drag(page, await canvasPoint(page, -200, -120), await canvasPoint(page, 0, 60));
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, 40, -100), await canvasPoint(page, 200, 60));
    await tool(page, "Transform Layer");
    await drag(page, await canvasPoint(page, -150, -50), await canvasPoint(page, -110, -20));
    await page.keyboard.press("Control+h");
    await page.waitForTimeout(200);
    await shot(page, "ws-history", ".history-panel", 0);
    await page.keyboard.press("Control+h");
    await menu(page, "Window", /^Toggle Library/);
    await page.waitForTimeout(150);
    const add = page.locator(".library-panel").getByRole("button", { name: /^Add layer/ });
    if (await add.count()) await add.first().click();
    await page.waitForTimeout(400);
    await closeNotice(page);
    await shot(page, "ws-library", ".library-panel", 0);
    await page.context().close();
  },

  async contextMenus(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await layerRow(page, "Body").click();
    const canvas = await page.getByLabel("Drawing canvas").boundingBox();
    await page.mouse.click(canvas.x + canvas.width * 0.42, canvas.y + canvas.height * 0.68, {
      button: "right",
    });
    await page.locator('.context-menu [data-label="Order"]').hover();
    await page.waitForTimeout(200);
    await shotAround(
      page,
      "ws-context-canvas",
      [page.locator(".context-menu"), page.locator(".context-menu .context-menu")],
      40,
    );
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.locator(".track.summary .key").nth(3).click({ button: "right" });
    await page.locator('.context-menu [data-label="Select"]').hover();
    await page.waitForTimeout(200);
    await shotAround(
      page,
      "ws-context-keys",
      [page.locator(".context-menu"), page.locator(".context-menu .context-menu")],
      40,
    );
    await page.context().close();
  },

  async theme(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await menu(page, "View", /^Toggle Light\/Dark Theme/);
    await frame(page, 12);
    await page.waitForTimeout(250);
    await shot(page, "ws-dark");
    await page.context().close();
  },

  async tablet(browser) {
    const page = await openApp(browser, { viewport: { width: 1180, height: 820 } });
    await menu(page, "View", /^Toggle Tablet Layout/);
    await closeNotice(page);
    await example(page, "Waving Arm");
    await frame(page, 12);
    await page.waitForTimeout(250);
    await shotMarked(page, "ws-tablet", [
      { target: ".tablet-strip", n: 1, at: "right", frame: true },
      { target: page.getByRole("button", { name: /^Layers/ }), n: 2, at: "bottom" },
      { target: ".timeline-toggle", n: 3, at: "left" },
    ]);
    // Etkin araç düğmesi araç ızgarasını açar.
    await page.locator(".tablet-strip button").first().click();
    await page.waitForTimeout(250);
    await shot(page, "ws-tablet-tools");
    await page.context().close();
  },
};
