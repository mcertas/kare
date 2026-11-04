import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { triangleAffine } from "../src";

describe("bükülmüş resim üçgenleri", () => {
  it("kaynak üçgeni hedefe taşıyan afin dönüşümü bulur", () => {
    const src = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 0, y: 10 },
    ] as const;
    const dst = [
      { x: 5, y: 5 },
      { x: 25, y: 8 },
      { x: 3, y: 30 },
    ] as const;
    const m = triangleAffine(src[0], src[1], src[2], dst[0], dst[1], dst[2]);
    if (!m) throw new Error("dönüşüm yok");
    src.forEach((p, k) => {
      const q = transformPoint(m, p);
      expect(q.x).toBeCloseTo(dst[k]?.x ?? NaN, 9);
      expect(q.y).toBeCloseTo(dst[k]?.y ?? NaN, 9);
    });
  });

  it("dejenere (düz) üçgende null", () => {
    const p = { x: 0, y: 0 };
    const q = { x: 1, y: 1 };
    expect(triangleAffine(p, q, { x: 2, y: 2 }, p, q, p)).toBeNull();
  });
});
