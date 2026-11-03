import { describe, expect, it } from "vitest";
import {
  channelValue,
  createDocument,
  cubicBezierEasing,
  curveNumber,
  ease,
  evaluate,
  listInterpolations,
  moveKeys,
  registerInterpolation,
  sampleCurve,
  scaleKeys,
  setKeysInterpolation,
  setKeyValue,
  setKeysParams,
  setLayerValues,
  type Channel,
  type KareDocument,
  type KeyRef,
} from "../src";

describe("geçiş türleri", () => {
  it("hepsi 0'da 0, 1'de 1", () => {
    for (const { id } of listInterpolations()) {
      if (id === "step") continue;
      expect(ease(id, 0), id).toBeCloseTo(0, 6);
      expect(ease(id, 1), id).toBeCloseTo(1, 6);
    }
  });

  it("Bézier: doğrusal kollar doğrusal, CSS 'ease-in-out' bilinen değerlerde", () => {
    expect(cubicBezierEasing(0.3, [0.25, 0.25, 0.75, 0.75])).toBeCloseTo(0.3, 6);
    // cubic-bezier(0.42, 0, 0.58, 1) simetrik: ortada 0,5.
    expect(ease("bezier", 0.5)).toBeCloseTo(0.5, 6);
    expect(ease("bezier", 0.25)).toBeLessThan(0.25);
    // Y kontrolü 1'den büyükse eğri hedefi geçer.
    expect(cubicBezierEasing(0.7, [0.3, 1.6, 0.7, 1.4])).toBeGreaterThan(1);
  });

  it("back hedefi geçip geri gelir; elastic ve bounce yolda salınır", () => {
    const back = Array.from({ length: 21 }, (_, i) => ease("back", i / 20));
    expect(Math.max(...back)).toBeGreaterThan(1);
    expect(ease("elastic", 0.2)).toBeGreaterThan(1);
    // Bounce bir sekmenin tepesinde 1'e yaklaşıp tekrar düşer.
    expect(ease("bounce", 0.36)).toBeGreaterThan(ease("bounce", 0.5));
  });

  it("anahtarın kendi ayarları varsayılanların yerine geçer", () => {
    const channel: Channel<number> = {
      keys: [
        { frame: 0, value: 0, interpolation: "bezier", params: [0, 0, 1, 1] },
        { frame: 10, value: 100, interpolation: "linear" },
      ],
    };
    expect(channelValue(channel, 5)).toBeCloseTo(50, 4);
    const withDefaults: Channel<number> = {
      keys: channel.keys.map((k) => ({
        frame: k.frame,
        value: k.value,
        interpolation: k.interpolation,
      })),
    };
    expect(channelValue(withDefaults, 2)).toBeLessThan(20);
  });
});

describe("mimari: çekirdeğe dokunmadan yeni geçiş", () => {
  it("kaydedilen tür dokümanda ve evaluate'te hemen kullanılır", () => {
    registerInterpolation({
      id: "test-kare-kok",
      label: "Square root",
      easing: (t, [power = 0.5]) => t ** power,
      defaultParams: [0.5],
    });
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    doc = setLayerValues(doc, layerId, { x: 100 }, 10, "Move", "test-kare-kok").apply(doc);
    const x = (d: KareDocument, frame: number) =>
      evaluate(d, frame).layers.find((l) => l.id === layerId)?.transform.x;
    expect(x(doc, 0)).toBe(0);
    // 0. karedeki anahtarın türü yeni tür; 2,5. karede √0,25 = 0,5.
    expect(x(doc, 2.5)).toBeCloseTo(50, 6);
    const ref: KeyRef = { channel: { kind: "layer", layerId, property: "x" }, frame: 0 };
    doc = setKeysParams(doc, [ref], [2]).apply(doc);
    expect(x(doc, 5)).toBeCloseTo(25, 6);
  });
});

describe("anahtar zamanlama", () => {
  /** x kanalında 0, 10, 20, 30. karelerde anahtarlar. */
  function keyed(): { doc: KareDocument; refs: (frame: number) => KeyRef } {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    for (const frame of [10, 20, 30]) {
      doc = setLayerValues(doc, layerId, { x: frame }, frame).apply(doc);
    }
    return {
      doc,
      refs: (frame) => ({ channel: { kind: "layer", layerId, property: "x" }, frame }),
    };
  }
  const frames = (doc: KareDocument) =>
    Object.values(doc.animation.layers)[0]?.x?.keys.map((k) => k.frame);

  it("ölçekleme pivot karesine göre araları uzatır veya kısaltır", () => {
    const { doc, refs } = keyed();
    const all = [0, 10, 20, 30].map(refs);
    expect(frames(scaleKeys(doc, all, 0, 2).apply(doc))).toEqual([0, 20, 40, 60]);
    expect(frames(scaleKeys(doc, all.slice(1), 10, 0.5).apply(doc))).toEqual([0, 10, 15, 20]);
    expect(() => scaleKeys(doc, all, 0, 0)).toThrow();
  });

  it("ripple: taşınan anahtardan sonrakiler de aynı miktarda kayar", () => {
    const { doc, refs } = keyed();
    expect(frames(moveKeys(doc, [refs(10)], 5).apply(doc))).toEqual([0, 15, 20, 30]);
    expect(frames(moveKeys(doc, [refs(10)], 5, { ripple: true }).apply(doc))).toEqual([
      0, 15, 25, 35,
    ]);
  });

  it("geçiş türü değişince eski türün ayarları silinir", () => {
    const { doc, refs } = keyed();
    let d = setKeysInterpolation(doc, [refs(10)], "elastic").apply(doc);
    d = setKeysParams(d, [refs(10)], [2, 0.5]).apply(d);
    d = setKeysInterpolation(d, [refs(10)], "bezier").apply(d);
    const key = Object.values(d.animation.layers)[0]?.x?.keys.find((k) => k.frame === 10);
    expect(key).toEqual({ frame: 10, value: 10, interpolation: "bezier" });
  });
});

describe("eğri editörü = oynatma", () => {
  it("örneklenen eğri her karede evaluate'in verdiği değerle aynı; anahtar değeri değişir", () => {
    let doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    doc = setLayerValues(doc, layerId, { x: 100, rotation: 30 }, 12, "Move", "bezier").apply(doc);
    doc = setLayerValues(doc, layerId, { x: -40 }, 30, "Move", "elastic").apply(doc);
    const ref: KeyRef = { channel: { kind: "layer", layerId, property: "x" }, frame: 0 };
    doc = setKeysParams(doc, [ref], [0.1, 1.5, 0.3, 0.9]).apply(doc);
    const curve = sampleCurve(doc.animation, { channel: ref.channel }, 0, 40, 0.5);
    for (const point of curve) {
      const layer = evaluate(doc, point.x).layers.find((l) => l.id === layerId);
      expect(point.y).toBeCloseTo(layer?.transform.x ?? NaN, 9);
    }
    const moved = setKeyValue(doc, { ...ref, frame: 12 }, 250).apply(doc);
    expect(channelValue(moved.animation.layers[layerId]?.x ?? { keys: [] }, 12)).toBe(250);
  });

  it("konum kanalı bileşen bileşen, switch kanalı eğrisiz", () => {
    expect(curveNumber({ x: 3, y: 4 }, "y")).toBe(4);
    expect(curveNumber(7)).toBe(7);
    expect(curveNumber("agiz")).toBeNull();
  });
});
