import { describe, expect, it } from "vitest";
import { RECENT_COLOR_COUNT, withRecentColor } from "../src/recentColors";

// Son kullanılan renkler (v2.16).

describe("son renkler", () => {
  it("yeni renk başa eklenir, aynısı öne alınır, küçük harfe çevrilir", () => {
    expect(withRecentColor(["#111111", "#222222"], "#222222")).toEqual(["#222222", "#111111"]);
    expect(withRecentColor(["#111111"], "#ABCDEF")).toEqual(["#abcdef", "#111111"]);
  });

  it("liste sınırlıdır ve geçersiz renk eklenmez", () => {
    const many = Array.from({ length: 20 }, (_, i) => `#0000${String(i).padStart(2, "0")}`);
    expect(many.reduce(withRecentColor, [] as string[])).toHaveLength(RECENT_COLOR_COUNT);
    expect(withRecentColor(["#111111"], "none")).toEqual(["#111111"]);
  });
});
