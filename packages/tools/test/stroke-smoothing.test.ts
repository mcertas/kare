import { describe, expect, it } from "vitest";
import { smoothStroke } from "../src/stroke-smoothing";

let seed = 3;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;

/** Komşu parçalar arasındaki toplam dönüş (radyan): titrek iz çok döner. */
const turning = (p: readonly { x: number; y: number }[]) => {
  let sum = 0;
  for (let i = 1; i + 1 < p.length; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    if (!a || !b || !c) continue;
    const d = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
    sum += Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  }
  return sum;
};

describe("raster izini yumuşatma (ADR 0090)", () => {
  it("titrek düz çizgi düzleşir; uçları yerinde kalır", () => {
    const raw = Array.from({ length: 101 }, (_, i) => ({
      x: Math.round(i * 3 + noise()),
      y: Math.round(50 + noise()),
    }));
    const out = smoothStroke(raw, 1);
    expect(turning(out)).toBeLessThan(turning(raw) / 15);
    expect(out[0]?.x).toBeCloseTo(raw[0]?.x ?? 0);
    expect(out[0]?.y).toBeCloseTo(raw[0]?.y ?? 0);
    expect(out.at(-1)?.x).toBeCloseTo(raw.at(-1)?.x ?? 0);
    for (const p of out) expect(Math.abs(p.y - 50)).toBeLessThan(1.5);
  });

  it("hızlı çizilen daire köşeli kalmaz, küçük daire küçülmez", () => {
    for (const [radius, count] of [
      [60, 12],
      [12, 30],
    ] as const) {
      const raw = Array.from({ length: count * 2 + 1 }, (_, i) => ({
        x: Math.cos((i / count) * 2 * Math.PI) * radius,
        y: Math.sin((i / count) * 2 * Math.PI) * radius,
      }));
      const out = smoothStroke(raw, 1);
      const middle = out.slice(Math.floor(out.length / 4), Math.floor((out.length * 3) / 4));
      for (const p of middle) {
        const r = Math.hypot(p.x, p.y) / radius;
        expect(r).toBeGreaterThan(0.9);
        expect(r).toBeLessThan(1.05);
      }
    }
  });

  it("keskin köşe yuvarlanmaz", () => {
    const raw = Array.from({ length: 61 }, (_, i) =>
      i <= 30 ? { x: i * 3, y: 0 } : { x: 90, y: (i - 30) * 3 },
    );
    const out = smoothStroke(raw, 1);
    expect(Math.min(...out.map((p) => Math.hypot(p.x - 90, p.y)))).toBeLessThan(3.1);
  });

  it("dar kıvrım köşe sayılmaz, yuvarlak kalır", () => {
    // Uçları 10 piksel yarıçaplı, uzun ince ilmek.
    const raw = [
      ...Array.from({ length: 20 }, (_, i) => ({ x: 0, y: -60 + i * 3 })),
      ...Array.from({ length: 11 }, (_, i) => ({
        x: 10 - Math.cos((i / 10) * Math.PI) * 10,
        y: Math.sin((i / 10) * Math.PI) * 10,
      })),
      ...Array.from({ length: 20 }, (_, i) => ({ x: 20, y: -3 - i * 3 })),
    ];
    const out = smoothStroke(raw, 1);
    let sharpest = 0;
    for (let i = 1; i + 1 < out.length; i++) {
      sharpest = Math.max(sharpest, turning(out.slice(i - 1, i + 2)));
    }
    expect(sharpest).toBeLessThan(0.4);
  });

  it("ölçek yakınlığa göre; basınç da yumuşar, kısa iz aynen kalır", () => {
    const raw = Array.from({ length: 50 }, (_, i) => ({ x: i * 2, y: 0, pressure: i % 2 }));
    const out = smoothStroke(raw, 1);
    const inner = out.slice(10, -10).map((p) => p.pressure ?? 0);
    expect(Math.max(...inner) - Math.min(...inner)).toBeLessThan(0.1);
    expect(smoothStroke(raw, 2).length).toBeLessThan(out.length);
    expect(smoothStroke(raw.slice(0, 2), 1)).toEqual(raw.slice(0, 2));
  });
});
