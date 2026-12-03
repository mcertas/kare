import { describe, expect, it } from "vitest";
import {
  clearColorEffect,
  createDocument,
  createVectorLayer,
  evaluate,
  findLayer,
  hasColorEffects,
  layerChannelRefs,
  setLayerValues,
  type KareDocument,
} from "../src";

// Renk efektleri (v2.23): ton, doygunluk, parlaklık, renklendirme, ışıma.

function doc(): KareDocument {
  return { ...createDocument(), layers: [{ ...createVectorLayer("A"), id: "a" }] };
}

const effectsAt = (d: KareDocument, frame: number) =>
  evaluate(d, frame).layers.find((l) => l.id === "a")?.effects ?? null;

describe("renk efektleri", () => {
  it("0. karede kayıtlı değer yazılır; varsayılana dönen değer kayıttan çıkar", () => {
    let d = doc();
    d = setLayerValues(d, "a", { hue: 40, brightness: 1.5 }, 0).apply(d);
    expect(findLayer(d, "a")?.effects).toEqual({ hue: 40, brightness: 1.5 });
    expect(d.animation.layers.a).toBeUndefined();
    expect(hasColorEffects(effectsAt(d, 10))).toBe(true);
    d = setLayerValues(d, "a", { hue: 0, brightness: 1 }, 0).apply(d);
    expect(findLayer(d, "a")?.effects).toBeUndefined();
    expect(hasColorEffects(effectsAt(d, 10))).toBe(false);
  });

  it("başka karede anahtar yazar ve değerler ara karelerde karışır", () => {
    let d = doc();
    d = setLayerValues(d, "a", { tint: 1 }, 4, "Layer effects", "linear").apply(d);
    expect(d.animation.layers.a?.tint?.keys.map((k) => [k.frame, k.value])).toEqual([
      [0, 0],
      [4, 1],
    ]);
    // Renklendirme ayarı yoksa varsayılan renk (beyaz) kullanılır.
    expect(effectsAt(d, 2)?.tint).toEqual({ color: "#ffffff", amount: 0.5 });
    expect(effectsAt(d, 0)?.tint?.amount).toBe(0);
    expect(layerChannelRefs(d, findLayer(d, "a") ?? createVectorLayer("x"))).toContainEqual({
      kind: "layer",
      layerId: "a",
      property: "tint",
    });
  });

  it("kanalsız katmanda efekt nesnesi her karede aynı nesnedir", () => {
    let d = doc();
    d = setLayerValues(d, "a", { saturation: 0 }, 0).apply(d);
    expect(effectsAt(d, 3)).toBe(findLayer(d, "a")?.effects);
  });

  it("efekti kapatmak ayarı ve anahtarlarını siler; öteki kanallar kalır", () => {
    let d = doc();
    d = setLayerValues(d, "a", { glow: 0.8, x: 5 }, 6).apply(d);
    expect(effectsAt(d, 6)?.glow?.opacity).toBeCloseTo(0.8);
    const command = clearColorEffect(d, "a", "glow");
    const next = command.apply(d);
    expect(next.animation.layers.a?.glow).toBeUndefined();
    expect(next.animation.layers.a?.x).toBeDefined();
    expect(findLayer(next, "a")?.effects).toBeUndefined();
    expect(command.revert(next)).toEqual(d);
  });
});
