import { describe, expect, it } from "vitest";
import {
  createDocument,
  createTextLayer,
  evaluate,
  layerLocalBounds,
  setLayerText,
  setLayerValues,
  textBounds,
  withAutoPivot,
  type KareDocument,
} from "../src";

function doc(): KareDocument {
  const title = { ...createTextLayer("Title", "Hello", { x: 100, y: 200 }), id: "title" };
  return { ...createDocument(), layers: [title] };
}

describe("metin katmanı", () => {
  it("metin sahneye taşınır; pivot metnin ortasında; sınırlar yaklaşık", () => {
    const d = doc();
    const layer = evaluate(d, 0).layers[0];
    expect(layer?.kind === "vector" && layer.text).toMatchObject({
      content: "Hello",
      x: 100,
      y: 200,
      reveal: 1,
    });
    const bounds = layerLocalBounds(d.layers[0] ?? createTextLayer("", "", { x: 0, y: 0 }));
    expect(bounds?.x).toBe(100);
    expect(bounds?.y).toBe(200);
    expect(d.layers[0]?.transform.pivotX).toBeCloseTo(100 + (bounds?.width ?? 0) / 2);
    // Ortalı ve sağa hizalı metin bağlantı noktasının çevresinde.
    const first = d.layers[0];
    if (first?.type !== "vector" || !first.text) throw new Error();
    const text = { ...first.text, align: "center" as const };
    expect(textBounds(text).x).toBeCloseTo(100 - textBounds(text).width / 2);
  });

  it("metin değişir, pivot yeni metnin ortasına gelir; geri alınır", () => {
    const base = doc();
    const command = withAutoPivot(
      base,
      setLayerText(base, "title", { content: "Hello world\nSecond line" }),
      "title",
    );
    const d = command.apply(base);
    const layer = d.layers[0];
    const bounds = layer && layerLocalBounds(layer);
    expect(layer?.transform.pivotY).toBeCloseTo(200 + (bounds?.height ?? 0) / 2);
    expect(command.revert(d)).toEqual(base);
    expect(() =>
      setLayerText(createDocument(), createDocument().layers[0]?.id ?? "", {}),
    ).toThrow();
  });

  it("Reveal canlandırılır; 0. karede kayıtlı değere yazılır", () => {
    let d = doc();
    d = setLayerValues(d, "title", { reveal: 0 }, 0, "Reveal", "linear").apply(d);
    expect(d.layers[0]?.type === "vector" && d.layers[0].text?.reveal).toBe(0);
    d = setLayerValues(d, "title", { reveal: 1 }, 10, "Reveal", "linear").apply(d);
    const reveal = (frame: number) => {
      const layer = evaluate(d, frame).layers[0];
      return layer?.kind === "vector" ? layer.text?.reveal : undefined;
    };
    expect(reveal(0)).toBe(0);
    expect(reveal(5)).toBeCloseTo(0.5);
    expect(reveal(10)).toBe(1);
  });
});
