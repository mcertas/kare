import {
  addLayer,
  bindPoints,
  createBoneLayer,
  createPoint,
  createShape,
  createVectorLayer,
  findLayer,
  setBoneValues,
  type Bone,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness, type Harness } from "./helpers";

/** Kemik katmanı ekleyip etkin yapar (katman dönüşümü birim: dünya = katman koordinatı). */
function withBoneLayer(): Harness & { layerId: string; bones(): readonly Bone[] } {
  const h = createHarness();
  const doc = h.store.getState().doc;
  const layer = createBoneLayer("İskelet");
  h.store.execute(addLayer(doc, layer, null, doc.layers.length));
  h.editor.setActiveLayer(layer.id);
  return {
    ...h,
    layerId: layer.id,
    bones() {
      const current = findLayer(h.store.getState().doc, layer.id);
      return current?.type === "bone" ? current.bones : [];
    },
  };
}

function close(actual: number | undefined, expected: number) {
  expect(actual).toBeCloseTo(expected, 6);
}

describe("Add Bone aracı", () => {
  it("sürükleyerek kemik çizer; sonraki kemik seçili kemiğin çocuğu olur", () => {
    const h = withBoneLayer();
    h.editor.setTool("add-bone");
    h.drag([100, 100], [200, 100]);
    h.drag([200, 100], [200, 150]);
    const [root, child] = h.bones();
    expect(root).toMatchObject({ parentId: null, x: 100, y: 100 });
    close(root?.length, 100);
    close(root?.angle, 0);
    // Çocuk ebeveyninin koordinatında: ucunda, 90° dönük.
    expect(child?.parentId).toBe(root?.id);
    close(child?.x, 100);
    close(child?.y, 0);
    close(child?.angle, 90);
    close(child?.length, 50);
    expect(h.editor.getState().selectedBoneId).toBe(child?.id);
    expect(h.undoSteps()).toBe(3);
  });

  it("Esc seçimi kaldırır; sonraki kemik yeni bir kök olur", () => {
    const h = withBoneLayer();
    h.editor.setTool("add-bone");
    h.drag([0, 0], [50, 0]);
    h.key("Escape");
    h.drag([0, 100], [50, 100]);
    expect(h.bones().map((b) => b.parentId)).toEqual([null, null]);
  });

  it("vektör katmanında kemik eklemez", () => {
    const h = createHarness();
    h.editor.setTool("add-bone");
    h.drag([0, 0], [50, 0]);
    expect(h.undoSteps()).toBe(0);
  });
});

describe("Manipulate Bones aracı", () => {
  function arm() {
    const h = withBoneLayer();
    h.editor.setTool("add-bone");
    h.drag([100, 100], [200, 100]);
    h.drag([200, 100], [300, 100]);
    h.editor.setTool("manipulate-bones");
    return h;
  }

  it("ebeveyni döndürünce çocuk da döner; sürükleme tek undo adımı", () => {
    const h = arm();
    const steps = h.undoSteps();
    h.drag([150, 100], [100, 200]);
    const [root, child] = h.bones();
    close(root?.angle, 90);
    // Çocuğun kendi açısı değişmez; dünyada ebeveyniyle birlikte döner.
    close(child?.angle, 0);
    const resolved = h.editor.getScene().layers.find((l) => l.kind === "bone");
    const tip = resolved?.kind === "bone" ? resolved.bones[1]?.matrix : undefined;
    close(tip?.[4], 100);
    close(tip?.[5], 200);
    expect(h.undoSteps()).toBe(steps + 1);
    expect(h.editor.getState().selectedBoneId).toBe(root?.id);
  });

  it("Alt+sürükleme boyu, başlangıç noktası sürükleme konumu değiştirir", () => {
    const h = arm();
    h.drag([190, 100], [250, 100], { altKey: true });
    close(h.bones()[0]?.length, 150);
    h.drag([100, 100], [120, 80]);
    expect(h.bones()[0]).toMatchObject({ x: 120, y: 80 });
  });

  it("0 dışındaki karede anahtar oluşturur, kayıtlı değer değişmez", () => {
    const h = arm();
    h.editor.setFrame(10);
    h.drag([150, 100], [100, 200]);
    const root = h.bones()[0];
    close(root?.angle, 0);
    const keys = h.store.getState().doc.animation.bones[root?.id ?? ""]?.angle?.keys;
    expect(keys?.map((k) => k.frame)).toEqual([0, 10]);
    close(keys?.[1]?.value, 90);
  });

  it("boşa tıklamak seçimi kaldırır; Delete seçili kemiği siler", () => {
    const h = arm();
    h.click(150, 100);
    expect(h.editor.getState().selectedBoneId).not.toBeNull();
    expect(h.key("Delete")).toBe(true);
    expect(h.bones()).toHaveLength(1);
    // Silinen kökün çocuğu yerinde kalır.
    expect(h.bones()[0]).toMatchObject({ parentId: null, x: 200, y: 100 });
    h.click(600, 600);
    expect(h.editor.getState().selectedBoneId).toBeNull();
  });
});

describe("bağlı noktalar", () => {
  it("dönmüş kemiğe bağlı nokta sürüklenince ekranda bırakıldığı yerde kalır", () => {
    const h = withBoneLayer();
    h.editor.setTool("add-bone");
    h.drag([0, 0], [100, 0]);
    const boneId = h.bones()[0]?.id ?? "";
    // İskeletin içine bir vektör katmanı ve bir nokta.
    const doc = h.store.getState().doc;
    const child = {
      ...createVectorLayer("Çizim"),
      shapes: [createShape([createPoint(50, 0, "p")])],
    };
    h.store.execute(addLayer(doc, child, h.layerId, 0));
    h.store.execute(bindPoints(h.store.getState().doc, child.id, ["p"], boneId));
    // 10. karede kemik 90° döner: nokta (0, 50)'de görünür.
    h.editor.setFrame(10);
    h.store.execute(setBoneValues(h.store.getState().doc, h.layerId, boneId, { angle: 90 }, 10));
    h.editor.setActiveLayer(child.id);
    h.editor.setTool("select");
    h.drag([0, 50], [0, 80]);
    const shown = h.editor.getScene().layers.find((l) => l.id === child.id);
    const p = shown?.kind === "vector" ? shown.shapes[0]?.contours[0]?.points[0] : undefined;
    close(p?.x, 0);
    close(p?.y, 80);
  });
});
