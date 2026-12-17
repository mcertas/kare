import { simplifyPolyline, isZero } from "@kare/geometry";
import { omitKeys } from "../animation";
import type { Command } from "../command";
import type { Contour, KareDocument, PathPoint, Shape } from "../document";
import type { Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";

// Nokta işlemleri (v1.2): kaynak (Weld) ve sadeleştirme (Simplify). Silinen noktaların kanalları
// da silinir; kalan noktalar kimliklerini, kollarını ve kalınlıklarını korur.

interface Location {
  readonly shape: Shape;
  readonly contour: Contour;
  readonly index: number;
}

function locate(shapes: readonly Shape[], pointId: Id): Location | null {
  for (const shape of shapes) {
    for (const contour of shape.contours) {
      const index = contour.points.findIndex((p) => p.id === pointId);
      if (index !== -1) return { shape, contour, index };
    }
  }
  return null;
}

const isEnd = ({ contour, index }: Location) =>
  !contour.closed && (index === 0 || index === contour.points.length - 1);

/** Konturu ters çevirir (kollar yer değiştirir). */
function reversed(contour: Contour): readonly PathPoint[] {
  return [...contour.points]
    .reverse()
    .map((p) => ({ ...p, handleIn: p.handleOut, handleOut: p.handleIn }));
}

function vectorShapes(doc: KareDocument, layerId: Id): readonly Shape[] {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  return layer.shapes;
}

function replaceShapes(
  doc: KareDocument,
  layerId: Id,
  label: string,
  shapes: readonly Shape[],
  removedPoints: readonly Id[],
): Command {
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, layerId, (l) => (l.type === "vector" ? { ...l, shapes } : l)),
    animation: { ...doc.animation, points: omitKeys(doc.animation.points, removedPoints) },
  });
}

/**
 * Kaynak: `fromId` noktasını `toId` noktasıyla tek nokta yapar. Yalnızca açık çizgilerin uçları
 * kaynaşır: aynı çizginin iki ucu şekli kapatır, iki ayrı çizginin uçları onları tek çizgide
 * birleştirir (hedefin şeklinde). Kaynaşamıyorsa `null` (araç noktayı yalnızca hedefe taşır).
 */
export function weldPoints(doc: KareDocument, layerId: Id, fromId: Id, toId: Id): Command | null {
  const shapes = vectorShapes(doc, layerId);
  const from = locate(shapes, fromId);
  const to = locate(shapes, toId);
  if (!from || !to || fromId === toId || !isEnd(from) || !isEnd(to)) return null;

  if (from.contour === to.contour) {
    if (from.contour.points.length < 3) return null;
    const contour: Contour = {
      ...from.contour,
      points: from.contour.points.filter((p) => p.id !== fromId),
      closed: true,
    };
    const next = shapes.map((s) =>
      s === from.shape
        ? { ...s, contours: s.contours.map((c) => (c === from.contour ? contour : c)) }
        : s,
    );
    return replaceShapes(doc, layerId, "Weld points", next, [fromId]);
  }

  // Hedefin çizgisi hedef noktada bitsin, kaynağınki kaynak noktada başlasın.
  const head = to.index === 0 ? reversed(to.contour) : to.contour.points;
  const tail = from.index === 0 ? from.contour.points : reversed(from.contour);
  const joint = head.at(-1);
  const start = tail[0];
  if (!joint || !start) return null;
  // Gizli kenar, başladığı noktanın kimliğiyle tutulur: ters çevrilen çizgide kenar artık
  // sonraki noktadan başlar.
  const edges = (contour: Contour, flipped: boolean): Id[] => {
    const hiddenIds = contour.hiddenEdges ?? [];
    if (!flipped) return [...hiddenIds];
    return hiddenIds.flatMap((id) => {
      const i = contour.points.findIndex((p) => p.id === id);
      const next = i < 0 ? undefined : contour.points[i + 1];
      return next ? [next.id] : [];
    });
  };
  const hidden = [
    ...edges(to.contour, to.index === 0),
    ...edges(from.contour, from.index !== 0),
  ].map((id) => (id === fromId ? toId : id));
  const joined: Contour = {
    id: to.contour.id,
    closed: false,
    points: [...head.slice(0, -1), { ...joint, handleOut: start.handleOut }, ...tail.slice(1)],
    ...(hidden.length > 0 ? { hiddenEdges: hidden } : {}),
  };
  const next = shapes.flatMap((s) => {
    const contours = s.contours.flatMap((c) =>
      c === to.contour ? [joined] : c === from.contour ? [] : [c],
    );
    if (contours.length === s.contours.length && s !== to.shape) return [s];
    return contours.length > 0 ? [{ ...s, contours }] : [];
  });
  return replaceShapes(doc, layerId, "Weld points", next, [fromId]);
}

/** Nokta atılabilir mi? Otomatik ya da kolsuz noktalar atılır; elle kıvrılmışlar korunur. */
const removable = (p: PathPoint) =>
  p.mode === "auto" || (isZero(p.handleIn) && isZero(p.handleOut));

/** Konturdan sadeleştirmede kalacak noktaların kimlikleri. */
function keptIds(contour: Contour, tolerance: number): Set<Id> {
  const { points, closed } = contour;
  const min = closed ? 3 : 2;
  if (points.length <= min) return new Set(points.map((p) => p.id));
  // Atılamayan noktalar (ve açık çizginin uçları) sabittir; aralarında sadeleştirilir.
  let fixed = points.flatMap((p, i) =>
    !removable(p) || (!closed && (i === 0 || i === points.length - 1)) ? [i] : [],
  );
  if (closed && fixed.length === 0) fixed = [0];
  const kept = new Set<Id>(fixed.map((i) => points[i]?.id ?? ""));
  const runs: (readonly [number, number])[] = [];
  for (let k = 0; k < fixed.length; k++) {
    const a = fixed[k] ?? 0;
    const next = fixed[k + 1];
    if (next !== undefined) runs.push([a, next]);
    else if (closed) runs.push([a, (fixed[0] ?? 0) + points.length]);
  }
  for (const [a, b] of runs) {
    const run = Array.from({ length: b - a + 1 }, (_, k) => points[(a + k) % points.length]);
    for (const p of simplifyPolyline(
      run.filter((p): p is PathPoint => !!p),
      tolerance,
    )) {
      kept.add(p.id);
    }
  }
  if (kept.size >= min) return kept;
  // İnce kapalı şekil iki noktaya çökmesin: en az üç nokta kalana dek daha az sadeleştirilir.
  return tolerance > 1e-6 ? keptIds(contour, tolerance / 2) : new Set(points.map((p) => p.id));
}

/** Tam güçte (100) çizginin sapabileceği en büyük uzaklık: şeklin köşegeninin bu oranı. */
const MAX_SIMPLIFY_RATIO = 0.15;

/**
 * Simplify gücünün (0–100) bu şekildeki karşılığı, katman birimi. Şeklin boyuna göre hesaplanır:
 * aynı güç küçük ve büyük şekilde, her yakınlıkta aynı sonucu verir (ADR 0087). Eğri düşük
 * değerlerde yavaş artar; ince ayar orada gerekir.
 */
export function simplifyTolerance(shape: Shape, strength: number): number {
  const points = shape.contours.flatMap((c) => c.points);
  if (points.length === 0) return 0;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  return size * MAX_SIMPLIFY_RATIO * (Math.min(100, Math.max(0, strength)) / 100) ** 2.5;
}

/**
 * Şekillerden gereksiz noktaları atar: kalan noktalardan geçen çizgi atılan noktalara en fazla
 * `tolerance` (katman birimi; şekle göre değişebilir) uzaklıkta kalır. Elle kıvrılmış (kolu olan köşe/yumuşak) noktalar
 * ve açık çizgilerin uçları korunur. Kalan noktalar kimliklerini ve kalınlıklarını korur.
 */
export function simplifyShapes(
  doc: KareDocument,
  layerId: Id,
  shapeIds: ReadonlySet<Id>,
  tolerance: number | ((shape: Shape) => number),
): Command {
  const removed: Id[] = [];
  const next = vectorShapes(doc, layerId).map((shape) => {
    if (!shapeIds.has(shape.id)) return shape;
    let changed = false;
    const limit = typeof tolerance === "number" ? tolerance : tolerance(shape);
    const contours = shape.contours.map((contour) => {
      const kept = keptIds(contour, limit);
      if (kept.size === contour.points.length) return contour;
      changed = true;
      for (const p of contour.points) if (!kept.has(p.id)) removed.push(p.id);
      return { ...contour, points: contour.points.filter((p) => kept.has(p.id)) };
    });
    return changed ? { ...shape, contours } : shape;
  });
  return replaceShapes(doc, layerId, "Simplify", next, removed);
}
