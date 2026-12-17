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

describe("Simplify gücü (ADR 0087)", () => {
  /** Dalgalı, 41 noktalı çizgi. */
  const wavy = (k = 1) =>
    Array.from({ length: 41 }, (_, i): [number, number] => [
      i * 10 * k,
      (Math.sin(i / 3) * 20 + (i % 2 ? 1 : 0)) * k,
    ]);

  it("tıkladıktan sonra değişen güç aynı şekle ilk hâlinden uygulanır; tek undo adımı", () => {
    const h = createHarness();
    line(h, wavy());
    h.editor.setTool("simplify");
    const steps = h.undoSteps();
    const original = h.points();
    h.click(0, 0);
    const light = h.points().length;
    expect(light).toBeLessThan(41);
    h.editor.setSimplifyStrength(80);
    const strong = h.points().length;
    expect(strong).toBeLessThan(light);
    expect(h.editor.getState().simplified).toMatchObject({ before: 41, after: strong });
    // Güç azalınca silinen noktalar geri gelir.
    h.editor.setSimplifyStrength(25);
    expect(h.points()).toHaveLength(light);
    h.editor.setSimplifyStrength(0);
    expect(h.points()).toHaveLength(41);
    expect(h.undoSteps()).toBe(steps + 1);
    h.store.undo();
    expect(h.points()).toEqual(original);
  });

  it("araya başka değişiklik girince güç eski şekle dokunmaz", () => {
    const h = createHarness();
    line(h, wavy());
    h.editor.setTool("simplify");
    h.click(0, 0);
    h.store.undo();
    h.editor.setSimplifyStrength(90);
    expect(h.points()).toHaveLength(41);
    h.editor.setSimplifyStrength(25);
    h.click(0, 0);
    h.editor.setTool("select");
    h.editor.setTool("simplify");
    const now = h.points().length;
    h.editor.setSimplifyStrength(90);
    expect(h.points()).toHaveLength(now);
  });

  it("aynı güç küçük ve büyük şekilde aynı sonucu verir; [ ve ] gücü değiştirir", () => {
    const counts = [1, 5].map((k) => {
      const h = createHarness();
      line(h, wavy(k));
      h.editor.setTool("simplify");
      h.click(0, 0);
      return h.points().length;
    });
    expect(counts[0]).toBe(counts[1]);
    const h = createHarness();
    h.editor.setTool("simplify");
    h.key("]");
    expect(h.editor.getState().simplifyStrength).toBe(30);
    h.key("[");
    h.key("[");
    expect(h.editor.getState().simplifyStrength).toBe(20);
  });
});
