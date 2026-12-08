// "Layers" bölümünün görüntüleri: katman listesi, görünürlük ve kilit, katman düzenleri,
// katmanı dönüştürme, maske, metin ve not, semboller, yol izleme, parçacıklar, efektler.
import {
  areaOf,
  canvasPoint,
  closeNotice,
  drag,
  example,
  layerRow,
  menu,
  openApp,
  shot,
  shotMarked,
  tool,
} from "../lib.mjs";

const WORK = { x: 0, y: 44, width: 1100, height: 620 };

export default {
  async layerList(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    const list = page.locator(".side-panel .layer-list");
    const actions = page.locator(".side-panel .layer-actions");
    await shotMarked(
      page,
      "lay-list",
      [
        { target: actions.getByRole("button", { name: "New vector layer" }), n: 1, at: "bottom" },
        { target: actions.getByRole("button", { name: "New group" }), n: 2, at: "bottom" },
        { target: actions.getByRole("button", { name: "More layer types" }), n: 3, at: "bottom" },
        { target: actions.getByRole("button", { name: "Duplicate layer" }), n: 4, at: "bottom" },
        { target: actions.getByRole("button", { name: "Delete layer" }), n: 5, at: "bottom" },
        { target: list.getByRole("button", { name: "Hide" }).first(), n: 6, at: "left" },
        {
          target: list.getByRole("button", { name: /^(Lock|Unlock)$/ }).first(),
          n: 7,
          at: "bottom",
        },
      ],
      null,
      0,
      await areaOf(page, [list, actions], 34),
    );
    await page.getByRole("button", { name: "More layer types" }).click();
    await page.waitForTimeout(150);
    await shot(
      page,
      "layers-add",
      null,
      0,
      await areaOf(page, [list, actions, page.locator(".side-panel .menu-popup")], 12),
    );
    await page.keyboard.press("Escape");
    await page.context().close();
  },

  async transform(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    await page.locator(".layer-row").nth(1).click();
    await tool(page, "Transform Layer");
    await page.waitForTimeout(150);
    await shot(page, "transform-layer", page.locator(".canvas-area"));
    await page.context().close();

    const p2 = await openApp(browser);
    await tool(p2, "Rectangle");
    await drag(p2, await canvasPoint(p2, -120, -100), await canvasPoint(p2, 120, 80));
    await tool(p2, "Transform Layer");
    await p2.waitForTimeout(150);
    // Tutamaklar: köşe (ölçek), üst (döndür), artı (pivot).
    const c = await canvasPoint(p2, 0, -10);
    await shotMarked(
      p2,
      "lay-transform",
      [
        { point: await canvasPoint(p2, 125, 85), n: 1, at: "center" },
        { point: await canvasPoint(p2, 0, -150), n: 2, at: "center" },
        { point: { x: c.x + 22, y: c.y + 22 }, n: 3, at: "center" },
        { target: p2.locator(".options-bar .transform-fields"), n: 4, at: "bottom", frame: true },
      ],
      null,
      0,
      WORK,
    );
    await p2.context().close();
  },

  async comps(browser) {
    const page = await openApp(browser);
    await example(page, "Camera Pan");
    await menu(page, "Layer", /^Layer Comps/);
    const panel = page.locator(".floating-panel").first();
    await panel.waitFor();
    const save = panel.getByRole("button", { name: /Save visible layers/ });
    if (await save.count()) {
      await save.click();
      await page.keyboard.press("Control+a");
      await page.keyboard.type("Background only");
      await page.keyboard.press("Enter");
    }
    await page.waitForTimeout(200);
    await shot(page, "lay-comps", null, 0, await areaOf(page, [panel], 12));
    await page.context().close();
  },

  async mask(browser) {
    const page = await openApp(browser);
    // Gözün beyazı (alt katman) ve göz bebeği (üstte), bir grupta.
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, -160, -90), await canvasPoint(page, 160, 90));
    await page.getByRole("button", { name: "New vector layer" }).click();
    await tool(page, "Ellipse");
    // Koyu göz bebeği.
    await page
      .locator(".options-bar")
      .getByRole("button", { name: /^Fill:/ })
      .click();
    const hex = page.getByRole("textbox", { name: "Hex code" });
    await hex.fill("#2b3a67");
    await hex.press("Enter");
    await page.keyboard.press("Escape");
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.down("Shift");
    await drag(page, await canvasPoint(page, 60, -60), await canvasPoint(page, 200, 80));
    await page.keyboard.up("Shift");
    await page.keyboard.press("Escape");
    // İki katmanı gruba koy: alttakini seçip grupla, üsttekini gruba sürükle yerine
    // Ctrl+G ile alt katman gruplanır; üst katman gruba taşınır.
    await layerRow(page, "Layer 1").click();
    await page.keyboard.press("Control+g");
    await page.waitForTimeout(150);
    const group = page.locator(".layer-row").filter({ hasText: /Group/ }).first();
    const top = layerRow(page, "Layer 2");
    const gb = await group.boundingBox();
    const tb = await top.boundingBox();
    await page.mouse.move(tb.x + 40, tb.y + tb.height / 2);
    await page.mouse.down();
    await page.mouse.move(gb.x + 60, gb.y + gb.height / 2, { steps: 8 });
    await page.mouse.up();
    await group.click();
    const maskBox = page.getByRole("checkbox", { name: /Mask with bottom layer/ });
    if (await maskBox.count()) await maskBox.check();
    const showMask = page.getByRole("checkbox", { name: /Show mask/ });
    if (await showMask.count()) await showMask.check();
    await page.waitForTimeout(200);
    await shotMarked(
      page,
      "lay-mask",
      [
        { target: page.locator(".side-panel .layer-list"), n: 1, at: "left", frame: true },
        { target: maskBox, n: 2, at: "left" },
      ],
      null,
      0,
      { x: 0, y: 44, width: 1400, height: 620 },
    );
    await page.context().close();
  },

  async textAndNotes(browser) {
    const page = await openApp(browser);
    await tool(page, "Text");
    const at = await canvasPoint(page, -200, -60);
    await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(200);
    await page.keyboard.type("Hello kare!");
    await page.waitForTimeout(200);
    await shot(page, "lay-text", null, 0, { x: 0, y: 44, width: 1400, height: 620 });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "More layer types" }).click();
    await page.locator(".side-panel .menu-popup").getByRole("menuitem", { name: /^Note/ }).click();
    await page.waitForTimeout(150);
    await page.keyboard.type("Fix the arm at frame 40");
    await closeNotice(page);
    await page.waitForTimeout(200);
    await shot(page, "lay-note", null, 0, { x: 0, y: 44, width: 1400, height: 620 });
    await page.context().close();
  },

  async symbols(browser) {
    const page = await openApp(browser);
    await tool(page, "Polygon");
    await drag(page, await canvasPoint(page, -330, -100), await canvasPoint(page, -190, 40));
    await menu(page, "Layer", /^Convert to Symbol/);
    await page.waitForTimeout(250);
    await closeNotice(page);
    const insert = page
      .locator(".side-panel")
      .getByRole("button", { name: /^Insert/ })
      .first();
    if (await insert.count()) {
      await insert.click();
      await page.waitForTimeout(150);
      await tool(page, "Transform Layer");
      await drag(page, await canvasPoint(page, -230, -30), await canvasPoint(page, 30, 0));
      await insert.click();
      await page.waitForTimeout(150);
      await drag(page, await canvasPoint(page, -230, -30), await canvasPoint(page, 230, 30));
    }
    await page.waitForTimeout(200);
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ has: page.getByRole("button", { name: /^Insert/ }) })
      .first();
    await shotMarked(
      page,
      "lay-symbols",
      [{ target: section, n: 1, at: "left", frame: true }],
      null,
      0,
      { x: 0, y: 44, width: 1400, height: 620 },
    );
    await page.context().close();
  },

  async particles(browser) {
    const page = await openApp(browser);
    await page.getByRole("button", { name: "More layer types" }).click();
    await page
      .locator(".side-panel .menu-popup")
      .getByRole("menuitem", { name: /^Particles/ })
      .click();
    await closeNotice(page);
    const preset = page.getByLabel("Particle preset");
    await preset.selectOption({ label: "Fire" }).catch(() => {});
    await page.keyboard.press("End");
    await page.waitForTimeout(500);
    await shotMarked(page, "lay-particles", [{ target: preset, n: 1, at: "left" }], null, 0, {
      x: 0,
      y: 44,
      width: 1400,
      height: 620,
    });
    await page.context().close();
  },

  async effects(browser) {
    const page = await openApp(browser);
    await tool(page, "Ellipse");
    await page.keyboard.down("Shift");
    await drag(page, await canvasPoint(page, -110, -110), await canvasPoint(page, 110, 110));
    await page.keyboard.up("Shift");
    await page.keyboard.press("Escape");
    await menu(page, "Layer", /^Blend & Effects/);
    const panel = page.locator(".floating-panel").first();
    await panel.waitFor();
    await panel.getByRole("checkbox", { name: "Shadow" }).check();
    await panel.getByRole("checkbox", { name: "Glow" }).check();
    await page.waitForTimeout(300);
    await shot(page, "lay-effects", null, 0, { x: 0, y: 44, width: 1400, height: 700 });
    await page.context().close();
  },

  async followPath(browser) {
    const page = await openApp(browser);
    await tool(page, "Pencil");
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(await canvasPoint(page, -320 + t * 640, 80 - Math.sin(t * Math.PI) * 220));
    }
    const { stroke } = await import("../lib.mjs");
    await stroke(page, pts);
    await page.getByRole("button", { name: "New vector layer" }).click();
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, -350, 50), await canvasPoint(page, -290, 110));
    await page.keyboard.press("Escape");
    await menu(page, "Layer", /^Follow Path/);
    const panel = page.locator(".floating-panel").first();
    await panel.waitFor();
    const follow = panel.getByRole("combobox").first();
    const options = await follow.locator("option").allTextContents();
    const pick = options.find((o) => o !== "None");
    if (pick) await follow.selectOption({ label: pick });
    await page.waitForTimeout(300);
    await shot(page, "lay-follow-path", null, 0, { x: 0, y: 44, width: 1400, height: 620 });
    await page.context().close();
  },
};
