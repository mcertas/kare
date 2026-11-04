import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

/** Üç noktalı açık çizgi: (0,100), (100,100), (200,100). */
function drawn() {
  const h = createHarness();
  h.editor.setTool("add-point");
  h.click(0, 100);
  h.click(100, 100);
  h.click(200, 100);
  h.key("Escape");
  h.editor.setTool("line-width");
  return h;
}

const widths = (h: ReturnType<typeof createHarness>) => h.points().map((p) => p.width ?? 1);

describe("Line Width aracı", () => {
  it("noktayı sağa sürüklemek kalınlaştırır, sola incelir; tek undo adımı", () => {
    const h = drawn();
    const steps = h.undoSteps();
    h.drag([100, 100], [150, 100]);
    expect(widths(h)).toEqual([1, 2, 1]);
    expect(h.undoSteps()).toBe(steps + 1);
    h.drag([100, 100], [25, 100]);
    expect(widths(h)[1]).toBeCloseTo(0.5, 6);
    h.drag([100, 100], [-500, 100]);
    expect(widths(h)[1]).toBe(0);
  });

  it("yumuşak seçimde komşular uzaklıkla azalarak değişir", () => {
    const h = drawn();
    h.key("]");
    for (let i = 0; i < 4; i++) h.key("]");
    h.drag([100, 100], [150, 100]);
    const [left, middle, right] = widths(h);
    expect(middle).toBe(2);
    expect(left).toBeGreaterThan(1);
    expect(left).toBeLessThan(2);
    expect(right).toBeCloseTo(left ?? 0, 6);
  });
});

describe("kalem basıncı", () => {
  it("kalemle çizilen çizginin noktaları basınca göre kalınlık alır; fareyle almaz", () => {
    const h = createHarness();
    h.editor.setTool("pencil");
    const at = (x: number, pressure?: number) => ({
      point: { x, y: 50 * Math.sin(x / 40) },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
      ...(pressure === undefined ? {} : { pressure }),
    });
    h.editor.pointerDown(at(0, 0.1));
    for (let x = 5; x <= 300; x += 5) h.editor.pointerMove(at(x, 0.1 + (0.8 * x) / 300));
    h.editor.pointerUp(at(300, 0.9));
    const pen = widths(h);
    expect(pen[0]).toBeLessThan(0.6);
    expect(pen.at(-1)).toBeGreaterThan(1.4);

    h.editor.pointerDown(at(0));
    for (let x = 5; x <= 300; x += 5) h.editor.pointerMove(at(x));
    h.editor.pointerUp(at(300));
    const mouse = h.points(1);
    expect(mouse.every((p) => p.width === undefined)).toBe(true);
  });
});
