import {
  addAction,
  addLayer,
  createAction,
  createBone,
  createBoneLayer,
  findAction,
  type BoneLayer,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

/** (100,100)'den sağa 100 birimlik "kol" kemiği ve "kadran"; kadranın sürdüğü bir aksiyon. */
function rigged() {
  const h = createHarness();
  const doc = h.store.getState().doc;
  const rig: BoneLayer = {
    ...createBoneLayer("İskelet"),
    id: "iskelet",
    bones: [createBone({ x: 100, y: 100 }, "kol"), createBone({ y: 400 }, "kadran")],
  };
  h.store.execute(addLayer(doc, rig, null, doc.layers.length));
  const action = { ...createAction("Kaldır", { boneId: "kadran", from: 0, to: 90 }, 10), id: "a" };
  h.store.execute(addAction(h.store.getState().doc, action));
  h.editor.setActiveLayer("iskelet");
  h.editor.setTool("manipulate-bones");
  return h;
}

describe("aksiyon düzenleme modu", () => {
  it("girince 1. kareye gider, çıkınca ana karesine döner; süre aksiyonunki", () => {
    const h = rigged();
    h.editor.setFrame(30);
    h.editor.setEditingAction("a");
    expect(h.editor.getState()).toMatchObject({ actionId: "a", frame: 1 });
    h.editor.setFrame(50);
    expect(h.editor.getState().frame).toBe(10);
    h.editor.setEditingAction(null);
    expect(h.editor.getState()).toMatchObject({ actionId: null, frame: 30 });
  });

  it("kemiği döndürmek aksiyona anahtar yazar; ana animasyon ve kayıtlı değer değişmez", () => {
    const h = rigged();
    h.editor.setEditingAction("a");
    h.editor.setFrame(10);
    const steps = h.undoSteps();
    h.drag([150, 100], [100, 150]);
    const doc = h.store.getState().doc;
    const keys = findAction(doc, "a")?.animation.bones["kol"]?.angle?.keys;
    expect(keys?.map((k) => k.frame)).toEqual([0, 10]);
    expect(keys?.[1]?.value).toBeCloseTo(90, 6);
    expect(doc.animation.bones["kol"]).toBeUndefined();
    expect(h.undoSteps()).toBe(steps + 1);
    // Düzenlerken sahne aksiyonun karesini gösterir.
    const rig = h.editor.getScene().layers.find((l) => l.kind === "bone");
    const kol = rig?.kind === "bone" ? rig.bones.find((b) => b.id === "kol") : undefined;
    expect(kol?.values.angle).toBeCloseTo(90, 6);
  });

  it("aksiyonun 0. karesi kilitli; aksiyon silinince ana animasyona dönülür", () => {
    const h = rigged();
    h.editor.setEditingAction("a");
    h.editor.setFrame(0);
    const before = h.store.getState().doc;
    h.drag([150, 100], [100, 150]);
    expect(h.store.getState().doc).toBe(before);
    expect(h.editor.execute({ label: "x", apply: (d) => d, revert: (d) => d })).toBe(false);
    h.store.undo();
    expect(h.editor.getState().actionId).toBeNull();
  });

  it("ana animasyonda kadran çevrilince aksiyon uygulanır; aksiyon farkı kemiğe yazılmaz", () => {
    const h = rigged();
    h.editor.setEditingAction("a");
    h.editor.setFrame(10);
    h.drag([150, 100], [100, 150]);
    h.editor.setEditingAction(null);
    h.editor.setFrame(5);
    h.editor.setSelectedBone("kadran");
    // Kadranı 90°'ye çevir: kol 90° döner.
    h.drag([50, 400], [0, 450]);
    const rig = h.editor.getScene().layers.find((l) => l.kind === "bone");
    const kol = rig?.kind === "bone" ? rig.bones.find((b) => b.id === "kol") : undefined;
    expect(kol?.values.angle).toBeCloseTo(90, 6);
    expect(kol?.ownValues.angle).toBeCloseTo(0, 6);
    // Kolu sola (dünyada 180°) çevirince aksiyonun 90°'si düşülür; kendi açısı 90° olur.
    h.drag([100, 150], [50, 100]);
    const keys = h.store.getState().doc.animation.bones["kol"]?.angle?.keys;
    expect(keys?.find((k) => k.frame === 5)?.value).toBeCloseTo(90, 6);
  });
});
