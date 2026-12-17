// "Get started" bölümünün görüntüleri: ilk açılış, ilk animasyon (adım adım), örnek projeler.
import {
  areaOf,
  canvasPoint,
  closeNotice,
  drag,
  example,
  frame,
  menu,
  openApp,
  shot,
  shotMarked,
  tool,
} from "../lib.mjs";

const EXAMPLES = [
  ["Bouncing Ball", 8],
  ["Candle Flame", 6],
  ["Waving Arm", 12],
  ["Head Turn", 30],
  ["Talking Head", 20],
  ["Dress Up", 0],
  ["Cat Tail", 30],
  ["Camera Pan", 40],
];

export default {
  async startWindow(browser) {
    const page = await openApp(browser, { tour: true });
    await page.locator(".tour").waitFor();
    await page.waitForTimeout(200);
    await shot(page, "start-first-launch");
    await page.context().close();
  },

  async firstAnimation(browser) {
    const page = await openApp(browser);
    const timeline = page.locator(".timeline-controls");

    // 1. Süre.
    const duration = page.getByRole("spinbutton", { name: "Duration" });
    await duration.fill("24");
    await duration.press("Enter");
    await shotMarked(
      page,
      "first-duration",
      [{ target: duration, n: 1, at: "top", frame: true }],
      null,
      0,
      await areaOf(page, timeline, 30),
    );

    // 2. Elips aracıyla daire.
    await tool(page, "Ellipse");
    const from = await canvasPoint(page, -60, -230);
    const to = await canvasPoint(page, 60, -110);
    await page.keyboard.down("Shift");
    await drag(page, from, to);
    await page.keyboard.up("Shift");
    await shotMarked(
      page,
      "first-ellipse",
      [
        { target: page.getByRole("button", { name: "Shapes", exact: true }), n: 1, at: "right" },
        { target: page.getByRole("button", { name: "Ellipse", exact: true }), n: 2, at: "bottom" },
        { point: { x: to.x + 10, y: (from.y + to.y) / 2 }, n: 3, at: "right" },
      ],
      null,
      0,
      { x: 0, y: 44, width: 1100, height: 620 },
    );

    // 3. Dolgu rengi.
    await tool(page, "Select");
    await page.keyboard.press("Control+a");
    const fill = page.locator(".options-bar").getByRole("button", { name: /^Fill:/ });
    await fill.click();
    const hex = page.getByRole("textbox", { name: "Hex code" });
    await hex.waitFor();
    await hex.fill("#e8484a");
    await hex.press("Enter");
    await page.waitForTimeout(200);
    const picker = hex.locator(
      "xpath=ancestor::*[contains(@class,'popover') or contains(@class,'picker')][1]",
    );
    await shotMarked(
      page,
      "first-fill",
      [
        { target: fill, n: 1, at: "top" },
        { target: hex, n: 2, at: "left" },
      ],
      null,
      0,
      await areaOf(page, [fill, picker, page.locator(".options-tool")], 16),
    );
    await page.keyboard.press("Escape");
    // Odak alanda kalırsa kare tuşları (. ,) alana gider.
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Escape");

    // 4. Transform Layer, 12. kare, topu aşağı sürükle.
    await tool(page, "Transform Layer");
    await frame(page, 12);
    // Ortada pivot tutamacı var; topu ortanın biraz yanından tut.
    const ball = await canvasPoint(page, -30, -195);
    await drag(page, ball, await canvasPoint(page, -30, 125), 12);
    const track = page.locator(".track.active");
    await page.waitForTimeout(150);
    await shotMarked(page, "first-key-12", [
      {
        target: page.getByRole("button", { name: "Transform Layer", exact: true }),
        n: 1,
        at: "right",
      },
      { target: track.locator('.key[title="Frame 12"]'), n: 2, at: "top" },
    ]);

    // 5. 0. karenin anahtarını 24. kareye kopyala.
    await track.locator('.key[title="Frame 0"]').click();
    await page.keyboard.press("Control+c");
    await frame(page, 24);
    await page.keyboard.press("Control+v");
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "first-key-24",
      [
        { target: track.locator('.key[title="Frame 0"]'), n: 1, at: "top" },
        { target: track.locator('.key[title="Frame 24"]'), n: 2, at: "top" },
      ],
      null,
      0,
      await areaOf(page, page.locator(".timeline-area"), 0),
    );

    // 6. Oynat ve döngü.
    await shotMarked(
      page,
      "first-play",
      [
        { target: page.getByRole("button", { name: "Play" }), n: 1, at: "bottom" },
        { target: page.getByRole("button", { name: "Loop" }), n: 2, at: "bottom" },
      ],
      null,
      0,
      await areaOf(page, timeline, 30),
    );

    // 7. Sağ tık: Ease in.
    await track.locator('.key[title="Frame 0"]').click({ button: "right" });
    const context = page.getByRole("menu").last();
    await context.waitFor();
    await page.waitForTimeout(150);
    await shotMarked(
      page,
      "first-ease",
      [
        {
          target: context.getByRole("menuitemradio", { name: "Ease in", exact: true }),
          n: 1,
          at: "right",
        },
      ],
      null,
      0,
      await areaOf(page, [context, track.locator('.key[title="Frame 0"]')], 30),
    );
    await context.getByRole("menuitemradio", { name: "Ease in", exact: true }).click();
    await track.locator('.key[title="Frame 12"]').click({ button: "right" });
    await page
      .getByRole("menu")
      .last()
      .getByRole("menuitemradio", { name: "Ease out", exact: true })
      .click();

    // 8. Soğan kabuğuyla sonuç.
    await frame(page, 6);
    await page.keyboard.press("Shift+O");
    await page.waitForTimeout(200);
    await shot(page, "first-result", page.locator(".canvas-area"));
    await page.keyboard.press("Shift+O");

    // 9. Dışa aktarma.
    await page.keyboard.press("Control+e");
    const dialog = page.getByRole("dialog", { name: "Export" });
    await dialog.waitFor();
    await page.waitForTimeout(150);
    await shot(page, "first-export", dialog, 0);
    await page.context().close();
  },

  async examples(browser) {
    const page = await openApp(browser);
    await page.getByRole("menuitem", { name: "Help", exact: true }).click();
    await page.waitForTimeout(150);
    await shot(page, "examples-menu", null, 0, await areaOf(page, page.getByRole("menu"), 12));
    await page.keyboard.press("Escape");
    await page.context().close();
    // Her örnek ayrı sayfada (örnek açmak, değişmiş projede önce onay ister).
    for (const [title, at] of EXAMPLES) {
      const page = await openApp(browser);
      await example(page, title);
      await frame(page, at);
      await closeNotice(page);
      await page.waitForTimeout(250);
      const name = `example-${title.toLowerCase().replace(/\s+/g, "-")}`;
      await shot(page, name, page.locator(".canvas-area"));
      await page.context().close();
    }
    void menu;
  },
};
