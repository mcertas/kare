import { describe, expect, it } from "vitest";
import {
  actionFrame,
  actionView,
  addAction,
  commitActionView,
  createAction,
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  deleteAction,
  deleteBone,
  evaluate,
  findAction,
  setBoneValues,
  setLayerValues,
  setPointPositions,
  updateAction,
  type Action,
  type BoneLayer,
  type KareDocument,
} from "../src";

/**
 * İskelet: "kadran" (smart bone, açısı aksiyonu sürer) ve "dirsek". Aksiyon "bük": 10 karede
 * dirseği 0°'den 60°'ye büker. Kadran 0° → 90° aksiyonu 0 → 10. karesine götürür.
 */
function rigged(): { doc: KareDocument; actionId: string } {
  const rig: BoneLayer = {
    ...createBoneLayer("İskelet"),
    id: "iskelet",
    bones: [createBone({ y: 300 }, "kadran"), createBone({ angle: 10 }, "dirsek")],
    children: [
      {
        ...createVectorLayer("Yüz"),
        id: "yuz",
        shapes: [createShape([createPoint(0, 0, "kas")])],
      },
    ],
  };
  let doc: KareDocument = { ...createDocument(), layers: [rig] };
  const action = { ...createAction("Bük", { boneId: "kadran", from: 0, to: 90 }, 10), id: "buk" };
  doc = addAction(doc, action).apply(doc);
  // Aksiyonu görünümünde düzenle: 10. karede dirsek 70° (kayıtlı 10 + 60).
  let view = actionView(doc, "buk");
  view = setBoneValues(view, "iskelet", "dirsek", { angle: 70 }, 10, "Bend", "linear").apply(view);
  doc = commitActionView(doc, "buk", view, "Bend").apply(doc);
  return { doc, actionId: "buk" };
}

function boneAt(doc: KareDocument, frame: number, id: string) {
  const rig = evaluate(doc, frame).layers.find((l) => l.kind === "bone");
  const bone = rig?.kind === "bone" ? rig.bones.find((b) => b.id === id) : undefined;
  if (!bone) throw new Error(`kemik yok: ${id}`);
  return bone;
}

function dial(doc: KareDocument, angle: number, frame = 5): KareDocument {
  return setBoneValues(doc, "iskelet", "kadran", { angle }, frame, "Dial", "linear").apply(doc);
}

describe("aksiyon karesi", () => {
  it("sürücü açısı aralıkta doğrusal, dışında uçlarda; ters aralık da çalışır", () => {
    const driver = { boneId: "k", from: 0, to: 90 };
    expect(actionFrame(driver, 45, 10)).toBe(5);
    expect(actionFrame(driver, -30, 10)).toBe(0);
    expect(actionFrame(driver, 200, 10)).toBe(10);
    expect(actionFrame({ boneId: "k", from: 90, to: 0 }, 0, 10)).toBe(10);
    expect(actionFrame({ boneId: "k", from: 5, to: 5 }, 5, 10)).toBe(0);
  });
});

describe("toplamalı karışım", () => {
  it("farklı kadran değerlerinde aksiyon doğru karışır", () => {
    const { doc } = rigged();
    // Kadran 0: aksiyon etkisiz, dirsek kayıtlı açısında.
    expect(boneAt(doc, 0, "dirsek").values.angle).toBeCloseTo(10, 9);
    // 45°: aksiyonun 5. karesi, farkın yarısı.
    expect(boneAt(dial(doc, 45), 5, "dirsek").values.angle).toBeCloseTo(40, 9);
    expect(boneAt(dial(doc, 90), 5, "dirsek").values.angle).toBeCloseTo(70, 9);
    // Aralık dışı uçta kalır.
    expect(boneAt(dial(doc, 180), 5, "dirsek").values.angle).toBeCloseTo(70, 9);
    expect(boneAt(dial(doc, -45), 5, "dirsek").values.angle).toBeCloseTo(10, 9);
  });

  it("ana kanallarla çakışmaz: kemiğin kendi animasyonunun üstüne eklenir", () => {
    let { doc } = rigged();
    doc = setBoneValues(doc, "iskelet", "dirsek", { angle: 30 }, 5, "Move", "linear").apply(doc);
    doc = dial(doc, 45);
    const bone = boneAt(doc, 5, "dirsek");
    // Kendi kanalı 30°, aksiyonun farkı +30°.
    expect(bone.ownValues.angle).toBeCloseTo(30, 9);
    expect(bone.values.angle).toBeCloseTo(60, 9);
    // Ana animasyonda aksiyonun kanalları yok; aksiyon ana kanallara dokunmaz.
    expect(doc.animation.bones["dirsek"]?.angle?.keys.map((k) => k.frame)).toEqual([0, 5]);
    expect(findAction(doc, "buk")?.animation.bones["dirsek"]?.angle?.keys).toHaveLength(2);
  });

  it("iki aksiyonun farkları toplanır; sürücü kendi aksiyonundan etkilenmez", () => {
    let { doc } = rigged();
    const second: Action = {
      ...createAction("Döndür", { boneId: "kadran", from: 0, to: 90 }, 10),
      id: "dondur",
    };
    doc = addAction(doc, second).apply(doc);
    let view = actionView(doc, "dondur");
    view = setBoneValues(view, "iskelet", "dirsek", { angle: 30 }, 10, "Turn", "linear").apply(
      view,
    );
    // Aksiyon kendi sürücüsünü de döndürmeye çalışır: yok sayılır.
    view = setBoneValues(view, "iskelet", "kadran", { angle: 45 }, 10, "Turn", "linear").apply(
      view,
    );
    doc = commitActionView(doc, "dondur", view, "Turn").apply(doc);
    doc = dial(doc, 90);
    expect(boneAt(doc, 5, "dirsek").values.angle).toBeCloseTo(10 + 60 + 20, 9);
    expect(boneAt(doc, 5, "kadran").values.angle).toBeCloseTo(90, 9);
  });

  it("aksiyon noktaları ve katman özelliklerini de değiştirir", () => {
    let { doc } = rigged();
    let view = actionView(doc, "buk");
    view = setPointPositions(view, "yuz", new Map([["kas", { x: 0, y: 20 }]]), 10).apply(view);
    view = setLayerValues(view, "yuz", { opacity: 0.5 }, 10).apply(view);
    doc = commitActionView(doc, "buk", view, "Face").apply(doc);
    doc = dial(doc, 90);
    const face = evaluate(doc, 5).layers.find((l) => l.id === "yuz");
    if (face?.kind !== "vector") throw new Error("vektör yok");
    const p = face.shapes[0]?.contours[0]?.points[0];
    expect(p?.y).toBeCloseTo(20, 9);
    expect(face.pointOffsets.get("kas")).toEqual({ x: 0, y: 20 });
    expect(face.opacity).toBeCloseTo(0.5, 9);
    // Kendi değerleri aksiyonsuz.
    expect(face.ownOpacity).toBe(1);
  });

  it("sürücüsüz aksiyon etkisiz; ara kareler (kesirli) de karışır", () => {
    let { doc } = rigged();
    doc = setBoneValues(doc, "iskelet", "kadran", { angle: 90 }, 10, "Dial", "linear").apply(doc);
    // 5. karede kadran 45° (doğrusal), 2.5. karede 22.5°.
    expect(boneAt(doc, 2.5, "dirsek").values.angle).toBeCloseTo(10 + 15, 9);
    doc = updateAction(doc, "buk", { driver: null }).apply(doc);
    expect(boneAt(doc, 10, "dirsek").values.angle).toBeCloseTo(10, 9);
  });
});

describe("aksiyon komutları", () => {
  it("görünümdeki düzenleme aksiyona yazılır ve geri alınabilir", () => {
    const { doc } = rigged();
    const view = actionView(doc, "buk");
    // Görünümün son karesi aksiyonun süresi (0..süre, v2.27).
    expect(view.meta.duration).toBe(10);
    expect(view.actions).toEqual([]);
    const edited = setBoneValues(view, "iskelet", "dirsek", { angle: 0 }, 4).apply(view);
    const command = commitActionView(doc, "buk", edited, "Bend");
    const next = command.apply(doc);
    expect(findAction(next, "buk")?.animation.bones["dirsek"]?.angle?.keys).toHaveLength(3);
    expect(next.animation).toBe(doc.animation);
    expect(next.layers).toBe(doc.layers);
    expect(command.revert(next)).toEqual(doc);
  });

  it("uzunluk en az 1; silme; kemik silinince sürücü ve kanalları temizlenir", () => {
    let { doc } = rigged();
    expect(() => updateAction(doc, "buk", { duration: 0 })).toThrow();
    doc = deleteBone(doc, "iskelet", "dirsek").apply(doc);
    expect(findAction(doc, "buk")?.animation.bones["dirsek"]).toBeUndefined();
    doc = deleteBone(doc, "iskelet", "kadran").apply(doc);
    expect(findAction(doc, "buk")?.driver).toBeNull();
    doc = deleteAction(doc, "buk").apply(doc);
    expect(doc.actions).toEqual([]);
  });
});
