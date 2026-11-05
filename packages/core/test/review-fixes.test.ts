import { describe, expect, it } from "vitest";
import {
  addComp,
  addShape,
  applyComp,
  bindLayer,
  copyLayer,
  copyShapes,
  createAction,
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createSwitchLayer,
  createVectorLayer,
  deleteBone,
  deleteLayer,
  evaluate,
  findLayer,
  pasteLayer,
  pasteShapes,
  sampleCurve,
  setBoneParentAt,
  setBoneValues,
  setKeysInterpolation,
  setShapeStyle,
  weldPoints,
  withAutoPivot,
  wrapInWarpLayer,
  type KareDocument,
  type ResolvedBoneLayer,
  type ResolvedSwitchLayer,
  type ResolvedVectorLayer,
  type VectorLayer,
} from "../src";

// v1.9.1 gözden geçirmesinde bulunan çekirdek hatalarının testleri.

const pt = (x: number, y: number, id?: string) => createPoint(x, y, id);

describe("katman zamanı ve smart bone", () => {
  it("sürücü kemik, kemik katmanının kendi karesinde okunur", () => {
    const vec = {
      ...createVectorLayer("v"),
      shapes: [createShape([pt(0, 0, "p1"), pt(10, 0, "p2")])],
    };
    const rig = {
      ...createBoneLayer("rig", [vec]),
      bones: [createBone({ angle: 0 }, "b1")],
      timing: { offset: 10, speed: 1 },
    };
    let doc: KareDocument = { ...createDocument(), layers: [rig] };
    doc = setBoneValues(doc, rig.id, "b1", { angle: 90 }, 10).apply(doc);
    const action = createAction("a", { boneId: "b1", from: 0, to: 90 });
    const points = {
      p1: {
        keys: [
          { frame: 0, value: { x: 0, y: 0 }, interpolation: "linear" },
          { frame: 24, value: { x: 100, y: 0 }, interpolation: "linear" },
        ],
      },
    };
    doc = { ...doc, actions: [{ ...action, animation: { ...action.animation, points } }] };
    const at = (frame: number) => {
      const scene = evaluate(doc, frame);
      const bone = (scene.layers.find((l) => l.kind === "bone") as ResolvedBoneLayer).bones[0];
      const v = scene.layers.find((l) => l.kind === "vector") as ResolvedVectorLayer;
      return { angle: bone?.values.angle, offset: v.pointOffsets.get("p1")?.x ?? 0 };
    };
    // Ana kare 10 = kemik katmanının 0. karesi: kemik 0°, aksiyon etkisiz.
    expect(at(10)).toEqual({ angle: 0, offset: 0 });
    // Ana kare 20 = yerel 10: kemik 90°, aksiyon tam.
    expect(at(20).angle).toBeCloseTo(90);
    expect(at(20).offset).toBeCloseTo(100);
  });
});

describe("warp ile sarmalama", () => {
  it("switch'in görünen alt katmanı aynı kalır", () => {
    const a = { ...createVectorLayer("A"), shapes: [createShape([pt(0, 0), pt(10, 10)])] };
    const b = { ...createVectorLayer("B"), shapes: [createShape([pt(0, 0), pt(10, 10)])] };
    const sw = { ...createSwitchLayer("sw", [a, b]), current: a.id };
    let doc: KareDocument = { ...createDocument(), layers: [sw] };
    const { command, layerId } = wrapInWarpLayer(doc, a.id, "W");
    doc = command.apply(doc);
    const scene = evaluate(doc, 0);
    const resolved = scene.layers.find((l) => l.kind === "switch") as ResolvedSwitchLayer;
    expect(resolved.activeChildId).toBe(layerId);
    expect(scene.layers.find((l) => l.id === a.id)?.visible).toBe(true);
  });

  it("katmanı gösteren layer comp sarmalayan warp katmanını da gösterir", () => {
    const a = { ...createVectorLayer("A"), shapes: [createShape([pt(0, 0), pt(10, 10)])] };
    let doc: KareDocument = { ...createDocument(), layers: [a] };
    doc = addComp(doc, "c", "comp1").apply(doc);
    doc = wrapInWarpLayer(doc, a.id, "W").command.apply(doc);
    const shown = applyComp(doc, "comp1").apply(doc);
    expect(evaluate(shown, 0).layers.find((l) => l.id === a.id)?.visible).toBe(true);
  });
});

describe("pano", () => {
  it("iskelet içinde kopyalanan katman kemik bağını korur", () => {
    const arm = { ...createVectorLayer("arm"), shapes: [createShape([pt(0, 0), pt(100, 0)])] };
    const rig = { ...createBoneLayer("rig", [arm]), bones: [createBone({}, "b1")] };
    let doc: KareDocument = { ...createDocument(), layers: [rig] };
    doc = bindLayer(doc, arm.id, "b1").apply(doc);
    doc = setBoneValues(doc, rig.id, "b1", { angle: 90 }, 10).apply(doc);
    const clip = copyLayer(doc, arm.id);
    if (!clip) throw new Error("no clip");
    const { command, layerId } = pasteLayer(doc, clip, rig.id, 1);
    doc = command.apply(doc);
    const scene = evaluate(doc, 10);
    const matrix = (id: string) => scene.layers.find((l) => l.id === id)?.matrix;
    expect(matrix(layerId)).toEqual(matrix(arm.id));
  });

  it("kaydırılarak yapıştırılan şeklin gradyanı da kayar", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    const gradient = {
      type: "linear" as const,
      from: { x: 0, y: 50 },
      to: { x: 100, y: 50 },
      stops: [
        { offset: 0, color: "#ff0000" },
        { offset: 1, color: "#0000ff" },
      ],
    };
    const s = createShape(
      [pt(0, 0), pt(100, 0), pt(100, 100)],
      { fill: "#ff0000", fillGradient: gradient },
      true,
    );
    doc = addShape(doc, layerId, s).apply(doc);
    const clip = copyShapes(doc, layerId, new Set([s.id]));
    doc = pasteShapes(doc, layerId, clip, { x: 500, y: 0 }).command.apply(doc);
    const layer = findLayer(doc, layerId) as VectorLayer;
    expect(layer.shapes[1]?.style.fillGradient?.from).toEqual({ x: 500, y: 50 });
    expect(layer.shapes[1]?.style.fillGradient?.to).toEqual({ x: 600, y: 50 });
  });
});

describe("Weld", () => {
  it("ters çevrilen çizgide gizli kenar aynı parçada kalır", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    const s1 = createShape([pt(0, 0, "P"), pt(10, 0, "Q")]);
    const s2 = createShape([pt(20, 20, "A"), pt(20, 10, "B"), pt(10, 0.1, "C")]);
    const c2 = s2.contours[0];
    if (!c2) throw new Error("no contour");
    doc = addShape(doc, layerId, s1).apply(doc);
    doc = addShape(doc, layerId, { ...s2, contours: [{ ...c2, hiddenEdges: ["A"] }] }).apply(doc);
    const command = weldPoints(doc, layerId, "C", "Q");
    if (!command) throw new Error("no weld");
    doc = command.apply(doc);
    const contour = (findLayer(doc, layerId) as VectorLayer).shapes[0]?.contours[0];
    // P, Q, B, A: gizli A–B kenarı artık B'den başlar.
    expect(contour?.points.map((p) => p.id)).toEqual(["P", "Q", "B", "A"]);
    expect(contour?.hiddenEdges).toEqual(["B"]);
  });
});

describe("stil kanalında Noise", () => {
  it("her şekil kendi tohumuyla titrer; eğri düzenleyiciyle aynı", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    const shapes = [
      createShape([pt(0, 0), pt(100, 0)], { strokeWidth: 10 }),
      createShape([pt(0, 50), pt(100, 50)], { strokeWidth: 10 }),
    ];
    for (const s of shapes) {
      doc = addShape(doc, layerId, s).apply(doc);
      doc = setShapeStyle(doc, layerId, new Set([s.id]), { strokeWidth: 10 }, 40, "noise").apply(
        doc,
      );
      doc = setKeysInterpolation(
        doc,
        [{ channel: { kind: "style", shapeId: s.id, property: "strokeWidth" }, frame: 0 }],
        "noise",
      ).apply(doc);
    }
    const v = evaluate(doc, 13).layers[0] as ResolvedVectorLayer;
    const widths = v.shapes.map((s) => s.style.strokeWidth);
    expect(widths[0]).not.toBeCloseTo(widths[1] ?? 0, 6);
    const first = shapes[0];
    if (!first) throw new Error("no shape");
    const curve = sampleCurve(
      doc.animation,
      { channel: { kind: "style", shapeId: first.id, property: "strokeWidth" } },
      13,
      13,
      1,
    );
    expect(widths[0]).toBeCloseTo(curve[0]?.y ?? NaN);
  });
});

describe("otomatik pivot", () => {
  it("aksiyon katmanı döndürüyorsa pivot yerinde kalır", () => {
    const v = {
      ...createVectorLayer("eye"),
      shapes: [createShape([pt(0, 0), pt(100, 0), pt(100, 100)], {}, true)],
    };
    const rig = { ...createBoneLayer("rig", [v]), bones: [createBone({}, "b1")] };
    let doc: KareDocument = { ...createDocument(), layers: [rig] };
    let action = createAction("turn", { boneId: "b1", from: 0, to: 90 });
    const rotation = {
      keys: [
        { frame: 0, value: 0, interpolation: "linear" },
        { frame: 24, value: 45, interpolation: "linear" },
      ],
    };
    action = { ...action, animation: { ...action.animation, layers: { [v.id]: { rotation } } } };
    doc = { ...doc, actions: [action] };
    const before = findLayer(doc, v.id)?.transform;
    const command = withAutoPivot(
      doc,
      addShape(doc, v.id, createShape([pt(500, 500), pt(510, 500)])),
      v.id,
    );
    expect(findLayer(command.apply(doc), v.id)?.transform).toEqual(before);
  });
});

describe("canlandırılmış kemik ebeveyni silinince", () => {
  it("deleteBone: çocuk, silinen kemiğin ebeveynine geçer", () => {
    const P = createBone({ x: 0, y: 200, length: 100 }, "P");
    const A = createBone({ parentId: "P", x: 100, length: 100 }, "A");
    const B = createBone({ x: 300, length: 50 }, "B");
    const rig = { ...createBoneLayer("rig"), bones: [P, A, B] };
    let doc: KareDocument = { ...createDocument(), layers: [rig] };
    doc = setBoneParentAt(doc, rig.id, "B", "A", 10).apply(doc);
    doc = deleteBone(doc, rig.id, "A").apply(doc);
    const keys = doc.animation.boneParents?.["B"]?.keys ?? [];
    expect(keys.map((k) => k.value)).toContain("P");
    expect(keys.map((k) => k.value)).not.toContain("A");
  });

  it("deleteLayer: iskeletin ebeveyn kanalları dosyada kalmaz", () => {
    const rig = {
      ...createBoneLayer("rig"),
      bones: [createBone({}, "bA"), createBone({}, "bB")],
    };
    let doc: KareDocument = { ...createDocument(), layers: [rig] };
    doc = setBoneParentAt(doc, rig.id, "bB", "bA", 5).apply(doc);
    doc = deleteLayer(doc, rig.id).apply(doc);
    expect(doc.animation.boneParents).toBeUndefined();
  });
});
