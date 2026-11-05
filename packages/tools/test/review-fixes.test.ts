import {
  addBone,
  addLayer,
  bindLayer,
  bindPoints,
  createBone,
  createBoneLayer,
  createGroupLayer,
  createPoint,
  createShape,
  createVectorLayer,
  findLayer,
  IDENTITY_TRANSFORM,
  updateLayer,
  type LayerTransform,
} from "@kare/core";
import { transformPoint, type Vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

// v1.9.1 gözden geçirmesinde bulunan araç hatalarının testleri.

const activeId = (h: Harness) => h.editor.getState().activeLayerId ?? "";

function setTransform(h: Harness, patch: Partial<LayerTransform>, id = activeId(h)) {
  const doc = h.store.getState().doc;
  const layer = findLayer(doc, id);
  if (!layer) throw new Error("no layer");
  h.store.execute(updateLayer(doc, id, { transform: { ...layer.transform, ...patch } }));
}

/** Etkin katmandaki bir noktanın dünya konumu. */
function worldPoint(h: Harness, layerId: string, pointId: string): Vec2 {
  const layer = h.editor.getScene().layers.find((l) => l.id === layerId);
  if (layer?.kind !== "vector") throw new Error("no vector layer");
  for (const s of layer.shapes)
    for (const c of s.contours)
      for (const p of c.points) if (p.id === pointId) return transformPoint(layer.matrix, p);
  throw new Error("no point");
}

/** Kemik katmanı (b1, 5. karede 90° döndürülmüş) içinde üç noktalı çizim "d". */
function rigWithDrawing() {
  const h = createHarness();
  let doc = h.store.getState().doc;
  h.store.execute(addLayer(doc, { ...createBoneLayer("Rig"), id: "rig" }, null, 1));
  doc = h.store.getState().doc;
  h.store.execute(addBone(doc, "rig", createBone({ x: 100, y: 100, length: 100 }, "b1")));
  doc = h.store.getState().doc;
  const shape = createShape(
    [createPoint(150, 100, "p1"), createPoint(190, 100, "p2"), createPoint(190, 140, "p3")],
    undefined,
    true,
  );
  h.store.execute(addLayer(doc, { ...createVectorLayer("D"), id: "d", shapes: [shape] }, "rig", 0));
  return h;
}

function rotateBone(h: Harness) {
  h.editor.setActiveLayer("rig");
  h.editor.setFrame(5);
  h.editor.setTool("manipulate-bones");
  h.drag([150, 100], [100, 150]);
  h.editor.setActiveLayer("d");
}

describe("ok tuşlarıyla kaydırma ekranda", () => {
  it("90° dönük katmanda → sağa, grup içinde de", () => {
    for (const setup of ["layer", "group"] as const) {
      const h = createHarness();
      if (setup === "layer") setTransform(h, { rotation: 90 });
      else {
        const inner = createVectorLayer("Inner");
        const group = {
          ...createGroupLayer("G", [inner]),
          transform: { ...IDENTITY_TRANSFORM, rotation: 180 },
        };
        h.store.execute(addLayer(h.store.getState().doc, group, null, 1));
        h.editor.setActiveLayer(inner.id);
      }
      h.editor.setTool("add-point");
      h.click(100, 100);
      h.editor.setTool("select");
      const id = h.points()[0]?.id ?? "";
      const before = worldPoint(h, activeId(h), id);
      h.key("ArrowRight", { shiftKey: true });
      const after = worldPoint(h, activeId(h), id);
      expect(after.x - before.x).toBeCloseTo(10);
      expect(after.y - before.y).toBeCloseTo(0);
    }
  });
});

describe("metin çerçevesi", () => {
  it("sürüklenen metinle birlikte kayar (iki kez dönüştürülmez)", () => {
    const h = createHarness();
    h.editor.setTool("text");
    h.click(100, 100);
    h.editor.setTool("select");
    const before = h.editor.getOverlay().selectionPolygon?.[0];
    if (!before) throw new Error("no frame");
    h.drag([before.x + 5, before.y + 5], [before.x + 55, before.y + 5]);
    const after = h.editor.getOverlay().selectionPolygon?.[0];
    expect(after?.x).toBeCloseTo(before.x + 50);
    expect(after?.y).toBeCloseTo(before.y);
  });
});

describe("kemiğe bağlı katman", () => {
  it("Transform Layer sürüklemesi imleci izler (kemik dönükken)", () => {
    const h = rigWithDrawing();
    h.store.execute(bindLayer(h.store.getState().doc, "d", "b1"));
    rotateBone(h);
    const before = worldPoint(h, "d", "p1");
    h.editor.setTool("transform-layer");
    h.drag([before.x - 5, before.y + 20], [before.x + 25, before.y + 20]);
    const after = worldPoint(h, "d", "p1");
    expect(after.x - before.x).toBeCloseTo(30);
    expect(after.y - before.y).toBeCloseTo(0);
  });

  it("Curve: Alt ile çekilen kol kemik dönükken de sürüklenen yönde", () => {
    const h = rigWithDrawing();
    h.store.execute(bindPoints(h.store.getState().doc, "d", ["p1", "p2", "p3"], "b1"));
    rotateBone(h);
    h.editor.setTool("curve");
    const q = worldPoint(h, "d", "p2");
    h.drag([q.x, q.y], [q.x + 20, q.y], { altKey: true });
    const layer = h.editor.getScene().layers.find((l) => l.id === "d");
    if (layer?.kind !== "vector") throw new Error("no layer");
    const p = layer.shapes[0]?.contours[0]?.points.find((pt) => pt.id === "p2");
    expect(p?.handleOut.x).toBeCloseTo(20);
    expect(p?.handleOut.y).toBeCloseTo(0);
  });
});

describe("Esc sürüklemeyi iptal eder", () => {
  it("Select: noktalar yerine döner, geçmiş ve seçim değişmez", () => {
    const h = createHarness();
    h.editor.setTool("rectangle");
    h.drag([100, 100], [200, 200]);
    h.editor.setTool("select");
    h.click(100, 100);
    const doc = h.store.getState().doc;
    const steps = h.undoSteps();
    const selection = h.editor.getState().selection;
    h.editor.pointerDown({
      point: { x: 100, y: 100 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    h.editor.pointerMove({
      point: { x: 120, y: 100 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    expect(h.store.getState().doc).not.toBe(doc);
    expect(h.key("Escape")).toBe(true);
    h.editor.pointerMove({
      point: { x: 130, y: 100 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    h.editor.pointerUp({
      point: { x: 130, y: 100 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    expect(h.store.getState().doc).toEqual(doc);
    expect(h.undoSteps()).toBe(steps);
    expect(h.editor.getState().selection).toEqual(selection);
  });
});

describe("metin ve not katmanına çizilmez", () => {
  it("Rectangle metin katmanında şekil eklemez", () => {
    const h = createHarness();
    h.editor.setTool("text");
    h.click(100, 100);
    const text = activeId(h);
    h.editor.setTool("rectangle");
    h.drag([300, 300], [400, 400]);
    const layer = findLayer(h.store.getState().doc, text);
    expect(layer?.type === "vector" && layer.shapes).toEqual([]);
  });
});
