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

describe("Blob ve Erase çizerken gerçek kalınlıkta görünür", () => {
  const at = (x: number, y: number, pixelSize = 1) => ({
    point: { x, y },
    pixelSize,
    shiftKey: false,
    altKey: false,
    modKey: false,
  });

  it("iz dolgu renginde ve fırça boyunda; bırakınca önizleme kalkar", () => {
    const h = createHarness();
    h.editor.setTool("blob");
    h.editor.setToolSize("blob", 40);
    h.editor.perform({ type: "style", patch: { fill: "#ff0000" } });
    // %50 yakınlıkta 40 ekran pikseli 80 birimdir.
    h.editor.pointerDown(at(0, 0, 2));
    h.editor.pointerMove(at(100, 0, 2));
    expect(h.editor.getOverlay().paintStroke).toMatchObject({
      width: 80,
      color: "#ff0000",
      erase: false,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
    });
    h.editor.pointerUp(at(100, 0, 2));
    expect(h.editor.getOverlay().paintStroke).toBeNull();
    // Oluşan şekil önizlemeyle aynı kalınlıkta.
    const ys = h.points().map((q) => q.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(80, -1);
  });

  it("silgi izi silgi olarak gösterilir", () => {
    const h = createHarness();
    h.editor.setTool("erase");
    h.editor.pointerDown(at(0, 0));
    expect(h.editor.getOverlay().paintStroke).toMatchObject({ erase: true, width: 30 });
  });
});
