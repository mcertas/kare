import { describe, expect, it } from "vitest";
import { MAX_VIDEO_FRAMES, videoFramePlan, videoName, videoSize } from "../src/import/video";

// Video içe aktarma (v2.25): hangi kareler, hangi adla, hangi boyutta.

describe("videoFramePlan", () => {
  it("belgenin kare hızında her karenin ortası", () => {
    const { times, truncated } = videoFramePlan(1, 4, 1);
    expect(times).toEqual([0.125, 0.375, 0.625, 0.875]);
    expect(truncated).toBe(false);
  });

  it("ikişerli: iki karede bir; aralık sınırları kırpılır", () => {
    expect(videoFramePlan(2, 4, 2, 0.5, 1.5).times).toEqual([0.625, 1.125]);
    // Aralık videodan taşarsa videonun sonuna kadar.
    expect(videoFramePlan(1, 4, 1, 0.5, 9).times).toEqual([0.625, 0.875]);
    // Ters ya da boş aralık: hiç kare yok.
    expect(videoFramePlan(1, 4, 1, 0.8, 0.2).times).toEqual([]);
  });

  it("çok uzun videoda en çok MAX_VIDEO_FRAMES kare, kesildiği söylenir", () => {
    const plan = videoFramePlan(3600, 24, 1);
    expect(plan.times).toHaveLength(MAX_VIDEO_FRAMES);
    expect(plan.truncated).toBe(true);
  });

  it("son kare videonun sonunu aşmaz", () => {
    const { times } = videoFramePlan(0.1, 24, 1);
    for (const t of times) expect(t).toBeLessThan(0.1);
  });
});

describe("videoName ve videoSize", () => {
  it("ad uzantısız dosya adı; boşsa Video", () => {
    expect(videoName("walk cycle.mp4")).toBe("walk cycle");
    expect(videoName(".mp4")).toBe("Video");
  });

  it("yarı boyut yarısı; raster sınırına sığdırılır", () => {
    expect(videoSize(1920, 1080, false)).toEqual({ width: 1920, height: 1080 });
    expect(videoSize(1920, 1080, true)).toEqual({ width: 960, height: 540 });
    expect(videoSize(16384, 9216, false).width).toBe(8192);
  });
});
