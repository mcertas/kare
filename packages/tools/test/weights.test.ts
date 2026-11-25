import {
  addBone,
  addLayer,
  createBone,
  createBoneLayer,
  createPoint,
  createShape,
  createVectorLayer,
  findLayer,
  flexiBindLayer,
  type BoneLayer,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

/**
 * Kemik katmanında (0,0)→(100,0) "kol" ve (0,200)→(100,200) "bacak" kemikleri; içinde
 * kolun üstünde iki noktalı bir çizim. Katman dönüşümleri birim: dünya = katman koordinatı.
 */
function rigged() {
  const h = createHarness();
  let doc = h.store.getState().doc;
  h.store.execute(addLayer(doc, { ...createBoneLayer("İskelet"), id: "iskelet" }, null, 1));
  doc = h.store.getState().doc;
  h.store.execute(addBone(doc, "iskelet", createBone({ length: 100, strength: 20 }, "kol")));
  doc = h.store.getState().doc;
  h.store.execute(
    addBone(doc, "iskelet", createBone({ y: 200, length: 100, strength: 20 }, "bacak")),
  );
  doc = h.store.getState().doc;
  const shape = createShape([createPoint(50, 0, "p1"), createPoint(90, 0, "p2")]);
  h.store.execute(
    addLayer(doc, { ...createVectorLayer("Çizim"), id: "cizim", shapes: [shape] }, "iskelet", 0),
  );
  const rig = () => findLayer(h.store.getState().doc, "iskelet") as BoneLayer;
  return { ...h, rig };
}

describe("Bone Strength aracı", () => {
  it("kemiğe tıklayınca seçer; uzaklaşarak sürükleyince alan büyür, tek adımda geri alınır", () => {
    const h = rigged();
    h.editor.setActiveLayer("iskelet");
    h.editor.setTool("bone-strength");
    const steps = h.undoSteps();
    h.drag([50, 0], [50, 30]);
    expect(h.editor.getState().selectedBoneId).toBe("kol");
    expect(h.rig().bones[0]?.strength).toBeCloseTo(50, 6);
    expect(h.undoSteps()).toBe(steps + 1);
    // Yaklaşınca küçülür, sıfırın altına inmez.
    h.drag([50, 30], [50, -0]);
    expect(h.rig().bones[0]?.strength).toBeCloseTo(20, 6);
    h.drag([50, 100], [50, 0]);
    expect(h.rig().bones[0]?.strength).toBe(0);
  });

  it("etki alanları editör katmanında görünür, seçili olan işaretli", () => {
    const h = rigged();
    h.editor.setActiveLayer("iskelet");
    h.editor.setTool("bone-strength");
    h.click(50, 0);
    const regions = h.editor.getOverlay().boneRegions;
    expect(regions.map((r) => [r.radius, r.selected])).toEqual([
      [20, true],
      [20, false],
    ]);
  });
});

describe("Paint Weights aracı", () => {
  it("seçili kemik iskeletin alt katmanına geçince seçili kalır", () => {
    const h = rigged();
    h.editor.setActiveLayer("iskelet");
    h.editor.setSelectedBone("bacak");
    h.editor.setActiveLayer("cizim");
    expect(h.editor.getState().selectedBoneId).toBe("bacak");
  });

  it("boyamak seçili kemiğin ağırlığını artırır, Alt azaltır; ağırlıklar görünür", () => {
    const h = rigged();
    h.store.execute(flexiBindLayer(h.store.getState().doc, "cizim", null));
    h.editor.setActiveLayer("cizim");
    h.editor.setTool("paint-weights");
    // Kemik seçili değilken kemiğe tıklamak onu seçer.
    h.click(0, 200);
    expect(h.editor.getState().selectedBoneId).toBe("bacak");
    const weightOf = (id: string) => h.rig().pointWeights?.[id]?.["bacak"] ?? 0;
    const steps = h.undoSteps();
    h.drag([50, 0], [52, 0]);
    expect(weightOf("p1")).toBeGreaterThan(0.1);
    // Fırça (40 px) p2'ye de yetişir ama kenara yakın olduğu için daha az etkiler.
    expect(weightOf("p2")).toBeLessThan(weightOf("p1"));
    expect(h.undoSteps()).toBe(steps + 1);
    const shown = h.editor.getOverlay().weightPoints;
    expect(shown[0]?.weight).toBeCloseTo(weightOf("p1"), 9);

    const before = weightOf("p1");
    h.drag([50, 0], [51, 0], { altKey: true });
    expect(weightOf("p1")).toBeLessThan(before);
  });

  it("Ctrl+tıklama kemik seçer; [ ve ] fırçayı değiştirir", () => {
    const h = rigged();
    h.editor.setActiveLayer("iskelet");
    h.editor.setSelectedBone("kol");
    h.editor.setActiveLayer("cizim");
    h.editor.setTool("paint-weights");
    h.click(0, 200, { modKey: true });
    expect(h.editor.getState().selectedBoneId).toBe("bacak");
    h.editor.pointerMove({
      point: { x: 10, y: 10 },
      pixelSize: 1,
      shiftKey: false,
      altKey: false,
      modKey: false,
    });
    const radius = () => h.editor.getOverlay().brush?.radius ?? 0;
    expect(radius()).toBe(40);
    expect(h.key("]")).toBe(true);
    expect(radius()).toBeCloseTo(50, 6);
  });
});

describe("Paint Weights resimde (v2.14)", () => {
  it("esnek bağlı resmin ızgarasını boyar ve gösterir", async () => {
    const { createImageLayer, imageGridPointId } = await import("@kare/core");
    const h = rigged();
    const doc = h.store.getState().doc;
    const picture = {
      ...createImageLayer("Resim", "data:image/png;base64,", 100, 10),
      id: "resim",
    };
    h.store.execute(addLayer(doc, picture, "iskelet", 0));
    h.store.execute(flexiBindLayer(h.store.getState().doc, "resim", null));
    h.editor.setActiveLayer("resim");
    h.editor.setSelectedBone("bacak");
    h.editor.setTool("paint-weights");
    const shown = h.editor.getOverlay().weightPoints;
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((p) => p.weight === 0)).toBe(true);
    const steps = h.undoSteps();
    h.drag([0, 0], [10, 0]);
    const painted = h.rig().pointWeights?.[imageGridPointId("resim", 0)];
    expect(painted?.["bacak"]).toBeGreaterThan(0);
    expect(h.undoSteps()).toBe(steps + 1);
    expect(h.editor.getOverlay().weightPoints[0]?.weight).toBeGreaterThan(0);
  });
});
