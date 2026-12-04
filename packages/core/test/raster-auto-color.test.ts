import { describe, expect, it } from "vitest";
import {
  addLayer,
  addRasterDrawing,
  autoColorRasterPixels,
  canAutoColor,
  createDocument,
  createRasterLayer,
  fillRasterPixels,
  findLayer,
  rasterAutoColorPlan,
  setRasterDrawingSources,
  type Rgba,
} from "../src";

const W = 120;
const H = 80;
const INK: Rgba = [20, 20, 30, 255];
const RED: Rgba = [230, 40, 40, 255];
const BLUE: Rgba = [40, 80, 230, 255];
const WHITE: Rgba = [255, 255, 255, 255];

type Image = { data: Uint8ClampedArray; width: number; height: number };

function blank(paper: Rgba = [0, 0, 0, 0]): Image {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) data.set(paper, i * 4);
  return { data, width: W, height: H };
}

/** 2 piksel kalın kare çerçeve; `gapRows` satırlarında sağ kenarda açıklık. */
function frame(img: Image, x0: number, y0: number, size: number, gapRows: number[] = []) {
  for (let y = y0; y < y0 + size; y++) {
    for (let x = x0; x < x0 + size; x++) {
      const edge = x < x0 + 2 || y < y0 + 2 || x >= x0 + size - 2 || y >= y0 + size - 2;
      const gap = x >= x0 + size - 2 && gapRows.includes(y);
      if (edge && !gap) img.data.set(INK, (y * W + x) * 4);
    }
  }
}

/** İki çerçeveli çizim; `dx`, `dy` kadar kaymış. */
function drawing(dx = 0, dy = 0, paper?: Rgba, gapRows: number[] = []): Image {
  const img = blank(paper);
  frame(img, 10 + dx, 10 + dy, 30, gapRows);
  frame(img, 60 + dx, 20 + dy, 30);
  return img;
}

/** Önceki çizim: çerçevelerin içi kovayla boyanmış. */
function colored(dx = 0, dy = 0, paper?: Rgba): Image {
  let img = drawing(dx, dy, paper);
  for (const [x, y, color] of [
    [25 + dx, 25 + dy, RED],
    [75 + dx, 35 + dy, BLUE],
  ] as const) {
    const next = fillRasterPixels(img, x, y, color, { gap: 0 });
    if (next) img = { ...img, data: next };
  }
  return img;
}

const pixel = (img: ArrayLike<number> | { data: ArrayLike<number> }, x: number, y: number) =>
  Array.from({ length: 4 }, (_, c) => ("data" in img ? img.data : img)[(y * W + x) * 4 + c]);

describe("autoColorRasterPixels (raster otomatik renklendirme)", () => {
  it("önceki çizimin renkleri yeni çizimin aynı alanlarına geçer; dışarı ve çizgiler değişmez", () => {
    const result = autoColorRasterPixels(colored(), drawing(), { gap: 0 });
    expect(result?.filled).toBe(2);
    if (!result) return;
    expect(pixel(result.pixels, 25, 25)).toEqual([...RED]);
    expect(pixel(result.pixels, 75, 35)).toEqual([...BLUE]);
    expect(pixel(result.pixels, 3, 3)).toEqual([0, 0, 0, 0]);
    expect(pixel(result.pixels, 10, 20)).toEqual([...INK]);
  });

  it("çizim kaydıysa renkler hizalanarak doğru alana gider", () => {
    // Yeni çizim 18 piksel sağa, 6 aşağı kaymış: kaymasız örnekte mavi kırmızıya karışırdı.
    const result = autoColorRasterPixels(colored(), drawing(18, 6), { gap: 0 });
    if (!result) throw new Error("renk yok");
    expect(pixel(result.pixels, 25 + 18, 25 + 6)).toEqual([...RED]);
    expect(pixel(result.pixels, 75 + 18, 35 + 6)).toEqual([...BLUE]);
  });

  it("çizgideki küçük boşluk payla kapanır; pay yoksa alan dışarıya açılır ve boyanmaz", () => {
    const open = drawing(0, 0, undefined, [24, 25, 26]);
    const closed = autoColorRasterPixels(colored(), open, { gap: 6 });
    if (!closed) throw new Error("renk yok");
    expect(pixel(closed.pixels, 25, 25)).toEqual([...RED]);
    expect(pixel(closed.pixels, 3, 3)).toEqual([0, 0, 0, 0]);
    // Pay yokken kırmızı alan sayfanın geri kalanıyla birleşir: kırmızı onu kaplamaz.
    const leaked = autoColorRasterPixels(colored(), open, { gap: 0 });
    expect(leaked && pixel(leaked.pixels, 25, 25)).not.toEqual([...RED]);
  });

  it("boyanmış alan korunur; beyaz kağıtta da çalışır", () => {
    const target = drawing(0, 0, WHITE);
    const painted = fillRasterPixels(target, 75, 35, [0, 160, 0, 255], { gap: 0 });
    if (!painted) throw new Error("kova");
    const result = autoColorRasterPixels(
      colored(0, 0, WHITE),
      { ...target, data: painted },
      { gap: 0 },
    );
    if (!result) throw new Error("renk yok");
    expect(result.filled).toBe(1);
    expect(pixel(result.pixels, 25, 25)).toEqual([...RED]);
    expect(pixel(result.pixels, 75, 35)).toEqual([0, 160, 0, 255]);
    expect(pixel(result.pixels, 3, 3)).toEqual([...WHITE]);
  });

  it("önceki çizimde boya yoksa ya da boyutlar farklıysa null", () => {
    expect(autoColorRasterPixels(drawing(), drawing(), { gap: 0 })).toBeNull();
    const small = { data: new Uint8ClampedArray(4 * 4 * 4), width: 4, height: 4 };
    expect(autoColorRasterPixels(small, drawing(), { gap: 0 })).toBeNull();
  });
});

describe("raster otomatik renklendirme planı ve komutu (belge)", () => {
  /** Üç çizimli raster katmanı: 0, 12 ve 24. karelerde. */
  function setup() {
    const base = createDocument({ width: 100, height: 100, duration: 48 });
    const layer = createRasterLayer("Paint", base.meta);
    let doc = addLayer(base, layer, null, 1).apply(base);
    const ids: string[] = [];
    for (const frame of [0, 12, 24]) {
      const { command, drawingId } = addRasterDrawing(doc, layer.id, frame);
      doc = command.apply(doc);
      ids.push(drawingId);
    }
    return { doc, layerId: layer.id, ids };
  }

  it("öncekinden: görünen çizim ve bir önceki; ileri: zincir", () => {
    const { doc, layerId, ids } = setup();
    expect(rasterAutoColorPlan(doc, layerId, 14, false)).toEqual([
      { sourceId: ids[0], targetId: ids[1] },
    ]);
    expect(rasterAutoColorPlan(doc, layerId, 0, false)).toEqual([]);
    expect(rasterAutoColorPlan(doc, layerId, 3, true)).toEqual([
      { sourceId: ids[0], targetId: ids[1] },
      { sourceId: ids[1], targetId: ids[2] },
    ]);
    expect(canAutoColor(doc, layerId)).toBe(true);
  });

  it("çizimlerin resimleri tek geri alma adımıyla değişir", () => {
    const { doc, layerId, ids } = setup();
    const command = setRasterDrawingSources(
      doc,
      layerId,
      new Map([
        [ids[1] as string, "data:b"],
        [ids[2] as string, "data:c"],
      ]),
    );
    const next = command.apply(doc);
    const layer = findLayer(next, layerId);
    expect(layer?.type === "raster" && layer.drawings.map((d) => d.src)).toEqual([
      "",
      "",
      "data:b",
      "data:c",
    ]);
    expect(command.revert(next)).toEqual(doc);
  });
});

describe("raster: dönen ve büyüyen parçalar (v2.25)", () => {
  /** 2 piksel kalın dikdörtgen çerçeve, [x0, x1) × [y0, y1). */
  function box(img: Image, x0: number, y0: number, x1: number, y1: number) {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (x < x0 + 2 || y < y0 + 2 || x >= x1 - 2 || y >= y1 - 2) {
          img.data.set(INK, (y * W + x) * 4);
        }
      }
    }
  }
  const GREEN: Rgba = [30, 170, 60, 255];

  it("dönmüş kol ve büyümüş top biçimlerine göre doğru rengi alır", () => {
    // Önceki: gövde, dikey kol, küçük top; hepsi boyalı.
    let source = blank();
    box(source, 5, 5, 40, 40);
    box(source, 50, 5, 60, 40);
    box(source, 10, 55, 20, 65);
    for (const [x, y, color] of [
      [22, 22, BLUE],
      [55, 22, RED],
      [15, 60, GREEN],
    ] as const) {
      const next = fillRasterPixels(source, x, y, color, { gap: 0 });
      if (next) source = { ...source, data: next };
    }
    // Yeni: gövde yerinde; kol yataya dönmüş (eski yeriyle örtüşmüyor), top büyüyüp kaymış.
    const target = blank();
    box(target, 5, 5, 40, 40);
    box(target, 65, 50, 100, 60);
    box(target, 30, 52, 46, 68);
    const result = autoColorRasterPixels(source, target, { gap: 0 });
    if (!result) throw new Error("renk yok");
    expect(pixel(result.pixels, 22, 22)).toEqual([...BLUE]);
    expect(pixel(result.pixels, 82, 55)).toEqual([...RED]);
    expect(pixel(result.pixels, 38, 60)).toEqual([...GREEN]);
    expect(result.filled).toBe(3);
  });
});
