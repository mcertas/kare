import { describe, expect, it } from "vitest";
import { strokeCoverage, type SoftPoint } from "../src";

const at = (x: number, y: number, radius = 3, opacity = 1): SoftPoint => ({
  x,
  y,
  radius,
  opacity,
});

describe("yumuşak kenarlı iz (ADR 0090)", () => {
  const value = (points: SoftPoint[], x: number, y: number) => {
    const c = strokeCoverage(points, 100, 100);
    if (!c || x < c.x || y < c.y || x >= c.x + c.width || y >= c.y + c.height) return 0;
    return c.data[(y - c.y) * c.width + x - c.x] ?? 0;
  };

  it("ortası dolu, kenarı geçişli, dışı boş", () => {
    const line = [at(10, 20), at(80, 20)];
    expect(value(line, 40, 20)).toBe(255);
    const edge = value(line, 40, 22);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(255);
    expect(value(line, 40, 26)).toBe(0);
  });

  it("kendi üstünden geçince koyulaşmaz; koyuluk boyunca değişir", () => {
    const back = [at(10, 20, 3, 0.4), at(80, 20, 3, 0.4), at(10, 20, 3, 0.4)];
    expect(value(back, 40, 20)).toBe(102);
    const fade = [at(10, 20, 3, 0), at(90, 20, 3, 1)];
    expect(value(fade, 30, 20)).toBeLessThan(value(fade, 70, 20));
  });

  it("yarım pikselden ince iz incelmek yerine soluklaşır", () => {
    expect(value([at(10, 20.5, 0.1), at(80, 20.5, 0.1)], 40, 20)).toBeLessThan(
      value([at(10, 20.5, 0.5), at(80, 20.5, 0.5)], 40, 20) / 3,
    );
  });

  it("yüzeyin dışındaki iz boş; taşan iz kırpılır", () => {
    expect(strokeCoverage([at(-50, -50)], 100, 100)).toBeNull();
    const c = strokeCoverage([at(0, 0), at(200, 0)], 100, 100);
    expect(c).toMatchObject({ x: 0, y: 0, width: 100 });
  });
});
