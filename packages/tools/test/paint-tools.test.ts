import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

/** 200×100 dolu dikdörtgen (0,0)–(200,100), çizgili. */
function withRect() {
  const h = createHarness();
  h.editor.setTool("rectangle");
  h.drag([0, 0], [200, 100]);
  return h;
}

describe("Blob ve Erase araçları", () => {
  it("Blob sürükleyince geçerli dolgu renginde, çizgisiz bir şekil çizer; tek undo adımı", () => {
    const h = createHarness();
    h.editor.setTool("blob");
    const steps = h.undoSteps();
    h.drag([0, 0], [100, 0]);
    expect(h.shapes()).toHaveLength(1);
    expect(h.shapes()[0]?.style.stroke).toBeNull();
    expect(h.shapes()[0]?.style.fill).toBe(h.editor.getState().style.fill);
    expect(h.undoSteps()).toBe(steps + 1);
    // Aynı renkte değen ikinci iz birleşir.
    h.drag([100, 0], [100, 80]);
    expect(h.shapes()).toHaveLength(1);
  });

  it("Erase dikdörtgeni ortasından ikiye böler; [ ve ] boyutu değiştirir", () => {
    const h = withRect();
    h.editor.setTool("erase");
    expect(h.key("]")).toBe(true);
    h.drag([100, -20], [100, 120]);
    expect(h.shapes()[0]?.contours).toHaveLength(2);
  });
});

describe("Hide Edge ve Delete Edge araçları", () => {
  it("kenara tıklamak çizgiyi gizler ya da siler", () => {
    const h = withRect();
    h.editor.setTool("hide-edge");
    h.click(100, 0);
    expect(h.shapes()[0]?.contours[0]?.hiddenEdges).toHaveLength(1);
    h.click(100, 0);
    expect(h.shapes()[0]?.contours[0]?.hiddenEdges).toBeUndefined();
    h.editor.setTool("delete-edge");
    h.click(200, 50);
    expect(h.shapes()[0]?.contours[0]?.closed).toBe(false);
  });
});
