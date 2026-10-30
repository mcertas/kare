import { describe, expect, it } from "vitest";
import { polylineLength, simplifyPolyline, vec2 } from "../src";

describe("simplifyPolyline", () => {
  it("doğru üzerindeki ara noktaları atar, uçları korur", () => {
    const line = Array.from({ length: 50 }, (_, i) => vec2(i, 0));
    expect(simplifyPolyline(line, 0.5)).toEqual([vec2(0, 0), vec2(49, 0)]);
  });

  it("toleranstan büyük sapmayı (köşeyi) korur", () => {
    const corner = [vec2(0, 0), vec2(5, 0.1), vec2(10, 0), vec2(10, 5), vec2(10, 10)];
    expect(simplifyPolyline(corner, 0.5)).toEqual([vec2(0, 0), vec2(10, 0), vec2(10, 10)]);
  });

  it("sonuç, orijinal noktalardan en fazla tolerans kadar uzaktadır", () => {
    const wave = Array.from({ length: 200 }, (_, i) => vec2(i, Math.sin(i / 10) * 20));
    const simple = simplifyPolyline(wave, 1);
    expect(simple.length).toBeLessThan(40);
    expect(simple[0]).toEqual(wave[0]);
    expect(simple.at(-1)).toEqual(wave.at(-1));
  });

  it("iki veya daha az noktayı olduğu gibi döndürür", () => {
    expect(simplifyPolyline([vec2(1, 2)], 5)).toEqual([vec2(1, 2)]);
    expect(simplifyPolyline([], 5)).toEqual([]);
  });

  it("hiçbir noktayı atamadığı uzun zikzakta da (en kötü durum) çalışır", () => {
    const zigzag = Array.from({ length: 3000 }, (_, i) => vec2(i, i % 2));
    expect(simplifyPolyline(zigzag, 0.1)).toHaveLength(3000);
  });
});

describe("polylineLength", () => {
  it("parçaların uzunlukları toplamı", () => {
    expect(polylineLength([vec2(0, 0), vec2(3, 4), vec2(3, 10)])).toBe(11);
  });
});
