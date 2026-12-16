import { describe, expect, it } from "vitest";
import { followScroll, rulerSteps } from "../src/components/timelineZoom";

describe("zaman çizelgesinin yakınlığı (ADR 0085)", () => {
  it("cetvel numaraları sıkışmaz", () => {
    expect(rulerSteps(12)).toEqual({ label: 10, tick: 5 });
    expect(rulerSteps(60)).toEqual({ label: 2, tick: 1 });
    expect(rulerSteps(1)).toEqual({ label: 100, tick: 50 });
    for (const width of [0.5, 0.9, 3, 7, 20, 33]) {
      const { label, tick } = rulerSteps(width);
      expect(label * width).toBeGreaterThanOrEqual(80);
      expect(label % tick).toBe(0);
    }
  });

  it("kafa görünür kalır: dururken kadar kayar, oynatırken sayfa çevrilir", () => {
    const view = { left: 0, width: 480 };
    expect(followScroll(view, 10, 12, false)).toBe(0);
    expect(followScroll(view, 40, 12, false)).toBe(12);
    expect(followScroll(view, 40, 12, true)).toBe(456);
    expect(followScroll({ left: 600, width: 480 }, 1, 12, true)).toBe(0);
    expect(followScroll({ left: 600, width: 480 }, 20, 12, false)).toBe(240);
  });
});
