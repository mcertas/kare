import { describe, expect, it } from "vitest";
import { clampFrame, FIRST_FRAME, lastFrame, playedFrameCount, SETUP_FRAME } from "../src";

// Kare aralığı (v2.27, ADR 0082): 0. kare kurulum karesi, animasyon 1..süre.

describe("kare aralığı", () => {
  it("süre son karedir; oynatılan kare sayısı süreye eşit", () => {
    expect(SETUP_FRAME).toBe(0);
    expect(FIRST_FRAME).toBe(1);
    expect(lastFrame({ duration: 48 })).toBe(48);
    expect(playedFrameCount({ duration: 48 })).toBe(48);
    // Süre en az 1 kare.
    expect(lastFrame({ duration: 0 })).toBe(1);
  });

  it("düzenleyici 0. kareye (kurulum) ve son kareye kadar gidebilir", () => {
    const meta = { duration: 24 };
    expect(clampFrame(meta, -3)).toBe(0);
    expect(clampFrame(meta, 0)).toBe(0);
    expect(clampFrame(meta, 24)).toBe(24);
    expect(clampFrame(meta, 99)).toBe(24);
    expect(clampFrame(meta, 7.6)).toBe(8);
  });
});
