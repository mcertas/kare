import { describe, expect, it } from "vitest";
import {
  addLayer,
  bakeBoneConstraints,
  boneEnds,
  copyLayer,
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createVectorLayer,
  evaluate,
  findLayer,
  getChannel,
  matrixAngle,
  pasteLayer,
  setBoneConstraints,
  setBonePathPosition,
  setLayerValues,
  type BoneLayer,
  type KareDocument,
  type PathConstraint,
} from "../src";

// Yol kısıtı (v2.15): kemik zinciri bir vektör yolu boyunca.

/** Yol: (0,0)→(400,0) düz çizgi; üç kemikli zincir, her biri 100. */
function snake(path = { x: 0, y: 0 }): KareDocument {
  const line = {
    ...createShape([createPoint(0, 0, "a"), createPoint(400, 0, "b")]),
    id: "line",
  };
  const base = createVectorLayer("Track");
  const track = {
    ...base,
    id: "track",
    shapes: [line],
    transform: { ...base.transform, ...path },
  };
  const rig: BoneLayer = {
    ...createBoneLayer("Rig", [track]),
    id: "rig",
    bones: [
      createBone({ x: 50, y: 200, angle: 90, length: 100 }, "b1"),
      createBone({ parentId: "b1", x: 100, length: 100 }, "b2"),
      createBone({ parentId: "b2", x: 100, length: 100 }, "b3"),
    ],
  };
  return { ...createDocument({ duration: 10 }), layers: [rig] };
}

const constraint = (extra: Partial<PathConstraint> = {}): PathConstraint => ({
  layerId: "track",
  shapeId: "line",
  chain: 3,
  position: 0,
  rotate: 1,
  ...extra,
});

function withPath(doc: KareDocument, extra: Partial<PathConstraint> = {}): KareDocument {
  return setBoneConstraints(doc, "rig", "b3", { path: constraint(extra) }).apply(doc);
}

function bone(doc: KareDocument, frame: number, id: string) {
  const rig = evaluate(doc, frame).layers.find((l) => l.kind === "bone");
  if (rig?.kind !== "bone") throw new Error("rig");
  const b = rig.bones.find((x) => x.id === id);
  if (!b) throw new Error(id);
  return { ...b, ...boneEnds(b.matrix, b.values.length) };
}

describe("yol kısıtı", () => {
  it("zincir yolun başından başlayarak boylarıyla dizilir", () => {
    const doc = withPath(snake());
    for (const [i, id] of ["b1", "b2", "b3"].entries()) {
      const b = bone(doc, 0, id);
      expect(b.origin.x).toBeCloseTo(i * 100, 3);
      expect(b.origin.y).toBeCloseTo(0, 3);
      expect(matrixAngle(b.matrix)).toBeCloseTo(0, 3);
    }
  });

  it("konum zinciri yolda ilerletir; açık yolun sonunda durur", () => {
    const doc = withPath(snake(), { position: 0.25 });
    expect(bone(doc, 0, "b1").origin.x).toBeCloseTo(100, 3);
    const far = withPath(snake(), { position: 0.9 });
    expect(bone(far, 0, "b1").origin.x).toBeCloseTo(360, 3);
    expect(bone(far, 0, "b3").origin.x).toBeCloseTo(400, 3);
  });

  it("konum canlandırılır: 0. karede kayıt, sonra kanal", () => {
    let doc = withPath(snake());
    doc = setBonePathPosition(doc, "rig", "b3", 0.1, 0).apply(doc);
    const rig = findLayer(doc, "rig") as BoneLayer;
    expect(rig.bones[2]?.constraints?.path?.position).toBe(0.1);
    doc = setBonePathPosition(doc, "rig", "b3", 0.5, 8, "linear").apply(doc);
    expect(
      getChannel(doc.animation, { kind: "bone", boneId: "b3", property: "path" }),
    ).toBeDefined();
    expect(bone(doc, 0, "b1").origin.x).toBeCloseTo(40, 3);
    expect(bone(doc, 8, "b1").origin.x).toBeCloseTo(200, 3);
    expect(bone(doc, 4, "b1").origin.x).toBeCloseTo(120, 3);
  });

  it("döndürme oranı 0 iken kemikler yerine gider ama dönmez", () => {
    const doc = withPath(snake(), { rotate: 0 });
    const b1 = bone(doc, 0, "b1");
    expect(b1.origin.x).toBeCloseTo(0, 3);
    expect(matrixAngle(b1.matrix)).toBeCloseTo(90, 3);
  });

  it("yol katmanı taşınırsa ve canlandırılırsa zincir izler", () => {
    let doc = withPath(snake({ x: 10, y: 20 }));
    expect(bone(doc, 0, "b1").origin.y).toBeCloseTo(20, 3);
    doc = setLayerValues(doc, "track", { y: 120 }, 6, "Move", "linear").apply(doc);
    expect(bone(doc, 6, "b2").origin.y).toBeCloseTo(120, 3);
  });

  it("kapalı yolda sarar", () => {
    const square = {
      ...createShape(
        [
          createPoint(0, 0, "p1"),
          createPoint(100, 0, "p2"),
          createPoint(100, 100, "p3"),
          createPoint(0, 100, "p4"),
        ],
        {},
        true,
      ),
      id: "sq",
    };
    let doc = snake();
    doc = addLayer(
      doc,
      { ...createVectorLayer("Loop"), id: "loop", shapes: [square] },
      "rig",
      0,
    ).apply(doc);
    doc = setBoneConstraints(doc, "rig", "b1", {
      path: { layerId: "loop", shapeId: "sq", chain: 1, position: 1.25, rotate: 1 },
    }).apply(doc);
    const b1 = bone(doc, 0, "b1");
    expect(b1.origin.x).toBeCloseTo(100, 3);
    expect(b1.origin.y).toBeCloseTo(0, 3);
    expect(matrixAngle(b1.matrix)).toBeCloseTo(90, 3);
  });

  it("olmayan yol reddedilir; kısıt kalkınca konum kanalı da kalkar", () => {
    expect(() => withPath(snake(), { shapeId: "nope" })).toThrow();
    let doc = withPath(snake());
    doc = setBonePathPosition(doc, "rig", "b3", 0.5, 5).apply(doc);
    doc = setBoneConstraints(doc, "rig", "b3", undefined).apply(doc);
    expect(doc.animation.bones["b3"]?.path).toBeUndefined();
  });

  it("kopyada yol yeni katman ve şekle taşınır", () => {
    const doc = withPath(snake(), { position: 0.25 });
    const clip = copyLayer(doc, "rig");
    if (!clip) throw new Error("clip");
    const { command, layerId } = pasteLayer(doc, clip, null, 1);
    const pasted = command.apply(doc);
    const copy = findLayer(pasted, layerId) as BoneLayer;
    const path = copy.bones.find((b) => b.constraints?.path)?.constraints?.path;
    const track = copy.children[0];
    expect(path?.layerId).toBe(track?.id);
    expect(path?.layerId).not.toBe("track");
    expect(track?.type === "vector" && track.shapes[0]?.id).toBe(path?.shapeId);
    const first = copy.bones.find((b) => b.parentId === null);
    const resolved = evaluate(pasted, 0).layers.find((l) => l.id === layerId);
    const b = resolved?.kind === "bone" ? resolved.bones.find((x) => x.id === first?.id) : null;
    expect(b && boneEnds(b.matrix, 0).origin.x).toBeCloseTo(100, 3);
  });

  it("pişirilince görünüm aynı kalır, kısıt ve konum kanalı kalkar", () => {
    let doc = withPath(snake());
    doc = setBonePathPosition(doc, "rig", "b3", 0.5, 9, "linear").apply(doc);
    const before = [0, 4, 9].map((f) => bone(doc, f, "b2").origin);
    const baked = bakeBoneConstraints(doc, "rig").apply(doc);
    expect(baked.animation.bones["b3"]?.path).toBeUndefined();
    [0, 4, 9].forEach((f, i) => {
      const o = bone(baked, f, "b2").origin;
      expect(o.x).toBeCloseTo(before[i]?.x ?? NaN, 1);
      expect(o.y).toBeCloseTo(before[i]?.y ?? NaN, 1);
    });
  });
});
