import { describe, expect, it } from "vitest";
import { createDocument, sampleSpeed, speedAt, type Animation } from "../src";

// Hız grafiği (v2.23): değerin kare başına değişimi.

const animation = (interpolation: string): Animation => ({
  ...createDocument().animation,
  layers: {
    a: {
      x: {
        keys: [
          { frame: 0, value: 0, interpolation },
          { frame: 10, value: 100, interpolation: "linear" },
        ],
      },
    },
  },
});
const curve = { channel: { kind: "layer" as const, layerId: "a", property: "x" as const } };

describe("hız grafiği", () => {
  it("doğrusal geçişte hız sabit, son anahtardan sonra 0", () => {
    const a = animation("linear");
    expect(speedAt(a, curve, 3)).toBeCloseTo(10);
    expect(speedAt(a, curve, 9.5)).toBeCloseTo(10);
    expect(speedAt(a, curve, 12)).toBeCloseTo(0);
  });

  it("yumuşak geçişte hız başta ve sonda düşük, ortada yüksek", () => {
    const a = animation("ease");
    const [start, middle, end] = [0, 5, 9.75].map((f) => speedAt(a, curve, f) ?? NaN);
    expect(middle).toBeGreaterThan(10);
    expect(start).toBeLessThan(1);
    expect(end).toBeLessThan(2);
  });

  it("adım geçişinde sıçrama tepe vermez", () => {
    const speeds = sampleSpeed(animation("step"), curve, 0, 12).map((p) => p.y);
    expect(Math.max(...speeds.map(Math.abs))).toBe(0);
  });

  it("konum kanalında bileşen seçilir", () => {
    const a: Animation = {
      ...createDocument().animation,
      points: {
        p: {
          keys: [
            { frame: 0, value: { x: 0, y: 0 }, interpolation: "linear" },
            { frame: 4, value: { x: 8, y: -4 }, interpolation: "linear" },
          ],
        },
      },
    };
    const point = { kind: "point" as const, pointId: "p" };
    expect(speedAt(a, { channel: point, component: "x" }, 1)).toBeCloseTo(2);
    expect(speedAt(a, { channel: point, component: "y" }, 1)).toBeCloseTo(-1);
  });
});
