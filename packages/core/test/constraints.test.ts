import { describe, expect, it } from "vitest";
import { transformPoint } from "@kare/geometry";
import {
  bindLayer,
  boneEnds,
  createPoint,
  createShape,
  createVectorLayer,
  flexiBindLayer,
  canTargetBone,
  copyLayer,
  createBone,
  createBoneLayer,
  createDocument,
  deleteBone,
  evaluate,
  findLayer,
  IK_SOFTNESS,
  pasteLayer,
  setBoneConstraints,
  setBoneValues,
  type Bone,
  type BoneLayer,
  type KareDocument,
  type ResolvedBoneLayer,
} from "../src";

function docWith(bones: Bone[]): KareDocument {
  const layer: BoneLayer = { ...createBoneLayer("İskelet"), id: "iskelet", bones };
  return { ...createDocument(), layers: [layer] };
}

function rigAt(doc: KareDocument, frame: number): ResolvedBoneLayer {
  const layer = evaluate(doc, frame).layers.find((l) => l.kind === "bone");
  if (layer?.kind !== "bone") throw new Error("kemik katmanı yok");
  return layer;
}

function boneAt(doc: KareDocument, frame: number, id: string) {
  const bone = rigAt(doc, frame).bones.find((b) => b.id === id);
  if (!bone) throw new Error(`kemik yok: ${id}`);
  return { ...bone, ...boneEnds(bone.matrix, bone.values.length) };
}

const bonesOf = (doc: KareDocument) => (findLayer(doc, "iskelet") as BoneLayer).bones;

/** Üst (0,0)→(100,0), alt onun ucundan 100; ayrıca kök "hedef" kemiği. */
function limb(target = { x: 150, y: 100 }): KareDocument {
  return docWith([
    createBone({ length: 100 }, "ust"),
    createBone({ parentId: "ust", x: 100, length: 100 }, "alt"),
    createBone({ ...target, length: 20 }, "hedef"),
  ]);
}

function withTarget(doc: KareDocument, chain = 2, softness?: number): KareDocument {
  const target = { boneId: "hedef", chain, ...(softness === undefined ? {} : { softness }) };
  return setBoneConstraints(doc, "iskelet", "alt", { target }).apply(doc);
}

describe("açı sınırı ve takip", () => {
  it("açı sınırları uygulanır; kemiğin kendi değeri değişmez", () => {
    let doc = limb();
    doc = setBoneConstraints(doc, "iskelet", "alt", { minAngle: -30, maxAngle: 45 }).apply(doc);
    doc = setBoneValues(doc, "iskelet", "alt", { angle: 90 }, 10).apply(doc);
    const bone = boneAt(doc, 10, "alt");
    expect(bone.values.angle).toBe(45);
    expect(bone.ownValues.angle).toBe(90);
    expect(() =>
      setBoneConstraints(doc, "iskelet", "alt", { minAngle: 10, maxAngle: 0 }),
    ).toThrow();
  });

  it("takip eden kemik, izlediği kemiğin açı farkının katı kadar döner", () => {
    let doc = limb();
    doc = setBoneConstraints(doc, "iskelet", "alt", {
      follow: { boneId: "ust", ratio: 0.5 },
    }).apply(doc);
    doc = setBoneValues(doc, "iskelet", "ust", { angle: 40 }, 10).apply(doc);
    expect(boneAt(doc, 10, "alt").values.angle).toBeCloseTo(20, 9);
    expect(boneAt(doc, 0, "alt").values.angle).toBeCloseTo(0, 9);
    expect(() =>
      setBoneConstraints(doc, "iskelet", "alt", { follow: { boneId: "alt", ratio: 1 } }),
    ).toThrow();
  });
});

describe("ters kinematik", () => {
  it("ulaşılabilir hedefte zincirin ucu hedefe değer", () => {
    const doc = withTarget(limb({ x: 150, y: 100 }));
    const tip = boneAt(doc, 0, "alt").tip;
    expect(tip.x).toBeCloseTo(150, 2);
    expect(tip.y).toBeCloseTo(100, 2);
    // Kemik boyları korunur: üst kemiğin ucu alt kemiğin başlangıcıdır.
    const upper = boneAt(doc, 0, "ust");
    expect(Math.hypot(upper.tip.x, upper.tip.y)).toBeCloseTo(100, 6);
  });

  it("ulaşılamayan hedefte zincir ona doğru düz uzanır, aşırı uzamaz", () => {
    const doc = withTarget(limb({ x: 300, y: 300 }));
    const lower = boneAt(doc, 0, "alt");
    const d = Math.hypot(lower.tip.x, lower.tip.y);
    expect(d).toBeCloseTo(200, 3);
    expect(lower.tip.x).toBeCloseTo(lower.tip.y, 2);
    expect(Math.abs(lower.values.angle)).toBeLessThan(0.5);
  });

  it("düz kol, ucundaki hedefle düz kalır (yumuşatma yokken)", () => {
    const doc = withTarget(limb({ x: 200, y: 0 }));
    expect(boneAt(doc, 0, "alt").values.angle).toBeCloseTo(0, 6);
    expect(boneAt(doc, 0, "ust").values.angle).toBeCloseTo(0, 6);
  });

  it("yumuşatmayla kararlı: aynı kare aynı sonucu verir, tam uzanmaya yaklaşırken sıçrama yok", () => {
    let doc = withTarget(limb({ x: 120, y: 60 }), 2, IK_SOFTNESS);
    // Hedef tam uzanma sınırını geçerek ileri gider: 24 karede (120,60) → (260,60).
    doc = setBoneValues(doc, "iskelet", "hedef", { x: 120 }, 1).apply(doc);
    doc = setBoneValues(doc, "iskelet", "hedef", { x: 260 }, 24).apply(doc);
    expect(boneAt(doc, 7, "alt").values).toEqual(boneAt(doc, 7, "alt").values);
    let previous: { ust: number; alt: number } | null = null;
    for (let frame = 1; frame <= 24; frame += 0.25) {
      const now = {
        ust: boneAt(doc, frame, "ust").values.angle,
        alt: boneAt(doc, frame, "alt").values.angle,
      };
      if (previous) {
        expect(Math.abs(now.ust - previous.ust)).toBeLessThan(3);
        expect(Math.abs(now.alt - previous.alt)).toBeLessThan(3);
      }
      previous = now;
    }
  });

  it("açı sınırı IK'da da uygulanır", () => {
    let doc = withTarget(limb({ x: 150, y: 100 }));
    doc = setBoneConstraints(doc, "iskelet", "alt", {
      maxAngle: 10,
      target: { boneId: "hedef", chain: 2 },
    }).apply(doc);
    expect(boneAt(doc, 0, "alt").values.angle).toBeLessThanOrEqual(10 + 1e-9);
  });

  it("ayak yerde kalır: kalça kayınca bacak bükülür, ayak hedefte", () => {
    // Kalça (0,0); uyluk ve baldır aşağı doğru (90°); hedef ayağın ucunda (0, 180).
    let doc = docWith([
      createBone({ length: 30 }, "kalca"),
      createBone({ parentId: "kalca", angle: 90, length: 90 }, "uyluk"),
      createBone({ parentId: "uyluk", x: 90, length: 90 }, "baldir"),
      createBone({ x: 0, y: 180, length: 20 }, "zemin"),
    ]);
    doc = setBoneConstraints(doc, "iskelet", "baldir", {
      target: { boneId: "zemin", chain: 2 },
    }).apply(doc);
    doc = setBoneValues(doc, "iskelet", "kalca", { y: 30, x: 20 }, 12).apply(doc);
    const foot = boneAt(doc, 12, "baldir").tip;
    expect(foot.x).toBeCloseTo(0, 2);
    expect(foot.y).toBeCloseTo(180, 2);
    // Dinlenme duruşu kısıtlardan etkilenmez.
    const shin = boneAt(doc, 12, "baldir");
    expect(boneEnds(shin.restMatrix, 90).tip.y).toBeCloseTo(180, 9);
  });

  it("hedef zincirin kendisi ya da alt kemiği olamaz", () => {
    const doc = limb();
    const bones = bonesOf(doc);
    expect(canTargetBone(bones, "alt", "ust", 2)).toBe(false);
    expect(canTargetBone(bones, "ust", "alt", 1)).toBe(false);
    expect(canTargetBone(bones, "alt", "hedef", 2)).toBe(true);
    expect(() =>
      setBoneConstraints(doc, "iskelet", "alt", { target: { boneId: "ust", chain: 2 } }),
    ).toThrow();
  });

  it("hedef kemik silinince kısıt kalkar; kopyada kimlikler yenilenir", () => {
    let doc = withTarget(limb());
    const clip = copyLayer(doc, "iskelet");
    if (!clip) throw new Error("pano boş");
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const pasted = findLayer(command.apply(doc), layerId) as BoneLayer;
    const lower = pasted.bones[1];
    expect(lower?.constraints?.target?.boneId).toBe(pasted.bones[2]?.id);
    expect(lower?.constraints?.target?.boneId).not.toBe("hedef");

    doc = deleteBone(doc, "iskelet", "hedef").apply(doc);
    expect(bonesOf(doc).find((b) => b.id === "alt")?.constraints).toBeUndefined();
  });
});

describe("iç içe kemik katmanları", () => {
  it("iç iskelet dış iskeletin kemiğine bağlanır; içteki esnek çizim ikisini de izler", () => {
    const drawing = {
      ...createVectorLayer("Yüz"),
      id: "yuz",
      shapes: [createShape([createPoint(100, 0, "burun")])],
    };
    const inner: BoneLayer = {
      ...createBoneLayer("Yüz iskeleti"),
      id: "ic",
      bones: [createBone({ x: 50, length: 100 }, "cene")],
      children: [drawing],
    };
    const outer: BoneLayer = {
      ...createBoneLayer("Gövde iskeleti"),
      id: "dis",
      bones: [createBone({ length: 200 }, "govde")],
      children: [inner],
    };
    let doc: KareDocument = { ...createDocument(), layers: [outer] };
    doc = bindLayer(doc, "ic", "govde").apply(doc);
    doc = flexiBindLayer(doc, "yuz", null).apply(doc);
    // Gövde 90° dönünce iç iskelet ve çizim birlikte döner: (100, 0) → (0, 100).
    doc = setBoneValues(doc, "dis", "govde", { angle: 90 }, 10).apply(doc);
    const face = evaluate(doc, 10).layers.find((l) => l.id === "yuz");
    if (face?.kind !== "vector") throw new Error("vektör yok");
    const p = face.shapes[0]?.contours[0]?.points[0];
    const world = transformPoint(face.matrix, p ?? { x: NaN, y: NaN });
    expect(world.x).toBeCloseTo(0, 6);
    expect(world.y).toBeCloseTo(100, 6);
    // Çene kendi iskeletinde döner: burun çeneyle birlikte, gövdenin üstüne eklenerek döner.
    doc = setBoneValues(doc, "ic", "cene", { angle: 90 }, 10).apply(doc);
    const turned = evaluate(doc, 10).layers.find((l) => l.id === "yuz");
    if (turned?.kind !== "vector") throw new Error("vektör yok");
    const q = turned.shapes[0]?.contours[0]?.points[0];
    const w2 = transformPoint(turned.matrix, q ?? { x: NaN, y: NaN });
    // Çene (50,0) etrafında 90°: burun (50, 50); sonra gövdeyle 90°: (−50, 50).
    expect(w2.x).toBeCloseTo(-50, 6);
    expect(w2.y).toBeCloseTo(50, 6);
  });
});
