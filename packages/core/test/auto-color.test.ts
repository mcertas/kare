import { describe, expect, it } from "vitest";
import {
  autoColorFollowing,
  autoColorFromPrevious,
  canAutoColor,
  createDocument,
  createSwitchLayer,
  createVectorLayer,
  drawingOffset,
  mapLayer,
  fillArea,
  findLayer,
  isPaintShape,
  type KareDocument,
  type Shape,
  type VectorLayer,
} from "../src";
import { shape } from "./fixtures";

// Otomatik renklendirme (v2.24).

const LINE = { fill: null, stroke: "#000000", strokeWidth: 3 };

/** `dx` kaydırılmış, `grow` büyütülmüş, ortasından dikey çizgiyle ikiye bölünmüş kutu. */
function box(id: string, dx: number, grow = 0, extra = false): Shape[] {
  const l = 100 + dx - grow;
  const r = 300 + dx + grow;
  const t = 100 - grow;
  const b = 250 + grow;
  const mid = (l + r) / 2;
  const out = [
    shape(
      `${id}-o`,
      [
        [l, t],
        [r, t],
        [r, b],
        [l, b],
      ],
      true,
      LINE,
    ),
    shape(
      `${id}-m`,
      [
        [mid, t - 5],
        [mid, b + 5],
      ],
      false,
      LINE,
    ),
  ];
  // Yeni beliren küçük kutu (önceki çizimde karşılığı yok).
  if (extra) {
    out.push(
      shape(
        `${id}-x`,
        [
          [400, 100],
          [450, 100],
          [450, 150],
          [400, 150],
        ],
        true,
        LINE,
      ),
    );
  }
  return out;
}

const OPTIONS = { gapCells: 2, cellSize: 1 };

/** Üç çizimli switch: 0–3 A (boyalı), 4–7 B, 8–11 C. */
function scene(): KareDocument {
  const a: VectorLayer = { ...createVectorLayer("A"), id: "a", shapes: box("a", 0) };
  const b: VectorLayer = { ...createVectorLayer("B"), id: "b", shapes: box("b", 12, 6) };
  const c: VectorLayer = { ...createVectorLayer("C"), id: "c", shapes: box("c", 24, 10, true) };
  const sw = { ...createSwitchLayer("Walk", [a, b, c]), id: "walk" };
  let doc: KareDocument = {
    ...createDocument({ width: 600, height: 400, duration: 12 }),
    layers: [sw],
    animation: {
      ...createDocument().animation,
      switches: {
        walk: {
          keys: [
            { frame: 0, value: "a", interpolation: "step" },
            { frame: 4, value: "b", interpolation: "step" },
            { frame: 8, value: "c", interpolation: "step" },
          ],
        },
      },
    },
  };
  // A'yı boya kovasıyla boya: sol kırmızı, sağ mavi.
  for (const [x, color] of [
    [150, "#ff0000"],
    [250, "#0000ff"],
  ] as const) {
    const command = fillArea(doc, "a", { x, y: 170 }, color, { cellSize: 1, gap: 2 });
    if (!command) throw new Error("A boyanamadı");
    doc = command.apply(doc);
  }
  return doc;
}

const paints = (doc: KareDocument, id: string) =>
  ((findLayer(doc, id) as VectorLayer).shapes ?? []).filter(isPaintShape);

/** Dolgunun x aralığının ortası. */
const centerX = (s: Shape) => {
  const xs = s.contours.flatMap((c) => c.points.map((p) => p.x));
  return (Math.min(...xs) + Math.max(...xs)) / 2;
};

describe("otomatik renklendirme", () => {
  it("önceki çizimin dolgularını karşılık gelen alanlara taşır", () => {
    const doc = scene();
    expect(canAutoColor(doc, "b")).toBe(true);
    const result = autoColorFromPrevious(doc, "b", 5, OPTIONS);
    expect(result.filled).toBe(2);
    if (!result.command) throw new Error("komut yok");
    const next = result.command.apply(doc);
    const fills = paints(next, "b").sort((p, q) => centerX(p) - centerX(q));
    expect(fills.map((s) => s.style.fill)).toEqual(["#ff0000", "#0000ff"]);
    // Sol dolgu B'nin bölme çizgisinin (x = 212) solunda.
    expect(centerX(fills[0] as Shape)).toBeLessThan(212);
    expect(centerX(fills[1] as Shape)).toBeGreaterThan(212);
    // Dolgular çizgilerin altında: ilk şekiller.
    const shapes = (findLayer(next, "b") as VectorLayer).shapes;
    expect(isPaintShape(shapes[0] as Shape) && isPaintShape(shapes[1] as Shape)).toBe(true);
    expect(result.command.revert(next)).toEqual(doc);
  });

  it("zaten boyalı alanlara dokunmaz; ikinci kez çalışınca değişiklik yok", () => {
    const doc = scene();
    const once = autoColorFromPrevious(doc, "b", 5, OPTIONS).command?.apply(doc);
    if (!once) throw new Error("komut yok");
    expect(autoColorFromPrevious(once, "b", 5, OPTIONS)).toMatchObject({
      command: null,
      filled: 0,
    });
  });

  it("ileri doğru zincirleme boyar; yeni beliren alan boş kalır", () => {
    const doc = scene();
    const result = autoColorFollowing(doc, "a", 0, OPTIONS);
    expect(result).toMatchObject({ filled: 4, drawings: 2 });
    const next = result.command?.apply(doc);
    if (!next) throw new Error("komut yok");
    const c = paints(next, "c").sort((p, q) => centerX(p) - centerX(q));
    expect(c.map((s) => s.style.fill)).toEqual(["#ff0000", "#0000ff"]);
    // Yeni küçük kutu (x 400–450) boyanmadı.
    expect(c.every((s) => centerX(s) < 400)).toBe(true);
  });

  it("ilk çizimde ya da switch dışında yapılacak bir şey yok", () => {
    const doc = scene();
    expect(autoColorFromPrevious(doc, "a", 0, OPTIONS).command).toBeNull();
    const plain = { ...createDocument(), layers: [{ ...createVectorLayer("V"), id: "v" }] };
    expect(canAutoColor(plain, "v")).toBe(false);
    expect(autoColorFromPrevious(plain, "v", 0, OPTIONS).command).toBeNull();
  });

  it("büyük harekette (kutu yarı genişliği kadar kaydı) renkler doğru alanlara gider", () => {
    const base = scene();
    // B'yi 170 birim sağa taşınmış, biraz büyümüş kutuyla değiştir.
    const moved = {
      ...base,
      layers: mapLayer(base.layers, "b", (l) =>
        l.type === "vector" ? { ...l, shapes: box("b", 170, 6) } : l,
      ),
    };
    expect(
      drawingOffset(
        paints(moved, "a").length ? (findLayer(moved, "a") as VectorLayer).shapes : [],
        (findLayer(moved, "b") as VectorLayer).shapes,
      ).x,
    ).toBeGreaterThan(140);
    const result = autoColorFromPrevious(moved, "b", 5, OPTIONS);
    expect(result.filled).toBe(2);
    const next = result.command?.apply(moved);
    if (!next) throw new Error("komut yok");
    const fills = paints(next, "b").sort((p, q) => centerX(p) - centerX(q));
    expect(fills.map((f) => f.style.fill)).toEqual(["#ff0000", "#0000ff"]);
    // B'nin bölme çizgisi x = 370.
    expect(centerX(fills[0] as Shape)).toBeLessThan(370);
    expect(centerX(fills[1] as Shape)).toBeGreaterThan(370);
  });

  it("çizim yerindeyse kayma sıfır", () => {
    const doc = scene();
    const a = (findLayer(doc, "a") as VectorLayer).shapes;
    expect(drawingOffset(a, box("x", 0))).toEqual({ x: 0, y: 0 });
  });
});

describe("dönen ve büyüyen parçalar (v2.25)", () => {
  const rect = (id: string, x0: number, y0: number, x1: number, y1: number) =>
    shape(
      id,
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ],
      true,
      LINE,
    );

  /** Gövde (200×200) ve kol (40×160) ya da top; `b` çiziminde kol dönmüş, top büyümüş. */
  function rig(): KareDocument {
    const a: VectorLayer = {
      ...createVectorLayer("A"),
      id: "a",
      shapes: [
        rect("a-body", 0, 0, 200, 200),
        rect("a-arm", 220, 0, 260, 160),
        rect("a-ball", 40, 260, 80, 300),
      ],
    };
    // Kol yataya dönmüş (eski yeriyle hiç örtüşmüyor), top 1,6 kat büyümüş ve kaymış.
    const b: VectorLayer = {
      ...createVectorLayer("B"),
      id: "b",
      shapes: [
        rect("b-body", 0, 0, 200, 200),
        rect("b-arm", 220, 200, 380, 240),
        rect("b-ball", 90, 250, 154, 314),
      ],
    };
    const sw = { ...createSwitchLayer("Rig", [a, b]), id: "rig" };
    let doc: KareDocument = {
      ...createDocument({ width: 600, height: 400, duration: 8 }),
      layers: [sw],
      animation: {
        ...createDocument().animation,
        switches: {
          rig: {
            keys: [
              { frame: 0, value: "a", interpolation: "step" },
              { frame: 4, value: "b", interpolation: "step" },
            ],
          },
        },
      },
    };
    for (const [x, y, color] of [
      [100, 100, "#0000ff"],
      [240, 80, "#ff0000"],
      [60, 280, "#00aa00"],
    ] as const) {
      const command = fillArea(doc, "a", { x, y }, color, { cellSize: 1, gap: 2 });
      if (!command) throw new Error("A boyanamadı");
      doc = command.apply(doc);
    }
    return doc;
  }

  /** Dolgunun merkezi. */
  const centerOf = (s: Shape) => {
    const ps = s.contours.flatMap((c) => c.points);
    const xs = ps.map((p) => p.x);
    const ys = ps.map((p) => p.y);
    return {
      x: (Math.min(...xs) + Math.max(...xs)) / 2,
      y: (Math.min(...ys) + Math.max(...ys)) / 2,
    };
  };

  it("dönmüş kol ve büyümüş top biçimlerine göre doğru rengi alır", () => {
    const doc = rig();
    const result = autoColorFromPrevious(doc, "b", 5, OPTIONS);
    if (!result.command) throw new Error("komut yok");
    const fills = paints(result.command.apply(doc), "b");
    const colorAt = (x: number, y: number) =>
      fills.find((s) => {
        const c = centerOf(s);
        return Math.abs(c.x - x) < 15 && Math.abs(c.y - y) < 15;
      })?.style.fill;
    expect(colorAt(100, 100)).toBe("#0000ff");
    expect(colorAt(300, 220)).toBe("#ff0000");
    expect(colorAt(122, 282)).toBe("#00aa00");
    expect(result.filled).toBe(3);
  });
});
