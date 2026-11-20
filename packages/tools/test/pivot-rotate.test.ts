import { findLayer } from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

function drawSquare(h: Harness) {
  h.editor.setTool("rectangle");
  h.drag([0, 0], [100, 100]);
  h.editor.setTool("select");
  h.key("Escape");
}

const layerOf = (h: Harness) => {
  const id = h.editor.getState().activeLayerId as string;
  return findLayer(h.store.getState().doc, id);
};

describe("Pivot aracı (v2.0)", () => {
  it("tıklanan yere pivotu taşır, katman yerinde kalır; tek undo adımı", () => {
    const h = createHarness();
    drawSquare(h);
    h.editor.setTool("pivot");
    const steps = h.undoSteps();
    h.drag([10, 10], [20, 30]);
    const layer = layerOf(h);
    expect(layer?.transform).toMatchObject({ pivotX: 20, pivotY: 30 });
    expect(layer?.customPivot).toBe(true);
    expect(h.undoSteps()).toBe(steps + 1);
    // Döndürme ve ölçek yokken konum değişmez (görüntü aynı).
    expect(layer?.transform).toMatchObject({ x: 0, y: 0 });
  });
});

describe("Rotate aracı (v2.0)", () => {
  it("seçili noktaları merkezleri etrafında döndürür (Shift: 15° adım)", () => {
    const h = createHarness();
    drawSquare(h);
    h.editor.setTool("rotate");
    // Şeklin içine tıklayıp sürüklemek onu seçer ve döndürür; merkez (50, 50), Shift ile 90°.
    h.drag([80, 50], [50, 82], { shiftKey: true });
    const pts = h.points().map((p) => [Math.round(p.x) || 0, Math.round(p.y) || 0]);
    // 90° dönen kare yine aynı köşelerde (sıra değişir).
    expect(pts.sort()).toEqual(
      [
        [0, 0],
        [0, 100],
        [100, 0],
        [100, 100],
      ].sort(),
    );
    expect(h.points()[0]).toMatchObject({ x: expect.closeTo(100, 5), y: expect.closeTo(0, 5) });
  });

  it("seçim yoksa ve boşluğa sürüklenirse katman pivotu etrafında döner", () => {
    const h = createHarness();
    drawSquare(h);
    h.editor.setTool("rotate");
    const pivot = layerOf(h)?.transform;
    const px = pivot?.pivotX ?? 0;
    const py = pivot?.pivotY ?? 0;
    h.drag([px + 300, py], [px, py + 300]);
    expect(layerOf(h)?.transform.rotation).toBeCloseTo(90);
  });
});
