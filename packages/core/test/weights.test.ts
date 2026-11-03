import { translation } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  autoWeights,
  bindLayer,
  bindPoints,
  blendDeforms,
  boneInfluence,
  clearPointWeights,
  copyLayer,
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  deleteBone,
  evaluate,
  findLayer,
  flexiBindLayer,
  paintWeight,
  pasteLayer,
  setBoneValues,
  setPointWeights,
  updateBone,
  weightTotal,
  type BoneLayer,
  type KareDocument,
} from "../src";

describe("ağırlık hesabı", () => {
  it("etki: kemik üstünde 1, sınırda 0,5, uzakta sıfıra yakın; alan 0 ise etkisiz", () => {
    expect(boneInfluence(0, 50)).toBe(1);
    expect(boneInfluence(50, 50)).toBeCloseTo(0.5, 9);
    expect(boneInfluence(100, 50)).toBeLessThan(0.005);
    expect(boneInfluence(0, 0)).toBe(0);
  });

  it("otomatik ağırlıkların toplamı 1; eklemde iki kemik eşit", () => {
    const segments = [
      { id: "ust", origin: { x: 0, y: 0 }, tip: { x: 100, y: 0 }, radius: 50 },
      { id: "alt", origin: { x: 100, y: 0 }, tip: { x: 200, y: 0 }, radius: 50 },
    ];
    const joint = autoWeights({ x: 100, y: 10 }, segments);
    expect(joint["ust"]).toBeCloseTo(0.5, 9);
    expect(joint["alt"]).toBeCloseTo(0.5, 9);
    const far = autoWeights({ x: 0, y: 5 }, segments);
    expect(weightTotal(far)).toBeCloseTo(1, 9);
    expect(far["ust"]).toBeGreaterThan(0.99);
    expect(autoWeights({ x: 0, y: 0 }, [])).toEqual({});
  });

  it("karışım: ağırlıklı toplam, kalan pay yerinde kalır", () => {
    const deforms = new Map([["a", translation(10, 0)]]);
    expect(blendDeforms({ a: 0.5 }, deforms)).toEqual([1, 0, 0, 1, 5, 0]);
    expect(blendDeforms({ a: 2 }, deforms)).toEqual([1, 0, 0, 1, 10, 0]);
    expect(blendDeforms({ yok: 1 }, deforms)).toBeNull();
  });

  it("fırça: eklemek diğerlerini azaltır, çıkarmak payı diğerlerine verir", () => {
    const added = paintWeight({ a: 0.5, b: 0.5 }, "a", 0.5, "add");
    expect(added["a"]).toBeCloseTo(0.75, 9);
    expect(added["b"]).toBeCloseTo(0.25, 9);
    const removed = paintWeight({ a: 0.5, b: 0.5 }, "a", 1, "remove");
    expect(removed).toEqual({ b: 1 });
    // Başka kemik yoksa nokta yerinde kalmaya başlar.
    expect(paintWeight({ a: 1 }, "a", 0.25, "remove")).toEqual({ a: 0.75 });
    expect(paintWeight({}, "a", 0.3, "add")).toEqual({ a: 0.3 });
  });
});

describe("esnek bağlama", () => {
  /**
   * Üst kol (0,0)→(100,0), alt kol onun ucundan 100 birim; kolun çevresi y = ±10'da noktalar.
   * Etki alanı 50 (boyun yarısı).
   */
  function arm() {
    const upper = createBone({ length: 100 }, "ust");
    const lower = createBone({ parentId: "ust", x: 100, length: 100 }, "alt");
    const xs = [0, 50, 80, 100, 120, 150, 200];
    const outline = [
      ...xs.map((x) => createPoint(x, -10, `a${x}`)),
      ...[...xs].reverse().map((x) => createPoint(x, 10, `b${x}`)),
    ];
    const child = {
      ...createVectorLayer("Kol"),
      id: "kol",
      shapes: [createShape(outline, {}, true)],
    };
    const rig: BoneLayer = {
      ...createBoneLayer("İskelet"),
      id: "iskelet",
      bones: [upper, lower],
      children: [child],
    };
    let doc: KareDocument = { ...createDocument(), layers: [rig] };
    doc = flexiBindLayer(doc, "kol", null).apply(doc);
    return doc;
  }

  function pointsAt(doc: KareDocument, frame: number) {
    const layer = evaluate(doc, frame).layers.find((l) => l.kind === "vector");
    if (layer?.kind !== "vector") throw new Error("vektör yok");
    return new Map(layer.shapes[0]?.contours[0]?.points.map((p) => [p.id, p]) ?? []);
  }

  const at = (points: Map<string, { x: number; y: number }>, id: string) => {
    const p = points.get(id);
    if (!p) throw new Error(`nokta yok: ${id}`);
    return p;
  };

  /** Doğrusal karışımda uzak kemiklerin küçük etkisi kalır; birkaç birimlik tolerans. */
  function expectNear(p: { x: number; y: number }, x: number, y: number, tolerance = 1) {
    expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(tolerance);
  }

  it("dinlenme duruşunda şekil yerinde kalır", () => {
    const points = pointsAt(arm(), 0);
    expect(at(points, "a150").x).toBeCloseTo(150, 9);
    expect(at(points, "a150").y).toBeCloseTo(-10, 9);
  });

  it("dirsek bükülünce uçlar kemiğiyle gider, eklem yumuşakça bükülür ve çökmez", () => {
    let doc = arm();
    doc = setBoneValues(doc, "iskelet", "alt", { angle: 90 }, 10).apply(doc);
    const points = pointsAt(doc, 10);
    // Alt kolun ucu (200, ±10) → eklem etrafında 90°: (100 ∓ 10, 100).
    expectNear(at(points, "a200"), 110, 100);
    // Üst kolun başı yerinde.
    expectNear(at(points, "a0"), 0, -10);
    // Eklemde iki kemiğin ortası: (95, 5) ve (105, -5).
    expect(at(points, "b100").x).toBeCloseTo(95, 6);
    expect(at(points, "b100").y).toBeCloseTo(5, 6);
    // Kolun kalınlığı eklemde de makul kalır (çökmez).
    const thickness = Math.hypot(
      at(points, "a100").x - at(points, "b100").x,
      at(points, "a100").y - at(points, "b100").y,
    );
    expect(thickness).toBeGreaterThan(12);
    // Komşu noktalar arasında sıçrama yok: dış kenar en fazla %50 esner, iç kenar çökmez.
    const xs = [0, 50, 80, 100, 120, 150, 200];
    for (const side of ["a", "b"]) {
      for (let i = 1; i < xs.length; i++) {
        const a = at(points, `${side}${xs[i - 1]}`);
        const b = at(points, `${side}${xs[i]}`);
        const rest = (xs[i] ?? 0) - (xs[i - 1] ?? 0);
        const step = Math.hypot(b.x - a.x, b.y - a.y);
        expect(step).toBeLessThan(rest * 1.5);
        expect(step).toBeGreaterThan(rest * 0.3);
      }
    }
  });

  it("yalnızca seçili kemiklere esnek bağlama; kemik silinince bağ temizlenir", () => {
    let doc = arm();
    doc = flexiBindLayer(doc, "kol", ["alt"]).apply(doc);
    doc = setBoneValues(doc, "iskelet", "ust", { angle: 90 }, 10).apply(doc);
    // Üst kol katmanı etkilemez; alt kol (üst kolun çocuğu olarak) döner ve şekli taşır.
    const points = pointsAt(doc, 10);
    expectNear(at(points, "a0"), 10, 0);
    doc = deleteBone(doc, "iskelet", "alt").apply(doc);
    expect((findLayer(doc, "iskelet") as BoneLayer).flexiBindings).toEqual({});
  });

  it("etki alanı 0 olan kemik noktaları etkilemez", () => {
    let doc = arm();
    doc = updateBone(doc, "iskelet", "alt", { strength: 0 }).apply(doc);
    doc = setBoneValues(doc, "iskelet", "alt", { angle: 90 }, 10).apply(doc);
    const points = pointsAt(doc, 10);
    expect(at(points, "a200").x).toBeCloseTo(200, 6);
  });

  it("katı ve esnek katman bağı birbirini kaldırır", () => {
    let doc = arm();
    doc = bindLayer(doc, "kol", "ust").apply(doc);
    const rig = () => findLayer(doc, "iskelet") as BoneLayer;
    expect(rig().flexiBindings).toEqual({});
    expect(rig().layerBindings).toEqual({ kol: "ust" });
    doc = flexiBindLayer(doc, "kol", null).apply(doc);
    expect(rig().layerBindings).toEqual({});
    expect(rig().flexiBindings).toEqual({ kol: null });
    doc = flexiBindLayer(doc, "kol", undefined).apply(doc);
    expect(rig().flexiBindings).toEqual({});
  });

  it("boyanmış ağırlık otomatiğin, katı bağ boyanmışın önüne geçer", () => {
    let doc = arm();
    doc = setPointWeights(doc, "kol", new Map([["a200", { ust: 1 }]])).apply(doc);
    doc = setBoneValues(doc, "iskelet", "alt", { angle: 90 }, 10).apply(doc);
    expect(at(pointsAt(doc, 10), "a200").x).toBeCloseTo(200, 6);
    const layer = evaluate(doc, 10).layers.find((l) => l.kind === "vector");
    expect(layer?.kind === "vector" && layer.boneWeights.get("a200")).toEqual({ ust: 1 });

    // Katı bağlama boyanmış ağırlığı siler; boyamak katı bağı kaldırır.
    doc = bindPoints(doc, "kol", ["a200"], "alt").apply(doc);
    expect((findLayer(doc, "iskelet") as BoneLayer).pointWeights).toEqual({});
    doc = setPointWeights(doc, "kol", new Map([["a200", { ust: 1 }]])).apply(doc);
    expect((findLayer(doc, "iskelet") as BoneLayer).pointBindings).toEqual({});
    doc = clearPointWeights(doc, "kol", ["a200"]).apply(doc);
    expect((findLayer(doc, "iskelet") as BoneLayer).pointWeights).toEqual({});
  });

  it("kemik silinince boyanmış ağırlıklardan çıkar", () => {
    let doc = arm();
    doc = setPointWeights(doc, "kol", new Map([["a100", { ust: 0.5, alt: 0.5 }]])).apply(doc);
    doc = deleteBone(doc, "iskelet", "alt").apply(doc);
    expect((findLayer(doc, "iskelet") as BoneLayer).pointWeights).toEqual({ a100: { ust: 0.5 } });
  });

  it("kopyalanan iskelette esnek bağ ve ağırlıklar yeni kimliklere taşınır", () => {
    let doc = arm();
    doc = setPointWeights(doc, "kol", new Map([["a100", { alt: 1 }]])).apply(doc);
    const clip = copyLayer(doc, "iskelet");
    if (!clip) throw new Error("pano boş");
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const pasted = findLayer(command.apply(doc), layerId) as BoneLayer;
    const childId = pasted.children[0]?.id ?? "";
    expect(pasted.flexiBindings).toEqual({ [childId]: null });
    const [[pointId, weights]] = Object.entries(pasted.pointWeights ?? {}) as [
      [string, Record<string, number>],
    ];
    expect(pointId).not.toBe("a100");
    expect(Object.keys(weights)).toEqual([pasted.bones[1]?.id]);
  });

  it("ağırlıklar katman dönüşümü uygulanmış dinlenme konumundan hesaplanır", () => {
    let doc = arm();
    const rig = findLayer(doc, "iskelet") as BoneLayer;
    const moved = rig.children.map((c) => ({ ...c, transform: { ...c.transform, x: 30 } }));
    doc = { ...doc, layers: [{ ...rig, children: moved }] };
    expectNear(at(pointsAt(doc, 0), "a150"), 150, -10, 1e-6);
    // a150 iskelette (180, -10), alt kolda. Alt kol eklem etrafında 90° döner: (110, 80);
    // katmanın kendi koordinatında 30 birim solda.
    doc = setBoneValues(doc, "iskelet", "alt", { angle: 90 }, 10).apply(doc);
    expectNear(at(pointsAt(doc, 10), "a150"), 80, 80, 3);
  });
});
