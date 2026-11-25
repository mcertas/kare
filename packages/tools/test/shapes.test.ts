import {
  createPoint,
  createShape,
  createVectorLayer,
  evaluate,
  findLayer,
  setFollowPath,
  strokeBrush,
  updateLayer,
} from "@kare/core";
import { transformPoint } from "@kare/geometry";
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

describe("ilk çizimde pivot", () => {
  it("dikdörtgen sayfanın kenarına çizilince pivot onun ortasına gelir; yol izleme ortayı yola koyar", () => {
    const h = createHarness();
    // Yeni katmanlar gibi pivot sayfa ortasında başlasın.
    const id = h.editor.getState().activeLayerId ?? "";
    h.store.execute(
      updateLayer(h.store.getState().doc, id, {
        transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 960, pivotY: 540 },
      }),
    );
    h.editor.setTool("rectangle");
    h.drag([1500, 800], [1700, 1000]);
    const layer = findLayer(h.store.getState().doc, id);
    expect(layer?.transform).toMatchObject({ pivotX: 1600, pivotY: 900, x: 0, y: 0 });
    // Çizim yerinde kaldı.
    expect(h.points()[0]).toMatchObject({ x: 1500, y: 800 });

    // Yol: başka bir katmanda (0,0) → (100,0) çizgisi.
    let doc = h.store.getState().doc;
    const path = {
      ...createVectorLayer("Path"),
      id: "path",
      shapes: [{ ...createShape([createPoint(0, 0), createPoint(100, 0)]), id: "road" }],
    };
    doc = { ...doc, layers: [...doc.layers, path] };
    doc = setFollowPath(doc, id, {
      layerId: "path",
      shapeId: "road",
      progress: 0,
      orient: false,
    }).apply(doc);
    const m = evaluate(doc, 0).layers.find((l) => l.id === id)?.matrix;
    expect(m && transformPoint(m, { x: 1600, y: 900 })).toMatchObject({ x: 0, y: 0 });
  });
});

describe("pivot çizimi izler", () => {
  it("ikinci şekil ve Add Point noktaları pivotu çizimin ortasına taşır; elle pivot korunur", () => {
    const h = createHarness();
    const id = h.editor.getState().activeLayerId ?? "";
    const pivot = () => {
      const t = findLayer(h.store.getState().doc, id)?.transform;
      return [t?.pivotX, t?.pivotY];
    };
    h.editor.setTool("rectangle");
    h.drag([0, 0], [100, 100]);
    expect(pivot()).toEqual([50, 50]);
    h.drag([300, 0], [400, 100]);
    expect(pivot()).toEqual([200, 50]);
    h.key("Escape");
    h.editor.setTool("add-point");
    h.click(0, 300);
    h.click(400, 300);
    expect(pivot()).toEqual([200, 150]);
    // Elle ayarlanan pivot sonraki çizimlerde değişmez.
    h.store.execute(updateLayer(h.store.getState().doc, id, { customPivot: true }));
    h.key("Escape");
    h.editor.setTool("rectangle");
    h.drag([0, 500], [100, 600]);
    expect(pivot()).toEqual([200, 150]);
  });
});

describe("Text aracı", () => {
  it("tıklanan yerde yeni metin katmanı açar ve onu etkin yapar; tek undo adımı", () => {
    const h = createHarness();
    const before = h.store.getState().doc.layers.length;
    h.editor.setTool("text");
    h.click(300, 400);
    const doc = h.store.getState().doc;
    expect(doc.layers).toHaveLength(before + 1);
    const layer = findLayer(doc, h.editor.getState().activeLayerId ?? "");
    expect(layer?.type === "vector" && layer.text).toMatchObject({
      content: "Text",
      x: 300,
      y: 400,
    });
    h.store.undo();
    expect(h.store.getState().doc.layers).toHaveLength(before);
  });

  it("tuvalde yazma (v2.16): yeni metin düzenlemeye açılır, metne tıklamak onu düzenler", () => {
    const h = createHarness();
    h.editor.setTool("text");
    h.click(300, 400);
    const text = h.editor.getState().activeLayerId;
    expect(h.editor.getState().editingTextId).toBe(text);
    const count = h.store.getState().doc.layers.length;
    // Yazarken boş yere tıklamak yalnızca bitirir: yeni metin açılmaz.
    h.click(900, 900);
    expect(h.editor.getState().editingTextId).toBeNull();
    expect(h.store.getState().doc.layers).toHaveLength(count);
    // Var olan metne tıklamak onu yeniden düzenlemeye açar.
    h.click(305, 405);
    expect(h.editor.getState().editingTextId).toBe(text);
    expect(h.store.getState().doc.layers).toHaveLength(count);
    // Araç değişince düzenleme biter.
    h.editor.setTool("select");
    expect(h.editor.getState().editingTextId).toBeNull();
  });

  it("yeni anahtarlar varsayılan olarak yumuşak (ease) ara değerlemeyle yazılır (v2.16)", () => {
    expect(createHarness().editor.getState().interpolation).toBe("ease");
  });
});

describe("metni seçme ve taşıma", () => {
  function withText() {
    const h = createHarness();
    const first = h.editor.getState().activeLayerId ?? "";
    h.editor.setTool("text");
    h.click(300, 400);
    const text = h.editor.getState().activeLayerId ?? "";
    h.editor.setActiveLayer(first);
    return { h, first, text };
  }
  const transform = (h: ReturnType<typeof createHarness>, id: string) =>
    findLayer(h.store.getState().doc, id)?.transform;

  it("Select: metne tıklamak metin katmanını seçer, sürüklemek taşır; tek undo adımı", () => {
    const { h, text } = withText();
    h.editor.setTool("select");
    const before = h.undoSteps();
    h.drag([320, 420], [370, 450]);
    expect(h.editor.getState().activeLayerId).toBe(text);
    expect(transform(h, text)).toMatchObject({ x: 50, y: 30 });
    expect(h.undoSteps()).toBe(before + 1);
    expect(h.editor.getOverlay().selectionPolygon).toHaveLength(4);
    // Metnin dışına tıklamak metni seçmez.
    h.click(5, 5);
    expect(transform(h, text)).toMatchObject({ x: 50, y: 30 });
  });

  it("Move: metin katmanında her yerden sürükleme metni taşır", () => {
    const { h, text } = withText();
    h.editor.setActiveLayer(text);
    h.editor.setTool("move");
    h.drag([900, 900], [910, 920]);
    expect(transform(h, text)).toMatchObject({ x: 10, y: 20 });
  });
});
