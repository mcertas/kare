import { transformPoint, type Mat2D } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  addBone,
  addLayer,
  boneEnds,
  canReparentBone,
  createBone,
  createBoneLayer,
  createDocument,
  createVectorLayer,
  deleteBone,
  evaluate,
  findLayer,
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
