import { describe, expect, it } from "vitest";
import {
  channelValue,
  createDocument,
  createGroupLayer,
  createVectorLayer,
  evaluate,
  layerKeyFrame,
  layerTimeMap,
  setLayerTiming,
  setLayerValues,
  smoothNoise,
  type Channel,
  type KareDocument,
} from "../src";

const channel = (
  ...keys: [frame: number, value: number, interpolation?: string, params?: number[]][]
): Channel<number> => ({
  keys: keys.map(([frame, value, interpolation = "linear", params]) => ({
    frame,
    value,
    interpolation,
    ...(params ? { params } : {}),
  })),
});

describe("Cycle geçişi", () => {
  it("anahtardan sonra son N kare tekrar eder", () => {
    // 0–9 arası 0.dan 9.a, 10. karede cycle (10 kare geri): 10–19 = 0–9.
    const c = channel([0, 0], [9, 9], [10, 0, "cycle", [10]]);
    expect(channelValue(c, 5)).toBe(5);
    expect(channelValue(c, 10)).toBe(0);
    expect(channelValue(c, 13)).toBe(3);
    expect(channelValue(c, 25)).toBe(5);
    expect(channelValue(c, 1000)).toBe(0);
  });

  it("sonraki anahtardan itibaren döngü biter", () => {
    const c = channel([0, 0], [4, 4], [8, 0, "cycle", [8]], [20, 50]);
    expect(channelValue(c, 10)).toBe(2);
    expect(channelValue(c, 20)).toBe(50);
    expect(channelValue(c, 30)).toBe(50);
  });
});

describe("Noise geçişi", () => {
  it("anahtarlarda tam değer, arada titreşim; aynı tohumda hep aynı", () => {
    const c = channel([0, 100, "noise", [10, 4]], [40, 100]);
    expect(channelValue(c, 0)).toBe(100);
    expect(channelValue(c, 40)).toBe(100);
    const middle = [10, 15, 20, 25, 30].map((f) => channelValue(c, f, "a") ?? 0);
    expect(middle.some((v) => Math.abs(v - 100) > 0.5)).toBe(true);
    expect(middle.every((v) => Math.abs(v - 100) <= 10)).toBe(true);
    expect([10, 15, 20, 25, 30].map((f) => channelValue(c, f, "a"))).toEqual(middle);
    // Farklı kanal farklı titreşir.
    expect([10, 15, 20, 25, 30].map((f) => channelValue(c, f, "b"))).not.toEqual(middle);
  });

  it("son anahtarda titreşim sürer; konum kanalında x ve y ayrı", () => {
    const c: Channel<{ x: number; y: number }> = {
      keys: [{ frame: 0, value: { x: 0, y: 0 }, interpolation: "noise", params: [5, 3] }],
    };
    const values = [6, 9, 12, 15].map((f) => channelValue(c, f, "p") ?? { x: 0, y: 0 });
    expect(values.some((v) => v.x !== v.y)).toBe(true);
    expect(values.every((v) => Math.abs(v.x) <= 5 && Math.abs(v.y) <= 5)).toBe(true);
    expect(smoothNoise("s", 2, 4)).toBe(smoothNoise("s", 2, 4));
  });
});

describe("katman zamanı", () => {
  function doc(): KareDocument {
    const ball = { ...createVectorLayer("Ball"), id: "ball" };
    const group = { ...createGroupLayer("Walker", [ball]), id: "walker" };
    let d: KareDocument = { ...createDocument(), layers: [group] };
    d = setLayerValues(d, "ball", { x: 0 }, 0, "Move", "linear").apply(d);
    d = setLayerValues(d, "ball", { x: 100 }, 10, "Move", "linear").apply(d);
    return d;
  }
  const xAt = (d: KareDocument, frame: number) =>
    evaluate(d, frame).layers.find((l) => l.id === "ball")?.transform.x;

  it("kaydırma ve hız alt katmanlara uygulanır; geri alınır", () => {
    const base = doc();
    const command = setLayerTiming(base, "walker", { offset: 5, speed: 2 });
    const d = command.apply(base);
    expect(xAt(d, 5)).toBe(0);
    expect(xAt(d, 7)).toBeCloseTo(40);
    expect(xAt(d, 10)).toBe(100);
    expect(command.revert(d)).toEqual(base);
    // Kaydırmasız normal hız kayıttan çıkar.
    const cleared = setLayerTiming(d, "walker", { offset: 0, speed: 1 }).apply(d);
    expect(cleared.layers[0]).not.toHaveProperty("timing");
    expect(() => setLayerTiming(base, "walker", { offset: 0, speed: 0 })).toThrow();
  });

  it("ana kare ↔ katman karesi; anahtar karesi tam sayı", () => {
    let d = doc();
    d = setLayerTiming(d, "walker", { offset: 4, speed: 0.5 }).apply(d);
    d = setLayerTiming(d, "ball", { offset: 2, speed: 1 }).apply(d);
    const time = layerTimeMap(d, "ball");
    expect(time.shifted).toBe(true);
    expect(time.toLocal(10)).toBe(1);
    expect(time.toGlobal(1)).toBe(10);
    expect(layerKeyFrame(d, "ball", 11)).toBe(2);
    expect(layerKeyFrame(d, "ball", 0)).toBe(0);
    expect(layerTimeMap(d, null).shifted).toBe(false);
    expect(layerKeyFrame(createDocument(), null, 7)).toBe(7);
  });
});
