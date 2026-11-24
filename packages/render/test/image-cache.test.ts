import { describe, expect, it } from "vitest";
import { staleKeys } from "../src/image-cache";

// Resim önbelleğinin boşaltılması (v2.10.1).

describe("resim önbelleği", () => {
  it("sınırın altında hiçbir şey bırakılmaz", () => {
    const use = new Map([
      ["a", 0],
      ["b", 1],
    ]);
    expect(staleKeys(use, 10, 2)).toEqual([]);
  });

  it("sınır aşılınca son çizimlerde kullanılmayan en eskiler bırakılır", () => {
    const use = new Map([
      ["new", 10],
      ["old", 1],
      ["older", 0],
      ["recent", 9],
      ["middle", 5],
    ]);
    // 5 kayıt, sınır 3: iki tane bırakılmalı; en eskiler "older" ve "old".
    expect(staleKeys(use, 10, 3)).toEqual(["older", "old"]);
  });

  it("son çizimlerde kullanılanlar sınır aşılsa da kalır", () => {
    const use = new Map([
      ["a", 10],
      ["b", 9],
      ["c", 10],
    ]);
    expect(staleKeys(use, 10, 1)).toEqual([]);
  });
});
