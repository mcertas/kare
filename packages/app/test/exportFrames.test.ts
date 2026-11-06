import { describe, expect, it } from "vitest";
import { exportFrames } from "../src/export/frames";

describe("dışa aktarma kare aralığı", () => {
  it("aralık yoksa bütün kareler", () => {
    expect(exportFrames(4)).toEqual([0, 1, 2, 3]);
  });

  it("aralık dahil; sınırlara çekilir; ters aralık tek kareye iner", () => {
    expect(exportFrames(10, { from: 3, to: 5 })).toEqual([3, 4, 5]);
    expect(exportFrames(10, { from: -4, to: 99 })).toHaveLength(10);
    expect(exportFrames(10, { from: 7, to: 2 })).toEqual([7]);
    expect(exportFrames(10, { from: 2.6, to: 3.2 })).toEqual([3]);
  });
});
