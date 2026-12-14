import { describe, expect, it } from "vitest";
import {
  bakeBoneConstraints,
  boneEnds,
  canTransformBone,
  copyLayer,
  createBone,
  createBoneLayer,
  createDocument,
  deleteBone,
  evaluate,
  findLayer,
  getChannel,
  matrixAngle,
  pasteLayer,
  restTransformOffsets,
  setBoneConstraints,
  setBoneValues,
  type Bone,
  type BoneConstraints,
  type BoneLayer,
  type KareDocument,
  type TransformConstraint,
} from "../src";

// v2.15: IK bükülme yönü ve esneme, dönüşüm kısıtı, kısıtları pişirme.

function docWith(bones: Bone[]): KareDocument {
  const layer: BoneLayer = { ...createBoneLayer("Rig"), id: "rig", bones };
  return { ...createDocument({ duration: 10 }), layers: [layer] };
}

function boneAt(doc: KareDocument, frame: number, id: string) {
  const layer = evaluate(doc, frame).layers.find((l) => l.kind === "bone");
  if (layer?.kind !== "bone") throw new Error("no bone layer");
  const bone = layer.bones.find((b) => b.id === id);
  if (!bone) throw new Error(`no bone ${id}`);
  return { ...bone, ...boneEnds(bone.matrix, bone.values.length) };
}

const constrain = (doc: KareDocument, id: string, c: BoneConstraints) =>
  setBoneConstraints(doc, "rig", id, c).apply(doc);

/** Üst (0,0)→(100,0), alt onun ucundan 100; kök "goal" kemiği hedefte. */
function limb(goal = { x: 150, y: 50 }): KareDocument {
  return docWith([
    createBone({ length: 100 }, "upper"),
    createBone({ parentId: "upper", x: 100, length: 100 }, "lower"),
    createBone({ ...goal, length: 20 }, "goal"),
  ]);
}

/** Dirseğin uçtan kökten geçen çizginin hangi yanında olduğu (ekranda, y aşağı). */
function elbowSide(doc: KareDocument, frame = 0): number {
  const upper = boneAt(doc, frame, "upper");
  const lower = boneAt(doc, frame, "lower");
  const o = upper.origin;
  const p = lower.origin;
  const t = lower.tip;
  return Math.sign((p.x - o.x) * (t.y - p.y) - (p.y - o.y) * (t.x - p.x));
}

describe("IK bükülme yönü", () => {
  it("bükülme yönü sabitlenince dirsek hep o yana bükülür", () => {
    for (const goal of [
      { x: 150, y: 50 },
      { x: 150, y: -50 },
      { x: -50, y: 120 },
    ]) {
      const cw = constrain(limb(goal), "lower", {
        target: { boneId: "goal", chain: 2, bend: "clockwise" },
      });
      const ccw = constrain(limb(goal), "lower", {
        target: { boneId: "goal", chain: 2, bend: "counterclockwise" },
      });
      expect(elbowSide(cw)).toBe(1);
      expect(elbowSide(ccw)).toBe(-1);
      // İkisinde de uç hedefte.
      for (const doc of [cw, ccw]) {
        const tip = boneAt(doc, 0, "lower").tip;
        expect(tip.x).toBeCloseTo(goal.x, 3);
        expect(tip.y).toBeCloseTo(goal.y, 3);
      }
    }
  });

  it("hedef öbür yana geçince de yön değişmez", () => {
    let doc = constrain(limb(), "lower", {
      target: { boneId: "goal", chain: 2, bend: "counterclockwise" },
    });
    doc = setBoneValues(doc, "rig", "goal", { y: -60 }, 5).apply(doc);
    for (const f of [0, 2, 5, 8]) expect(elbowSide(doc, f)).toBe(-1);
  });
});

describe("IK esneme", () => {
  it("ulaşılamayan hedefte zincir uzar ve uç hedefe değer", () => {
    const goal = { x: 300, y: 0 };
    const off = constrain(limb(goal), "lower", { target: { boneId: "goal", chain: 2 } });
    expect(boneAt(off, 0, "lower").tip.x).toBeCloseTo(200, 3);
    const on = constrain(limb(goal), "lower", {
      target: { boneId: "goal", chain: 2, stretch: true },
    });
    const lower = boneAt(on, 0, "lower");
    expect(lower.tip.x).toBeCloseTo(300, 3);
    expect(lower.tip.y).toBeCloseTo(0, 3);
    // İki kemik aynı oranda uzar.
    expect(boneAt(on, 0, "upper").values.length).toBeCloseTo(150, 3);
    expect(lower.values.length).toBeCloseTo(150, 3);
    // Kemiğin kendi (panelde görünen) değeri değişmez.
    expect(lower.ownValues.length).toBe(100);
  });

  it("ulaşılabilen hedefte esneme bir şey değiştirmez", () => {
    const plain = constrain(limb(), "lower", { target: { boneId: "goal", chain: 2 } });
    const stretch = constrain(limb(), "lower", {
      target: { boneId: "goal", chain: 2, stretch: true },
    });
    expect(boneAt(stretch, 0, "lower").values).toEqual(boneAt(plain, 0, "lower").values);
  });

  it("tek kemikli zincir de uzar", () => {
    const doc = constrain(
      docWith([
        createBone({ length: 50 }, "arm"),
        createBone({ x: 0, y: 120, length: 10 }, "goal"),
      ]),
      "arm",
      { target: { boneId: "goal", chain: 1, stretch: true } },
    );
    const arm = boneAt(doc, 0, "arm");
    expect(arm.tip.x).toBeCloseTo(0, 3);
    expect(arm.tip.y).toBeCloseTo(120, 3);
  });

  /** Tek kemik (boy 100, aşağı doğru) ve hedefi "goal" (40 aşağıda). */
  const ball = (squash: boolean, goalY = 40) =>
    constrain(
      docWith([
        createBone({ angle: 90, length: 100 }, "ball"),
        createBone({ x: 0, y: goalY, length: 10 }, "goal"),
      ]),
      "ball",
      { target: { boneId: "goal", chain: 1, stretch: true, ...(squash ? { squash: true } : {}) } },
    );

  it("basılma (v2.27): hedef yakınsa kemik kısalır, uç hedefe değer", () => {
    const squashed = boneAt(ball(true), 0, "ball");
    expect(squashed.values.length).toBeCloseTo(40, 3);
    expect(squashed.tip.y).toBeCloseTo(40, 3);
    expect(squashed.ownValues.length).toBe(100);
  });

  it("basılma kapalıyken (Moho gibi) yakın hedef kemiği kısaltmaz", () => {
    expect(boneAt(ball(false), 0, "ball").values.length).toBeCloseTo(100, 3);
  });

  it("basılma en az %1'e iner; esneme kapalıysa basılma yok sayılır", () => {
    expect(boneAt(ball(true, 0.001), 0, "ball").values.length).toBeCloseTo(1, 3);
    const noStretch = constrain(
      docWith([
        createBone({ angle: 90, length: 100 }, "ball"),
        createBone({ x: 0, y: 40, length: 10 }, "goal"),
      ]),
      "ball",
      { target: { boneId: "goal", chain: 1, squash: true } },
    );
    expect(boneAt(noStretch, 0, "ball").values.length).toBeCloseTo(100, 3);
  });
});

describe("dönüşüm kısıtı", () => {
  /** "hand" kök kemik; "sword" ayrı kök kemik. */
  function rig(): KareDocument {
    return docWith([
      createBone({ x: 0, y: 0, length: 50 }, "hand"),
      createBone({ x: 200, y: 0, length: 80 }, "sword"),
      createBone({ parentId: "sword", x: 80, length: 20 }, "tip"),
    ]);
  }
  const full = (extra: Partial<TransformConstraint> = {}): TransformConstraint => ({
    boneId: "hand",
    rotate: 1,
    translate: 1,
    scale: 1,
    offsetAngle: 0,
    offsetX: 0,
    offsetY: 0,
    offsetScale: 1,
    ...extra,
  });

  it("hedefin açısını, konumunu ve ölçeğini kopyalar; çocuklar da gelir", () => {
    let doc = constrain(rig(), "sword", { transform: full() });
    doc = setBoneValues(doc, "rig", "hand", { x: 30, y: 40, angle: 90, scale: 2 }, 0).apply(doc);
    const sword = boneAt(doc, 0, "sword");
    expect(sword.origin.x).toBeCloseTo(30, 6);
    expect(sword.origin.y).toBeCloseTo(40, 6);
    expect(matrixAngle(sword.matrix)).toBeCloseTo(90, 6);
    expect(Math.hypot(sword.matrix[0], sword.matrix[1])).toBeCloseTo(2, 6);
    const tip = boneAt(doc, 0, "tip");
    expect(tip.origin.x).toBeCloseTo(30, 6);
    expect(tip.origin.y).toBeCloseTo(40 + 160, 6);
  });

  it("karışım oranları ara değer verir", () => {
    let doc = constrain(rig(), "sword", { transform: full({ rotate: 0.5, translate: 0.25 }) });
    doc = setBoneValues(doc, "rig", "hand", { angle: 60 }, 0).apply(doc);
    const sword = boneAt(doc, 0, "sword");
    expect(matrixAngle(sword.matrix)).toBeCloseTo(30, 6);
    expect(sword.origin.x).toBeCloseTo(150, 6);
  });

  it("dinlenme kaydırmaları kemiği yerinde tutar, sonra hedefle birlikte taşır", () => {
    const base = rig();
    const offsets = restTransformOffsets(
      (findLayer(base, "rig") as BoneLayer).bones,
      "sword",
      "hand",
    );
    expect(offsets).toEqual({ offsetAngle: 0, offsetX: 200, offsetY: 0, offsetScale: 1 });
    let doc = constrain(base, "sword", { transform: full(offsets) });
    expect(boneAt(doc, 0, "sword").origin.x).toBeCloseTo(200, 6);
    doc = setBoneValues(doc, "rig", "hand", { angle: 90 }, 4).apply(doc);
    const sword = boneAt(doc, 4, "sword");
    expect(sword.origin.x).toBeCloseTo(0, 6);
    expect(sword.origin.y).toBeCloseTo(200, 6);
    expect(matrixAngle(sword.matrix)).toBeCloseTo(90, 6);
  });

  it("kendisi ya da alt kemiği hedef olamaz", () => {
    const bones = (findLayer(rig(), "rig") as BoneLayer).bones;
    expect(canTransformBone(bones, "sword", "sword")).toBe(false);
    expect(canTransformBone(bones, "sword", "tip")).toBe(false);
    expect(canTransformBone(bones, "tip", "sword")).toBe(true);
    expect(() => constrain(rig(), "sword", { transform: full({ boneId: "tip" }) })).toThrow();
  });

  it("hedef silinince kısıt kalkar; kopyada yeni kimliğe taşınır", () => {
    const doc = constrain(rig(), "sword", { transform: full() });
    const deleted = deleteBone(doc, "rig", "hand").apply(doc);
    const sword = (findLayer(deleted, "rig") as BoneLayer).bones.find((b) => b.id === "sword");
    expect(sword?.constraints).toBeUndefined();

    const clip = copyLayer(doc, "rig");
    if (!clip) throw new Error("clip");
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const pasted = command.apply(doc);
    const copy = findLayer(pasted, layerId) as BoneLayer;
    const hand = copy.bones.find((b) => b.length === 50);
    const copiedSword = copy.bones.find((b) => b.constraints?.transform);
    expect(copiedSword?.constraints?.transform?.boneId).toBe(hand?.id);
    expect(hand?.id).not.toBe("hand");
  });
});

describe("kısıtları pişirme", () => {
  it("kısıtlı değerleri her kareye yazar ve kısıtları kaldırır; görünüm değişmez", () => {
    let doc = constrain(limb(), "lower", {
      target: { boneId: "goal", chain: 2, bend: "clockwise", stretch: true },
    });
    doc = setBoneValues(doc, "rig", "goal", { x: 260, y: 30 }, 9).apply(doc);
    const before = [0, 3, 6, 9].map((f) => boneAt(doc, f, "lower").tip);
    const baked = bakeBoneConstraints(doc, "rig").apply(doc);
    const bones = (findLayer(baked, "rig") as BoneLayer).bones;
    expect(bones.every((b) => b.constraints === undefined)).toBe(true);
    const angle = getChannel(baked.animation, {
      kind: "bone",
      boneId: "upper",
      property: "angle",
    });
    // 0..10 (kurulum karesi ve 1..süre, v2.27).
    expect(angle?.keys).toHaveLength(11);
    // Esneme olan karelerde boy da pişirilir.
    expect(
      getChannel(baked.animation, { kind: "bone", boneId: "lower", property: "length" }),
    ).toBeDefined();
    [0, 3, 6, 9].forEach((f, i) => {
      const tip = boneAt(baked, f, "lower").tip;
      expect(tip.x).toBeCloseTo(before[i]?.x ?? NaN, 1);
      expect(tip.y).toBeCloseTo(before[i]?.y ?? NaN, 1);
    });
    // Kısıtın değiştirmediği kemiğe anahtar yazılmaz.
    const goalY = { kind: "bone", boneId: "goal", property: "y" } as const;
    expect(getChannel(baked.animation, goalY)).toEqual(getChannel(doc.animation, goalY));
  });

  it("kısıt yoksa hata verir", () => {
    expect(() => bakeBoneConstraints(limb(), "rig")).toThrow();
  });
});
