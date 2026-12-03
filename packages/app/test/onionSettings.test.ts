import { describe, expect, it } from "vitest";
import { DEFAULT_ONION, ghostOpacity, normalizeOnion } from "../src/onionSettings";

// Onion skin ayarları (v2.23).

describe("onion skin ayarları", () => {
  it("eski kayıt (yalnızca açık/kapalı ve kare sayısı) varsayılanlarla tamamlanır", () => {
    expect(normalizeOnion({ enabled: true, frames: 3 })).toEqual({
      ...DEFAULT_ONION,
      enabled: true,
      frames: 3,
    });
  });

  it("geçersiz değerler düzeltilir", () => {
    expect(
      normalizeOnion({
        enabled: "yes",
        frames: 40,
        mode: "keys",
        layers: "some",
        outline: 1,
        beforeColor: "red",
        afterColor: "#ABCDEF",
        opacity: 7,
      }),
    ).toEqual({
      ...DEFAULT_ONION,
      frames: 5,
      afterColor: "#ABCDEF",
      opacity: 1,
    });
    expect(normalizeOnion(null)).toEqual(DEFAULT_ONION);
  });

  it("en yakın komşu seçilen saydamlıkta, uzaklaştıkça soluklaşır", () => {
    const settings = { ...DEFAULT_ONION, frames: 3, opacity: 0.8 };
    expect(ghostOpacity(settings, -1)).toBeCloseTo(0.8);
    expect(ghostOpacity(settings, 2)).toBeCloseTo(0.6);
    expect(ghostOpacity(settings, -3)).toBeCloseTo(0.4);
  });
});
