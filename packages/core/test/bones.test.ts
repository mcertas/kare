import { transformPoint, type Mat2D } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  addBone,
  addLayer,
  addShape,
  autoBindPoints,
  bindLayer,
  bindPoints,
  canMoveBone,
  copyLayer,
  copyShapes,
  createPoint,
  createShape,
  pasteLayer,
  pasteShapes,
  boneEnds,
  canReparentBone,
  createBone,
  createBoneLayer,
  createDocument,
  createVectorLayer,
  deleteBone,
  evaluate,
  findLayer,
  moveBone,
  reparentBone,
  restBoneMatrices,
  setBoneValues,
  solveBones,
  baseBoneValues,
  updateBone,
  type Bone,
  type BoneLayer,
  type KareDocument,
  type ResolvedBoneLayer,
  type VectorLayer,
} from "../src";

/** Yaklaşık eşitlik (kayan nokta hataları için). */
function expectPoint(actual: { x: number; y: number }, x: number, y: number) {
  expect(actual.x).toBeCloseTo(x, 6);
  expect(actual.y).toBeCloseTo(y, 6);
}

/** Matris yoksa testi düşürür; varsa kemiğin uçlarını verir. */
function endsOf(m: Mat2D | undefined, length = 10) {
  if (!m) throw new Error("matris yok");
  return boneEnds(m, length);
}

/** Her biri 10 birim, birbirinin ucundan başlayan `count` kemiklik zincir (x ekseni boyunca). */
function chain(count: number): Bone[] {
  return Array.from({ length: count }, (_, i) =>
    createBone(
      { name: `b${i}`, parentId: i === 0 ? null : `b${i - 1}`, x: i === 0 ? 0 : 10, length: 10 },
      `b${i}`,
    ),
  );
}

function docWithBones(bones: Bone[]): { doc: KareDocument; layerId: string } {
  const layer: BoneLayer = { ...createBoneLayer("İskelet"), bones };
  return { doc: { ...createDocument(), layers: [layer] }, layerId: layer.id };
}

function bonesOf(doc: KareDocument, layerId: string): readonly Bone[] {
  const layer = findLayer(doc, layerId);
  return layer?.type === "bone" ? layer.bones : [];
}

function resolvedBones(doc: KareDocument, frame = 0): ResolvedBoneLayer {
  const layer = evaluate(doc, frame).layers.find((l) => l.kind === "bone");
  if (layer?.kind !== "bone") throw new Error("kemik katmanı yok");
  return layer;
}

describe("ileri kinematik", () => {
  it("10 kemiklik zincir: her kemik 9° dönünce uç noktası çember yayı boyunca gider", () => {
    const bones = chain(10).map((b) => ({ ...b, angle: 9 }));
    const matrices = solveBones(bones, baseBoneValues);
    // Her kemik bir öncekine göre 9° döner; i. kemiğin dünya açısı 9·(i+1)°.
    let x = 0;
    let y = 0;
    for (let i = 0; i < 10; i++) {
      const m = matrices.get(`b${i}`);
      if (!m) throw new Error("matris yok");
      const { origin, tip } = boneEnds(m, 10);
      expectPoint(origin, x, y);
      const rad = (9 * (i + 1) * Math.PI) / 180;
      x += 10 * Math.cos(rad);
      y += 10 * Math.sin(rad);
      expectPoint(tip, x, y);
    }
  });

  it("ebeveyn dönünce çocuklar birlikte döner, ebeveynin ucu değişmez", () => {
    const bones = chain(3);
    const rest = solveBones(bones, baseBoneValues);
    const turned = solveBones(
      bones.map((b) => (b.id === "b0" ? { ...b, angle: 90 } : b)),
      baseBoneValues,
    );
    expectPoint(endsOf(rest.get("b2")).tip, 30, 0);
    expectPoint(endsOf(turned.get("b2")).tip, 0, 30);
    expectPoint(endsOf(turned.get("b0")).origin, 0, 0);
  });

  it("ölçek çocuklara geçer", () => {
    const bones = chain(2).map((b) => (b.id === "b0" ? { ...b, scale: 2 } : b));
    const m = solveBones(bones, baseBoneValues).get("b1");
    if (!m) throw new Error("matris yok");
    expectPoint(transformPoint(m, { x: 10, y: 0 }), 40, 0);
  });

  it("ebeveyni olmayan veya döngüdeki kemik kök sayılır (bozuk veride çökmez)", () => {
    const bones = [
      createBone({ parentId: "yok", x: 5 }, "a"),
      createBone({ parentId: "c", x: 1 }, "b"),
      createBone({ parentId: "b", x: 1 }, "c"),
    ];
    const matrices = solveBones(bones, baseBoneValues);
    expect(matrices.size).toBe(3);
    expectPoint(endsOf(matrices.get("a"), 0).origin, 5, 0);
  });
});

describe("evaluate", () => {
  it("kemik kanalları ara karelerde karışır ve sahneye yansır", () => {
    const { doc, layerId } = docWithBones(chain(2));
    let d = setBoneValues(doc, layerId, "b0", { angle: 90 }, 10).apply(doc);
    // 0. karede kayıtlı değer, 10. karede 90°: 5. karede doğrusal olmayan geçişle arada.
    expect(resolvedBones(d, 0).bones[0]?.values.angle).toBe(0);
    expect(resolvedBones(d, 10).bones[0]?.values.angle).toBe(90);
    const mid = resolvedBones(d, 5).bones[0]?.values.angle ?? 0;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(90);
    // Dinlenme duruşu kanallardan etkilenmez.
    d = setBoneValues(d, layerId, "b0", { angle: 45 }, 0).apply(d);
    const b1 = resolvedBones(d, 10).bones[1];
    expectPoint(endsOf(b1?.restMatrix).tip, 20, 0);
  });

  it("kemik katmanının alt katmanları sahnede yer alır", () => {
    const { doc, layerId } = docWithBones([]);
    const d = addLayer(doc, createVectorLayer("Kol"), layerId, 0).apply(doc);
    const scene = evaluate(d, 0);
    expect(scene.layers.map((l) => l.kind)).toEqual(["bone", "vector"]);
    expect(scene.layers[1]?.parentId).toBe(layerId);
  });
});

describe("kemik komutları", () => {
  it("ekleme ve silme geri alınabilir", () => {
    const { doc, layerId } = docWithBones([]);
    const add = addBone(doc, layerId, createBone({}, "yeni"));
    const added = add.apply(doc);
    expect(bonesOf(added, layerId).map((b) => b.id)).toEqual(["yeni"]);
    expect(bonesOf(add.revert(added), layerId)).toEqual([]);
  });

  it("silinen kemiğin çocukları dedesine bağlanır ve yerinde kalır", () => {
    const bones = chain(3).map((b) => ({ ...b, angle: 30 }));
    const { doc, layerId } = docWithBones(bones);
    const before = endsOf(restBoneMatrices(bones).get("b2")).tip;
    const d = deleteBone(doc, layerId, "b1").apply(doc);
    const after = bonesOf(d, layerId);
    expect(after.map((b) => b.id)).toEqual(["b0", "b2"]);
    expect(after[1]?.parentId).toBe("b0");
    expectPoint(endsOf(restBoneMatrices(after).get("b2")).tip, before.x, before.y);
  });

  it("ebeveyn değiştirmek dinlenme duruşunu korur ve geri alınabilir", () => {
    const bones = [
      ...chain(2).map((b) => ({ ...b, angle: 20 })),
      createBone({ x: 50, y: 50, angle: -40, length: 10 }, "ayrı"),
    ];
    const { doc, layerId } = docWithBones(bones);
    const before = endsOf(restBoneMatrices(bones).get("ayrı"));
    const command = reparentBone(doc, layerId, "ayrı", "b1");
    const d = command.apply(doc);
    const moved = bonesOf(d, layerId);
    expect(moved.find((b) => b.id === "ayrı")?.parentId).toBe("b1");
    const after = endsOf(restBoneMatrices(moved).get("ayrı"));
    expectPoint(after.origin, before.origin.x, before.origin.y);
    expectPoint(after.tip, before.tip.x, before.tip.y);
    expect(command.revert(d)).toEqual(doc);
  });

  it("kemik kendi alt kemiğine bağlanamaz", () => {
    const bones = chain(3);
    expect(canReparentBone(bones, "b0", "b2")).toBe(false);
    expect(canReparentBone(bones, "b0", "b0")).toBe(false);
    expect(canReparentBone(bones, "b2", null)).toBe(true);
    const { doc, layerId } = docWithBones(bones);
    expect(() => reparentBone(doc, layerId, "b0", "b2")).toThrow();
  });

  it("otomatik anahtar: 0. karede kayıtlı değer, sonraki karede kanal", () => {
    const { doc, layerId } = docWithBones(chain(1));
    const d0 = setBoneValues(doc, layerId, "b0", { length: 25 }, 0).apply(doc);
    expect(bonesOf(d0, layerId)[0]?.length).toBe(25);
    expect(d0.animation.bones).toEqual({});
    const d5 = setBoneValues(d0, layerId, "b0", { length: 40 }, 5).apply(d0);
    expect(bonesOf(d5, layerId)[0]?.length).toBe(25);
    expect(d5.animation.bones["b0"]?.length?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, 25],
      [5, 40],
    ]);
  });

  it("ad, renk ve gizlilik değişir", () => {
    const { doc, layerId } = docWithBones(chain(1));
    const d = updateBone(doc, layerId, "b0", { name: "Kol", hidden: true }).apply(doc);
    expect(bonesOf(d, layerId)[0]).toMatchObject({ name: "Kol", hidden: true });
  });
});

describe("bağlama", () => {
  /** (0,0)'dan sağa 100 birimlik tek kemik ve iskeletin içinde bir vektör katmanı. */
  function rigged() {
    const bone = createBone({ length: 100 }, "kol");
    const shape = createShape([createPoint(50, 0, "p1"), createPoint(200, 0, "p2")]);
    const child = { ...createVectorLayer("Çizim"), id: "cizim", shapes: [shape] };
    const rig: BoneLayer = {
      ...createBoneLayer("İskelet"),
      id: "iskelet",
      bones: [bone],
      children: [child],
    };
    const doc: KareDocument = { ...createDocument(), layers: [rig] };
    return { doc, rigId: rig.id, layerId: child.id };
  }

  function vectorAt(doc: KareDocument, frame: number) {
    const layer = evaluate(doc, frame).layers.find((l) => l.kind === "vector");
    if (layer?.kind !== "vector") throw new Error("vektör yok");
    return layer;
  }

  const pointsOf = (doc: KareDocument, frame: number) =>
    vectorAt(doc, frame).shapes[0]?.contours[0]?.points ?? [];

  it("bağlı nokta kemikle döner, bağsız nokta yerinde kalır", () => {
    const { doc, layerId } = rigged();
    let d = bindPoints(doc, layerId, ["p1"], "kol").apply(doc);
    d = setBoneValues(d, "iskelet", "kol", { angle: 90 }, 10).apply(d);
    const [p1, p2] = pointsOf(d, 10);
    expectPoint(p1 ?? { x: NaN, y: NaN }, 0, 50);
    expectPoint(p2 ?? { x: NaN, y: NaN }, 200, 0);
    // Dinlenme duruşunda (0. kare) bağlı nokta yerinde.
    expectPoint(pointsOf(d, 0)[0] ?? { x: NaN, y: NaN }, 50, 0);
    expect(vectorAt(d, 10).pointDeforms.has("p1")).toBe(true);
  });

  it("bağlı katman bütün olarak kemikle döner", () => {
    const { doc, layerId } = rigged();
    let d = bindLayer(doc, layerId, "kol").apply(doc);
    d = setBoneValues(d, "iskelet", "kol", { angle: 90 }, 10).apply(d);
    const m = vectorAt(d, 10).matrix;
    expectPoint(transformPoint(m, { x: 200, y: 0 }), 0, 200);
  });

  it("en yakın kemiğe otomatik bağlama ve kemik silinince bağın kalkması", () => {
    const { doc, layerId, rigId } = rigged();
    const second = createBone({ x: 0, y: 300, length: 100 }, "bacak");
    let d = addBone(doc, rigId, second).apply(doc);
    d = addShape(d, layerId, createShape([createPoint(10, 290, "p3")])).apply(d);
    d = autoBindPoints(d, layerId).apply(d);
    const rig = () => findLayer(d, rigId) as BoneLayer;
    expect(rig().pointBindings).toEqual({ p1: "kol", p2: "kol", p3: "bacak" });
    d = deleteBone(d, rigId, "kol").apply(d);
    expect(rig().pointBindings).toEqual({ p3: "bacak" });
  });

  it("bağı kaldırma ve iskelet dışındaki katmanı bağlamaya çalışma", () => {
    const { doc, layerId } = rigged();
    let d = bindPoints(doc, layerId, ["p1", "p2"], "kol").apply(doc);
    d = bindPoints(d, layerId, ["p2"], null).apply(d);
    expect((findLayer(d, "iskelet") as BoneLayer).pointBindings).toEqual({ p1: "kol" });
    const plain = createDocument();
    expect(() => bindLayer(plain, plain.layers[0]?.id ?? "", null)).toThrow();
  });

  it("iskeleti kopyalayıp yapıştırınca bağlamalar yeni kimliklere taşınır", () => {
    const { doc, layerId, rigId } = rigged();
    const d = bindPoints(doc, layerId, ["p1"], "kol").apply(doc);
    const clip = copyLayer(d, rigId);
    if (!clip) throw new Error("pano boş");
    const { command, layerId: pastedId } = pasteLayer(d, clip, null, 1);
    const pasted = findLayer(command.apply(d), pastedId) as BoneLayer;
    const [[pointId, boneId]] = Object.entries(pasted.pointBindings ?? {}) as [[string, string]];
    expect(pointId).not.toBe("p1");
    expect(boneId).toBe(pasted.bones[0]?.id);
    expect(boneId).not.toBe("kol");
  });

  it("iskeletin içinde şekil kopyalayıp yapıştırınca noktaların bağları da kopyalanır (v2.7)", () => {
    const { doc, layerId } = rigged();
    let d = bindPoints(doc, layerId, ["p1"], "kol").apply(doc);
    d = {
      ...d,
      layers: d.layers.map((l) =>
        l.type === "bone" ? { ...l, pointWeights: { p2: { kol: 0.5 } } } : l,
      ),
    };
    const shapeId = (findLayer(d, layerId) as VectorLayer).shapes[0]?.id ?? "";
    const clip = copyShapes(d, layerId, new Set([shapeId]));
    const { command, pointIds } = pasteShapes(d, layerId, clip, { x: 20, y: 20 });
    const next = command.apply(d);
    const rig = findLayer(next, "iskelet") as BoneLayer;
    const [newP1, newP2] = pointIds;
    expect(rig.pointBindings).toEqual({ p1: "kol", [newP1 ?? ""]: "kol" });
    expect(rig.pointWeights).toEqual({ p2: { kol: 0.5 }, [newP2 ?? ""]: { kol: 0.5 } });
    // Kopya da kemikle döner.
    const turned = setBoneValues(next, "iskelet", "kol", { angle: 90 }, 10).apply(next);
    expect(vectorAt(turned, 10).pointDeforms.has(newP1 ?? "")).toBe(true);
  });

  it("başka iskelete ya da iskelet dışına yapıştırılan şekillerin bağı yok (v2.7)", () => {
    const { doc, layerId } = rigged();
    const d0 = bindPoints(doc, layerId, ["p1"], "kol").apply(doc);
    const outside = { ...createVectorLayer("Dış"), id: "dis" };
    const d = { ...d0, layers: [...d0.layers, outside] };
    const shapeId = (findLayer(d, layerId) as VectorLayer).shapes[0]?.id ?? "";
    const clip = copyShapes(d, layerId, new Set([shapeId]));
    const next = pasteShapes(d, "dis", clip).command.apply(d);
    expect((findLayer(next, "iskelet") as BoneLayer).pointBindings).toEqual({ p1: "kol" });
  });
});

describe("kemik listesinde sürükle-bırak", () => {
  it("içine bırakınca çocuğu olur ve yerinde kalır; geri alınabilir", () => {
    const bones = [
      createBone({ length: 10 }, "a"),
      createBone({ x: 50, y: 20, angle: 30, length: 10 }, "b"),
    ];
    const { doc, layerId } = docWithBones(bones);
    const before = endsOf(restBoneMatrices(bones).get("b"));
    const command = moveBone(doc, layerId, "b", "a", "into");
    const d = command.apply(doc);
    const moved = bonesOf(d, layerId);
    expect(moved.find((b) => b.id === "b")?.parentId).toBe("a");
    const after = endsOf(restBoneMatrices(moved).get("b"));
    expectPoint(after.tip, before.tip.x, before.tip.y);
    expect(command.revert(d)).toEqual(doc);
  });

  it("üstüne/altına bırakınca hedefin kardeşi olur ve sırası değişir", () => {
    const { doc, layerId } = docWithBones([...chain(2), createBone({}, "c")]);
    // c, b1'in üstüne: b0'ın çocuğu olur ve dizide b1'den önce gelir.
    const d = moveBone(doc, layerId, "c", "b1", "above").apply(doc);
    expect(bonesOf(d, layerId).map((b) => [b.id, b.parentId])).toEqual([
      ["b0", null],
      ["c", "b0"],
      ["b1", "b0"],
    ]);
    // b1'i kökteki b0'ın altına: kök olur.
    const e = moveBone(d, layerId, "b1", "b0", "below").apply(d);
    expect(bonesOf(e, layerId).find((b) => b.id === "b1")?.parentId).toBeNull();
  });

  it("kendi alt kemiğine taşınamaz", () => {
    const bones = chain(3);
    expect(canMoveBone(bones, "b0", "b2", "into")).toBe(false);
    expect(canMoveBone(bones, "b0", "b2", "above")).toBe(false);
    expect(canMoveBone(bones, "b2", "b0", "into")).toBe(true);
  });
});
