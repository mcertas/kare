import { createDocument, createDocumentStore } from "@kare/core";
import type { Abr } from "ag-psd";
import { describe, expect, it } from "vitest";
import {
  convertBrush,
  readAbrBrushes,
  roundTip,
  shrinkAlpha,
  transformAlpha,
} from "../src/import/abr";
import { addConvertedBrushes, tidySettings } from "../src/import/brushSet";
import { grainLight } from "@kare/render";
import { DEFAULT_GRAIN } from "@kare/core";

// Photoshop fırçalarını içe aktarma (v2.26). Örnek dosyalar ag-psd'nin testlerinden (MIT,
// LICENSES.md).

declare const process: {
  getBuiltinModule(id: "node:fs"): { readFileSync(path: URL): Uint8Array };
};
const fixture = (name: string) =>
  new Uint8Array(
    process
      .getBuiltinModule("node:fs")
      .readFileSync(new URL(`./fixtures/abr/${name}`, import.meta.url)),
  );

const at = (image: { width: number; alpha: Uint8Array }, x: number, y: number) =>
  image.alpha[y * image.width + x] ?? -1;

describe("gerçek .abr dosyaları", () => {
  it("yumuşak yuvarlak (hesaplanmış) uç: ortası dolu, kenarı boş; aralık %25", () => {
    const [soft] = readAbrBrushes(fixture("simple.abr"));
    expect(soft?.name).toBe("Soft Round");
    expect(soft?.tip.width).toBe(30);
    expect(soft?.settings.spacing).toBe(25);
    if (!soft) throw new Error("fırça yok");
    expect(at(soft.tip, 15, 15)).toBeGreaterThan(240);
    expect(at(soft.tip, 0, 0)).toBe(0);
    // Sertlik 0: yarı yolda yarı boya civarı.
    expect(at(soft.tip, 22, 15)).toBeGreaterThan(40);
    expect(at(soft.tip, 22, 15)).toBeLessThan(220);
    expect(soft.notes).toEqual([]);
  });

  it("sert yuvarlak uç: kenara kadar dolu", () => {
    const [hard] = readAbrBrushes(fixture("tilt.abr"));
    expect(hard?.name).toBe("test2");
    if (!hard) throw new Error("fırça yok");
    expect(at(hard.tip, 26, 15)).toBe(255);
  });

  it("bozuk dosya hata verir", () => {
    expect(() => readAbrBrushes(new Uint8Array([1, 2, 3, 4]))).toThrow();
  });
});

describe("uç görüntüsü", () => {
  const bar = { width: 4, height: 2, alpha: new Uint8Array([255, 255, 0, 0, 255, 255, 0, 0]) };

  it("küçültme ortalama alır; küçükse dokunmaz", () => {
    expect(shrinkAlpha(bar, 8)).toBe(bar);
    expect(shrinkAlpha(bar, 2)).toEqual({ width: 2, height: 1, alpha: new Uint8Array([255, 0]) });
  });

  it("yuvarlaklık basar, 90° çevirir, çevirme aynalar", () => {
    const square = roundTip(40, 1);
    expect(transformAlpha(square, 0, 1, false, false)).toBe(square);
    const flat = transformAlpha(square, 0, 0.5, false, false);
    expect(flat.width).toBe(40);
    expect(flat.height).toBe(20);
    const turned = transformAlpha(
      { width: 20, height: 10, alpha: new Uint8Array(200) },
      90,
      1,
      false,
      false,
    );
    expect([turned.width, turned.height]).toEqual([10, 20]);
    const mirrored = transformAlpha(bar, 0, 1, true, false);
    expect(at(mirrored, 0, 0)).toBe(0);
    expect(at(mirrored, 3, 0)).toBeGreaterThan(200);
  });
});

/** Örnek uçlu, dokulu, ikili ve karıştırıcı bir Photoshop fırçası. */
function sampleAbr(): Abr {
  const off = { control: "off" as const, steps: 25, jitter: 0, minimum: 0 };
  const sample = {
    id: "s1",
    bounds: { x: 0, y: 0, w: 2, h: 2 },
    alpha: new Uint8Array([255, 0, 0, 255]),
  };
  const pattern = {
    id: "p1",
    name: "$$$/Presets/Patterns/Fine=Fine Grain",
    x: 0,
    y: 0,
    bounds: { x: 0, y: 0, w: 1, h: 1 },
    data: new Uint8Array([128, 128, 128, 255]),
  };
  const sampled = (size: number, spacing: number) => ({
    type: "sampled" as const,
    name: "Leaf",
    size,
    angle: 0,
    roundness: 1,
    spacingOn: true,
    spacing,
    flipX: false,
    flipY: false,
    sampledData: "s1",
  });
  return {
    samples: [sample],
    patterns: [pattern],
    brushes: [
      {
        name: " Leafy ",
        shape: sampled(40, 0.5),
        spacing: 1,
        noise: false,
        wetEdges: true,
        buildUp: false,
        useBrushSize: true,
        shapeDynamics: {
          sizeDynamics: { ...off, jitter: 0.3 },
          minimumDiameter: 0,
          tiltScale: 1,
          angleDynamics: { ...off, control: "direction", jitter: 0.5 },
          roundnessDynamics: off,
          minimumRoundness: 0,
          flipX: false,
          flipY: false,
          brushProjection: false,
        },
        scatter: {
          bothAxes: false,
          scatterDynamics: { ...off, jitter: 1.2 },
          countDynamics: off,
          count: 3,
        },
        texture: {
          id: "p1",
          name: "Fine Grain",
          invert: false,
          scale: 0.5,
          brightness: 0,
          contrast: 0,
          blendMode: "multiply",
          depth: 0.8,
          depthMinimum: 0,
          depthDynamics: off,
          textureEachTip: true,
        },
        dualBrush: {
          flip: false,
          shape: sampled(20, 0.3),
          blendMode: "subtract",
          useScatter: true,
          spacing: 1,
          count: 1,
          bothAxes: false,
          countDynamics: off,
          scatterDynamics: { ...off, jitter: 0.4 },
        },
        transfer: { flowDynamics: off, opacityDynamics: { ...off, jitter: 0.25 } },
        toolOptions: {
          type: "mixer brush",
          brushPreset: true,
          flow: 100,
          wetness: 40,
          mix: 70,
          smooth: 0,
          mode: "normal",
          opacity: 100,
          smoothing: false,
          smoothingValue: 0,
          smoothingRadiusMode: false,
          smoothingCatchup: false,
          smoothingCatchupAtEnd: false,
          smoothingZoomCompensation: false,
          pressureSmoothing: false,
          usePressureOverridesSize: false,
          usePressureOverridesOpacity: false,
          useLegacy: false,
        },
      },
    ],
  };
}

describe("Photoshop ayarları kare'ye", () => {
  it("aralık, titremeler, saçılma, doku, ikili fırça ve ıslak boya", () => {
    const abr = sampleAbr();
    const brush = abr.brushes[0];
    if (!brush) throw new Error("fırça yok");
    const converted = convertBrush(brush, abr, 0);
    expect(converted?.name).toBe("Leafy");
    expect(converted?.tip).toEqual({
      width: 2,
      height: 2,
      alpha: new Uint8Array([255, 0, 0, 255]),
    });
    expect(converted?.settings).toMatchObject({
      spacing: 50,
      sizeJitter: 0.3,
      angleJitter: 90,
      align: true,
      scatter: 1.2,
      opacityJitter: 0.25,
      // Photoshop'ta desenin koyu yerleri boyayı alır: kare'de ters çevrilir.
      grain: { textureId: "p1", mode: "paper", scale: 0.5, depth: 0.8, invert: true },
      dual: { mode: "subtract", size: 0.5, spacing: 30, scatter: 0.4 },
      wet: { mix: 0.7, dilution: 0.2, charge: 0 },
    });
    expect(converted?.pattern?.name).toBe("Fine Grain");
    expect(converted?.dualTip?.width).toBe(2);
    expect(converted?.notes).toEqual(["Scatter count", "Wet edges"]);
  });

  it("örneği bulunmayan uç atlanır", () => {
    const abr = { ...sampleAbr(), samples: [] };
    const brush = abr.brushes[0];
    if (!brush) throw new Error("fırça yok");
    expect(convertBrush(brush, abr, 0)).toBeNull();
  });
});

describe("dokümana ekleme", () => {
  it("uçlar, ikinci uç ve desen (bir kez) tek geri alma adımında eklenir", () => {
    const abr = sampleAbr();
    const brush = abr.brushes[0];
    if (!brush) throw new Error("fırça yok");
    const converted = convertBrush(brush, abr, 0);
    if (!converted) throw new Error("çevrilmedi");
    const store = createDocumentStore(createDocument());
    const before = store.getState().past.length;
    const added = addConvertedBrushes(store, [converted, { ...converted, name: "Second" }]);
    const doc = store.getState().doc;
    expect(added).toHaveLength(2);
    // İki fırça ve her birinin ikinci ucu; desen tek doku.
    expect(doc.brushes.map((b) => b.name)).toEqual([
      "Leafy (dual tip)",
      "Leafy",
      "Second (dual tip)",
      "Second",
    ]);
    expect(doc.textures).toHaveLength(1);
    const texture = doc.textures?.[0];
    expect(added[0]?.settings.grain?.textureId).toBe(texture?.id);
    expect(added[0]?.settings.dual?.brushId).toBe(doc.brushes[0]?.id);
    expect(doc.brushes[1]?.defaults).toEqual(added[0]?.settings);
    expect(doc.brushes[1]?.src.startsWith("data:image/png;base64,")).toBe(true);
    store.undo();
    expect(store.getState().doc.brushes).toEqual([]);
    expect(store.getState().past.length).toBe(before);
  });
});

describe("ayar sayıları", () => {
  it("açılar tam sayı, diğerleri iki ondalık; iç içe alanlar da", () => {
    expect(
      tidySettings({
        angleJitter: 95.2718,
        scatter: 0.16701,
        spacing: 25,
        grain: { scale: 0.7752 },
      }),
    ).toEqual({ angleJitter: 95, scatter: 0.17, spacing: 25, grain: { scale: 0.78 } });
  });
});

describe("doku kipleri (v2.26)", () => {
  it("karşıtlık açıklığı 0,5 çevresinde açar, parlaklık kaydırır, sınırlar içinde kalır", () => {
    expect(grainLight(0.75, DEFAULT_GRAIN)).toBe(0.75);
    expect(grainLight(0.75, { ...DEFAULT_GRAIN, invert: true })).toBe(0.25);
    expect(grainLight(0.75, { ...DEFAULT_GRAIN, contrast: 1 })).toBe(1);
    expect(grainLight(0.6, { ...DEFAULT_GRAIN, contrast: 1 })).toBeCloseTo(0.7);
    expect(grainLight(0.5, { ...DEFAULT_GRAIN, brightness: 0.2 })).toBeCloseTo(0.7);
    expect(grainLight(0.1, { ...DEFAULT_GRAIN, brightness: -0.5 })).toBe(0);
  });

  it("Photoshop'un hard mix kipi ve karşıtlığı keskinleştirir, parlaklığı ters işaretle gelir", () => {
    const abr = sampleAbr();
    const brush = abr.brushes[0];
    if (!brush?.texture) throw new Error("doku yok");
    const hard = {
      ...brush,
      texture: { ...brush.texture, blendMode: "hard mix" as const, contrast: 25, brightness: 30 },
    };
    const grain = convertBrush(hard, abr, 0)?.settings.grain;
    expect(grain?.contrast).toBeCloseTo(2.5);
    expect(grain?.brightness).toBeCloseTo(-0.2);
    expect(convertBrush(hard, abr, 0)?.notes).not.toContain("Texture brightness and contrast");
  });
});
