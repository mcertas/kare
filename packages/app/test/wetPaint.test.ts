import { describe, expect, it } from "vitest";
import { averagePaint, blendByMask, mixPaint } from "@kare/render";

// Islak boya ve Smudge (v2.26): rengin karışması ve alttaki rengin okunması.

describe("ıslak boya", () => {
  const red = { r: 255, g: 0, b: 0, a: 1 };
  const blue = { r: 0, g: 0, b: 255, a: 1 };

  it("fırça alttaki rengi alma oranında karışır; boş yerde rengi değişmez", () => {
    expect(mixPaint(red, blue, 0.25, false)).toEqual({ r: 191.25, g: 0, b: 63.75, a: 1 });
    expect(mixPaint(red, { r: 0, g: 0, b: 0, a: 0 }, 0.5, false)).toEqual(red);
    // Yarı saydam alt renk yarı etkiler.
    expect(mixPaint(red, { ...blue, a: 0.5 }, 0.5, false).b).toBeCloseTo(63.75);
  });

  it("Smudge saydamlığı da taşır; boş yere sürüklenen renk incelir ama rengini korur", () => {
    const smeared = mixPaint(red, { r: 0, g: 0, b: 0, a: 0 }, 0.5, true);
    expect(smeared).toEqual({ r: 255, g: 0, b: 0, a: 0.5 });
    expect(mixPaint(red, blue, 0.5, true)).toEqual({ r: 127.5, g: 0, b: 127.5, a: 1 });
  });

  it("alttaki renk saydamlığa göre ağırlıklı ortalama; dikdörtgen resme kırpılır", () => {
    // 2 × 1: kırmızı opak, mavi saydam.
    const image = {
      width: 2,
      height: 1,
      data: Uint8ClampedArray.from([255, 0, 0, 255, 0, 0, 255, 0]),
    };
    expect(averagePaint(image, -5, -5, 10, 10)).toEqual({ r: 255, g: 0, b: 0, a: 0.5 });
    expect(averagePaint(image, 1, 0, 2, 1)).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it("doku ve ikili fırça maskesi: maske yoksa eski piksel, tamsa yeni, yarıysa arası", () => {
    const before = Uint8ClampedArray.from([255, 0, 0, 255, 0, 0, 0, 0]);
    const after = Uint8ClampedArray.from([0, 0, 255, 255, 0, 255, 0, 255]);
    expect([
      ...blendByMask(before, after, Uint8ClampedArray.from([0, 0, 0, 0, 0, 0, 0, 255])),
    ]).toEqual([255, 0, 0, 255, 0, 255, 0, 255]);
    // Yarı maske: renk eskiyle yeninin arası; boş pikselde renk korunur, saydamlık yarı.
    expect([
      ...blendByMask(before, after, Uint8ClampedArray.from([0, 0, 0, 128, 0, 0, 0, 128])),
    ]).toEqual([127, 0, 128, 255, 0, 255, 0, 128]);
  });
});
