import {
  evaluate,
  flattenLayers,
  type KareDocument,
  type ResolvedScene,
  type ResolvedVectorLayer,
} from "@kare/core";
import { transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";

// Temel Lottie çıktısı (v1.13). Hareket "pişirilir": her karede sahne çözülür ve her konturun
// sayfadaki son hali (kemik, warp, kamera, parallax uygulanmış) anahtar olarak yazılır; değişmeyen
// değerler sabit kalır. Böylece kare'nin bütün deformasyonları Lottie'de birebir görünür.
// Vektör katmanları şekil katmanı olur; resim, metin, gradyan/doku, efekt ve maskeler alınmaz.

type ShapeData = {
  readonly i: number[][];
  readonly o: number[][];
  readonly v: number[][];
  readonly c: boolean;
};

/** Lottie özelliği: sabit (`a: 0`) ya da tutmalı anahtarlarla (`a: 1`). */
type Property<T> =
  | { readonly a: 0; readonly k: T }
  | { readonly a: 1; readonly k: readonly { t: number; s: T[] | T; h: 1 }[] };

export interface LottieResult {
  readonly json: Record<string, unknown>;
  readonly warnings: readonly string[];
}

const round = (n: number) => Math.round(n * 1000) / 1000;

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Kare başına değerlerden Lottie özelliği: hepsi aynıysa sabit, değilse yalnızca değiştiği
 * karelerde tutmalı anahtar. `wrap`: çok boyutlu değerler `s` içinde olduğu gibi, şekil verisi
 * ve tek sayılar dizi içinde yazılır.
 */
function property<T>(values: readonly T[], wrap: boolean): Property<T> {
  const first = values[0] as T;
  if (values.every((v) => same(v, first))) return { a: 0, k: first };
  const keys: { t: number; s: T[] | T; h: 1 }[] = [];
  values.forEach((v, t) => {
    if (t === 0 || !same(v, values[t - 1])) keys.push({ t, s: wrap ? [v] : v, h: 1 });
  });
  return { a: 1, k: keys };
}

function hexToLottie(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16);
  return [round(((n >> 16) & 255) / 255), round(((n >> 8) & 255) / 255), round((n & 255) / 255), 1];
}

const IDENTITY: Mat2D = [1, 0, 0, 1, 0, 0];
const mul = (m: Mat2D, n: Mat2D): Mat2D => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

/** Konturun sayfadaki hali (Lottie: tepeler mutlak, kollar tepeye göre). */
function contourData(
  layer: ResolvedVectorLayer,
  points: readonly { id: string; x: number; y: number; handleIn: Vec2; handleOut: Vec2 }[],
  closed: boolean,
): ShapeData {
  const v: number[][] = [];
  const i: number[][] = [];
  const o: number[][] = [];
  for (const p of points) {
    const m = mul(layer.matrix, layer.pointDeforms.get(p.id) ?? IDENTITY);
    const at = transformPoint(m, p);
    const inTip = transformPoint(m, { x: p.x + p.handleIn.x, y: p.y + p.handleIn.y });
    const outTip = transformPoint(m, { x: p.x + p.handleOut.x, y: p.y + p.handleOut.y });
    v.push([round(at.x), round(at.y)]);
    i.push([round(inTip.x - at.x), round(inTip.y - at.y)]);
    o.push([round(outTip.x - at.x), round(outTip.y - at.y)]);
  }
  return { i, o, v, c: closed };
}

interface ShapeFrames {
  name: string;
  contours: Map<string, ShapeData[]>;
  fill: (number[] | null)[];
  stroke: (number[] | null)[];
  width: number[];
  fillRule: 1 | 2;
}

interface LayerFrames {
  name: string;
  opacity: number[];
  shapes: Map<string, ShapeFrames>;
}

/** Dokümanı Lottie JSON'una çevirir; `frames` dışa aktarılacak kareler (sıralı). */
export function exportLottie(doc: KareDocument, frames: readonly number[]): LottieResult {
  const warnings = new Set<string>();
  const layers = new Map<string, LayerFrames>();
  /** Katmanların çizim sırası (ilk görüldükleri sahnedeki). */
  const order: string[] = [];
  const names = new Map(flattenLayers(doc.layers).map(({ layer }) => [layer.id, layer.name]));

  frames.forEach((frame, t) => {
    const scene: ResolvedScene = evaluate(doc, frame);
    for (const layer of scene.layers) {
      if (layer.kind === "image") warnings.add("Image and raster layers are not in Lottie output.");
      if (layer.kind === "particles" && layer.visible) {
        warnings.add("Particle layers are not in Lottie output.");
      }
      if (layer.effects) warnings.add("Layer effects are not in Lottie output.");
      if (layer.kind === "group" && layer.mask) warnings.add("Masks are not in Lottie output.");
      if (layer.kind !== "vector" || layer.note || layer.guide) continue;
      if (layer.text) warnings.add("Text layers are not in Lottie output.");
      let entry = layers.get(layer.id);
      if (!entry) {
        entry = { name: names.get(layer.id) ?? "Layer", opacity: [], shapes: new Map() };
        layers.set(layer.id, entry);
        order.push(layer.id);
      }
      entry.opacity[t] = layer.visible && !layer.patch ? round(layer.opacity * 100) : 0;
      const scale = Math.sqrt(
        Math.abs(layer.matrix[0] * layer.matrix[3] - layer.matrix[1] * layer.matrix[2]),
      );
      for (const [index, shape] of layer.shapes.entries()) {
        let s = entry.shapes.get(shape.id);
        if (!s) {
          s = {
            name: `Shape ${index + 1}`,
            contours: new Map(),
            fill: [],
            stroke: [],
            width: [],
            fillRule: shape.style.fillRule === "evenodd" ? 2 : 1,
          };
          entry.shapes.set(shape.id, s);
        }
        const style = shape.style;
        if (style.fillGradient || style.fillTexture) {
          warnings.add("Gradient and texture fills became their plain color.");
        }
        if (style.brush) warnings.add("Brush lines became plain lines.");
        s.fill[t] = style.fill ? hexToLottie(style.fill) : null;
        s.stroke[t] = style.stroke && style.strokeWidth > 0 ? hexToLottie(style.stroke) : null;
        s.width[t] = round(style.strokeWidth * scale);
        for (const contour of shape.contours) {
          if (contour.points.length < 2) continue;
          let list = s.contours.get(contour.id);
          if (!list) {
            list = [];
            s.contours.set(contour.id, list);
          }
          list[t] = contourData(layer, contour.points, contour.closed);
        }
      }
    }
  });

  const count = frames.length;
  /** Bir karede eksik değer (katman o karede yoktu): önceki ya da ilk bilinen değer. */
  const filled = <T>(values: (T | undefined)[], fallback: T): T[] => {
    const out: T[] = [];
    let last = values.find((v) => v !== undefined) ?? fallback;
    for (let t = 0; t < count; t++) {
      const v = values[t];
      if (v !== undefined) last = v;
      out.push(last);
    }
    return out;
  };

  const lottieLayers = order
    .slice()
    .reverse() // Lottie'de ilk katman en üstte.
    .map((id, index) => {
      const entry = layers.get(id);
      if (!entry) return null;
      const opacity = filled(
        Array.from({ length: count }, (_, t) => entry.opacity[t] ?? 0),
        0,
      );
      const groups = [...entry.shapes.values()].reverse().map((s) => {
        const paths = [...s.contours.values()].map((list) => ({
          ty: "sh",
          ks: property(filled(list, list.find(Boolean) as ShapeData), true),
        }));
        const fill = filled(s.fill, null);
        const stroke = filled(s.stroke, null);
        const items: Record<string, unknown>[] = [...paths];
        // Önce yazılan üstte çizilir: çizgi dolgunun üstünde.
        if (stroke.some(Boolean)) {
          items.push({
            ty: "st",
            c: property(
              stroke.map((c) => c ?? [0, 0, 0, 1]),
              false,
            ),
            o: property(
              stroke.map((c) => (c ? 100 : 0)),
              false,
            ),
            w: property(filled(s.width, 0), false),
            lc: 2,
            lj: 2,
          });
        }
        if (fill.some(Boolean)) {
          items.push({
            ty: "fl",
            c: property(
              fill.map((c) => c ?? [0, 0, 0, 1]),
              false,
            ),
            o: property(
              fill.map((c) => (c ? 100 : 0)),
              false,
            ),
            r: s.fillRule,
          });
        }
        items.push({
          ty: "tr",
          p: { a: 0, k: [0, 0] },
          a: { a: 0, k: [0, 0] },
          s: { a: 0, k: [100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        });
        return { ty: "gr", nm: s.name, it: items };
      });
      return {
        ddd: 0,
        ind: index + 1,
        ty: 4,
        nm: entry.name,
        sr: 1,
        ks: {
          o: property(opacity, false),
          r: { a: 0, k: 0 },
          p: { a: 0, k: [0, 0, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        ao: 0,
        shapes: groups,
        ip: 0,
        op: count,
        st: 0,
        bm: 0,
      };
    })
    .filter((layer) => layer !== null);

  return {
    json: {
      v: "5.7.4",
      fr: doc.meta.fps,
      ip: 0,
      op: count,
      w: doc.meta.width,
      h: doc.meta.height,
      nm: doc.meta.name,
      ddd: 0,
      assets: [],
      layers: lottieLayers,
    },
    warnings: [...warnings],
  };
}
