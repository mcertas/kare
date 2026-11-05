import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  bindLayer,
  createBone,
  createBoneLayer,
  createDocument,
  createPoint,
  createShape,
  createSwitchLayer,
  createVectorLayer,
  evaluate,
  findLayer,
  setBonePin,
  setBoneValues,
  setSwitchDriver,
  switchChildAt,
  updateBone,
  type BoneLayer,
  type KareDocument,
} from "../src";

describe("kadranla switch", () => {
  function doc(): KareDocument {
    const mouth = {
      ...createSwitchLayer("Mouth", [
        { ...createVectorLayer("O"), id: "o" },
        { ...createVectorLayer("E"), id: "e" },
        { ...createVectorLayer("A"), id: "a" },
      ]),
      id: "mouth",
    };
    const rig: BoneLayer = {
      ...createBoneLayer("Rig"),
      id: "rig",
      bones: [{ ...createBone({ angle: 0 }), id: "dial" }],
      children: [mouth],
    };
    return { ...createDocument(), layers: [rig] };
  }
  const shown = (d: KareDocument, frame: number) =>
    evaluate(d, frame).layers.find((l) => l.id === "mouth");

  it("kemik açısı alt katmanları paneldeki sırayla seçer; kapatınca kanala döner", () => {
    let d = setSwitchDriver(doc(), "mouth", { boneId: "dial", from: 0, to: 90 }).apply(doc());
    d = setBoneValues(d, "rig", "dial", { angle: 0 }, 0, "Dial", "linear").apply(d);
    d = setBoneValues(d, "rig", "dial", { angle: 90 }, 30, "Dial", "linear").apply(d);
    const child = (frame: number) => {
      const layer = shown(d, frame);
      return layer?.kind === "switch" ? layer.activeChildId : undefined;
    };
    // Panelde üstteki (dizide sondaki) önce: A, E, O.
    expect(child(0)).toBe("a");
    expect(child(15)).toBe("e");
    expect(child(30)).toBe("o");
    const mouth = findLayer(d, "mouth");
    if (mouth?.type !== "switch") throw new Error();
    expect(switchChildAt(d, mouth, 15)).toBe("e");

    const off = setSwitchDriver(d, "mouth", null).apply(d);
    expect(findLayer(off, "mouth")).not.toHaveProperty("driver");
    expect(() => setSwitchDriver(d, "rig", null)).toThrow();
  });
});

describe("pin kemik ve esneme", () => {
  function rig(): KareDocument {
    const arm = { ...createBone({ length: 100 }), id: "arm" };
    const drawing = {
      ...createVectorLayer("Band"),
      id: "band",
      shapes: [createShape([createPoint(50, 0, "mid"), createPoint(50, 20, "side")])],
    };
    const layer: BoneLayer = {
      ...createBoneLayer("Rig"),
      id: "rig",
      bones: [arm],
      children: [drawing],
    };
    let d: KareDocument = { ...createDocument(), layers: [layer] };
    d = bindLayer(d, "band", "arm").apply(d);
    return d;
  }
  const points = (d: KareDocument, frame: number) => {
    const layer = evaluate(d, frame).layers.find((l) => l.id === "band");
    // Katman bağlamasında kemik katmanın matrisini değiştirir: noktalar dünya koordinatında.
    return layer?.kind === "vector"
      ? (layer.shapes[0]?.contours[0]?.points ?? []).map((p) => {
          const w = transformPoint(layer.matrix, p);
          return { x: Math.round(w.x * 1000) / 1000, y: Math.round(w.y * 1000) / 1000 };
        })
      : [];
  };

  it("pine çevirme boyu sıfırlar ve etki alanı verir; geri dönüş boy verir", () => {
    const d = setBonePin(rig(), "rig", "arm", true).apply(rig());
    const bone = (doc: KareDocument) => {
      const layer = findLayer(doc, "rig");
      return layer?.type === "bone" ? layer.bones[0] : undefined;
    };
    expect(bone(d)).toMatchObject({ pin: true, length: 0 });
    expect(bone(d)?.strength).toBeGreaterThan(0);
    const back = setBonePin(d, "rig", "arm", false, 60).apply(d);
    expect(bone(back)).not.toHaveProperty("pin");
    expect(bone(back)?.length).toBe(60);
  });

  it("esneme açıkken boy değişince bağlı çizim kemik boyunca uzar ve incelir", () => {
    let d = rig();
    d = setBoneValues(d, "rig", "arm", { length: 200 }, 10, "Stretch", "linear").apply(d);
    // Kapalıyken boy değişimi çizimi oynatmaz.
    expect(points(d, 10)).toEqual([
      { x: 50, y: 0 },
      { x: 50, y: 20 },
    ]);
    d = updateBone(d, "rig", "arm", { squash: { volume: 1 } }).apply(d);
    const [mid, side] = points(d, 10);
    expect(mid?.x).toBeCloseTo(100);
    expect(side?.y).toBeCloseTo(10);
    // Hacim 0: yalnızca uzar.
    d = updateBone(d, "rig", "arm", { squash: { volume: 0 } }).apply(d);
    expect(points(d, 10)[1]?.y).toBeCloseTo(20);
    // Kapatma alanı kaldırır.
    const off = updateBone(d, "rig", "arm", { squash: undefined }).apply(d);
    const layer = findLayer(off, "rig");
    expect(layer?.type === "bone" && layer.bones[0]).not.toHaveProperty("squash");
  });
});
