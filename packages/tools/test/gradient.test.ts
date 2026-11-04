import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

describe("Gradient aracı", () => {
  it("şeklin üstünde sürüklemek gradyan çizer; uç tutamacı sürüklenince yalnızca o uç kayar", () => {
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.drag([0, 0], [200, 100]);
    h.editor.setTool("gradient");
    const steps = h.undoSteps();
    h.drag([20, 50], [180, 50]);
    const g = h.shapes()[0]?.style.fillGradient;
    expect(g).toMatchObject({ type: "linear", from: { x: 20, y: 50 }, to: { x: 180, y: 50 } });
    expect(g?.stops[0]?.color).toBe(h.shapes()[0]?.style.fill);
    expect(h.undoSteps()).toBe(steps + 1);
    expect(h.editor.getOverlay().handles).toHaveLength(1);
    h.drag([180, 50], [150, 90]);
    expect(h.shapes()[0]?.style.fillGradient).toMatchObject({
      from: { x: 20, y: 50 },
      to: { x: 150, y: 90 },
    });
  });

  it("Shift yönü 15° adımlara oturtur", () => {
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.drag([0, 0], [200, 200]);
    h.editor.setTool("gradient");
    h.drag([10, 10], [110, 14], { shiftKey: true });
    const to = h.shapes()[0]?.style.fillGradient?.to;
    expect(to?.y).toBeCloseTo(10, 6);
  });
});
