import { describe, expect, it } from "vitest";
import {
  addBrush,
  addShape,
  availableBrushes,
  createDocument,
  createDocumentBrush,
  createShape,
  deleteBrush,
  findBrush,
  updateBrush,
  BUILTIN_BRUSHES,
  DEFAULT_BRUSH_SETTINGS,
  MAX_STAMPS,
  brushStamps,
  polylineStamps,
  brushDualStamps,
  polylineDualStamps,
  DEFAULT_DUAL,
  wetPickup,
  createPoint,
  getBrush,
  hashSeed,
  listBrushes,
  registerBrush,
  seededRandom,
  strokeBrush,
  type BrushSettings,
  type Contour,
} from "../src";

/** (0,0)'dan (100,0)'a düz, açık kontur. */
const line: Contour = {
  id: "c",
  closed: false,
  points: [createPoint(0, 0), createPoint(100, 0)],
};

const settings = (patch: Partial<BrushSettings> = {}): BrushSettings => ({
  ...DEFAULT_BRUSH_SETTINGS,
  ...patch,
});

describe("fırça kaydı", () => {
  it("yerleşik fırçalar kayıtlı; yeni fırça çekirdeğe dokunmadan eklenir", () => {
    expect(listBrushes().map((b) => b.id)).toEqual(
      expect.arrayContaining(BUILTIN_BRUSHES.map((b) => b.id)),
    );
    expect(strokeBrush("builtin:pencil")?.settings.angleJitter).toBe(180);
    registerBrush({ id: "test:kare", name: "Kare", defaults: settings({ spacing: 50 }) });
    expect(getBrush("test:kare")?.name).toBe("Kare");
    expect(() => registerBrush({ id: "test:kare", name: "x", defaults: settings() })).toThrow();
    expect(strokeBrush("yok")).toBeUndefined();
  });
});

describe("tohumlu rastgele", () => {
  it("aynı tohum aynı diziyi, farklı tohum farklı diziyi verir", () => {
    const a = seededRandom(hashSeed("şekil"));
    const b = seededRandom(hashSeed("şekil"));
    const c = seededRandom(hashSeed("başka"));
    const sa = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(sa);
    expect([c(), c(), c()]).not.toEqual(sa);
    for (const v of sa) expect(v).toBeGreaterThanOrEqual(0);
    for (const v of sa) expect(v).toBeLessThan(1);
  });
});

describe("damgalar", () => {
  it("aralık kalınlığın yüzdesi: 10 kalınlık, %50 aralık → 100 birimde 21 damga", () => {
    const stamps = brushStamps([line], 10, settings({ spacing: 50 }), "s");
    expect(stamps).toHaveLength(21);
    expect(stamps[0]).toMatchObject({ x: 0, y: 0, size: 10, opacity: 1 });
    expect(stamps[20]?.x).toBeCloseTo(100, 6);
    expect(stamps[1]?.x).toBeCloseTo(5, 6);
  });

  it("aynı şekil ve tohum her zaman aynı damgaları verir; kararlıysa kare fark etmez", () => {
    const jittery = settings({ spacing: 20, angleJitter: 90, sizeJitter: 0.5, scatter: 0.5 });
    const a = brushStamps([line], 10, jittery, "şekil", 3);
    expect(brushStamps([line], 10, jittery, "şekil", 3)).toEqual(a);
    expect(brushStamps([line], 10, jittery, "şekil", 7)).toEqual(a);
    expect(brushStamps([line], 10, jittery, "başka", 3)).not.toEqual(a);
  });

  it("kararsız fırçada çizgi her karede değişir, aynı karede aynı kalır", () => {
    const boiling = settings({ spacing: 20, sizeJitter: 0.5, stable: false });
    const f3 = brushStamps([line], 10, boiling, "şekil", 3);
    expect(brushStamps([line], 10, boiling, "şekil", 3.6)).toEqual(f3);
    expect(brushStamps([line], 10, boiling, "şekil", 4)).not.toEqual(f3);
  });

  it("titremeler sınırlar içinde; hizalama çizginin yönünü izler", () => {
    const stamps = brushStamps(
      [{ ...line, points: [createPoint(0, 0), createPoint(0, 100)] }],
      10,
      settings({ spacing: 10, align: true, sizeJitter: 0.4, opacityJitter: 0.5, scatter: 1 }),
      "s",
    );
    for (const s of stamps) {
      expect(s.size).toBeGreaterThanOrEqual(6 - 1e-9);
      expect(s.size).toBeLessThanOrEqual(10);
      expect(s.opacity).toBeGreaterThanOrEqual(0.5 - 1e-9);
      expect(Math.abs(s.x)).toBeLessThanOrEqual(10 + 1e-9);
      expect(s.angle).toBeCloseTo(Math.PI / 2, 9);
    }
  });

  it("açık çizginin uçları incelir; kapalı konturda incelme yok, uç üst üste binmez", () => {
    const tapered = brushStamps([line], 10, settings({ taperStart: 0.2, taperEnd: 0.2 }), "s");
    expect(tapered[0]?.size).toBeLessThan(10);
    expect(tapered.find((s) => s.x > 45 && s.x < 55)?.size).toBeCloseTo(10, 9);
    const first = tapered.find((s) => s.size > 0);
    expect(first?.x).toBeGreaterThan(0);

    const square: Contour = {
      id: "k",
      closed: true,
      points: [createPoint(0, 0), createPoint(100, 0), createPoint(100, 100), createPoint(0, 100)],
    };
    const ring = brushStamps([square], 10, settings({ spacing: 100, taperStart: 0.5 }), "s");
    expect(ring).toHaveLength(40);
    expect(ring.every((s) => s.size === 10)).toBe(true);
  });

  it("damga sayısı üst sınırı aşmaz; kalınlık 0 ise damga yok", () => {
    const long: Contour = { ...line, points: [createPoint(0, 0), createPoint(1e6, 0)] };
    expect(brushStamps([long], 1, settings({ spacing: 1 }), "s").length).toBeLessThanOrEqual(
      MAX_STAMPS + 1,
    );
    expect(brushStamps([line], 0, settings(), "s")).toEqual([]);
  });

  it("eğri boyunca damgalar düzgün aralıklı", () => {
    const curve: Contour = {
      id: "e",
      closed: false,
      points: [
        { ...createPoint(0, 0), handleOut: { x: 50, y: -80 } },
        { ...createPoint(100, 0), handleIn: { x: -50, y: -80 } },
      ],
    };
    const stamps = brushStamps([curve], 10, settings({ spacing: 50 }), "s");
    for (let i = 2; i < stamps.length - 1; i++) {
      const a = stamps[i - 1];
      const b = stamps[i];
      if (!a || !b) continue;
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(5, 0);
    }
  });
});

describe("dokümana gömülü fırçalar", () => {
  const PNG = "data:image/png;base64,iVBORw0KGgo=";

  it("içe aktarılan fırça listede; yeniden adlandırılır", () => {
    const brush = createDocumentBrush("Yıldız", PNG, 64, 32);
    let doc = addBrush(createDocument(), brush).apply(createDocument());
    expect(availableBrushes(doc).at(-1)).toMatchObject({ id: brush.id, name: "Yıldız" });
    expect(findBrush(doc, "builtin:ink")?.name).toBe("Ink");
    doc = updateBrush(doc, brush.id, { name: "Kalp" }).apply(doc);
    expect(findBrush(doc, brush.id)?.name).toBe("Kalp");
    expect(findBrush(doc, "yok")).toBeUndefined();
  });

  it("silinince onu kullanan şekiller düz çizgiye döner; geri alınabilir", () => {
    const brush = createDocumentBrush("Yıldız", PNG, 64, 64);
    let doc = addBrush(createDocument(), brush).apply(createDocument());
    const layerId = doc.layers[0]?.id ?? "";
    const used = createShape([createPoint(0, 0), createPoint(9, 9)], {
      brush: { id: brush.id, settings: brush.defaults },
    });
    const other = createShape([createPoint(0, 0), createPoint(9, 9)], {
      brush: { id: "builtin:ink", settings: DEFAULT_BRUSH_SETTINGS },
    });
    doc = addShape(doc, layerId, used).apply(doc);
    doc = addShape(doc, layerId, other).apply(doc);
    const command = deleteBrush(doc, brush.id);
    const next = command.apply(doc);
    const shapes = next.layers[0]?.type === "vector" ? next.layers[0].shapes : [];
    expect(next.brushes).toEqual([]);
    expect(shapes[0]?.style.brush).toBeUndefined();
    expect(shapes[1]?.style.brush?.id).toBe("builtin:ink");
    expect(command.revert(next)).toEqual(doc);
  });
});

describe("raster izinde damgalar (v2.26)", () => {
  const line = [
    { x: 0, y: 0, scale: 1 },
    { x: 100, y: 0, scale: 1 },
  ];

  it("aralık çapın yüzdesi; tek noktalı iz tek damga; aynı tohum aynı iz", () => {
    const settings = { ...DEFAULT_BRUSH_SETTINGS, spacing: 50 };
    const stamps = polylineStamps(line, 10, settings, "a");
    // 100 birim, 5 birim aralık: 0, 5, …, 100.
    expect(stamps).toHaveLength(21);
    expect(stamps[1]).toMatchObject({ x: 5, y: 0, size: 10 });
    expect(polylineStamps([{ x: 3, y: 4, scale: 1 }], 10, settings, "a")).toHaveLength(1);
    expect(polylineStamps(line, 0, settings, "a")).toEqual([]);

    const jittery = { ...settings, sizeJitter: 0.5, scatter: 0.3, angleJitter: 90 };
    expect(polylineStamps(line, 10, jittery, "a")).toEqual(polylineStamps(line, 10, jittery, "a"));
    expect(polylineStamps(line, 10, jittery, "a")).not.toEqual(
      polylineStamps(line, 10, jittery, "b"),
    );
  });

  it("basınç çapı inceltir; uçlar incelir; yöne hizalanır", () => {
    const pressed = [
      { x: 0, y: 0, scale: 0.2 },
      { x: 0, y: 100, scale: 1 },
    ];
    const stamps = polylineStamps(pressed, 10, { ...DEFAULT_BRUSH_SETTINGS, align: true }, "a");
    expect(stamps[0]?.size).toBeCloseTo(2);
    expect(stamps.at(-1)?.size).toBeCloseTo(10);
    expect(stamps[0]?.angle).toBeCloseTo(Math.PI / 2);

    const tapered = polylineStamps(
      line,
      10,
      { ...DEFAULT_BRUSH_SETTINGS, taperStart: 0.2, taperEnd: 0.2 },
      "a",
    );
    expect(tapered[0]?.x).toBeGreaterThan(0);
    const middle = tapered.find((s) => s.x >= 50);
    expect(middle?.size).toBeCloseTo(10);
  });
});

describe("ikili fırça (v2.26)", () => {
  const line = [
    { x: 0, y: 0, scale: 1 },
    { x: 100, y: 0, scale: 1 },
  ];
  it("ikinci uç kendi çapı ve aralığıyla; ana izden farklı tohum; ikili fırça yoksa boş", () => {
    const dual = { ...DEFAULT_DUAL, size: 2, spacing: 50, scatter: 0, sizeJitter: 0 };
    const settings = { ...DEFAULT_BRUSH_SETTINGS, dual };
    const stamps = polylineDualStamps(line, 10, settings, "a");
    // Çap 20, aralık 10: 0, 10, …, 100.
    expect(stamps).toHaveLength(11);
    expect(stamps[0]?.size).toBe(20);
    expect(polylineDualStamps(line, 10, DEFAULT_BRUSH_SETTINGS, "a")).toEqual([]);

    const jittery = { ...DEFAULT_BRUSH_SETTINGS, dual: DEFAULT_DUAL };
    expect(polylineDualStamps(line, 10, jittery, "a")).not.toEqual(
      polylineStamps(line, 20, { ...DEFAULT_BRUSH_SETTINGS, ...DEFAULT_DUAL }, "a"),
    );
    const contour = {
      id: "c",
      closed: false,
      points: [createPoint(0, 0), createPoint(100, 0)],
    };
    expect(brushDualStamps([contour], 10, settings, "s")).toHaveLength(11);
    expect(brushDualStamps([contour], 10, DEFAULT_BRUSH_SETTINGS, "s")).toEqual([]);
  });
});

describe("ıslak boya (v2.26)", () => {
  it("alma oranı %25 aralıkta mix; damgalar sıklaşınca her biri daha az alır", () => {
    expect(wetPickup(0.5, 25)).toBeCloseTo(0.5);
    expect(wetPickup(0.5, 12.5)).toBeCloseTo(1 - Math.SQRT1_2);
    // İki yarım adım bir tam adım kadar alır.
    const half = wetPickup(0.5, 12.5);
    expect(1 - (1 - half) ** 2).toBeCloseTo(0.5);
    expect(wetPickup(0, 10)).toBe(0);
    expect(wetPickup(1, 10)).toBe(1);
  });
});
