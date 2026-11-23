import {
  addBone,
  addLayer,
  bindPoints,
  createBone,
  createBoneLayer,
  createPoint,
  createShape,
  createVectorLayer,
  findLayer,
  type BoneLayer,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

/** Lasso ile kapalı bir yol çizer (köşeler sırayla, araya ara noktalar). */
function lasso(h: Harness, corners: [number, number][], mods = {}) {
  const pts = [...corners, corners[0] as [number, number]];
  const path: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i] as [number, number];
    const [bx, by] = pts[i + 1] as [number, number];
    for (let k = 0; k < 5; k++) path.push([ax + ((bx - ax) * k) / 5, ay + ((by - ay) * k) / 5]);
  }
  const ev = (x: number, y: number) => ({
    point: { x, y },
    pixelSize: 1,
    shiftKey: false,
    altKey: false,
    modKey: false,
    ...mods,
  });
  const [first, ...rest] = path;
  h.editor.pointerDown(ev(...(first as [number, number])));
  for (const p of rest) h.editor.pointerMove(ev(...p));
  h.editor.pointerUp(ev(...(rest.at(-1) as [number, number])));
}

/** Kemik katmanında "kol" kemiği; içinde üç noktalı çizim. */
function rigged() {
  const h = createHarness();
  let doc = h.store.getState().doc;
  h.store.execute(addLayer(doc, { ...createBoneLayer("Rig"), id: "rig" }, null, 1));
  doc = h.store.getState().doc;
  h.store.execute(addBone(doc, "rig", createBone({ length: 100 }, "arm")));
  doc = h.store.getState().doc;
  const shape = createShape([
    createPoint(10, 10, "a"),
    createPoint(50, 10, "b"),
    createPoint(200, 10, "c"),
  ]);
  h.store.execute(
    addLayer(doc, { ...createVectorLayer("Art"), id: "art", shapes: [shape] }, "rig", 0),
  );
  h.editor.setActiveLayer("art");
  const rig = () => findLayer(h.store.getState().doc, "rig") as BoneLayer;
  return { ...h, rig };
}

describe("Lasso aracı (v2.2)", () => {
  it("çizilen alanın içindeki noktaları seçer; Shift ekler, Alt çıkarır", () => {
    const h = rigged();
    h.editor.setTool("lasso");
    lasso(h, [
      [0, 0],
      [70, 0],
      [70, 30],
      [0, 30],
    ]);
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "b"]);
    lasso(
      h,
      [
        [180, 0],
        [220, 0],
        [220, 30],
        [180, 30],
      ],
      { shiftKey: true },
    );
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "b", "c"]);
    lasso(
      h,
      [
        [40, 0],
        [60, 0],
        [60, 30],
        [40, 30],
      ],
      { altKey: true },
    );
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "c"]);
  });

  it("Ctrl+tıklama kemiği seçer; seçili noktalar o kemiğe bağlanır", () => {
    const h = rigged();
    h.editor.setTool("lasso");
    lasso(h, [
      [0, 0],
      [70, 0],
      [70, 30],
      [0, 30],
    ]);
    // Kemiğin ortasına Ctrl+tıklama (kemik (0,0)→(100,0)).
    const ctrl = {
      point: { x: 60, y: 0 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: true,
    };
    h.editor.pointerDown(ctrl);
    h.editor.pointerUp(ctrl);
    expect(h.editor.getState().selectedBoneId).toBe("arm");
    // Seçim korunur; seçenek çubuğundaki Bind bu komutu çalıştırır.
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "b"]);
    h.store.execute(
      bindPoints(h.store.getState().doc, "art", h.editor.getState().selection, "arm"),
    );
    expect(h.rig().pointBindings).toEqual({ a: "arm", b: "arm" });
  });
});

describe("Lasso seçim biçimleri (v2.5)", () => {
  it("dikdörtgen: köşeden köşeye sürüklenen kutunun içindekiler", () => {
    const h = rigged();
    h.editor.setTool("lasso");
    h.editor.setLassoShape("rectangle");
    expect(h.editor.getState().lassoShape).toBe("rectangle");
    h.drag([0, 0], [70, 30]);
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "b"]);
    // Sürüklemeden tıklama seçimi temizler.
    h.click(300, 300);
    expect(h.editor.getState().selection.size).toBe(0);
  });

  it("elips: kutuya çizilen elipsin içindekiler (köşedeki nokta dışarıda kalır)", () => {
    const h = rigged();
    h.editor.setTool("lasso");
    h.editor.setLassoShape("ellipse");
    // Kutu (0,-20)–(100,40): elipsin merkezi (50,10). (10,10) içeride, (50,10) içeride.
    h.drag([0, -20], [100, 40]);
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "b"]);
    // Kutu (8,8)–(40,60): (10,10) kutunun içinde ama köşesine yakın, elipsin dışında.
    h.drag([8, 8], [40, 60]);
    expect(h.editor.getState().selection.size).toBe(0);
  });

  it("çokgen: köşelere tıklanır; ilk köşeye tıklamak ya da Enter kapatır; Esc vazgeçer", () => {
    const h = rigged();
    h.editor.setTool("lasso");
    h.editor.setLassoShape("polygon");
    h.click(0, 0);
    h.click(70, 0);
    h.click(70, 30);
    h.click(0, 30);
    // Henüz kapanmadı: seçim yok, önizleme çizgisi var.
    expect(h.editor.getState().selection.size).toBe(0);
    expect(h.editor.getOverlay().previewPolyline?.length).toBeGreaterThan(3);
    h.click(1, 1);
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "b"]);
    // Enter ile kapatma, Shift ile ekleme.
    h.click(180, 0, { shiftKey: true });
    h.click(220, 0);
    h.click(220, 30);
    expect(h.key("Enter")).toBe(true);
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "b", "c"]);
    // Esc vazgeçer; seçim değişmez.
    h.click(0, 0, { altKey: true });
    h.click(70, 0);
    expect(h.key("Escape")).toBe(true);
    expect([...h.editor.getState().selection].sort()).toEqual(["a", "b", "c"]);
    expect(h.editor.getOverlay().previewPolyline ?? null).toBeNull();
  });

  it("biçim değişince yarım kalan seçim bırakılır", () => {
    const h = rigged();
    h.editor.setTool("lasso");
    h.editor.setLassoShape("polygon");
    h.click(0, 0);
    h.click(70, 0);
    h.editor.setLassoShape("freehand");
    expect(h.editor.getOverlay().previewPolyline ?? null).toBeNull();
  });
});
