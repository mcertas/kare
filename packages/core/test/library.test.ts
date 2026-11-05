import { describe, expect, it } from "vitest";
import {
  actionView,
  addAction,
  applyPose,
  commitActionView,
  copyLayer,
  createAction,
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  deletePose,
  evaluate,
  findLayer,
  insertPackage,
  packageLayer,
  pasteLayer,
  renamePose,
  savePose,
  setBoneValues,
  setLayerValues,
  type BoneLayer,
  type KareDocument,
} from "../src";

/** Karakter: kemik katmanı (kol kemiği) ve içinde bir çizim; ayrıca alakasız bir katman. */
function doc(): KareDocument {
  const arm = { ...createBone({ angle: 0 }, "arm"), id: "arm" };
  const hand = {
    ...createVectorLayer("Hand"),
    id: "hand",
    shapes: [{ ...createShape([createPoint(0, 0, "p1"), createPoint(10, 0, "p2")]), id: "s1" }],
  };
  const rig: BoneLayer = { ...createBoneLayer("Hero"), id: "hero", bones: [arm], children: [hand] };
  const tree = { ...createVectorLayer("Tree"), id: "tree" };
  return { ...createDocument(), layers: [tree, rig] };
}

const angleAt = (d: KareDocument, frame: number, layerId = "hero", boneId = "arm") => {
  const layer = evaluate(d, frame).layers.find((l) => l.id === layerId);
  return layer?.kind === "bone" ? layer.bones.find((b) => b.id === boneId)?.ownValues.angle : NaN;
};

describe("poz kütüphanesi", () => {
  it("poz kaydedilir, adı değişir, bir kareye anahtar olarak uygulanır, silinir", () => {
    let d = doc();
    const saved = savePose(d, "hero", "Wave", {
      arm: { x: 0, y: 0, angle: 45, length: 100, scale: 1 },
    });
    d = saved.command.apply(d);
    d = renamePose(d, "hero", saved.poseId, "Hello").apply(d);
    const layer = findLayer(d, "hero");
    expect(layer?.type === "bone" && layer.poses?.[0]?.name).toBe("Hello");

    const before = d;
    const apply = applyPose(d, "hero", saved.poseId, 12, "linear");
    d = apply.apply(d);
    expect(angleAt(d, 12)).toBe(45);
    expect(angleAt(d, 0)).toBe(0);
    expect(d.animation.bones.arm?.angle?.keys.map((k) => k.frame)).toEqual([0, 12]);
    // Değişmeyen özellikler (uzunluk vb.) anahtarlanmaz.
    expect(d.animation.bones.arm?.length).toBeUndefined();
    expect(apply.revert(d)).toEqual(before);

    d = deletePose(d, "hero", saved.poseId).apply(d);
    expect(findLayer(d, "hero")).not.toHaveProperty("poses");
  });

  it("kemik katmanı kopyalanınca pozlar yeni kemik kimliklerine taşınır", () => {
    let d = doc();
    d = savePose(d, "hero", "Up", {
      arm: { x: 0, y: 0, angle: 90, length: 100, scale: 1 },
    }).command.apply(d);
    const clip = copyLayer(d, "hero");
    if (!clip) throw new Error();
    const pasted = pasteLayer(d, clip, null, 2);
    d = pasted.command.apply(d);
    const copy = findLayer(d, pasted.layerId);
    if (copy?.type !== "bone") throw new Error();
    const newBone = copy.bones[0]?.id ?? "";
    expect(newBone).not.toBe("arm");
    expect(Object.keys(copy.poses?.[0]?.bones ?? {})).toEqual([newBone]);
  });
});

describe("içerik kütüphanesi", () => {
  function animated(): KareDocument {
    let d = doc();
    d = setBoneValues(d, "hero", "arm", { angle: 30 }, 10, "Turn", "linear").apply(d);
    d = setLayerValues(d, "tree", { x: 50 }, 10, "Move", "linear").apply(d);
    // Smart bone aksiyonu: kol kemiği eli taşır; ağacı da etkiler (pakette kırpılır).
    d = addAction(d, {
      ...createAction("Grab", { boneId: "arm", from: 0, to: 90 }, 10),
      id: "grab",
    }).apply(d);
    let view = actionView(d, "grab");
    view = setLayerValues(view, "hand", { y: 20 }, 10, "Grab", "linear").apply(view);
    view = setLayerValues(view, "tree", { y: 20 }, 10, "Grab", "linear").apply(view);
    d = commitActionView(d, "grab", view, "Grab").apply(d);
    // Alakasız aksiyon pakete girmez.
    d = addAction(d, { ...createAction("Sway"), id: "sway" }).apply(d);
    return d;
  }

  it("paket yalnızca katmanı, kanallarını ve onu etkileyen aksiyonları içerir", () => {
    const pkg = packageLayer(animated(), "hero");
    if (!pkg) throw new Error();
    expect(pkg.layers.map((l) => l.id)).toEqual(["hero"]);
    expect(pkg.meta.name).toBe("Hero");
    expect(Object.keys(pkg.animation.bones)).toEqual(["arm"]);
    expect(pkg.animation.layers.tree).toBeUndefined();
    expect(pkg.actions.map((a) => a.id)).toEqual(["grab"]);
    expect(Object.keys(pkg.actions[0]?.animation.layers ?? {})).toEqual(["hand"]);
    expect(packageLayer(animated(), "missing")).toBeNull();
  });

  it("paket başka bir dokümana yeni kimliklerle eklenir; animasyon ve aksiyon çalışır", () => {
    const pkg = packageLayer(animated(), "hero");
    if (!pkg) throw new Error();
    const target = createDocument();
    const { command, layerId } = insertPackage(target, pkg, null, target.layers.length);
    const d = command.apply(target);
    const inserted = findLayer(d, layerId);
    if (inserted?.type !== "bone") throw new Error();
    expect(layerId).not.toBe("hero");
    expect(inserted.name).toBe("Hero");
    const boneId = inserted.bones[0]?.id ?? "";
    expect(angleAt(d, 10, layerId, boneId)).toBe(30);
    expect(d.actions).toHaveLength(1);
    expect(d.actions[0]?.driver?.boneId).toBe(boneId);
    const handId = inserted.children[0]?.id ?? "";
    expect(Object.keys(d.actions[0]?.animation.layers ?? {})).toEqual([handId]);
    expect(command.revert(d)).toEqual(target);
  });
});
