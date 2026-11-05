import { describe, expect, it } from "vitest";
import { fitToPage } from "../src/import/place";

describe("içe aktarılanı sayfaya yerleştirme", () => {
  const meta = { width: 1920, height: 1080 };

  it("küçük çizim olduğu boyutta, sayfanın ortasında", () => {
    const t = fitToPage(meta, 200, 100);
    expect(t).toMatchObject({ scaleX: 1, scaleY: 1, pivotX: 100, pivotY: 50 });
    // Pivot (çizimin ortası) sayfanın ortasına gelir.
    expect(t.x + t.pivotX).toBe(960);
    expect(t.y + t.pivotY).toBe(540);
  });

  it("büyük çizim sayfaya sığacak kadar küçülür", () => {
    const t = fitToPage(meta, 3840, 1080);
    expect(t.scaleX).toBeCloseTo(0.5);
    expect(t.scaleY).toBeCloseTo(0.5);
    expect(t.x + t.pivotX).toBe(960);
  });
});
