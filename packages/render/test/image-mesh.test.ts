import { transformPoint } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { drawImageMesh, growTriangle, triangleAffine } from "../src";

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

describe("düz hücreler tek parça çizilir", () => {
  /** Çizim ve kırpma çağrılarını sayan sahte bağlam. */
  function count(points: { x: number; y: number }[], cols: number, rows: number) {
    let draws = 0;
    const noop = () => undefined;
    const ctx = {
      getTransform: () => ({ a: 1, b: 0, c: 0, d: 1 }),
      save: noop,
      restore: noop,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      closePath: noop,
      clip: noop,
      transform: noop,
      drawImage: () => draws++,
    } as unknown as CanvasRenderingContext2D;
    const image = { width: 40, height: 20 } as ImageBitmap;
    drawImageMesh(ctx, image, 40, 20, { cols, rows, points });
    return draws;
  }
  const grid = () =>
    Array.from({ length: 15 }, (_, k) => ({ x: (k % 5) * 10, y: Math.floor(k / 5) * 10 }));

  it("bükülmemiş satır bir çizim; yalnızca oynayan noktanın hücreleri üçgenlenir", () => {
    expect(count(grid(), 4, 2)).toBe(2);
    const bent = grid();
    bent[7] = { x: 23, y: 14 };
    // Ortadaki noktanın dört hücresi ikişer üçgen, yanlardaki dört hücre birer parça.
    expect(count(bent, 4, 2)).toBe(12);
  });

  it("büyütülen üçgenin kenarları verilen pay kadar dışarıda", () => {
    const [a, b] = growTriangle(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 0, y: 10 },
      ],
      0.5,
    );
    expect(a).toMatchObject({ x: expect.closeTo(-0.5), y: expect.closeTo(-0.5) });
    expect(b?.y).toBeCloseTo(-0.5);
  });
});
