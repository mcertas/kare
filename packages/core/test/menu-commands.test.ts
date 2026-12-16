import { describe, expect, it } from "vitest";
import {
  channelValue,
  createBone,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createMarker,
  createPoint,
  createShape,
  createVectorLayer,
  drawingHold,
  evaluate,
  evaluateBoneValues,
  flipLayer,
  flipShapes,
  holdDrawing,
  insertFrames,
  mirroredName,
  mirrorPose,
  resetBones,
  reverseKeys,
  setBoneValues,
  setLayerValues,
  showAllLayers,
  showOnlyLayer,
  ungroupIssue,
  ungroupLayer,
  wrapLayer,
  writePose,
  type Animation,
  type BoneLayer,
  type Command,
  type KareDocument,
  type Layer,
  type VectorLayer,
} from "../src";

// Sağ tık menüleriyle gelen komutlar (ADR 0084).

const point = (id: string, x: number, y: number) => ({ ...createPoint(x, y), id });

function drawing(id = "v"): VectorLayer {
  const shape = createShape([
    { ...point("a", 0, 0), handleOut: { x: 10, y: 4 } },
    point("b", 100, 0),
    point("c", 100, 50),
  ]);
  return { ...createVectorLayer(id), id, shapes: [{ ...shape, id: "s" }] };
}

const docWith = (layers: Layer[], animation: Partial<Animation> = {}): KareDocument => {
  const doc = createDocument({ duration: 24 });
  return { ...doc, layers, animation: { ...doc.animation, ...animation } };
};

/** Komutu uygular; geri alınca ilk doküman dönmeli. */
function run(doc: KareDocument, command: Command): KareDocument {
  const next = command.apply(doc);
  expect(command.revert(next)).toEqual(doc);
  return next;
}

const key = <T>(frame: number, value: T, interpolation = "linear") => ({
  frame,
  value,
  interpolation,
});

describe("çevirme", () => {
  it("şekil ortasından aynalanır; kollar ve bütün anahtarlar da", () => {
    const doc = docWith([drawing()], {
      points: { b: { keys: [key(0, { x: 100, y: 0 }), key(10, { x: 140, y: 0 })] } },
    });
    const next = run(doc, flipShapes(doc, "v", new Set(["s"]), "horizontal", 0));
    const layer = next.layers[0] as VectorLayer;
    const points = layer.shapes[0]?.contours[0]?.points ?? [];
    expect(points.map((p) => [p.x, p.y])).toEqual([
      [100, 0],
      [0, 0],
      [0, 50],
    ]);
    expect(points[0]?.handleOut).toEqual({ x: -10, y: 4 });
    expect(next.animation.points["b"]?.keys.map((k) => k.value.x)).toEqual([0, -40]);
    // İki kez çevirince aslına döner.
    const back = flipShapes(next, "v", new Set(["s"]), "horizontal", 0).apply(next);
    expect(back).toEqual(doc);
  });

  it("katman 0. karede her karede, sonraki karede o kareden itibaren döner", () => {
    const doc = docWith([drawing()], {
      layers: { v: { scaleX: { keys: [key(0, 1), key(20, 2)] } } },
    });
    const always = run(doc, flipLayer(doc, "v", "horizontal", 0));
    expect(always.animation.layers["v"]?.scaleX?.keys.map((k) => k.value)).toEqual([-1, -2]);

    const later = run(doc, flipLayer(doc, "v", "horizontal", 10));
    const scale = later.animation.layers["v"]?.scaleX;
    if (!scale) throw new Error("no channel");
    expect(channelValue(scale, 9)).toBeCloseTo(1.45);
    expect(channelValue(scale, 10)).toBeCloseTo(-1.5);
    expect(channelValue(scale, 20)).toBe(-2);
  });

  it("anahtarsız katman o kareden önce düz kalır", () => {
    const doc = docWith([drawing()]);
    const next = run(doc, flipLayer(doc, "v", "vertical", 5));
    const at = (f: number) => evaluate(next, f).layers[0]?.transform.scaleY;
    expect([at(0), at(4), at(5), at(24)]).toEqual([1, 1, -1, -1]);
  });
});

describe("pozlar", () => {
  const rig = (): BoneLayer => ({
    ...createBoneLayer("Rig"),
    id: "rig",
    bones: [
      createBone({ name: "Body", angle: -90, length: 50 }, "body"),
      createBone({ name: "Left Arm", x: 40, angle: 120, length: 30, parentId: "body" }, "l"),
      createBone({ name: "Right Arm", x: 40, angle: -120, length: 30, parentId: "body" }, "r"),
    ],
  });
  const values = (doc: KareDocument, frame: number) => {
    const layer = doc.layers[0] as BoneLayer;
    return Object.fromEntries(
      layer.bones.map((b) => [b.id, evaluateBoneValues(doc.animation, b, frame)]),
    );
  };

  it("yanı addan anlar", () => {
    expect(mirroredName("Left Arm")).toBe("Right Arm");
    expect(mirroredName("arm_R")).toBe("arm_L");
    expect(mirroredName("rightHand")).toBe("leftHand");
    expect(mirroredName("L.leg")).toBe("R.leg");
    expect(mirroredName("Leg")).toBeNull();
    expect(mirroredName("Bright")).toBeNull();
    expect(mirroredName("Body")).toBeNull();
  });

  it("aynalı pozda sol ve sağ hareketi değişir, dönüş ters çevrilir", () => {
    let doc = docWith([rig()]);
    doc = setBoneValues(doc, "rig", "l", { angle: 150 }, 5).apply(doc);
    doc = setBoneValues(doc, "rig", "body", { angle: -80, x: 12 }, 5).apply(doc);
    const mirrored = mirrorPose(doc.layers[0] as BoneLayer, values(doc, 5));
    const next = run(doc, writePose(doc, "rig", mirrored, 10, "Paste pose"));
    const pose = values(next, 10);
    expect(pose["r"]?.angle).toBeCloseTo(-150);
    expect(pose["l"]?.angle).toBeCloseTo(120);
    expect(pose["body"]?.angle).toBeCloseTo(-100);
    expect(pose["body"]?.x).toBeCloseTo(-12);
  });

  it("kemik o karede kurulum pozuna döner", () => {
    let doc = docWith([rig()]);
    doc = setBoneValues(doc, "rig", "l", { angle: 150 }, 5).apply(doc);
    const next = run(doc, resetBones(doc, "rig", 8, new Set(["l"])));
    expect(values(next, 5)["l"]?.angle).toBe(150);
    expect(values(next, 8)["l"]?.angle).toBe(120);
  });
});

describe("katman ağacı", () => {
  it("grup çözülünce katmanlar yerinde kalır; kendi ayarı olan grup çözülmez", () => {
    const doc = docWith([
      drawing("below"),
      { ...createGroupLayer("G", [drawing("x"), drawing("y")]), id: "g", opacity: 0.5 },
      drawing("above"),
    ]);
    const next = run(doc, ungroupLayer(doc, "g").command);
    expect(next.layers.map((l) => l.id)).toEqual(["below", "x", "y", "above"]);
    expect(next.layers[1]?.opacity).toBe(0.5);
    const moved = setLayerValues(doc, "g", { x: 10 }, 5).apply(doc);
    expect(ungroupIssue(moved, "g")).toMatch(/animated/);
    expect(ungroupIssue(doc, "below")).not.toBeNull();
  });

  it("katman yerinde kemik katmanına alınır", () => {
    const doc = docWith([drawing("a1"), drawing("b1")]);
    const rig = createBoneLayer("Skeleton");
    const next = run(doc, wrapLayer(doc, "a1", rig, "Put in bone layer").command);
    expect(next.layers.map((l) => l.id)).toEqual([rig.id, "b1"]);
  });

  it("yalnızca bu katmanı gösterir, sonra hepsini", () => {
    const doc = docWith([
      drawing("a1"),
      { ...createGroupLayer("G", [drawing("x"), drawing("y")]), id: "g", visible: false },
    ]);
    const only = run(doc, showOnlyLayer(doc, "x"));
    const shown = evaluate(only, 0).layers.filter((l) => l.visible);
    expect(shown.map((l) => l.id)).toEqual(expect.arrayContaining(["x"]));
    expect(shown.map((l) => l.id)).not.toContain("y");
    expect(only.layers[0]?.visible).toBe(false);
    const all = run(only, showAllLayers(only));
    expect(all.layers.every((l) => l.visible)).toBe(true);
  });
});

describe("zaman çizelgesi", () => {
  it("ters çevirince değerler ve geçişler yer değiştirir", () => {
    const channel = { keys: [key(2, 0, "ease-in"), key(6, 5, "step"), key(12, 9)] };
    const doc = docWith([drawing()], { layers: { v: { x: channel } } });
    const ref = { kind: "layer", layerId: "v", property: "x" } as const;
    const refs = channel.keys.map((k) => ({ channel: ref, frame: k.frame }));
    const next = run(doc, reverseKeys(doc, refs));
    expect(next.animation.layers["v"]?.x?.keys).toEqual([
      key(2, 9, "step"),
      key(8, 5, "ease-out"),
      key(12, 0),
    ]);
  });

  it("kare ekleme ve çıkarma her şeyi birlikte kaydırır", () => {
    const base = docWith([drawing()], {
      layers: { v: { x: { keys: [key(0, 0), key(10, 5), key(20, 9)] } } },
    });
    const doc: KareDocument = { ...base, markers: [createMarker(3), createMarker(12)] };
    const longer = run(doc, insertFrames(doc, 8, 4));
    const frames = (d: KareDocument) => d.animation.layers["v"]?.x?.keys.map((k) => k.frame);
    expect(frames(longer)).toEqual([0, 14, 24]);
    expect(longer.meta.duration).toBe(28);
    expect(longer.markers.map((m) => m.frame)).toEqual([3, 16]);

    const shorter = run(doc, insertFrames(doc, 9, -4));
    expect(frames(shorter)).toEqual([0, 16]);
    expect(shorter.markers.map((m) => m.frame)).toEqual([3]);
    expect(shorter.meta.duration).toBe(20);
    // Olmayan kareler çıkarılmaz.
    expect(insertFrames(doc, 20, -100).apply(doc).meta.duration).toBe(19);
  });

  it("çizimi iki kare tutar, sonrakiler kayar", () => {
    const doc = docWith([drawing()], {
      switches: { v: { keys: [key(1, "a"), key(2, "b"), key(3, "c")] } },
    });
    const command = holdDrawing(doc, "v", 1, 2);
    if (!command) throw new Error("no command");
    const next = run(doc, command);
    expect(next.animation.switches["v"]?.keys.map((k) => k.frame)).toEqual([1, 3, 4]);
    expect(drawingHold(next, "v", 1)).toBe(2);
    expect(holdDrawing(doc, "v", 10, 2)).toBeNull();
  });
});
