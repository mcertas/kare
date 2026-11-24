import {
  createDocument,
  createGroupLayer,
  createPoint,
  createShape,
  createVectorLayer,
  evaluate,
  type Contour,
  type KareDocument,
} from "@kare/core";
import { cubicAt, type Mat2D } from "@kare/geometry";
import { describe, expect, it } from "vitest";
import { parseColor } from "../src/webgpu/color";
import {
  boundsOf,
  FloatList,
  flattenContour,
  pushFan,
  strokePolyline,
  unsupportedFeature,
} from "../src/webgpu/geometry";

const IDENTITY: Mat2D = [1, 0, 0, 1, 0, 0];

/** Üçgen listesindeki (x, y…) üçgenlerden biri noktayı içeriyor mu (birleşim kapsaması). */
function covered(list: FloatList, x: number, y: number): boolean {
  const d = list.data;
  for (let i = 0; i < list.length; i += 6) {
    const [ax, ay, bx, by, cx, cy] = [d[i], d[i + 1], d[i + 2], d[i + 3], d[i + 4], d[i + 5]].map(
      (v) => v ?? 0,
    ) as [number, number, number, number, number, number];
    const s1 = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const s2 = (cx - bx) * (y - by) - (cy - by) * (x - bx);
    const s3 = (ax - cx) * (y - cy) - (ay - cy) * (x - cx);
    const neg = s1 < 0 || s2 < 0 || s3 < 0;
    const pos = s1 > 0 || s2 > 0 || s3 > 0;
    if (!(neg && pos)) return true;
  }
  return false;
}

function contour(points: [number, number][], closed: boolean): Contour {
  return createShape(
    points.map(([x, y]) => createPoint(x, y)),
    {},
    closed,
  ).contours[0] as Contour;
}

describe("WebGPU geometrisi (v2.8)", () => {
  it("bezier düzleştirme toleransın içinde kalır", () => {
    const c: Contour = {
      ...contour(
        [
          [0, 0],
          [100, 0],
        ],
        false,
      ),
    };
    const [a, b] = c.points as [Contour["points"][0], Contour["points"][0]];
    const curved: Contour = {
      ...c,
      points: [
        { ...a, handleOut: { x: 30, y: 80 } },
        { ...b, handleIn: { x: -30, y: 80 } },
      ],
    };
    const pts = flattenContour(curved, IDENTITY, 0.2);
    expect(pts.length / 2).toBeGreaterThan(8);
    // Her parçanın ortası gerçek eğriye 0.2 + payından yakın.
    const cubic = [
      { x: 0, y: 0 },
      { x: 30, y: 80 },
      { x: 70, y: 80 },
      { x: 100, y: 0 },
    ] as const;
    const samples = Array.from({ length: 400 }, (_, i) => cubicAt(cubic, i / 399));
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const mx = ((pts[i] ?? 0) + (pts[i + 2] ?? 0)) / 2;
      const my = ((pts[i + 1] ?? 0) + (pts[i + 3] ?? 0)) / 2;
      const nearest = Math.min(...samples.map((s) => Math.hypot(s.x - mx, s.y - my)));
      expect(nearest).toBeLessThan(0.3);
    }
  });

  it("dönüşüm denetim noktalarına uygulanır; kapalı konturda son nokta tekrarlanmaz", () => {
    const square = contour(
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
      true,
    );
    const pts = flattenContour(square, [2, 0, 0, 2, 5, 5], 0.2);
    expect(pts).toEqual([5, 5, 25, 5, 25, 25, 5, 25]);
    const fan = new FloatList(4);
    pushFan(fan, pts);
    expect(fan.length).toBe(2 * 6);
    expect(boundsOf(fan, 0, fan.length)).toEqual({ minX: 5, minY: 5, maxX: 25, maxY: 25 });
  });

  it("çizgi: gövde, yuvarlak uçlar ve kalınlık sınırı", () => {
    const out = new FloatList();
    strokePolyline(out, [0, 0, 100, 0], false, 10, IDENTITY, 0.1);
    expect(covered(out, 50, 4.9)).toBe(true);
    expect(covered(out, 50, 5.2)).toBe(false);
    // Uçlar yuvarlak: uçtan 4.9 ötesi dolu, köşegende 5'in ötesi boş.
    expect(covered(out, -4.9, 0)).toBe(true);
    expect(covered(out, 104.9, 0)).toBe(true);
    expect(covered(out, -4, -4)).toBe(false);
  });

  it("çizgi: dış köşe yuvarlak birleşimle dolar, iç köşe taşmaz", () => {
    const out = new FloatList();
    // Sağa sonra aşağı (ekranda saat yönü dönüş).
    strokePolyline(out, [0, 0, 100, 0, 100, 100], false, 10, IDENTITY, 0.1);
    const d = 4.9 / Math.SQRT2;
    expect(covered(out, 100 + d, -d)).toBe(true);
    expect(covered(out, 100 + 4, -4)).toBe(false);
    expect(covered(out, 94, 6)).toBe(false);
    // Ters yön de (sola dönüş).
    const back = new FloatList();
    strokePolyline(back, [0, 0, 100, 0, 100, -100], false, 10, IDENTITY, 0.1);
    expect(covered(back, 100 + d, d)).toBe(true);
  });

  it("kapalı çizgi bütün köşelerde birleşir; çizgi katman ölçeğiyle kalınlaşır", () => {
    const out = new FloatList();
    strokePolyline(out, [0, 0, 10, 0, 10, 10, 0, 10], true, 2, [3, 0, 0, 3, 0, 0], 0.05);
    // Katman 3 kat: kalınlık 6 piksel; (0, 0) köşesinin dışı yuvarlak dolu (yay kirişleri
    // toleransın 3 katı, 0.15 piksel içeride kalabilir).
    const d = 2.8 / Math.SQRT2;
    expect(covered(out, -d, -d)).toBe(true);
    expect(covered(out, 15, 2.9)).toBe(true);
    expect(covered(out, 15, 3.2)).toBe(false);
  });

  it("sıfır uzunluklu açık yol bir nokta bırakır", () => {
    const out = new FloatList();
    strokePolyline(out, [5, 5, 5, 5], false, 4, IDENTITY, 0.05);
    expect(covered(out, 6.9, 5)).toBe(true);
    expect(covered(out, 7.2, 5)).toBe(false);
  });

  it("çizemediği özellikleri söyler", () => {
    const plain = { ...createVectorLayer("A"), id: "a" };
    const base = createDocument();
    const at = (doc: KareDocument) => evaluate(doc, 0);
    expect(unsupportedFeature(at({ ...base, layers: [plain] }), { editor: true, ghosts: 0 })).toBe(
      null,
    );
    expect(unsupportedFeature(at({ ...base, layers: [plain] }), { editor: true, ghosts: 2 })).toBe(
      "onion skin",
    );
    const shadow = {
      ...plain,
      effects: { shadow: { x: 1, y: 1, blur: 2, color: "#000000", opacity: 1 } },
    };
    expect(unsupportedFeature(at({ ...base, layers: [shadow] }), { editor: true, ghosts: 0 })).toBe(
      "layer effects",
    );
    const multiply = { ...plain, blend: "multiply" as const };
    expect(
      unsupportedFeature(at({ ...base, layers: [multiply] }), { editor: false, ghosts: 0 }),
    ).toBe("blend modes");
    const faded = { ...createGroupLayer("G", [plain]), opacity: 0.5 };
    expect(unsupportedFeature(at({ ...base, layers: [faded] }), { editor: false, ghosts: 0 })).toBe(
      "group opacity",
    );
    // Yarı saydam yaprak katman sorun değil (yalıtım gerekmez).
    const leaf = { ...plain, opacity: 0.5 };
    expect(unsupportedFeature(at({ ...base, layers: [leaf] }), { editor: false, ghosts: 0 })).toBe(
      null,
    );
    // Gizli katmandaki efekt engel değil.
    const hidden = { ...shadow, visible: false };
    expect(
      unsupportedFeature(at({ ...base, layers: [hidden] }), { editor: false, ghosts: 0 }),
    ).toBe(null);
  });

  it("renkler", () => {
    expect(parseColor("#ff8000")).toEqual([1, 128 / 255, 0, 1]);
    expect(parseColor("#fff")).toEqual([1, 1, 1, 1]);
    expect(parseColor("rgba(0, 0, 0, 0.4)")).toEqual([0, 0, 0, 0.4]);
    expect(parseColor("rgb(255 0 0)")).toEqual([1, 0, 0, 1]);
    expect(parseColor("nonsense")).toEqual([0, 0, 0, 1]);
  });
});
