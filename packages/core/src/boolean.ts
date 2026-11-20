import { cubicAt, cubicLength, simplifyPolyline, type Vec2 } from "@kare/geometry";
import * as clippingModule from "polygon-clipping";
import type { MultiPolygon, Pair, Polygon, Ring } from "polygon-clipping";
import { createPoint, type Contour, type PathPoint, type Shape } from "./document";
import { createId } from "./ids";
import { contourCubics, resolveAutoHandles } from "./path";

/**
 * Konturun yoğun örneklenmiş çizgisi (otomatik kollar çözülerek); düz parçalar da örneklenir
 * ki kesme noktaları doğru bulunsun. Açık konturda son nokta dahil, kapalıda tekrarlanmaz.
 */
export function densePolyline(contour: Contour, step: number): Vec2[] {
  const out: Vec2[] = [];
  for (const cubic of contourCubics(resolveAutoHandles(contour))) {
    const n = Math.max(2, Math.min(256, Math.ceil(cubicLength(cubic) / step)));
    for (let i = out.length === 0 ? 0 : 1; i <= n; i++) out.push(cubicAt(cubic, i / n));
  }
  if (contour.closed && out.length > 1) out.pop();
  if (out.length === 0 && contour.points[0]) out.push(contour.points[0]);
  return out;
}

// Şekillerde birleştirme ve kesme (v1.1: Blob ve Erase). Konturlar çokgene açılır, işlem
// polygon-clipping ile yapılır, sonuç sadeleştirilip yeniden eğriye çevrilir: düz kenarlar ve
// keskin köşeler köşe noktası, eğri kısımlar otomatik (yumuşak) nokta olur.

// Paketin tip tanımı adlandırılmış dışa aktarım söylüyor ama ESM derlemesi tek bir varsayılan
// nesne veriyor; ikisinde de çalışsın.
const clipping =
  (clippingModule as unknown as { default?: typeof clippingModule }).default ?? clippingModule;

export type Region = MultiPolygon;

const toRing = (points: readonly Vec2[]): Ring => points.map((p): Pair => [p.x, p.y]);
const fromRing = (ring: Ring): Vec2[] => ring.map(([x, y]) => ({ x, y }));

/** Kapalı çokgenleri (ör. fırça izinin dış hattı) bölgeye çevirir; kendini kesen hatlar düzelir. */
export function polygonsRegion(polygons: readonly (readonly Vec2[])[]): Region {
  const rings = polygons.filter((p) => p.length >= 3).map((p): Polygon => [toRing(p)]);
  const [first, ...rest] = rings;
  return first ? clipping.union(first, ...rest) : [];
}

/** Şeklin dolgu alanı (kapalı konturları, dolgu kuralına göre); `step` örnek aralığı. */
export function shapeRegion(shape: Shape, step: number): Region {
  const rings = shape.contours
    .filter((c) => c.closed && c.points.length >= 3)
    .map((c): Polygon => [toRing(densePolyline(c, step))]);
  const [first, ...rest] = rings;
  if (!first) return [];
  return shape.style.fillRule === "evenodd"
    ? clipping.xor(first, ...rest)
    : clipping.union(first, ...rest);
}

/**
 * İç içe halkalardan bölge: her halka bir öncekinin deliği ya da deliğin içindeki ada olabilir
 * ("evenodd"). Halkaların yönü önemli değildir.
 */
export function ringsRegion(rings: readonly (readonly Vec2[])[]): Region {
  const polygons = rings.filter((r) => r.length >= 3).map((r): Polygon => [toRing(r)]);
  const [first, ...rest] = polygons;
  return first ? clipping.xor(first, ...rest) : [];
}

export const regionUnion = (a: Region, ...others: Region[]): Region => clipping.union(a, ...others);
export const regionDifference = (a: Region, ...others: Region[]): Region =>
  others.length === 0 ? a : clipping.difference(a, ...others);
export const regionsOverlap = (a: Region, b: Region): boolean =>
  a.length > 0 && b.length > 0 && clipping.intersection(a, b).length > 0;

/** Bu açıdan (derece) keskin dönen yerler köşe noktası olur. */
const CORNER_ANGLE = 50;

/** Sadeleştirilmiş noktalardan yol noktaları: keskin dönüşlerde köşe, diğerlerinde otomatik. */
function pathPoints(points: readonly Vec2[], closed: boolean): PathPoint[] {
  const n = points.length;
  return points.map((p, i) => {
    const prev = closed ? points[(i - 1 + n) % n] : points[i - 1];
    const next = closed ? points[(i + 1) % n] : points[i + 1];
    let corner = !prev || !next;
    if (prev && next) {
      const a = Math.atan2(p.y - prev.y, p.x - prev.x);
      const b = Math.atan2(next.y - p.y, next.x - p.x);
      let turn = Math.abs(b - a);
      if (turn > Math.PI) turn = 2 * Math.PI - turn;
      corner = (turn * 180) / Math.PI > CORNER_ANGLE;
    }
    return { ...createPoint(p.x, p.y), mode: corner ? "corner" : "auto" };
  });
}

/** Bölgeyi kapalı konturlara çevirir (dış hatlar ve delikler, "evenodd" ile doldurulmalı). */
export function regionContours(region: Region, tolerance: number): Contour[] {
  return region.flatMap((polygon) =>
    polygon.flatMap((ring) => {
      // Halka ilk noktayı sonda tekrarlar.
      const points = fromRing(ring).slice(0, -1);
      const simple = simplifyPolyline([...points, points[0] ?? { x: 0, y: 0 }], tolerance);
      const loop = simple.slice(0, -1);
      return loop.length >= 3
        ? [{ id: createId("ctr"), points: pathPoints(loop, true), closed: true }]
        : [];
    }),
  );
}

/**
 * Konturu çizgi olarak keser: bölgenin içinde kalan kısımlar atılır, dışta kalan her parça
 * açık bir kontur olur. Bölgeye değmeyen kontur aynen döner.
 */
export function cutContour(
  contour: Contour,
  inside: (p: Vec2) => boolean,
  step: number,
  tolerance: number,
): Contour[] {
  const samples = densePolyline(contour, step);
  if (contour.closed && samples[0]) samples.push(samples[0]);
  if (!samples.some(inside)) return [contour];
  const pieces: Vec2[][] = [];
  let current: Vec2[] = [];
  for (const p of samples) {
    if (inside(p)) {
      if (current.length > 1) pieces.push(current);
      current = [];
    } else {
      current.push(p);
    }
  }
  if (current.length > 1) pieces.push(current);
  // Kapalı konturda ilk ve son parça aslında aynı parçadır; birleştir.
  const first = pieces[0];
  const last = pieces.at(-1);
  const start = samples[0];
  if (contour.closed && pieces.length > 1 && first && last && start && !inside(start)) {
    pieces[0] = [...last, ...first.slice(1)];
    pieces.pop();
  }
  return pieces.flatMap((piece) => {
    const simple = simplifyPolyline(piece, tolerance);
    return simple.length >= 2
      ? [{ id: createId("ctr"), points: pathPoints(simple, false), closed: false }]
      : [];
  });
}
