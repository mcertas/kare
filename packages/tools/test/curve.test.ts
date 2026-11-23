import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

/** (0,0) (100,0) (200,0) düz çizgisi; ortadaki nokta seçili, Eğri aracı etkin. */
function withLine() {
  const h = createHarness();
  h.editor.setTool("add-point");
  h.click(0, 0);
  h.click(100, 0);
  h.click(200, 0);
  h.editor.setTool("curve");
  h.click(100, 0);
  return h;
}

describe("Eğri aracı", () => {
  it("Alt ile noktadan sürüklemek simetrik kol çeker; tek undo adımıdır", () => {
    const h = withLine();
    const before = h.undoSteps();
    h.drag([100, 0], [130, 20], { altKey: true });

    const mid = h.points()[1];
    expect(mid?.mode).toBe("symmetric");
    expect(mid?.handleOut).toEqual({ x: 30, y: 20 });
    expect(mid?.handleIn).toEqual({ x: -30, y: -20 });
    expect(h.undoSteps()).toBe(before + 1);
  });

  it("seçili noktanın kolları görünür ve kol ucu sürüklenebilir", () => {
    const h = withLine();
    h.drag([100, 0], [130, 0], { altKey: true });
    expect(h.editor.getOverlay().handles).toHaveLength(2);

    // Simetrik: "in" kolunu çekmek "out" kolunu aynalar.
    h.drag([70, 0], [70, -40]);
    const mid = h.points()[1];
    expect(mid?.handleIn).toEqual({ x: -30, y: -40 });
    expect(mid?.handleOut).toEqual({ x: 30, y: 40 });
  });

  it("Alt ile kol sürüklemek kolları ayırır (köşe)", () => {
    const h = withLine();
    h.drag([100, 0], [130, 0], { altKey: true });
    h.drag([130, 0], [130, 50], { altKey: true });
    const mid = h.points()[1];
    expect(mid?.mode).toBe("corner");
    expect(mid?.handleOut).toEqual({ x: 30, y: 50 });
    expect(mid?.handleIn).toEqual({ x: -30, y: -0 });
  });

  it("otomatik noktanın kolunu düzenlemek onu smooth yapar", () => {
    const h = withLine();
    h.editor.perform({ type: "smooth" });
    expect(h.points()[1]?.mode).toBe("auto");
    // Otomatik kol: (100,0)'dan sağa 100/3.
    expect(h.editor.getOverlay().handles).toHaveLength(2);
    h.drag([100 + 100 / 3, 0], [140, 30]);
    const mid = h.points()[1];
    expect(mid?.mode).toBe("smooth");
    expect(mid?.handleOut).toEqual({ x: 40, y: 30 });
    // Diğer kol aynı doğrultuda, uzunluğu korunmuş.
    expect(mid?.handleIn.x).toBeCloseTo((-100 / 3) * 0.8);
    expect(mid?.handleIn.y).toBeCloseTo((-100 / 3) * 0.6);
  });

  it("kolu olmayan noktada kol tutamacı yoktur; nokta sürüklenince taşınır", () => {
    const h = withLine();
    expect(h.editor.getOverlay().handles).toHaveLength(0);
    h.drag([100, 0], [100, 25]);
    expect(h.points()[1]).toMatchObject({ x: 100, y: 25 });
  });
});

describe("panel eylemleri", () => {
  it("keskinleştir kolları sıfırlar", () => {
    const h = withLine();
    h.drag([100, 0], [130, 20], { altKey: true });
    h.editor.perform({ type: "sharpen" });
    expect(h.points()[1]).toMatchObject({
      mode: "corner",
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
    });
  });

  it("stil eylemi geçerli rengi değiştirir ve seçili şekle uygular", () => {
    const h = withLine();
    h.editor.perform({ type: "style", patch: { stroke: "#ff0000", strokeWidth: 9 } });
    expect(h.editor.getState().style).toMatchObject({ stroke: "#ff0000", strokeWidth: 9 });
    expect(h.shapes()[0]?.style).toMatchObject({ stroke: "#ff0000", strokeWidth: 9 });
  });

  it("seçim yokken stil eylemi yalnızca geçerli rengi değiştirir", () => {
    const h = withLine();
    h.key("Escape");
    const before = h.undoSteps();
    h.editor.perform({ type: "style", patch: { fill: "#00ff00" } });
    expect(h.editor.getState().style.fill).toBe("#00ff00");
    expect(h.undoSteps()).toBe(before);
  });
});

describe("stil işlemi", () => {
  it("aynı işlem kimliğiyle yapılan renk değişiklikleri tek undo adımıdır", () => {
    const h = withLine();
    const before = h.undoSteps();
    for (const fill of ["#111111", "#222222", "#333333"]) {
      h.editor.perform({ type: "style", patch: { stroke: fill }, transaction: "tx_renk" });
    }
    expect(h.undoSteps()).toBe(before + 1);
    expect(h.shapes()[0]?.style.stroke).toBe("#333333");
    h.store.undo();
    expect(h.shapes()[0]?.style.stroke).not.toBe("#333333");
  });
});

describe("seçimi sayıyla taşıma (v2.5)", () => {
  it("translate seçili noktaları katman koordinatında kaydırır; tek undo adımı", () => {
    const h = withLine();
    const before = h.undoSteps();
    h.editor.perform({ type: "translate", dx: 15, dy: -5 });
    expect(h.points()[1]).toMatchObject({ x: 115, y: -5 });
    expect(h.points()[0]).toMatchObject({ x: 0, y: 0 });
    expect(h.undoSteps()).toBe(before + 1);
    // Sıfır kaydırma bir şey yapmaz.
    h.editor.perform({ type: "translate", dx: 0, dy: 0 });
    expect(h.undoSteps()).toBe(before + 1);
  });
});
