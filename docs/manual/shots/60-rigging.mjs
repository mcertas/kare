// "Bones and rigging" bölümünün görüntüleri: iskelet kurma, kemik ayarları, poz verme, bağlama,
// kemik etkisi ve ağırlıklar, kısıtlar, fizik, poz kütüphanesi, aksiyonlar ve Smart Warp.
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
  shot,
  shotMarked,
  stroke,
  tool,
} from "../lib.mjs";

const FULL = { x: 0, y: 44, width: 1400, height: 620 };

/** Kemik listesinde adı `name` olan satır. */
function boneRow(page, name) {
  return page
    .locator(".bone-list .layer-row")
    .filter({ has: page.getByText(name, { exact: true }) });
}

export default {
  async buildSkeleton(browser) {
    const page = await openApp(browser);
    await page.getByRole("button", { name: "More layer types" }).click();
    await page
      .locator(".side-panel .menu-popup")
      .getByRole("menuitem", { name: /^Bone layer/ })
      .click();
    await closeNotice(page);
    await tool(page, "Add Bone");
    const a = await canvasPoint(page, -260, 40);
    const b = await canvasPoint(page, -100, -40);
    const c = await canvasPoint(page, 60, -10);
    const d = await canvasPoint(page, 180, -90);
    await drag(page, a, b);
    await drag(page, b, c);
    await drag(page, c, d);
    await page.waitForTimeout(200);
    await shotMarked(
      page,
      "rig-add-bone",
      [
        {
          target: page.locator(".toolbar").getByRole("button", { name: "Add Bone", exact: true }),
          n: 1,
          at: "right",
        },
        { target: page.locator(".bone-list"), n: 2, at: "left", frame: true },
      ],
      null,
      0,
      FULL,
    );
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
    await boneRow(page, "Forearm").click();
    await page.waitForTimeout(150);
    await shot(
      page,
      "rig-bone-settings",
      null,
      0,
      await areaOf(page, page.locator(".bone-panel"), 8),
    );
    // Kemik etkisi.
    await tool(page, "Bone Strength");
    await page.waitForTimeout(150);
    await shot(page, "rig-strength", page.locator(".canvas-area"));
    await page.context().close();
  },

  async scaleBone(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await layerRow(page, "Skeleton").click();
    await boneRow(page, "Forearm").click();
    await page.getByRole("checkbox", { name: /Squash & stretch/ }).check();
    await frame(page, 12);
    await tool(page, "Scale Bone");
    // Önkolun dirsek ve bilek noktaları (tuval alanında, CSS pikseli).
    const area = await page.locator(".canvas-area").boundingBox();
    const o = { x: area.x + 527.5, y: area.y + 307.5 };
    const v = { x: -26, y: -70 };
    const at = (t) => ({ x: o.x + v.x * t, y: o.y + v.y * t });
    await drag(page, at(0.5), at(0.85), 10);
    await page.waitForTimeout(200);
    await shotMarked(page, "rig-scale-bone", [{ point: at(0.95), n: 1, at: "right" }], null, 0, {
      x: 0,
      y: 44,
      width: 1100,
      height: 620,
    });
    await page.context().close();
  },

  // Moho gibi hedef kemikle esnetme (v2.27): yuvarlak Bone 1'e bağlı, bağımsız pin IK hedefi,
  // Stretch to reach + Squash when closer + Squash & stretch; pin Translate Bone ile yukarıda.
  async stretchTarget(browser) {
    const page = await openApp(browser);
    await tool(page, "Ellipse");
    await drag(page, await canvasPoint(page, -55, -55), await canvasPoint(page, 55, 55));
    await page.getByRole("button", { name: "More layer types" }).click();
    await page.getByRole("menuitem", { name: /^Bone layer/ }).click();
    await layerRow(page, "Layer 1").dragTo(layerRow(page, "Skeleton 1"));
    await layerRow(page, "Skeleton 1").click();
    await tool(page, "Add Bone");
    const bottom = await canvasPoint(page, 0, 55);
    const top = await canvasPoint(page, 0, -55);
    await drag(page, bottom, top, 10);
    await page.keyboard.down("Alt");
    await page.mouse.click(top.x, top.y);
    await page.keyboard.up("Alt");
    await layerRow(page, "Layer 1").click();
    await page
      .locator("select")
      .filter({ has: page.locator('option:text("Not bound")') })
      .first()
      .selectOption({ label: "Bone 1" });
    await layerRow(page, "Skeleton 1").click();
    await boneRow(page, "Bone 1").click();
    await page.getByRole("checkbox", { name: /Squash & stretch/ }).check();
    await page.getByLabel("IK target bone").selectOption({ label: "Pin 1" });
    await page.getByLabel("Stretch to reach").check();
    await page.getByLabel("Squash when closer").check();
    await frame(page, 12);
    await tool(page, "Translate Bone");
    const raised = await canvasPoint(page, 0, -125);
    await drag(page, top, raised, 10);
    await page.waitForTimeout(200);
    await closeNotice(page);
    await shotMarked(
      page,
      "rig-stretch-target",
      [
        { point: raised, n: 1, at: "right" },
        {
          target: page.locator(".toolbar").getByRole("button", { name: "Translate Bone" }),
          n: 2,
          at: "right",
        },
      ],
      null,
      0,
      // Translate Bone düğmesi araç çubuğunun altında: görüntü pencerenin dibine kadar.
      { x: 0, y: 44, width: 1400, height: 816 },
    );
    // Kemik ayarları: Squash & stretch ve Reset stretch, IK hedefi ve esneme seçenekleri.
    // Translate Bone pini seçti; Bone 1'in ayarları için onu yeniden seç.
    await boneRow(page, "Bone 1").click();
    const squash = page.getByRole("checkbox", { name: /Squash & stretch/ });
    const reset = page.getByRole("button", { name: "Reset stretch" });
    const target = page.getByLabel("IK target bone");
    const targetLabel = page.locator(".prop-label", { hasText: "IK target" });
    const closer = page.getByLabel("Squash when closer");
    await closer.scrollIntoViewIfNeeded();
    await shotMarked(
      page,
      "rig-stretch-settings",
      [
        { target: squash, n: 1, at: "left" },
        { target: reset, n: 2, at: "right" },
        { target: targetLabel, n: 3, at: "left" },
        { target: closer, n: 4, at: "left" },
      ],
      null,
      0,
      await areaOf(page, [squash, target, closer], 40),
    );
    await page.context().close();
  },

  async binding(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await page.keyboard.press("Home");
    await tool(page, "Lasso");
    await page.locator(".options-bar").getByRole("button", { name: "Arm", exact: true }).click();
    const a = await canvasPoint(page, -30, -115);
    const pts = [a];
    for (const [dx, dy] of [
      [70, -115],
      [70, -30],
      [-30, -30],
      [-30, -115],
    ]) {
      pts.push(await canvasPoint(page, dx, dy));
    }
    await stroke(page, pts, 6);
    await page.getByRole("combobox", { name: "Bone", exact: true }).selectOption({ label: "Hand" });
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "bind-bar",
      [
        { target: page.getByRole("combobox", { name: "Bone", exact: true }), n: 1, at: "bottom" },
        {
          target: page.locator(".options-bar").getByRole("button", { name: "Bind", exact: true }),
          n: 2,
          at: "bottom",
        },
      ],
      null,
      0,
      FULL,
    );
    await page.keyboard.press("Escape");
    // Bağlama bölümü.
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ hasText: /Bones that bend/ })
      .first();
    await shot(page, "rig-binding", null, 0, await areaOf(page, section, 8));
    // Ağırlık boyama.
    await tool(page, "Paint Weights");
    const weights = page
      .locator(".side-panel")
      .getByRole("combobox")
      .filter({ has: page.locator("option", { hasText: "Forearm" }) })
      .last();
    if (await weights.count()) await weights.selectOption({ label: "Forearm" }).catch(() => {});
    await page.waitForTimeout(250);
    await shot(page, "rig-weights", page.locator(".canvas-area"));
    await page.context().close();
  },

  async constraints(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await layerRow(page, "Skeleton").click();
    await boneRow(page, "Forearm").click();
    const limit = page.getByRole("checkbox", { name: /Limit angle/ });
    if (await limit.count()) await limit.check();
    await page.waitForTimeout(150);
    const heading = page.locator(".bone-panel").getByText("Constraints", { exact: false }).first();
    await heading.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const area = await areaOf(page, page.locator(".side-panel"), 0);
    await shot(page, "rig-constraints", null, 0, area);
    await page.context().close();
  },

  async physics(browser) {
    const page = await openApp(browser);
    await example(page, "Cat Tail");
    await frame(page, 30);
    await layerRow(page, "Skeleton")
      .click()
      .catch(() => {});
    const rows = page.locator(".bone-list .layer-row");
    const n = await rows.count();
    for (let i = 0; i < n; i++) {
      const text = (await rows.nth(i).textContent()) ?? "";
      if (/tail/i.test(text)) {
        await rows.nth(i).click();
        break;
      }
    }
    // Fizik ayarları yan panelin aşağısında: kaydır.
    const panel = await page.locator(".side-panel").boundingBox();
    await page.mouse.move(panel.x + panel.width / 2, panel.y + panel.height / 2);
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(300);
    await shot(page, "rig-physics", null, 0, FULL);
    await page.context().close();
  },

  async poses(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    await layerRow(page, "Skeleton").click();
    await frame(page, 10);
    await menu(page, "Animation", /^Poses/);
    const panel = page.locator(".floating-panel").first();
    await panel.waitFor();
    const save = panel.getByRole("button", { name: /Save pose/ });
    if (await save.count()) {
      await save.click();
      await page.keyboard.press("Control+a");
      await page.keyboard.type("Wave up");
      await page.keyboard.press("Enter");
    }
    await page.waitForTimeout(200);
    await shot(page, "rig-poses", null, 0, await areaOf(page, [panel], 12));
    await page.context().close();
  },

  async actions(browser) {
    const page = await openApp(browser);
    await example(page, "Head Turn");
    await frame(page, 30);
    await menu(page, "Animation", /^Actions/);
    await page.waitForTimeout(250);
    const panel = page.locator(".floating-panel").first();
    const dials = page.locator(".side-panel .panel-section").filter({ hasText: /Dials/i }).first();
    await shotMarked(page, "actions", [
      { target: panel, n: 1, at: "left", frame: true },
      { target: dials, n: 2, at: "left", frame: true },
    ]);
    await page.context().close();
  },

  async warp(browser) {
    const page = await openApp(browser);
    await example(page, "Head Turn");
    await layerRow(page, "Head").click();
    await tool(page, "Warp Mesh");
    await page.waitForTimeout(150);
    await shot(page, "warp", page.locator(".canvas-area"));
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ hasText: /Fit to content/ })
      .first();
    await shot(page, "rig-warp-section", null, 0, await areaOf(page, section, 8));
    await page.context().close();
  },
};
