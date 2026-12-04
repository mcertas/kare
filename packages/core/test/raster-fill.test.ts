import { describe, expect, it } from "vitest";
import { fillRasterPixels, type Rgba } from "../src";

const RED: Rgba = [255, 0, 0, 255];
const BLACK: Rgba = [0, 0, 0, 255];

/** Saydam resim; `walls` siyah pikseller. */
function image(w: number, h: number, walls: (x: number, y: number) => boolean) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (walls(x, y)) data.set(BLACK, (y * w + x) * 4);
    }
  }
  return { data, width: w, height: h };
}

const pixel = (data: ArrayLike<number>, w: number, x: number, y: number) =>
  Array.from({ length: 4 }, (_, c) => data[(y * w + x) * 4 + c]);

/** 40×40 resimde 10–30 arasında 2 piksel kalınlığında kare çerçeve; `gapAt` satırında açıklık. */
function frame(gapRows: readonly number[] = []) {
  return image(40, 40, (x, y) => {
    const onEdge =
      ((x === 10 || x === 11 || x === 28 || x === 29) && y >= 10 && y <= 29) ||
      ((y === 10 || y === 11 || y === 28 || y === 29) && x >= 10 && x <= 29);
    return onEdge && !(x >= 28 && gapRows.includes(y));
  });
}

describe("fillRasterPixels (raster boya kovası)", () => {
  it("çizgilerle çevrili alanı doldurur; dışarı ve çizgiye taşmaz", () => {
    const img = frame();
    const out = fillRasterPixels(img, 20, 20, RED, { gap: 0 });
    expect(out).not.toBeNull();
    if (!out) return;
    expect(pixel(out, 40, 20, 20)).toEqual(RED);
    expect(pixel(out, 40, 12, 12)).toEqual(RED);
    expect(pixel(out, 40, 5, 5)).toEqual([0, 0, 0, 0]);
    // Çizgi siyah kalır (dolgu altına girer, opak çizgiyi değiştirmez).
    expect(pixel(out, 40, 10, 20)).toEqual(BLACK);
  });

  it("dışarıya tıklamak arka planı doldurur (resmin kenarı duvar değil)", () => {
    const out = fillRasterPixels(frame(), 2, 2, RED, { gap: 0 });
    if (!out) throw new Error("dolgu yok");
    expect(pixel(out, 40, 0, 0)).toEqual(RED);
    expect(pixel(out, 40, 39, 39)).toEqual(RED);
    expect(pixel(out, 40, 20, 20)).toEqual([0, 0, 0, 0]);
  });

  it("çizgideki küçük boşluk payla kapanır; pay yoksa dolgu dışarı taşar", () => {
    const img = frame([19, 20, 21]);
    const open = fillRasterPixels(img, 20, 20, RED, { gap: 0 });
    if (!open) throw new Error("dolgu yok");
    expect(pixel(open, 40, 2, 2)).toEqual(RED);

    const closed = fillRasterPixels(img, 20, 20, RED, { gap: 6 });
    if (!closed) throw new Error("dolgu yok");
    expect(pixel(closed, 40, 20, 20)).toEqual(RED);
    expect(pixel(closed, 40, 2, 2)).toEqual([0, 0, 0, 0]);
    expect(pixel(closed, 40, 35, 20)).toEqual([0, 0, 0, 0]);
    // Geri genişletme: çizgiye yakın pikseller de dolu.
    expect(pixel(closed, 40, 27, 15)).toEqual(RED);
  });

  it("yarı saydam çizgi kenarının altına boyar (beyaz dikiş kalmaz)", () => {
    const img = frame();
    // Çerçevenin iç kenarına yarı saydam siyah bir sıra.
    for (let y = 12; y < 28; y++) img.data.set([0, 0, 0, 128], (y * 40 + 12) * 4);
    const out = fillRasterPixels(img, 20, 20, RED, { gap: 0 });
    if (!out) throw new Error("dolgu yok");
    const [r, g, b, a] = pixel(out, 40, 12, 20) as number[];
    expect(a).toBe(255);
    // Siyahla kırmızının karışımı: çizgi dolgunun üstünde kalır.
    expect(r).toBeGreaterThan(100);
    expect(r).toBeLessThan(150);
    expect(g).toBe(0);
    expect(b).toBe(0);
  });

  it("renkli alanı yeni renge çevirir; aynı renkse ya da resmin dışındaysa null", () => {
    const img = frame();
    const red = fillRasterPixels(img, 20, 20, RED, { gap: 0 });
    if (!red) throw new Error("dolgu yok");
    const redImage = { data: red, width: 40, height: 40 };
    const blue = fillRasterPixels(redImage, 20, 20, [0, 0, 255, 255], { gap: 0 });
    if (!blue) throw new Error("dolgu yok");
    expect(pixel(blue, 40, 20, 20)).toEqual([0, 0, 255, 255]);
    expect(pixel(blue, 40, 5, 5)).toEqual([0, 0, 0, 0]);

    expect(fillRasterPixels(redImage, 20, 20, RED, { gap: 0 })).toBeNull();
    expect(fillRasterPixels(img, -1, 5, RED, { gap: 0 })).toBeNull();
    expect(fillRasterPixels(img, 5, 40, RED, { gap: 0 })).toBeNull();
  });

  it("boş resmin hepsi dolar", () => {
    const out = fillRasterPixels(
      image(8, 8, () => false),
      3,
      3,
      RED,
      { gap: 4 },
    );
    if (!out) throw new Error("dolgu yok");
    for (let i = 0; i < 64; i++) expect(Array.from(out.slice(i * 4, i * 4 + 4))).toEqual(RED);
  });
});
