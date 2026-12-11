import { describe, expect, it } from "vitest";
import {
  boneEnds,
  createBone,
  createBoneLayer,
  createDocument,
  evaluate,
  resetBoneStretch,
  setBoneConstraints,
  setBoneValues,
  type Bone,
  type BoneLayer,
  type KareDocument,
} from "../src";

// Esnemeyi sıfırla (v2.27): kemik bu karede kurulum boyuna, çizim ilk haline döner.

function docWith(bones: Bone[]): KareDocument {
  const layer: BoneLayer = { ...createBoneLayer("Rig"), id: "rig", bones };
  return { ...createDocument({ duration: 24 }), layers: [layer] };
}

function resolved(doc: KareDocument, frame: number) {
  const layer = evaluate(doc, frame).layers.find((l) => l.kind === "bone");
  if (layer?.kind !== "bone") throw new Error("no bone layer");
  return layer.bones;
}

function boneAt(doc: KareDocument, frame: number, id: string) {
  const bone = resolved(doc, frame).find((b) => b.id === id);
  if (!bone) throw new Error(`no bone ${id}`);
  return { ...bone, ...boneEnds(bone.matrix, bone.values.length) };
}

const reset = (doc: KareDocument, id: string, frame: number) =>
  resetBoneStretch(doc, "rig", id, resolved(doc, frame), frame);

/** Top: aşağı doğru 100 boyunda kemik; "goal" pini ucunda, IK hedefi, esneme ve basılma açık. */
function ball(): KareDocument {
  const doc = docWith([
    createBone({ angle: 90, length: 100 }, "ball"),
    { ...createBone({ x: 0, y: 100, length: 0 }, "goal"), pin: true },
  ]);
  return setBoneConstraints(doc, "rig", "ball", {
    target: { boneId: "goal", chain: 1, stretch: true, squash: true },
  }).apply(doc);
}

describe("esnemeyi sıfırla", () => {
  it("IK hedefiyle uzamış kemik: hedef esnemesiz boya taşınır, anahtar yazılır", () => {
    let doc = setBoneValues(ball(), "rig", "goal", { x: 30, y: 160 }, 12).apply(ball());
    expect(boneAt(doc, 12, "ball").values.length).toBeGreaterThan(160);
    const command = reset(doc, "ball", 12);
    expect(command?.label).toBe("Reset stretch");
    doc = command?.apply(doc) ?? doc;
    const after = boneAt(doc, 12, "ball");
    expect(after.values.length).toBeCloseTo(100, 6);
    // Doğrultu korunur: uç hâlâ hedefin eski doğrultusunda.
    expect(after.tip.x / after.tip.y).toBeCloseTo(30 / 160, 6);
    // Kurulum pozu değişmez; başka karelere dokunulmaz.
    expect(boneAt(doc, 0, "ball").values.length).toBeCloseTo(100, 6);
    expect(doc.layers).toEqual(ball().layers);
  });

  it("IK hedefiyle basılmış kemik de ilk boyuna döner", () => {
    const squashed = setBoneValues(ball(), "rig", "goal", { x: 0, y: 40 }, 6).apply(ball());
    expect(boneAt(squashed, 6, "ball").values.length).toBeCloseTo(40, 6);
    const doc = reset(squashed, "ball", 6)?.apply(squashed) ?? squashed;
    expect(boneAt(doc, 6, "ball").values.length).toBeCloseTo(100, 6);
    expect(boneAt(doc, 6, "goal").origin.y).toBeCloseTo(100, 6);
  });

  it("Scale Bone ile değişen boy kurulum boyuna döner; açı ve konum kalır", () => {
    const base = docWith([createBone({ length: 100 }, "arm")]);
    let doc = setBoneValues(base, "rig", "arm", { length: 180, angle: 30, x: 5 }, 10).apply(base);
    doc = reset(doc, "arm", 10)?.apply(doc) ?? doc;
    const arm = boneAt(doc, 10, "arm");
    expect(arm.values.length).toBeCloseTo(100, 6);
    expect(arm.values.angle).toBeCloseTo(30, 6);
    expect(arm.values.x).toBeCloseTo(5, 6);
  });

  it("esneme yoksa (ya da pin kemikte) yapacak bir şey yok", () => {
    expect(reset(ball(), "ball", 5)).toBeNull();
    expect(reset(ball(), "goal", 5)).toBeNull();
  });

  it("geri alınınca eski haline döner (tek adım)", () => {
    const doc = setBoneValues(ball(), "rig", "goal", { x: 0, y: 150 }, 12).apply(ball());
    const command = reset(doc, "ball", 12);
    if (!command) throw new Error("komut yok");
    expect(command.revert(command.apply(doc))).toEqual(doc);
  });
});
