import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  bindLayer,
  bindPoints,
  cameraMatrix,
  createBone,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  findLayer,
  setLayerParallax,
  createPoint,
  createShape,
  createVectorLayer,
  DEFAULT_CAMERA,
  evaluate,
  evaluateCamera,
  flexiBindLayer,
  getChannel,
  resetCamera,
  setBoneValues,
  setCameraValues,
  wrapInWarpLayer,
  type KareDocument,
  type ResolvedScene,
} from "../src";

/** Her vektör noktasının sayfadaki konumu (katman kimliği → konumlar). */
function pagePoints(scene: ResolvedScene) {
  const out: Record<string, { x: number; y: number }[]> = {};
  for (const layer of scene.layers) {
    if (layer.kind !== "vector") continue;
    out[layer.id] = layer.shapes.flatMap((s) =>
      s.contours.flatMap((c) =>
        c.points.map((p) => {
          const deform = layer.pointDeforms.get(p.id);
          const local = deform ? transformPoint(deform, p) : p;
          return transformPoint(layer.matrix, local);
        }),
      ),
    );
  }
  return out;
}

/** Kemikler (katı, nokta, esnek bağ), warp ve iç içe katmanlarla bir sahne. */
function rigScene(): KareDocument {
  const shape = (y: number) =>
    createShape([createPoint(120, y), createPoint(180, y), createPoint(180, y + 40)], {}, true);
  const solid = { ...createVectorLayer("solid"), id: "solid", shapes: [shape(100)] };
  const points = { ...createVectorLayer("points"), id: "points", shapes: [shape(200)] };
  const flexi = { ...createVectorLayer("flexi"), id: "flexi", shapes: [shape(300)] };
  const rig = {
    ...createBoneLayer("rig", [solid, points, flexi]),
    id: "rig",
    bones: [createBone({ x: 100, y: 100, length: 150 }, "b1")],
  };
  let doc: KareDocument = { ...createDocument(), layers: [rig] };
  doc = bindLayer(doc, "solid", "b1").apply(doc);
  const pointIds = points.shapes.flatMap((s) =>
    s.contours.flatMap((c) => c.points.map((p) => p.id)),
  );
  doc = bindPoints(doc, "points", pointIds, "b1").apply(doc);
  doc = flexiBindLayer(doc, "flexi", null).apply(doc);
  doc = setBoneValues(doc, "rig", "b1", { angle: 40 }, 10).apply(doc);
  const free = { ...createVectorLayer("free"), id: "free", shapes: [shape(500)] };
  doc = { ...doc, layers: [...doc.layers, free] };
  return wrapInWarpLayer(doc, "free", "W").command.apply(doc);
}

describe("kamera", () => {
  it("hareketsiz kamera hiçbir şeyi değiştirmez", () => {
    const doc = rigScene();
    expect(evaluate(doc, 10).cameraMatrix).toEqual([1, 0, 0, 1, 0, 0]);
    expect(evaluateCamera(doc, 10)).toEqual(DEFAULT_CAMERA);
  });

  it("kameralı sahne = kamerasız sahne × kamera matrisi (kemik, bağ, warp dahil)", () => {
    const doc = rigScene();
    const camera = { x: 80, y: -40, zoom: 1.7, rotation: 25 };
    const moved = { ...doc, camera };
    const m = cameraMatrix(doc.meta, camera);
    for (const frame of [0, 10]) {
      const plain = pagePoints(evaluate(doc, frame));
      const seen = pagePoints(evaluate(moved, frame));
      for (const [id, list] of Object.entries(plain)) {
        list.forEach((p, i) => {
          const expected = transformPoint(m, p);
          expect(seen[id]?.[i]?.x).toBeCloseTo(expected.x, 6);
          expect(seen[id]?.[i]?.y).toBeCloseTo(expected.y, 6);
        });
      }
    }
  });

  it("kameranın merkezi sayfanın ortasına gelir; yakınlık ve dönme", () => {
    const meta = { width: 1000, height: 600 };
    const m = cameraMatrix(meta, { x: 100, y: 50, zoom: 2, rotation: 90 });
    // Kamera merkezi (600, 350) sayfanın ortasında görünür.
    const center = transformPoint(m, { x: 600, y: 350 });
    expect(center.x).toBeCloseTo(500);
    expect(center.y).toBeCloseTo(300);
    // Kamera 90° saat yönünde dönünce sahne saat tersine döner: sağdaki nokta yukarıda.
    const right = transformPoint(m, { x: 610, y: 350 });
    expect(right.x).toBeCloseTo(500);
    expect(right.y).toBeCloseTo(280);
  });

  it("setCameraValues: 0. karede kayıtlı değer, başka karede anahtar; geri alınır", () => {
    let doc = createDocument();
    const first = setCameraValues(doc, { x: 30 }, 0);
    doc = first.apply(doc);
    expect(doc.camera).toEqual({ ...DEFAULT_CAMERA, x: 30 });
    expect(doc.animation.camera).toBeUndefined();
    const second = setCameraValues(doc, { zoom: 2 }, 24, "Zoom camera", "linear");
    const next = second.apply(doc);
    expect(getChannel(next.animation, { kind: "camera", property: "zoom" })?.keys).toHaveLength(2);
    expect(evaluateCamera(next, 12).zoom).toBeCloseTo(1.5);
    expect(second.revert(next)).toEqual(doc);
    expect(() => setCameraValues(doc, { zoom: 0 }, 0)).toThrow();
  });

  it("resetCamera kanalları ve kayıtlı değerleri sıfırlar", () => {
    let doc = createDocument();
    doc = setCameraValues(doc, { x: 30 }, 0).apply(doc);
    doc = setCameraValues(doc, { rotation: 10 }, 12).apply(doc);
    doc = resetCamera(doc).apply(doc);
    expect(doc.animation.camera).toBeUndefined();
    expect(evaluateCamera(doc, 12)).toEqual(DEFAULT_CAMERA);
  });
});

describe("derinlik (parallax)", () => {
  /** Kök: "back" (iç içe "child") ve "front"; hepsinde (100, 100) noktası. */
  function layered(): KareDocument {
    const dot = () => [createShape([createPoint(100, 100), createPoint(110, 100)])];
    const child = { ...createVectorLayer("child"), id: "child", shapes: dot() };
    const back = { ...createVectorLayer("back"), id: "back", shapes: dot(), parallax: 0.5 };
    const group = { ...createGroupLayer("g", [child]), id: "g", parallax: 0 };
    const front = { ...createVectorLayer("front"), id: "front", shapes: dot() };
    return { ...createDocument(), layers: [back, group, front] };
  }
  const first = (scene: ResolvedScene, id: string) => pagePoints(scene)[id]?.[0];

  it("kayma oranla: 0.5 yarı, 0 ekrana sabit (alt katman da), 1 tam", () => {
    let doc = layered();
    doc = { ...doc, camera: { x: 100, y: 40, zoom: 1, rotation: 0 } };
    const scene = evaluate(doc, 0);
    expect(first(scene, "front")).toEqual({ x: 0, y: 60 });
    expect(first(scene, "back")?.x).toBeCloseTo(50);
    expect(first(scene, "back")?.y).toBeCloseTo(80);
    expect(first(scene, "child")?.x).toBeCloseTo(100);
    expect(first(scene, "child")?.y).toBeCloseTo(100);
  });

  it("yakınlık ve dönme de oranlanır (zoom ^ oran)", () => {
    let doc = layered();
    const camera = { x: 0, y: 0, zoom: 4, rotation: 40 };
    doc = { ...doc, camera };
    const half = cameraMatrix(doc.meta, { x: 0, y: 0, zoom: 2, rotation: 20 });
    const expected = transformPoint(half, { x: 100, y: 100 });
    const back = first(evaluate(doc, 0), "back");
    expect(back?.x).toBeCloseTo(expected.x);
    expect(back?.y).toBeCloseTo(expected.y);
  });

  it("alt katmanın kendi değeri geçerli (üstününkiyle çarpılmaz)", () => {
    let doc = layered();
    const group = doc.layers[1];
    if (group?.type !== "group") throw new Error("no group");
    const child = { ...group.children[0], parallax: 1 } as (typeof group.children)[number];
    doc = {
      ...doc,
      layers: [doc.layers[0], { ...group, children: [child] }, doc.layers[2]] as typeof doc.layers,
      camera: { x: 100, y: 0, zoom: 1, rotation: 0 },
    };
    expect(first(evaluate(doc, 0), "child")?.x).toBeCloseTo(0);
  });

  it("derinlikli iskelet: bağlı noktalar kemikle birlikte, düzeltmeyle tutarlı", () => {
    const doc = rigScene();
    const rig = doc.layers[0];
    if (rig?.type !== "bone") throw new Error("no rig");
    const deep = { ...doc, layers: [{ ...rig, parallax: 0.3 }, ...doc.layers.slice(1)] };
    const camera = { x: 60, y: 20, zoom: 1.5, rotation: 10 };
    const plain = pagePoints(evaluate(doc, 10));
    const seen = pagePoints(evaluate({ ...deep, camera }, 10));
    const m = cameraMatrix(doc.meta, { x: 18, y: 6, zoom: 1.5 ** 0.3, rotation: 3 });
    for (const id of ["solid", "points", "flexi"]) {
      plain[id]?.forEach((p, i) => {
        const expected = transformPoint(m, p);
        expect(seen[id]?.[i]?.x).toBeCloseTo(expected.x, 6);
        expect(seen[id]?.[i]?.y).toBeCloseTo(expected.y, 6);
      });
    }
  });

  it("setLayerParallax: 1 alanı kaldırır; geri alınır", () => {
    let doc = layered();
    const command = setLayerParallax(doc, "front", 0.25);
    const next = command.apply(doc);
    expect(findLayer(next, "front")?.parallax).toBe(0.25);
    expect(command.revert(next)).toEqual(doc);
    doc = setLayerParallax(next, "front", 1).apply(next);
    expect(findLayer(doc, "front")).not.toHaveProperty("parallax");
  });
});
