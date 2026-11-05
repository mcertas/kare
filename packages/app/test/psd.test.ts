import { createDocument, evaluate, type GroupLayer, type ImageLayer } from "@kare/core";
import { parseDataUrl, readJson, serializeJson } from "@kare/io";
import { writePsd, type Psd } from "ag-psd";
import { describe, expect, it } from "vitest";
import { importPsd } from "../src/import/psd";

const pixels = (width: number, height: number, rgba: readonly number[]) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(rgba, i * 4);
  return { width, height, data } as unknown as ImageData;
};

function sample(): ArrayBuffer {
  const psd: Psd = {
    width: 400,
    height: 300,
    children: [
      { name: "Background", left: 0, top: 0, imageData: pixels(400, 300, [220, 230, 255, 255]) },
      {
        name: "Character",
        opened: true,
        children: [
          { name: "Body", left: 150, top: 100, imageData: pixels(80, 120, [60, 160, 90, 255]) },
          {
            name: "Shadow",
            left: 140,
            top: 210,
            opacity: 0.5,
            blendMode: "multiply",
            hidden: true,
            imageData: pixels(100, 20, [0, 0, 0, 255]),
          },
          {
            name: "Glow",
            left: 0,
            top: 0,
            blendMode: "color dodge",
            imageData: pixels(4, 4, [255, 255, 255, 255]),
          },
        ],
      },
    ],
  };
  return writePsd(psd, { generateThumbnail: false });
}

describe("PSD içe aktarma", () => {
  it("katmanlar resim, gruplar grup; sıra, konum, saydamlık, görünürlük, karışım", () => {
    const result = importPsd(sample(), "hero");
    if (!result.ok) throw new Error(result.error);
    const { layer, width, height, warnings } = result.result;
    expect([width, height]).toEqual([400, 300]);
    expect(layer.name).toBe("hero");
    expect(layer.children.map((l) => l.name)).toEqual(["Background", "Character"]);
    const background = layer.children[0] as ImageLayer;
    expect(background).toMatchObject({ type: "image", width: 400, height: 300 });
    const character = layer.children[1] as GroupLayer;
    const [body, shadow, glow] = character.children as ImageLayer[];
    expect(body?.transform).toMatchObject({ x: 150, y: 100, pivotX: 40, pivotY: 60 });
    expect(shadow).toMatchObject({ visible: false, blend: "multiply" });
    expect(shadow?.opacity).toBeCloseTo(0.5, 1);
    // Kare'de olmayan karışım modu normal olur ve söylenir.
    expect(glow?.blend).toBeUndefined();
    expect(warnings.join(" ")).toMatch(/blend modes/);
    // Piksel verisi PNG olarak gömülür.
    const png = parseDataUrl(body?.src ?? "");
    expect(png?.mime).toBe("image/png");
    expect([...(png?.bytes.subarray(1, 4) ?? [])]).toEqual([80, 78, 71]);
  });

  it("sonuç geçerli bir doküman katmanı; kaydedilip açılır", () => {
    const result = importPsd(sample(), "hero");
    if (!result.ok) throw new Error(result.error);
    const doc = { ...createDocument(), layers: [result.result.layer] };
    expect(readJson(serializeJson(doc))).toEqual({ ok: true, doc });
    expect(() => evaluate(doc, 0)).not.toThrow();
  });

  it("PSD olmayan dosya okunur bir hata verir", () => {
    expect(importPsd(new TextEncoder().encode("hello").buffer, "x")).toMatchObject({ ok: false });
  });
});
