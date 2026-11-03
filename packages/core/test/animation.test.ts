import { vec2 } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import {
  channelValue,
  copyKeys,
  createDocument,
  deleteKeys,
  deleteLayer,
  deletePoints,
  evaluate,
  getInterpolation,
  keyLayer,
  listInterpolations,
  moveKeys,
  pasteKeys,
  registerInterpolation,
  setKeysInterpolation,
  setLayerValues,
  setPointPositions,
  type Channel,
  type KareDocument,
  type KeyRef,
} from "../src";
import { docWithShapes, resolvedVector, shape } from "./fixtures";

const channel = (...keys: [number, number, string?][]): Channel<number> => ({
  keys: keys.map(([frame, value, interpolation = "linear"]) => ({ frame, value, interpolation })),
});

describe("channelValue", () => {
  const c = channel([10, 100], [20, 200], [30, 0, "step"], [40, 50]);

  it("ilk anahtardan önce ilk, sondan sonra son değeri verir", () => {
    expect(channelValue(c, 0)).toBe(100);
    expect(channelValue(c, 10)).toBe(100);
    expect(channelValue(c, 99)).toBe(50);
  });

  it("anahtarda tam değeri, arada doğrusal ara değeri verir", () => {
    expect(channelValue(c, 20)).toBe(200);
    expect(channelValue(c, 15)).toBe(150);
    expect(channelValue(c, 25)).toBe(100);
  });

  it("basamak geçişinde değer sonraki anahtara kadar sabit kalır", () => {
    expect(channelValue(c, 39)).toBe(0);
    expect(channelValue(c, 40)).toBe(50);
  });

  it("yumuşak geçiş ortada aynı, kenarlarda doğrusaldan yavaştır", () => {
    const ease = channel([0, 0, "ease"], [10, 100]);
    expect(channelValue(ease, 5)).toBeCloseTo(50);
    expect(channelValue(ease, 1) ?? 0).toBeLessThan(10);
  });

  it("vektör kanalını bileşen bileşen karıştırır", () => {
    const points: Channel<{ x: number; y: number }> = {
      keys: [
        { frame: 0, value: vec2(0, 0), interpolation: "linear" },
        { frame: 4, value: vec2(40, -8), interpolation: "linear" },
      ],
    };
    expect(channelValue(points, 1)).toEqual(vec2(10, -2));
  });

  it("boş kanalda değer yoktur", () => {
    expect(channelValue({ keys: [] }, 3)).toBeUndefined();
  });
});

describe("geçiş kaydı", () => {
  it("çekirdeğe dokunmadan yeni geçiş eklenebilir", () => {
    registerInterpolation({ id: "test-yarim", label: "Yarım", easing: () => 0.5 });
    expect(listInterpolations().some((i) => i.id === "test-yarim")).toBe(true);
    expect(channelValue(channel([0, 0, "test-yarim"], [10, 100]), 2)).toBe(50);
  });

  it("bilinmeyen geçiş doğrusal sayılır; aynı kimlik iki kez kaydedilemez", () => {
    expect(getInterpolation("yok").id).toBe("linear");
    expect(() => registerInterpolation({ id: "linear", label: "", easing: (t) => t })).toThrow();
  });
});

describe("otomatik anahtar", () => {
  function layerDoc() {
    const doc = createDocument();
    const layer = doc.layers[0];
    if (!layer) throw new Error();
    return { doc, layerId: layer.id };
  }

  const x = (doc: KareDocument, frame: number) => evaluate(doc, frame).layers[0]?.transform.x;

  it("0. karede kanalı olmayan özellik kayıtlı değeri değiştirir", () => {
    const { doc, layerId } = layerDoc();
    const next = setLayerValues(doc, layerId, { x: 50 }, 0).apply(doc);
    expect(next.animation.layers).toEqual({});
    expect(next.layers[0]?.transform.x).toBe(50);
  });

  it("başka karede kanal açar: 0. kareye eski, bu kareye yeni değer", () => {
    const { doc, layerId } = layerDoc();
    const next = setLayerValues(doc, layerId, { x: 100 }, 24).apply(doc);
    expect(next.layers[0]?.transform.x).toBe(0);
    expect(x(next, 0)).toBe(0);
    expect(x(next, 12)).toBe(50);
    expect(x(next, 24)).toBe(100);
    expect(x(next, 48)).toBe(100);
  });

  it("kanal açıldıktan sonra 0. karedeki düzenleme de anahtar olur", () => {
    const { doc, layerId } = layerDoc();
    let d = setLayerValues(doc, layerId, { x: 100 }, 24).apply(doc);
    d = setLayerValues(d, layerId, { x: -100 }, 0).apply(d);
    expect(x(d, 0)).toBe(-100);
    expect(x(d, 12)).toBe(0);
  });

  it("aynı karedeki anahtarın geçiş türünü korur", () => {
    const { doc, layerId } = layerDoc();
    let d = setLayerValues(doc, layerId, { x: 100 }, 24, "Taşı", "step").apply(doc);
    d = setLayerValues(d, layerId, { x: 10 }, 0).apply(d);
    expect(d.animation.layers[layerId]?.x?.keys[0]?.interpolation).toBe("step");
  });

  it("komut geri alınınca kanal ve kayıtlı değer eski haline döner", () => {
    const { doc, layerId } = layerDoc();
    const cmd = setLayerValues(doc, layerId, { x: 100, opacity: 0.5 }, 24);
    expect(cmd.revert(cmd.apply(doc))).toEqual(doc);
  });

  it("nokta konumları canlanır; katman ve nokta animasyonu birlikte çalışır", () => {
    const { doc, layerId } = docWithShapes(shape("s", [[10, 0]]));
    let d = setPointPositions(doc, layerId, new Map([["s.p0", vec2(30, 0)]]), 10).apply(doc);
    d = setLayerValues(d, layerId, { x: 1000 }, 10).apply(d);

    const at5 = evaluate(d, 5);
    const point = resolvedVector(d).shapes[0]?.contours[0]?.points[0];
    expect(point).toMatchObject({ x: 10 });
    const layer5 = at5.layers[0];
    const p5 = layer5?.kind === "vector" ? layer5.shapes[0]?.contours[0]?.points[0] : undefined;
    expect(p5).toMatchObject({ x: 20, y: 0 });
    expect(layer5?.matrix[4]).toBe(500);
  });
});

describe("anahtar düzenleme", () => {
  function animated() {
    const doc = createDocument();
    const layerId = doc.layers[0]?.id ?? "";
    let d = setLayerValues(doc, layerId, { x: 100 }, 10).apply(doc);
    d = setLayerValues(d, layerId, { x: 200 }, 20).apply(d);
    const ref = (frame: number): KeyRef => ({
      channel: { kind: "layer", layerId, property: "x" },
      frame,
    });
    const frames = (doc: KareDocument) =>
      doc.animation.layers[layerId]?.x?.keys.map((k) => [k.frame, k.value]);
    return { doc: d, layerId, ref, frames };
  }

  it("moveKeys anahtarları kaydırır ve hedefteki anahtarın yerine geçer", () => {
    const { doc, ref, frames } = animated();
    expect(frames(moveKeys(doc, [ref(10)], 5).apply(doc))).toEqual([
      [0, 0],
      [15, 100],
      [20, 200],
    ]);
    expect(frames(moveKeys(doc, [ref(10)], 10).apply(doc))).toEqual([
      [0, 0],
      [20, 100],
    ]);
    expect(frames(moveKeys(doc, [ref(10)], -50).apply(doc))).toEqual([
      [0, 100],
      [20, 200],
    ]);
  });

  it("deleteKeys son anahtar da silinince kanalı kaldırır", () => {
    const { doc, layerId, ref } = animated();
    const next = deleteKeys(doc, [ref(0), ref(10), ref(20)]).apply(doc);
    expect(next.animation.layers[layerId]).toBeUndefined();
  });

  it("setKeysInterpolation yalnızca seçili anahtarları değiştirir", () => {
    const { doc, layerId, ref } = animated();
    const next = setKeysInterpolation(doc, [ref(10)], "ease").apply(doc);
    expect(next.animation.layers[layerId]?.x?.keys.map((k) => k.interpolation)).toEqual([
      "linear",
      "ease",
      "linear",
    ]);
  });

  it("kopyalanan anahtarlar aradaki uzaklığı koruyarak yapıştırılır", () => {
    const { doc, ref, frames } = animated();
    const clipboard = copyKeys(doc, [ref(10), ref(20)]);
    expect(frames(pasteKeys(doc, clipboard, 40).apply(doc))).toEqual([
      [0, 0],
      [10, 100],
      [20, 200],
      [40, 100],
      [50, 200],
    ]);
  });

  it("keyLayer bu karedeki değerleri anahtar yapar", () => {
    const { doc, layerId } = animated();
    const next = keyLayer(doc, layerId, 15, {
      layer: { x: 150, rotation: 0 },
      points: new Map(),
    }).apply(doc);
    expect(next.animation.layers[layerId]?.x?.keys.map((k) => k.frame)).toEqual([0, 10, 15, 20]);
    expect(next.animation.layers[layerId]?.rotation?.keys).toHaveLength(1);
  });
});

describe("silme kanalları temizler", () => {
  it("deletePoints noktanın kanalını, deleteLayer katmanın kanallarını siler", () => {
    const { doc, layerId } = docWithShapes(
      shape("s", [
        [0, 0],
        [5, 5],
      ]),
    );
    let d = setPointPositions(doc, layerId, new Map([["s.p0", vec2(1, 1)]]), 5).apply(doc);
    d = setLayerValues(d, layerId, { rotation: 45 }, 5).apply(d);
    expect(Object.keys(d.animation.points)).toEqual(["s.p0"]);

    expect(deletePoints(d, layerId, new Set(["s.p0"])).apply(d).animation.points).toEqual({});
    expect(deleteLayer(d, layerId).apply(d).animation).toEqual({
      layers: {},
      points: {},
      switches: {},
      bones: {},
    });
  });
});
