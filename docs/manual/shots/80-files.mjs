// "Files and export" bölümünün görüntüleri: SVG ve resim dizisi içe aktarma, PSD, dışa aktarma
// ve oynatıcı.
import { areaOf, closeNotice, example, menu, openApp, shot, shotMarked, tool } from "../lib.mjs";
import { taggedPsd } from "../psd-sample.mjs";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
  <g id="Sun"><circle cx="460" cy="110" r="60" fill="#ffc83d" stroke="#e08a00" stroke-width="6"/></g>
  <g id="Hills">
    <path d="M0 300 C120 200 240 200 340 290 C420 230 520 230 600 290 L600 400 L0 400 Z" fill="#5aa469"/>
  </g>
  <g id="House">
    <rect x="120" y="210" width="130" height="110" fill="#e8484a" stroke="#222" stroke-width="5"/>
    <path d="M105 215 L185 150 L265 215 Z" fill="#7a4a2a" stroke="#222" stroke-width="5"/>
    <rect x="170" y="260" width="34" height="60" fill="#3a3f5c"/>
  </g>
</svg>`;

/** Tarayıcıda çizilmiş, adım adım kayan bir topun PNG kareleri. */
async function sequenceFrames(page, count = 6) {
  const urls = await page.evaluate((n) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 180;
      const g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, 320, 180);
      g.strokeStyle = "#333";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(40 + i * 45, 90 - Math.sin((i / (n - 1)) * Math.PI) * 50, 22, 0, Math.PI * 2);
      g.stroke();
      out.push(c.toDataURL("image/png"));
    }
    return out;
  }, count);
  return urls.map((u, i) => ({
    name: `ball_${i + 1}.png`,
    mimeType: "image/png",
    buffer: Buffer.from(u.split(",")[1], "base64"),
  }));
}

export default {
  async importSvg(browser) {
    const page = await openApp(browser);
    const choosing = page.waitForEvent("filechooser");
    await menu(page, "File", "Import", /^SVG Drawing/);
    await (
      await choosing
    ).setFiles({ name: "landscape.svg", mimeType: "image/svg+xml", buffer: Buffer.from(SVG) });
    await page.waitForTimeout(500);
    await closeNotice(page);
    await shot(page, "files-svg", null, 0, { x: 0, y: 44, width: 1400, height: 620 });
    await page.context().close();
  },

  async importSequence(browser) {
    const page = await openApp(browser);
    const files = await sequenceFrames(page);
    const choosing = page.waitForEvent("filechooser");
    await menu(page, "File", "Import", /^Image Sequence/);
    await (await choosing).setFiles(files);
    const dialog = page.getByRole("dialog").first();
    await dialog.waitFor();
    await page.waitForTimeout(200);
    await shot(page, "files-sequence", dialog, 0);
    await page.context().close();
  },

  async psd(browser) {
    const page = await openApp(browser);
    const choosing = page.waitForEvent("filechooser");
    await menu(page, "File", "Import", /^Photoshop Layers/);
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
    await closeNotice(page);
    await tool(page, "Manipulate Bones");
    await page.waitForTimeout(150);
    await shot(
      page,
      "psd-rig",
      null,
      0,
      await areaOf(
        page,
        [page.locator(".canvas-area"), page.locator(".side-panel .layer-list")],
        12,
      ),
    );
    await page.context().close();
  },

  async exportDialog(browser) {
    const page = await openApp(browser);
    await example(page, "Bouncing Ball");
    await page.keyboard.press("Control+e");
    const dialog = page.getByRole("dialog", { name: "Export" });
    await dialog.waitFor();
    await page.waitForTimeout(200);
    const selects = dialog.getByRole("combobox");
    const marks = [{ target: selects.first(), n: 1, at: "right" }];
    if ((await selects.count()) > 1) marks.push({ target: selects.nth(1), n: 2, at: "right" });
    marks.push({
      target: dialog.getByRole("button", { name: "Export", exact: true }),
      n: 3,
      at: "top",
    });
    await shotMarked(page, "export", marks, null, 0, await areaOf(page, [dialog], 30));
    await page.context().close();
  },

  async player(browser) {
    const page = await openApp(browser);
    await example(page, "Waving Arm");
    const opening = page.context().waitForEvent("page");
    await menu(page, "File", /^Preview/);
    const player = await opening;
    await player.waitForLoadState("load");
    await player.waitForTimeout(1500);
    await player.screenshot({ path: `${(await import("../lib.mjs")).OUT}files-player.png` });
    console.log("   files-player");
    await page.context().close();
  },
};
