import { strokeBrush } from "@kare/core";
import { describe, expect, it } from "vitest";
import { dragBox } from "../src";
import { createHarness } from "./helpers";

describe("dragBox", () => {
  it("köşeden köşeye; ters yöne sürüklemede de pozitif boyut", () => {
    expect(dragBox({ x: 50, y: 40 }, { x: 10, y: 0 }, false, false)).toEqual({
      x: 10,
      y: 0,
      width: 40,
      height: 40,
    });
  });

  it("Shift kare yapar, Alt başlangıcı merkez alır", () => {
    expect(dragBox({ x: 0, y: 0 }, { x: 30, y: 10 }, true, false)).toEqual({
      x: 0,
      y: 0,
      width: 30,
      height: 30,
    });
    expect(dragBox({ x: 100, y: 100 }, { x: 120, y: 110 }, false, true)).toEqual({
      x: 80,
      y: 90,
      width: 40,
      height: 20,
    });
  });
});

describe("Rectangle ve Ellipse araçları", () => {
  it("dikdörtgen: dört köşeli kapalı şekil, geçerli renkler, noktaları seçili", () => {
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.drag([10, 20], [110, 70]);
    const [shape] = h.shapes();
    expect(shape?.contours[0]?.closed).toBe(true);
    expect(h.points().map((p) => [p.x, p.y])).toEqual([
      [10, 20],
      [110, 20],
      [110, 70],
      [10, 70],
    ]);
    expect(shape?.style.fill).toBe(h.editor.getState().style.fill);
    expect(h.editor.getState().selection.size).toBe(4);
    expect(h.undoSteps()).toBe(1);
  });

  it("elips: dört simetrik noktalı daire (Shift)", () => {
    const h = createHarness();
    h.editor.setTool("ellipse");
    h.drag([0, 0], [100, 40], { shiftKey: true });
    const points = h.points();
    expect(points.map((p) => [p.x, p.y])).toEqual([
      [50, 0],
      [100, 50],
      [50, 100],
      [0, 50],
    ]);
    expect(points.every((p) => p.mode === "symmetric")).toBe(true);
    expect(points[0]?.handleOut.x).toBeCloseTo(50 * 0.5522847498, 6);
  });

  it("çok küçük sürükleme ve Esc şekil oluşturmaz", () => {
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.click(10, 10);
    h.editor.pointerDown({
      point: { x: 0, y: 0 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    h.key("Escape");
    h.editor.pointerUp({
      point: { x: 50, y: 50 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    expect(h.shapes()).toHaveLength(0);
  });
});

describe("fırça", () => {
  it("geçerli fırça yeni şekle ve seçili şekle uygulanır, kaldırılabilir", () => {
    const h = createHarness();
    const pencil = strokeBrush("builtin:pencil");
    h.editor.perform({ type: "style", patch: { brush: pencil } });
    h.editor.setTool("rectangle");
    h.drag([0, 0], [50, 50]);
    expect(h.shapes()[0]?.style.brush).toEqual(pencil);
    // Renk değiştirmek fırçayı kaldırmaz; "brush: undefined" kaldırır.
    h.editor.perform({ type: "style", patch: { fill: "#ff0000" } });
    expect(h.editor.getState().style.brush).toEqual(pencil);
    h.editor.perform({ type: "style", patch: { brush: undefined } });
    expect(h.editor.getState().style.brush).toBeUndefined();
    expect(h.shapes()[0]?.style.brush).toBeUndefined();
  });
});

describe("Triangle ve Polygon araçları", () => {
  it("üçgen: üst orta, sağ alt, sol alt; kapalı ve seçili", () => {
    const h = createHarness();
    h.editor.setTool("triangle");
    h.drag([0, 0], [100, 80]);
    expect(h.shapes()[0]?.contours[0]?.closed).toBe(true);
    expect(h.points().map((p) => [p.x, p.y])).toEqual([
      [50, 0],
      [100, 80],
      [0, 80],
    ]);
    expect(h.editor.getState().selection.size).toBe(3);
  });

  it("çokgen: köşe sayısı ayarlanır (3–32), kutuyu doldurur, köşesi üstte", () => {
    const h = createHarness();
    expect(h.editor.getState().polygonSides).toBe(5);
    h.editor.setPolygonSides(6);
    h.editor.setTool("polygon");
    h.drag([0, 0], [100, 100]);
    const points = h.points();
    expect(points).toHaveLength(6);
    expect(points[0]?.x).toBeCloseTo(50);
    expect(points[0]?.y).toBeCloseTo(0);
    expect(Math.min(...points.map((p) => p.x))).toBeCloseTo(0);
    expect(Math.max(...points.map((p) => p.x))).toBeCloseTo(100);
    expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(100);

    h.editor.setPolygonSides(1);
    expect(h.editor.getState().polygonSides).toBe(3);
    h.editor.setPolygonSides(99);
    expect(h.editor.getState().polygonSides).toBe(32);
  });
});
