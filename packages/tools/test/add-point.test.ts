import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

function coords(h: ReturnType<typeof createHarness>, index = 0) {
  return h.shapes()[index]?.points.map((p) => [p.x, p.y]);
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
    expect(h.shapes()[0]?.points).toHaveLength(100);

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

  it("noktayı ekleyip sürüklemek tek undo adımıdır", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.drag([10, 10], [60, 30]);
    expect(coords(h)).toEqual([[60, 30]]);
    expect(h.undoSteps()).toBe(1);

    h.store.undo();
    expect(h.shapes()).toHaveLength(0);
  });

  it("ilk noktaya tıklamak şekli kapatır ve çizimi bitirir", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    h.click(100, 0);
    h.click(100, 100);
    h.click(2, 1); // ilk noktanın tolerans içinde

    expect(h.shapes()[0]?.closed).toBe(true);
    expect(h.shapes()[0]?.points).toHaveLength(3);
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
