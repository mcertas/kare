import { describe, expect, it } from "vitest";
import {
  createBone,
  createBoneLayer,
  createDocument,
  createVectorLayer,
  motionPath,
  motionPathFrames,
  motionPathKeyFrames,
  setBoneValues,
  setCameraValues,
  setLayerTiming,
  setLayerValues,
  type KareDocument,
} from "../src";

/** "ball" 0. karede (0, 0)'dan 10. karede (100, 0)'a doğrusal gider; pivot (50, 50). */
function moving(): KareDocument {
  const ball = {
    ...createVectorLayer("Ball"),
    id: "ball",
    transform: { ...createVectorLayer("x").transform, pivotX: 50, pivotY: 50 },
  };
  let doc: KareDocument = { ...createDocument({ duration: 20 }), layers: [ball] };
  doc = setLayerValues(doc, "ball", { x: 100 }, 10, "Move", "linear").apply(doc);
  return doc;
}

describe("hareket yolu", () => {
  it("örnek kareler: kısa belgede hepsi, uzunda geçerli karenin çevresi", () => {
    // 1..süre; kurulum karesi yolda yok (v2.27).
    expect(motionPathFrames(5, 0)).toEqual([1, 2, 3, 4, 5]);
    const long = motionPathFrames(1000, 500, 10);
    expect(long).toEqual([495, 496, 497, 498, 499, 500, 501, 502, 503, 504]);
    expect(motionPathFrames(1000, 2, 10)[0]).toBe(1);
    expect(motionPathFrames(1000, 999, 10).at(-1)).toBe(1000);
  });

  it("katman pivotunun sayfadaki yolu; kamera hesaba katılır", () => {
    const doc = moving();
    const samples = motionPath(doc, { kind: "layer", layerId: "ball" }, [0, 5, 10]);
    expect(samples.map((s) => s.point)).toEqual([
      { x: 50, y: 50 },
      { x: 100, y: 50 },
      { x: 150, y: 50 },
    ]);
    const filmed = setCameraValues(doc, { x: 20 }, 0).apply(doc);
    const shifted = motionPath(filmed, { kind: "layer", layerId: "ball" }, [0]);
    expect(shifted[0]?.point.x).toBeCloseTo(30);
  });

  it("anahtar kareleri; katman zamanı kaydırılmışsa ana zamana çevrilir", () => {
    let doc = moving();
    expect(motionPathKeyFrames(doc, { kind: "layer", layerId: "ball" })).toEqual([0, 10]);
    doc = setLayerTiming(doc, "ball", { offset: 4, speed: 1 }).apply(doc);
    expect(motionPathKeyFrames(doc, { kind: "layer", layerId: "ball" })).toEqual([4, 14]);
  });

  it("kemiğin ucu", () => {
    const rig = {
      ...createBoneLayer("Rig"),
      id: "rig",
      bones: [createBone({ x: 0, y: 0, length: 100 }, "b1")],
    };
    let doc: KareDocument = { ...createDocument({ duration: 20 }), layers: [rig] };
    doc = setBoneValues(doc, "rig", "b1", { angle: 90 }, 10, "Turn", "linear").apply(doc);
    const target = { kind: "bone" as const, layerId: "rig", boneId: "b1" };
    const [start, end] = motionPath(doc, target, [0, 10]);
    expect(start?.point.x).toBeCloseTo(100);
    expect(start?.point.y).toBeCloseTo(0);
    expect(end?.point.x).toBeCloseTo(0);
    expect(end?.point.y).toBeCloseTo(100);
    expect(motionPathKeyFrames(doc, target)).toEqual([0, 10]);
  });
});
