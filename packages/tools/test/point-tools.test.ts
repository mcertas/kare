import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

function line(h: ReturnType<typeof createHarness>, coords: [number, number][]) {
  h.editor.setTool("add-point");
  for (const [x, y] of coords) h.click(x, y);
  h.key("Escape");
}

describe("Weld aracı", () => {
  it("ucu diğer uca sürükleyince şekil kapanır; tek undo adımı", () => {
    const h = createHarness();
    line(h, [
      [0, 0],
      [100, 0],
      [100, 100],
    ]);
    h.editor.setTool("weld");
    const steps = h.undoSteps();
    h.drag([100, 100], [3, 2]);
    expect(h.shapes()[0]?.contours[0]?.closed).toBe(true);
    expect(h.shapes()[0]?.style.fill).toBe(h.editor.getState().style.fill);
    // Sürüklenen uç hedefe kaynaştı: üç noktadan ikisi kaldı.
    expect(h.points()).toHaveLength(2);
    expect(h.undoSteps()).toBe(steps + 1);
  });
});

describe("Magnet aracı", () => {
  it("yakındaki noktalar uzaklıkla azalarak gelir, uzaktakiler yerinde kalır", () => {
    const h = createHarness();
    line(h, [
      [0, 0],
      [30, 0],
      [300, 0],
    ]);
    h.editor.setTool("magnet");
    h.drag([0, 0], [0, 50]);
    const [a, b, c] = h.points();
    expect(a?.y).toBeCloseTo(50, 6);
    expect(b?.y).toBeGreaterThan(0);
    expect(b?.y).toBeLessThan(50);
    expect(c?.y).toBe(0);
  });
});

describe("Simplify aracı", () => {
  it("şekle tıklayınca gereksiz noktalar atılır", () => {
    const h = createHarness();
    // Neredeyse düz, 11 noktalı çizgi (kolsuz köşe noktaları).
    line(
      h,
      Array.from({ length: 11 }, (_, i): [number, number] => [i * 30, i % 2 ? 0.4 : 0]),
    );
    h.editor.setTool("simplify");
    h.click(150, 0.2);
    expect(h.points()).toHaveLength(2);
  });
});
