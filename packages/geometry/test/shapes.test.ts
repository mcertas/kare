import { describe, expect, it } from "vitest";
import { projectOnSegment, rectContainsPoint, rectFromPoints, vec2 } from "../src";

describe("rect", () => {
  it("köşe sırası fark etmeksizin dikdörtgen oluşturur", () => {
    expect(rectFromPoints(vec2(10, 5), vec2(2, 8))).toEqual({ x: 2, y: 5, width: 8, height: 3 });
  });

  it("kenardaki noktayı içeride sayar", () => {
    const r = rectFromPoints(vec2(0, 0), vec2(10, 10));
    expect(rectContainsPoint(r, vec2(10, 0))).toBe(true);
    expect(rectContainsPoint(r, vec2(5, 5))).toBe(true);
    expect(rectContainsPoint(r, vec2(10.01, 5))).toBe(false);
  });
});

describe("projectOnSegment", () => {
  it("dik izdüşümü ve mesafeyi bulur", () => {
    const r = projectOnSegment(vec2(5, 3), vec2(0, 0), vec2(10, 0));
    expect(r.point).toEqual(vec2(5, 0));
    expect(r.t).toBe(0.5);
    expect(r.distance).toBe(3);
  });

  it("parçanın dışındaki noktayı en yakın uca sabitler", () => {
    const r = projectOnSegment(vec2(-4, 3), vec2(0, 0), vec2(10, 0));
    expect(r.t).toBe(0);
    expect(r.distance).toBe(5);
  });

  it("sıfır uzunluklu parçada uç noktaya olan mesafeyi verir", () => {
    const r = projectOnSegment(vec2(3, 4), vec2(0, 0), vec2(0, 0));
    expect(r.distance).toBe(5);
  });
});
