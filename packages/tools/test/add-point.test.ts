import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

function coords(h: ReturnType<typeof createHarness>, index = 0) {
  return h.points(index).map((p) => [p.x, p.y]);
}

describe("Nokta ekle aracı", () => {
  it("art arda tıklamalar noktaları tek şekilde birbirine bağlar", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.click(100, 0);
    h.click(100, 100);

    expect(h.shapes()).toHaveLength(1);
    expect(coords(h)).toEqual([
      [0, 0],
      [100, 0],
      [100, 100],
    ]);
    expect(h.undoSteps()).toBe(3);
  });

  it("100 noktalı şekil çizilip düzenlenebilir", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    for (let i = 0; i < 100; i++) h.click(i * 20, (i % 2) * 40);
    expect(h.points(0)).toHaveLength(100);

    // Hepsini seç ve taşı: tek undo adımı.
    expect(h.key("a", { modKey: true })).toBe(true);
    expect(h.editor.getState().selection.size).toBe(100);
    const before = h.undoSteps();
    h.editor.setTool("move");
    h.drag([500, 500], [530, 510]);
    expect(h.undoSteps()).toBe(before + 1);
    expect(coords(h)?.[0]).toEqual([30, 10]);
    expect(coords(h)?.[99]).toEqual([99 * 20 + 30, 40 + 10]);

    h.store.undo();
    expect(coords(h)?.[0]).toEqual([0, 0]);
  });

  it("sürüklemek noktayı taşımaz, kollarını çeker; tek undo adımı", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.drag([10, 10], [60, 30]);
    expect(h.points()[0]).toMatchObject({
      x: 10,
      y: 10,
      mode: "smooth",
      handleOut: { x: 50, y: 20 },
      handleIn: { x: -50, y: -20 },
    });
    expect(h.undoSteps()).toBe(1);

    h.store.undo();
    expect(h.shapes()).toHaveLength(0);
  });

  it("tıklama ve birkaç piksellik kayma keskin köşe yapar; geri gelince köşe yine keskin", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.drag([0, 0], [3, 2]);
    expect(h.points()[0]).toMatchObject({ mode: "corner", handleOut: { x: 0, y: 0 } });
    const at = (x: number, y: number) => ({
      point: { x, y },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    h.editor.pointerDown(at(100, 0));
    h.editor.pointerMove(at(150, 0));
    expect(h.editor.getOverlay().handles).toHaveLength(2);
    h.editor.pointerMove(at(101, 0));
    h.editor.pointerUp(at(101, 0));
    expect(h.points()[1]).toMatchObject({ mode: "corner", handleOut: { x: 0, y: 0 } });
  });

  it("Shift 45° adımlar; Alt yalnızca ileri giden kolu çeker", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.drag([0, 0], [50, 4], { shiftKey: true });
    expect(h.points()[0]?.handleOut.y).toBeCloseTo(0);
    h.drag([200, 0], [200, 50], { altKey: true });
    expect(h.points()[1]).toMatchObject({
      mode: "corner",
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 50 },
    });
  });

  it("kapatırken sürüklemek ilk noktayı yumuşatır; giden kol boyunu korur", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.drag([0, 0], [30, 0]);
    h.click(100, 0);
    h.click(100, 100);
    const steps = h.undoSteps();
    h.drag([0, 0], [0, -60]);
    expect(h.shapes()[0]?.contours[0]?.closed).toBe(true);
    const first = h.points()[0];
    expect(first?.handleIn).toMatchObject({ x: expect.closeTo(0), y: expect.closeTo(60) });
    expect(first?.handleOut).toMatchObject({ x: expect.closeTo(0), y: expect.closeTo(-30) });
    expect(h.undoSteps()).toBe(steps + 1);
  });

  it("başa eklerken imleç yönündeki kol çizimin sürdüğü koldur", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.click(100, 0);
    h.click(0, 0);
    h.drag([-100, 0], [-100, 40]);
    expect(h.points()[0]).toMatchObject({
      x: -100,
      handleIn: { x: 0, y: 40 },
      handleOut: { x: -0, y: -40 },
    });
  });

  it("var olan noktayı ve çizginin içine eklenen noktayı sürüklemek taşır", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.click(100, 0);
    h.drag([100, 0], [120, 30]);
    expect(coords(h)?.[1]).toEqual([120, 30]);
    h.key("Escape");
    h.drag([60, 15], [60, 55]);
    expect(h.points()).toHaveLength(3);
    expect(h.points()[1]?.y).toBeCloseTo(55, 0);
  });

  it("kollu uçtan sonra önizleme kıvrıktır; Esc sürüklemeyi iptal eder", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.drag([0, 0], [0, 50]);
    const at = (x: number, y: number) => ({
      point: { x, y },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    h.editor.pointerMove(at(100, 0));
    expect(h.editor.getOverlay().previewLine).toBeNull();
    expect(h.editor.getOverlay().previewPolyline?.length).toBeGreaterThan(5);
    h.editor.pointerDown(at(100, 0));
    h.editor.pointerMove(at(160, 0));
    h.key("Escape");
    h.editor.pointerUp(at(160, 0));
    expect(h.points()).toHaveLength(1);
  });

  it("ilk noktaya tıklamak şekli kapatır ve çizimi bitirir", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.click(100, 0);
    h.click(100, 100);
    h.click(2, 1); // ilk noktanın tolerans içinde

    expect(h.shapes()[0]?.contours[0]?.closed).toBe(true);
    expect(h.points(0)).toHaveLength(3);
    expect(h.editor.getState().selection.size).toBe(0);

    // Sonraki tıklama yeni şekil başlatır.
    h.click(300, 300);
    expect(h.shapes()).toHaveLength(2);
  });

  it("çizgiye tıklamak araya nokta ekler", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.click(100, 0);
    h.key("Escape");
    h.click(50, 3);

    expect(coords(h)).toEqual([
      [0, 0],
      [50, 0],
      [100, 0],
    ]);
  });

  it("Esc çizimi bitirir; sonraki tıklama yeni şekildir", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.click(100, 0);
    h.key("Escape");
    h.click(0, 200);
    expect(h.shapes()).toHaveLength(2);
  });

  it("ilk nokta seçiliyken şeklin başına ekler", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.click(100, 0);
    h.click(0, 0); // ilk noktayı seç (2 noktada kapatmaz)
    h.click(-100, 0);
    expect(coords(h)).toEqual([
      [-100, 0],
      [0, 0],
      [100, 0],
    ]);
  });

  it("imleç ile son nokta arasında önizleme çizgisi gösterir", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.editor.pointerMove({
      point: { x: 40, y: 40 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    expect(h.editor.getOverlay().previewLine).toEqual({
      a: expect.objectContaining({ x: 0, y: 0 }),
      b: { x: 40, y: 40 },
    });
  });
});
