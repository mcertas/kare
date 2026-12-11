import {
  addLayer,
  bindPoints,
  createBoneLayer,
  createPoint,
  createShape,
  createVectorLayer,
  boneEnds,
  findLayer,
  setBoneConstraints,
  setBoneValues,
  updateBone,
  type Bone,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createDefaultTools } from "../src";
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

  it("başlangıç noktasını sürüklemek konumu değiştirir; Alt+sürükleme artık boyu değiştirmez", () => {
    const h = arm();
    h.drag([190, 100], [250, 100], { altKey: true });
    close(h.bones()[0]?.length, 100);
    h.drag([100, 100], [120, 80]);
    expect(h.bones()[0]).toMatchObject({ x: 120, y: 80 });
  });

  /** Kök kemikte Squash & stretch açık. */
  function squashArm() {
    const h = arm();
    const root = h.bones()[0];
    if (root) {
      h.store.execute(
        updateBone(h.store.getState().doc, h.layerId, root.id, { squash: { volume: 1 } }),
      );
    }
    return h;
  }

  it("uç tutamağı yok (ADR 0079): seçili kemiğin ucu çocuğun başlangıcını taşır", () => {
    const h = squashArm();
    h.click(150, 100);
    const child = h.bones()[1];
    h.drag([200, 100], [220, 130]);
    expect(h.editor.getState().selectedBoneId).toBe(child?.id);
    close(h.bones()[0]?.length, 100);
    close(h.bones()[0]?.angle, 0);
  });

  it("Scale Bone (ADR 0079): boy tutulan noktanın uzaklığıyla orantılı; çocuk ucu izler", () => {
    const h = arm();
    h.editor.setTool("scale-bone");
    const steps = h.undoSteps();
    // Kökü ortasından tut (başlangıca 50): 75'e çekince boy 100 → 150.
    h.drag([150, 100], [175, 100]);
    close(h.bones()[0]?.length, 150);
    close(h.bones()[0]?.angle, 0);
    expect(h.undoSteps()).toBe(steps + 1);
    // Uçtaki çocuk ucu izler (Moho'daki gibi).
    const resolved = h.editor.getScene().layers.find((l) => l.kind === "bone");
    const child = resolved?.kind === "bone" ? resolved.bones[1] : undefined;
    close(child?.matrix[4], 250);
    // Kısaltma; en az 1.
    h.drag([150, 100], [-50, 100]);
    close(h.bones()[0]?.length, 1);
  });

  it("Scale Bone 0 dışındaki karede anahtar yazar; Squash & stretch çizimi uzatmayı belirler", () => {
    const h = squashArm();
    h.editor.setTool("scale-bone");
    h.editor.setFrame(10);
    h.drag([150, 100], [200, 100]);
    const root = h.bones()[0];
    close(root?.length, 100);
    const keys = h.store.getState().doc.animation.bones[root?.id ?? ""]?.length?.keys;
    expect(keys?.map((k) => k.frame)).toEqual([0, 10]);
    close(keys?.[1]?.value, 200);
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

  it("Ctrl+sürükleme: çocuğun ucu imlece uzanır, ebeveyn de döner; tek undo adımı", () => {
    const h = arm();
    const steps = h.undoSteps();
    // Kol (100,100)→(200,100)→(300,100). Çocuğun ucunu (250, 180)'e çek: rahatça ulaşılır.
    h.drag([250, 100], [250, 180], { modKey: true });
    const resolved = h.editor.getScene().layers.find((l) => l.kind === "bone");
    const child = resolved?.kind === "bone" ? resolved.bones[1] : undefined;
    const tip = child ? boneEnds(child.matrix, child.values.length).tip : undefined;
    close(tip?.x, 250);
    close(tip?.y, 180);
    expect(h.bones()[0]?.angle).not.toBeCloseTo(0, 3);
    expect(h.undoSteps()).toBe(steps + 1);
  });

  it("açı takibi olan kemiği döndürünce takibin katkısı anahtara yazılmaz", () => {
    const h = arm();
    const [root, child] = h.bones();
    if (!root || !child) throw new Error("kemik yok");
    h.store.execute(
      setBoneConstraints(h.store.getState().doc, h.layerId, child.id, {
        follow: { boneId: root.id, ratio: 1 },
      }),
    );
    h.editor.setFrame(10);
    h.store.execute(setBoneValues(h.store.getState().doc, h.layerId, root.id, { angle: 30 }, 10));
    // Kök 30° dönük, çocuk takip ederek 30° daha: dünyada 60°. Ucu (186.6, 150)'den aşağı
    // (dünyada 90°) çevrilince gösterilen yerel açı 60°, kendi açısı 60 − 30 = 30°.
    const origin = { x: 100 + 100 * Math.cos(Math.PI / 6), y: 100 + 100 * Math.sin(Math.PI / 6) };
    const body = {
      x: origin.x + 50 * Math.cos(Math.PI / 3),
      y: origin.y + 50 * Math.sin(Math.PI / 3),
    };
    h.drag([body.x, body.y], [origin.x, origin.y + 100]);
    const keys = h.store.getState().doc.animation.bones[child.id]?.angle?.keys;
    close(keys?.find((k) => k.frame === 10)?.value, 30);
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

describe("pin kemik", () => {
  it("Alt+tıklama boyu olmayan pin kemik ekler; sürükleme pini taşır", () => {
    const h = withBoneLayer();
    h.editor.setTool("add-bone");
    h.click(40, 30, { altKey: true });
    const pin = h.bones()[0];
    expect(pin).toMatchObject({ pin: true, length: 0, x: 40, y: 30 });
    expect(pin?.strength).toBeGreaterThan(0);
    expect(h.editor.getOverlay().bones[0]?.pin).toBe(true);

    h.editor.setTool("manipulate-bones");
    h.drag([40, 30], [60, 50]);
    expect(h.bones()[0]).toMatchObject({ x: 60, y: 50 });
  });
});

describe("pin kemik bağımsız (Moho gibi)", () => {
  it("seçili kemik varken Alt+tıklama pini kök kemik olarak ekler; seçim değişmez", () => {
    const h = withBoneLayer();
    h.editor.setTool("add-bone");
    h.drag([100, 100], [200, 100]);
    const bone = h.bones()[0];
    expect(h.editor.getState().selectedBoneId).toBe(bone?.id);
    h.click(200, 60, { altKey: true });
    const pin = h.bones()[1];
    expect(pin).toMatchObject({ pin: true, parentId: null, x: 200, y: 60, angle: 0 });
    expect(h.editor.getState().selectedBoneId).toBe(bone?.id);
  });

  it("bağımsız pin kemiğin IK hedefi olur; esneme açıksa kemik ona uzanıp uzar", () => {
    const h = withBoneLayer();
    h.editor.setTool("add-bone");
    h.drag([100, 100], [200, 100]);
    h.click(200, 100, { altKey: true });
    const [bone, pin] = h.bones();
    if (!bone || !pin) throw new Error("kemik yok");
    h.store.execute(
      setBoneConstraints(h.store.getState().doc, h.layerId, bone.id, {
        target: { boneId: pin.id, chain: 1, stretch: true },
      }),
    );
    h.editor.setFrame(5);
    h.editor.setTool("translate-bone");
    h.drag([200, 100], [260, 100]);
    const resolved = h.editor.getScene().layers.find((l) => l.kind === "bone");
    const solved =
      resolved?.kind === "bone" ? resolved.bones.find((b) => b.id === bone.id) : undefined;
    close(solved?.values.length, 160);
    // Basılma açıkken pini kemiğe yaklaştırmak kemiği kısaltır (top basılır).
    h.store.execute(
      setBoneConstraints(h.store.getState().doc, h.layerId, bone.id, {
        target: { boneId: pin.id, chain: 1, stretch: true, squash: true },
      }),
    );
    h.drag([260, 100], [160, 100]);
    const squashedLayer = h.editor.getScene().layers.find((l) => l.kind === "bone");
    const squashed =
      squashedLayer?.kind === "bone"
        ? squashedLayer.bones.find((b) => b.id === bone.id)
        : undefined;
    close(squashed?.values.length, 60);
  });
});

describe("Translate Bone aracı (ADR 0081)", () => {
  function arm() {
    const h = withBoneLayer();
    h.editor.setTool("add-bone");
    h.drag([100, 100], [200, 100]);
    h.drag([200, 100], [300, 100]);
    h.editor.setTool("translate-bone");
    return h;
  }

  it("gövdeden tutup taşır: açı ve boy aynı, çocuk birlikte gider, tek undo adımı", () => {
    const h = arm();
    const steps = h.undoSteps();
    h.drag([150, 100], [170, 140]);
    const [root, child] = h.bones();
    expect(root).toMatchObject({ x: 120, y: 140 });
    close(root?.angle, 0);
    close(root?.length, 100);
    const resolved = h.editor.getScene().layers.find((l) => l.kind === "bone");
    const childWorld = resolved?.kind === "bone" ? resolved.bones[1]?.matrix : undefined;
    close(childWorld?.[4], 220);
    close(childWorld?.[5], 140);
    close(child?.x, 100);
    expect(h.undoSteps()).toBe(steps + 1);
    expect(h.editor.getState().selectedBoneId).toBe(root?.id);
  });

  it("çocuk kemik ebeveyninden ayrılarak taşınır (ebeveyn koordinatında)", () => {
    const h = arm();
    h.drag([250, 100], [250, 130]);
    const [root, child] = h.bones();
    expect(root).toMatchObject({ x: 100, y: 100 });
    close(child?.x, 100);
    close(child?.y, 30);
  });

  it("Shift yalnızca yatay ya da dikey taşır", () => {
    const h = arm();
    h.drag([150, 100], [190, 110], { shiftKey: true });
    expect(h.bones()[0]).toMatchObject({ x: 140, y: 100 });
  });

  it("0 dışındaki karede anahtar yazar, kurulum konumu değişmez", () => {
    const h = arm();
    h.editor.setFrame(8);
    h.drag([150, 100], [150, 150]);
    const root = h.bones()[0];
    expect(root).toMatchObject({ x: 100, y: 100 });
    const keys = h.store.getState().doc.animation.bones[root?.id ?? ""]?.y?.keys;
    expect(keys?.map((k) => k.frame)).toEqual([0, 8]);
    close(keys?.[1]?.value, 150);
  });

  it("kısayolu yok (bütün tuşlar dolu); kayıtlıdır", () => {
    const tool = createDefaultTools().get("translate-bone");
    expect(tool?.shortcut).toBe("");
  });
});
