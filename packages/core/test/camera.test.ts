import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  bindLayer,
  bindPoints,
  cameraMatrix,
  createBone,
  createBoneLayer,
  createDocument,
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
