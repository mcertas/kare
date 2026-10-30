import {
  add,
  distance,
  flattenCubic,
  isZero,
  length,
  normalize,
  scale,
  sub,
  ZERO,
  type Cubic,
  type Vec2,
} from "@kare/geometry";
import type { Contour, PathPoint } from "./document";

/** Konturun kaç parçası olduğu: açıkta n-1, kapalıda n. */
export function segmentCount(contour: Contour): number {
  const n = contour.points.length;
  if (n < 2) return 0;
  return contour.closed ? n : n - 1;
}

/** `index` noktasından sonrakine giden parçanın uç noktaları. */
export function segmentEnds(
  contour: Contour,
  index: number,
): { a: PathPoint; b: PathPoint } | null {
  const a = contour.points[index];
  const b = contour.points[(index + 1) % contour.points.length];
  return a && b ? { a, b } : null;
}

export function segmentCubic(a: PathPoint, b: PathPoint): Cubic {
  return [a, add(a, a.handleOut), add(b, b.handleIn), b];
}

/** İki kol da sıfırsa parça düz çizgidir. */
export function isStraight(a: PathPoint, b: PathPoint): boolean {
  return isZero(a.handleOut) && isZero(b.handleIn);
}

export function contourCubics(contour: Contour): Cubic[] {
  const cubics: Cubic[] = [];
  for (let i = 0; i < segmentCount(contour); i++) {
    const ends = segmentEnds(contour, i);
    if (ends) cubics.push(segmentCubic(ends.a, ends.b));
  }
  return cubics;
}

/** Kapalı konturu, içinde-mi testi için çokgene çevirir. */
export function contourPolygon(contour: Contour, segmentsPerCurve = 16): Vec2[] {
  const polygon: Vec2[] = [];
  for (let i = 0; i < segmentCount(contour); i++) {
    const ends = segmentEnds(contour, i);
    if (!ends) continue;
    if (isStraight(ends.a, ends.b)) {
      polygon.push(ends.a);
    } else {
      // Son nokta bir sonraki parçanın ilk noktasıdır; tekrar eklenmesin.
      polygon.push(...flattenCubic(segmentCubic(ends.a, ends.b), segmentsPerCurve).slice(0, -1));
    }
  }
  return polygon;
}

/**
 * `auto` noktaların kollarını komşulardan hesaplar (Catmull-Rom benzeri): kol doğrultusu
 * önceki ile sonraki noktayı birleştiren doğruya paraleldir, uzunluğu komşuya olan
 * mesafenin üçte biridir. Açık konturun uçlarında kol komşuya doğru bakar.
 */
export function resolveAutoHandles(contour: Contour): Contour {
  const { points, closed } = contour;
  const n = points.length;
  if (!points.some((p) => p.mode === "auto")) return contour;

  const resolved = points.map((p, i): PathPoint => {
    if (p.mode !== "auto") return p;
    const prev = closed || i > 0 ? points[(i - 1 + n) % n] : undefined;
    const next = closed || i < n - 1 ? points[(i + 1) % n] : undefined;
    if (!prev && !next) return { ...p, handleIn: ZERO, handleOut: ZERO };

    const direction = normalize(sub(next ?? p, prev ?? p));
    return {
      ...p,
      handleIn: prev ? scale(direction, -distance(p, prev) / 3) : ZERO,
      handleOut: next ? scale(direction, distance(p, next) / 3) : ZERO,
    };
  });
  return { ...contour, points: resolved };
}

export type HandleSide = "in" | "out";

/**
 * Bir kolu `offset`'e çeker ve noktanın moduna göre diğer kolu ayarlar. `point`,
 * kolları çözülmüş (auto ise hesaplanmış) nokta olmalıdır. `auto` nokta `smooth` olur;
 * `breakTangent` (Alt) noktayı `corner` yapar ve diğer kol yerinde kalır.
 */
export function withHandle(
  point: PathPoint,
  side: HandleSide,
  offset: Vec2,
  breakTangent = false,
): PathPoint {
  const mode = breakTangent ? "corner" : point.mode === "auto" ? "smooth" : point.mode;

  let other = side === "in" ? point.handleOut : point.handleIn;
  if (mode === "symmetric") {
    other = scale(offset, -1);
  } else if (mode === "smooth" && !isZero(offset)) {
    other = scale(normalize(offset), -length(other));
  }
  return side === "in"
    ? { ...point, mode, handleIn: offset, handleOut: other }
    : { ...point, mode, handleOut: offset, handleIn: other };
}
