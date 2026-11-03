import { describe, expect, it } from "vitest";
import { createFrameStats } from "../src/perf";

describe("createFrameStats", () => {
  it("son bir saniyedeki çizimlerden FPS ve süre hesaplar", () => {
    const stats = createFrameStats();
    for (let i = 0; i < 60; i++) stats.record(i * (1000 / 60), i === 30 ? 9 : 3);
    const snap = stats.snapshot(1000);
    expect(snap.fps).toBe(60);
    expect(snap.renderMs).toBeCloseTo(3.1, 5);
    expect(snap.worstMs).toBe(9);
  });

  it("pencere dışındaki eski çizimleri saymaz", () => {
    const stats = createFrameStats();
    stats.record(0, 5);
    stats.record(2000, 2);
    expect(stats.snapshot(2500)).toEqual({ fps: 1, renderMs: 2, worstMs: 2 });
    expect(stats.snapshot(5000).fps).toBe(0);
  });
});
