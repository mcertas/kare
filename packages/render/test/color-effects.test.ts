import { describe, expect, it } from "vitest";
import { colorFilter } from "../src/canvas2d";

// Renk efektlerinin Canvas2D süzgeci (v2.23).

describe("colorFilter", () => {
  it("varsayılan değerlerde boş", () => {
    expect(colorFilter(null, 0)).toBe("");
    expect(colorFilter({ hue: 360, saturation: 1, brightness: 1 }, 0)).toBe("");
  });

  it("ton, doygunluk, parlaklık sonra bulanıklık", () => {
    expect(colorFilter({ hue: -30, saturation: 0, brightness: 1.5 }, 4)).toBe(
      "hue-rotate(-30deg) saturate(0) brightness(1.5) blur(4px)",
    );
    expect(colorFilter({ blur: 2 }, 6)).toBe("blur(6px)");
  });
});
