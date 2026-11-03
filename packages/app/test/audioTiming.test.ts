import { describe, expect, it } from "vitest";
import { frameLevels, framePeaks, heardFrame, scheduleTrack } from "../src/audio/timing";

describe("framePeaks", () => {
  it("her kare için kanallar boyunca en küçük ve en büyük örnek", () => {
    // 4 örnek/sn, 2 fps: kare başına 2 örnek.
    const left = new Float32Array([0.5, -0.25, 0.1, 0.2, -0.9]);
    const right = new Float32Array([0, 0.75, 0, 0, 0]);
    const peaks = [...framePeaks([left, right], 4, 2)];
    [-0.25, 0.75, 0, 0.2, -0.9, 0].forEach((v, i) => expect(peaks[i]).toBeCloseTo(v, 6));
    expect(peaks).toHaveLength(6);
  });
});

describe("heardFrame", () => {
  it("çıkış gecikmesini çıkarır; ses duyulmadan kare ilerlemez", () => {
    // 24 fps, 0,1 sn gecikme: 1,1 sn sonra duyulan 1 sn = 24 kare.
    expect(heardFrame(11.1, 10, 0.1, 24, 5)).toBe(29);
    expect(heardFrame(10.05, 10, 0.1, 24, 5)).toBe(5);
  });
});

describe("scheduleTrack", () => {
  it("başlamamış sesi bekletir, başlamış sesi ortasından, bitmiş sesi hiç çalmaz", () => {
    expect(scheduleTrack(1, 3, 10)).toEqual({ delay: 2, offset: 0 });
    expect(scheduleTrack(5, 3, 10)).toEqual({ delay: 0, offset: 2 });
    expect(scheduleTrack(20, 3, 10)).toBeNull();
  });
});

describe("frameLevels", () => {
  it("her karenin RMS ses düzeyi", () => {
    const data = new Float32Array([1, -1, 0, 0, 0.5, 0.5]);
    const levels = frameLevels([data], 6, 3);
    expect(levels).toHaveLength(3);
    expect(levels[0]).toBeCloseTo(1, 6);
    expect(levels[1]).toBe(0);
    expect(levels[2]).toBeCloseTo(0.5, 6);
  });
});
