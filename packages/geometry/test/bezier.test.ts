import { describe, expect, it } from "vitest";
import {
  closestPointOnCubic,
  cubicAt,
  cubicLength,
  flattenCubic,
  pointInPolygons,
  splitCubic,
  vec2,
  windingNumber,
  type Cubic,
  type Vec2,
} from "../src";

/** Yarıçapı r olan çeyrek çemberin standart kübik yaklaşımı. */
const K = 0.5522847498;
function quarterCircle(r: number): Cubic {
  return [vec2(r, 0), vec2(r, r * K), vec2(r * K, r), vec2(0, r)];
}

const line: Cubic = [vec2(0, 0), vec2(10, 0), vec2(20, 0), vec2(30, 0)];
const s: Cubic = [vec2(0, 0), vec2(50, 100), vec2(100, -100), vec2(150, 0)];

function expectClose(a: Vec2, b: Vec2, digits = 9) {
  expect(a.x).toBeCloseTo(b.x, digits);
  expect(a.y).toBeCloseTo(b.y, digits);
}

describe("cubicAt", () => {
  it("t=0 ve t=1'de uç noktaları verir", () => {
    expect(cubicAt(s, 0)).toEqual(vec2(0, 0));
    expect(cubicAt(s, 1)).toEqual(vec2(150, 0));
  });
});

describe("splitCubic", () => {
  it("iki parça aynı eğriyi çizer", () => {
    const [left, right] = splitCubic(s, 0.3);
    expectClose(left[3], cubicAt(s, 0.3));
    expect(right[0]).toEqual(left[3]);
    // Sol parçanın t=0.5'i, orijinalin t=0.15'idir.
    expectClose(cubicAt(left, 0.5), cubicAt(s, 0.15));
    // Sağ parçanın t=0.5'i, orijinalin t=0.65'idir.
    expectClose(cubicAt(right, 0.5), cubicAt(s, 0.65));
  });
});

describe("cubicLength", () => {
  it("düz eğrinin uzunluğu kiriş uzunluğudur", () => {
    expect(cubicLength(line)).toBeCloseTo(30, 6);
  });

  it("çeyrek çember yaklaşık πr/2'dir", () => {
    const r = 100;
    expect(cubicLength(quarterCircle(r)) / ((Math.PI * r) / 2)).toBeCloseTo(1, 3);
  });

  it("parçaların uzunlukları toplamı bütüne eşittir", () => {
    const [left, right] = splitCubic(s, 0.4);
    expect(cubicLength(left) + cubicLength(right)).toBeCloseTo(cubicLength(s), 2);
  });
});

describe("closestPointOnCubic", () => {
  it("eğri üzerindeki noktaya sıfır mesafe bulur", () => {
    const target = cubicAt(s, 0.37);
    const r = closestPointOnCubic(s, target);
    expect(r.distance).toBeLessThan(1e-6);
    expect(r.t).toBeCloseTo(0.37, 5);
  });

  it("çemberin dışındaki noktaya mesafe yaklaşık (d - r)'dir", () => {
    const r = 100;
    const p = vec2(Math.cos(Math.PI / 5) * 150, Math.sin(Math.PI / 5) * 150);
    const result = closestPointOnCubic(quarterCircle(r), p);
    // Kübik yaklaşım gerçek çemberden en fazla ~%0.03 sapar.
    expect(result.distance).toBeCloseTo(50, 0);
  });
});

describe("flattenCubic", () => {
  it("uç noktaları içerir ve istenen sayıda parça üretir", () => {
    const points = flattenCubic(s, 8);
    expect(points).toHaveLength(9);
    expect(points[0]).toEqual(vec2(0, 0));
    expect(points[8]).toEqual(vec2(150, 0));
  });
});

describe("pointInPolygons", () => {
  const outer = [vec2(0, 0), vec2(100, 0), vec2(100, 100), vec2(0, 100)];
  const innerSame = [vec2(25, 25), vec2(75, 25), vec2(75, 75), vec2(25, 75)];
  const innerReverse = [...innerSame].reverse();

  it("tek konturda iki kural da aynı sonucu verir", () => {
    expect(windingNumber(outer, vec2(50, 50))).not.toBe(0);
    for (const rule of ["nonzero", "evenodd"] as const) {
      expect(pointInPolygons([outer], vec2(50, 50), rule)).toBe(true);
      expect(pointInPolygons([outer], vec2(150, 50), rule)).toBe(false);
    }
  });

  it("evenodd iç konturu her zaman delik yapar", () => {
    expect(pointInPolygons([outer, innerSame], vec2(50, 50), "evenodd")).toBe(false);
    expect(pointInPolygons([outer, innerReverse], vec2(50, 50), "evenodd")).toBe(false);
    expect(pointInPolygons([outer, innerSame], vec2(10, 50), "evenodd")).toBe(true);
  });

  it("nonzero yalnızca ters yönlü iç konturu delik yapar", () => {
    expect(pointInPolygons([outer, innerSame], vec2(50, 50), "nonzero")).toBe(true);
    expect(pointInPolygons([outer, innerReverse], vec2(50, 50), "nonzero")).toBe(false);
  });
});
