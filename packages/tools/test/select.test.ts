import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

/** (0,0) (100,0) (100,100) noktalı açık bir şekil çizer ve Seç aracına geçer. */
function withTriangle() {
  const h = createHarness();
  h.editor.setTool("add-point");
  h.click(0, 0);
  h.click(100, 0);
  h.click(100, 100);
  h.editor.setTool("select");
  h.key("Escape");
  const ids = h.points(0).map((p) => p.id) ?? [];
  return { h, ids };
}

describe("Seç aracı", () => {
  it("tıklanan noktayı seçer, boşluğa tıklamak seçimi kaldırır", () => {
    const { h, ids } = withTriangle();
    h.click(101, 1);
    expect([...h.editor.getState().selection]).toEqual([ids[1]]);
    h.click(500, 500);
    expect(h.editor.getState().selection.size).toBe(0);
  });

  it("Shift ile seçime ekler ve çıkarır", () => {
    const { h, ids } = withTriangle();
    h.click(0, 0);
    h.click(100, 100, { shiftKey: true });
    expect(new Set(h.editor.getState().selection)).toEqual(new Set([ids[0], ids[2]]));
    h.click(0, 0, { shiftKey: true });
    expect([...h.editor.getState().selection]).toEqual([ids[2]]);
  });

  it("kutu seçim içindeki noktaları seçer", () => {
    const { h, ids } = withTriangle();
    h.drag([50, -20], [150, 20]);
    expect([...h.editor.getState().selection]).toEqual([ids[1]]);
    expect(h.editor.getOverlay().selectionPolygon).toBeNull();
  });

  it("Shift ile kutu seçim mevcut seçimi korur", () => {
    const { h, ids } = withTriangle();
    h.click(0, 0);
    h.drag([50, 50], [150, 150], { shiftKey: true });
    expect(new Set(h.editor.getState().selection)).toEqual(new Set([ids[0], ids[2]]));
  });

  it("çizgiye tıklamak iki ucunu seçer; sürüklemek ikisini birlikte taşır", () => {
    const { h, ids } = withTriangle();
    h.drag([50, 0], [50, 20]);
    expect(new Set(h.editor.getState().selection)).toEqual(new Set([ids[0], ids[1]]));
    expect(h.points(0).map((p) => [p.x, p.y])).toEqual([
      [0, 20],
      [100, 20],
      [100, 100],
    ]);
  });

  it("çoklu seçimde bir noktaya tıklamak seçimi ona indirir, sürüklemek grubu taşır", () => {
    const { h, ids } = withTriangle();
    h.key("a", { modKey: true });
    h.drag([0, 0], [0, 10]);
    expect(h.editor.getState().selection.size).toBe(3);
    expect(h.points().map((p) => p.y)).toEqual([10, 10, 110]);

    h.click(100, 10);
    expect([...h.editor.getState().selection]).toEqual([ids[1]]);
  });

  it("kısa tıklama geçmişe boş adım eklemez", () => {
    const { h } = withTriangle();
    const before = h.undoSteps();
    h.click(0, 0);
    expect(h.undoSteps()).toBe(before);
  });

  it("üzerine gelinen nokta vurgulanır", () => {
    const { h } = withTriangle();
    h.editor.pointerMove({
      point: { x: 99, y: 99 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    expect(h.editor.getOverlay().points.map((p) => p.state)).toEqual(["normal", "normal", "hover"]);
  });
});

describe("Editör kısayolları", () => {
  it("Delete seçili noktaları siler, tek adımda geri alınır", () => {
    const { h } = withTriangle();
    h.click(100, 0);
    expect(h.key("Delete")).toBe(true);
    expect(h.points(0)).toHaveLength(2);
    h.store.undo();
    expect(h.points(0)).toHaveLength(3);
  });

  it("ok tuşları 1, Shift ile 10 birim kaydırır", () => {
    const { h } = withTriangle();
    h.click(0, 0);
    h.key("ArrowRight");
    h.key("ArrowDown", { shiftKey: true });
    expect(h.points(0)[0]).toMatchObject({ x: 1, y: 10 });
  });

  it("harf kısayolları araç değiştirir", () => {
    const { h } = withTriangle();
    h.key("a");
    expect(h.editor.getState().toolId).toBe("add-point");
    h.key("t");
    expect(h.editor.getState().toolId).toBe("move");
    h.key("v");
    expect(h.editor.getState().toolId).toBe("select");
  });

  it("undo sonrası artık olmayan noktalar seçimden çıkar", () => {
    const h = createHarness();
    h.editor.setTool("add-point");
    h.click(0, 0);
    expect(h.editor.getState().selection.size).toBe(1);
    h.store.undo();
    expect(h.editor.getState().selection.size).toBe(0);
  });
});

describe("arayüz kısayolları yönetince", () => {
  it("shortcuts: false iken harfler ve Delete editörde işlenmez; ok tuşları işlenir", async () => {
    const { createDocument, createDocumentStore } = await import("@kare/core");
    const { createDefaultTools, createEditor } = await import("../src");
    const store = createDocumentStore(createDocument());
    const editor = createEditor(store, createDefaultTools(), { shortcuts: false });
    const key = (k: string, modKey = false) =>
      editor.keyDown({ key: k, shiftKey: false, altKey: false, modKey });
    expect(key("a")).toBe(false);
    expect(editor.getState().toolId).toBe("select");
    expect(key("Delete")).toBe(false);
    expect(key("a", true)).toBe(false);
    expect(key("ArrowLeft")).toBe(true);
    // İşlemler doğrudan çağrılabilir.
    expect(editor.selectAll()).toBe(true);
    expect(editor.deleteSelection()).toBe(false);
  });
});
