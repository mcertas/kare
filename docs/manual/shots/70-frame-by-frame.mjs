// "Frame by frame and sound" bölümünün görüntüleri: switch katmanı, kostümler, kare kare çizim,
// ses ve dudak senkronu.
import {
  areaOf,
  closeNotice,
  example,
  frame,
  layerRow,
  menu,
  openApp,
  shot,
  shotMarked,
} from "../lib.mjs";

const FULL = { x: 0, y: 44, width: 1400, height: 620 };

/** Kısa, sessiz aralıklı bir konuşma benzeri ses (WAV, 16 bit mono). */
function speechWav(seconds = 3, rate = 22050) {
  const n = seconds * rate;
  const data = Buffer.alloc(44 + n * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + n * 2, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    // Hecelere benzeyen zarf: 0,25 sn'lik çıkışlar, aralarında sessizlik.
    const env = Math.max(0, Math.sin(t * Math.PI * 4)) ** 2 * (t % 1 < 0.75 ? 1 : 0);
    const v = Math.sin(t * 2 * Math.PI * 180) * env * 0.6;
    data.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return data;
}

export default {
  async switchLayer(browser) {
    const page = await openApp(browser);
    await example(page, "Talking Head");
    await frame(page, 20);
    await layerRow(page, "Mouth").click();
    await page.waitForTimeout(200);
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ has: page.locator(".switch-list") })
      .first();
    await shotMarked(
      page,
      "fbf-switch",
      [{ target: section.locator(".switch-list"), n: 1, at: "left", frame: true }],
      null,
      0,
      FULL,
    );
    // Metinden dudak senkronu penceresi.
    await section.getByRole("button", { name: /From text/ }).click();
    const text = page.getByRole("textbox", { name: "Spoken text" });
    await text.waitFor();
    await text.fill("Hello, how are you today?");
    await page.waitForTimeout(150);
    // Metin kutusu Switch bölümünün içinde açılır.
    await text.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await shot(page, "fbf-from-text", null, 0, await areaOf(page, [section], 8));
    await page.context().close();
  },

  async skins(browser) {
    const page = await openApp(browser);
    await example(page, "Dress Up");
    await layerRow(page, "Character").click();
    await page.waitForTimeout(200);
    const section = page
      .locator(".side-panel .panel-section")
      .filter({ has: page.getByRole("button", { name: "New skin" }) })
      .first();
    const skins = section.locator(".switch-list");
    if ((await skins.locator(".layer-row").count()) > 2)
      await skins.locator(".layer-row").nth(2).click();
    // Kostümler yan panelin aşağısında: kaydır.
    await section.evaluate((el) => el.scrollIntoView({ block: "end" }));
    await page.waitForTimeout(300);
    // Karakter ve Kostümler bölümü yan yana: tuvalin ortası ve yan panelin altı.
    await shot(page, "fbf-skins-character", page.locator(".canvas-area"));
    await shot(page, "fbf-skins", null, 0, await areaOf(page, [section], 8));
    await page.context().close();
  },

  async frameByFrame(browser) {
    const page = await openApp(browser);
    await example(page, "Candle Flame");
    await frame(page, 8);
    const flame = layerRow(page, "Flame");
    await flame.click();
    await page.keyboard.press("Shift+O");
    await closeNotice(page);
    await page.waitForTimeout(250);
    await shot(page, "fbf-candle", null, 0, FULL);
    await menu(page, "Animation", /^New Drawing at Frame/).catch(() => {});
    await page.keyboard.press("Escape");
    await page.getByRole("menuitem", { name: "Animation", exact: true }).click();
    await page.waitForTimeout(150);
    await shot(
      page,
      "fbf-animation-menu",
      null,
      0,
      await areaOf(
        page,
        [
          page.getByRole("menuitem", { name: "Animation", exact: true }),
          page.getByRole("menu").first(),
        ],
        8,
      ),
    );
    await page.keyboard.press("Escape");
    await page.context().close();
  },

  async audio(browser) {
    const page = await openApp(browser);
    await example(page, "Talking Head");
    const choosing = page.waitForEvent("filechooser");
    await menu(page, "File", "Import", /^Sound/);
    await (
      await choosing
    ).setFiles({ name: "hello.wav", mimeType: "audio/wav", buffer: speechWav() });
    await page.waitForTimeout(800);
    await closeNotice(page);
    // Animasyonu uzatma sorusu çıkarsa kapat.
    const no = page.getByRole("button", { name: /^(No|Keep|Cancel)/ });
    if (await no.count())
      await no
        .first()
        .click()
        .catch(() => {});
    await page.waitForTimeout(400);
    await shot(page, "fbf-audio", ".timeline-area");
    await page.context().close();
  },
};
