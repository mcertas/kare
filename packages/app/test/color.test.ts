import { describe, expect, it } from "vitest";
import { hexToHsv, hsvToHex, normalizeHex } from "../src/color";

describe("normalizeHex", () => {
  it("kısa ve diyezsiz yazımı kabul eder, geçersizi reddeder", () => {
    expect(normalizeHex("#FFC83D")).toBe("#ffc83d");
    expect(normalizeHex("ffc83d")).toBe("#ffc83d");
    expect(normalizeHex("#f0a")).toBe("#ff00aa");
    expect(normalizeHex(" #abc ")).toBe("#aabbcc");
    expect(normalizeHex("#12345")).toBeNull();
    expect(normalizeHex("kırmızı")).toBeNull();
  });
});

describe("hex ↔ hsv", () => {
  it("temel renkleri doğru çevirir", () => {
    expect(hexToHsv("#ff0000")).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv("#00ff00").h).toBe(120);
    expect(hexToHsv("#0000ff").h).toBe(240);
    expect(hexToHsv("#000000")).toEqual({ h: 0, s: 0, v: 0 });
    expect(hexToHsv("#ffffff")).toEqual({ h: 0, s: 0, v: 1 });
  });

  it("gidip gelince aynı rengi verir", () => {
    for (const hex of ["#ffc83d", "#16171b", "#3d74ff", "#8e24aa", "#7cb342", "#ffffff"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });
});
