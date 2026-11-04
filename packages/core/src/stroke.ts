import { cubicAt, cubicLength, type Vec2 } from "@kare/geometry";
import type { Contour } from "./document";
import { contourCubics, segmentCount, segmentEnds } from "./path";

// Değişken kalınlıklı çizgi (v1.1). Kalınlık noktalarda tutulur ve iki nokta arasında
// yumuşakça (smoothstep) değişir. Çizgi, konturun iki yanına kalınlığın yarısı kadar açılan
// kenarlardan ve yuvarlak uçlardan oluşan çokgenlerle çizilir; renderer bunları çizgi rengiyle
// "nonzero" kuralıyla doldurur. Bütün noktaların kalınlığı 1 ise çizgi bilinen yolla
// (`lineWidth`) çizilir; bu fonksiyonlara gerek kalmaz.

/** Noktanın kalınlık çarpanı (alan yoksa 1). */
export const pointWidth = (p: { readonly width?: number }): number => p.width ?? 1;

/** Konturda 1'den farklı kalınlıklı nokta var mı? */
export function hasVariableWidth(contour: Contour): boolean {
  return contour.points.some((p) => pointWidth(p) !== 1);
}

/** `index` parçasının `t` noktasındaki kalınlık çarpanı. */
export function widthAt(contour: Contour, index: number, t: number): number {
  const ends = segmentEnds(contour, index);
  if (!ends) return 1;
  const s = t * t * (3 - 2 * t);
  return pointWidth(ends.a) + (pointWidth(ends.b) - pointWidth(ends.a)) * s;
}

/** Çizgi boyunca örnek: konum, birim teğet ve yarı kalınlık. */
interface StrokeSample {
  readonly p: Vec2;
  readonly tx: number;
  readonly ty: number;
  readonly r: number;
}

/** Örnekler arası en çok uzaklık (katman birimi); kısa parçalarda en az 4 örnek. */
const SAMPLE_STEP = 4;

function samples(contour: Contour, strokeWidth: number): StrokeSample[] {
  const out: { p: Vec2; r: number }[] = [];
  contourCubics(contour).forEach((cubic, index) => {
    const n = Math.max(4, Math.min(96, Math.ceil(cubicLength(cubic) / SAMPLE_STEP)));
    for (let i = out.length === 0 ? 0 : 1; i <= n; i++) {
      const t = i / n;
      out.push({ p: cubicAt(cubic, t), r: (strokeWidth * widthAt(contour, index, t)) / 2 });
    }
  });
  // Kapalı konturda son örnek ilkinin tekrarıdır.
  if (contour.closed && out.length > 1) out.pop();
  // Teğetler komşu örneklerden (aynı noktada duran örnekler atlanır).
  const count = out.length;
  return out.map((s, i) => {
    const prev = out[contour.closed ? (i - 1 + count) % count : Math.max(0, i - 1)] ?? s;
    const next = out[contour.closed ? (i + 1) % count : Math.min(count - 1, i + 1)] ?? s;
    let tx = next.p.x - prev.p.x;
    let ty = next.p.y - prev.p.y;
    const length = Math.hypot(tx, ty);
    if (length > 0) {
      tx /= length;
      ty /= length;
    } else {
      tx = 1;
      ty = 0;
    }
    return { p: s.p, tx, ty, r: s.r };
  });
}

const side = (s: StrokeSample, sign: number): Vec2 => ({
  x: s.p.x - s.ty * s.r * sign,
  y: s.p.y + s.tx * s.r * sign,
});

/** `s` ucunda, `from` yönünden başlayıp yarım tur dönen yuvarlak uç. */
function cap(s: StrokeSample, sign: number): Vec2[] {
  const out: Vec2[] = [];
  const base = Math.atan2(s.tx * sign, -s.ty * sign);
  const steps = 8;
  for (let k = 1; k < steps; k++) {
    const a = base - (Math.PI * k) / steps;
    out.push({ x: s.p.x + Math.cos(a) * s.r, y: s.p.y + Math.sin(a) * s.r });
  }
  return out;
}

/**
 * Değişken kalınlıklı çizginin çokgenleri (katman koordinatında). Açık konturda tek çokgen:
 * sol kenar, bitişte yuvarlak uç, sağ kenar geri, başlangıçta yuvarlak uç. Kapalı konturda iki
 * çokgen: dış ve (ters yönde) iç kenar; "nonzero" ile aradaki halka dolar.
 */
export function strokeOutline(contour: Contour, strokeWidth: number): Vec2[][] {
  if (segmentCount(contour) === 0 || strokeWidth <= 0) return [];
  const list = samples(contour, strokeWidth);
  if (list.length < 2) return [];
  const left = list.map((s) => side(s, 1));
  const right = list.map((s) => side(s, -1));
  if (contour.closed) return [left, right.reverse()];
  const first = list[0];
  const last = list.at(-1);
  if (!first || !last) return [];
  return [[...left, ...cap(last, 1), ...right.reverse(), ...cap(first, -1)]];
}

const runCache = new WeakMap<Contour, readonly Contour[]>();

/**
 * Çizgisi çizilecek parçalar: gizli kenarı yoksa konturun kendisi, varsa ardışık görünür
 * parçalardan oluşan açık konturlar. Dolgu her zaman konturun tamamıyla yapılır.
 */
export function strokeRuns(contour: Contour): readonly Contour[] {
  const hidden = contour.hiddenEdges;
  if (!hidden || hidden.length === 0) return [contour];
  const cached = runCache.get(contour);
  if (cached) return cached;
  const isHidden = new Set(hidden);
  const n = segmentCount(contour);
  const { points } = contour;
  // Kapalı konturda gizli bir parçadan sonra başla ki görünür bir dizi ikiye bölünmesin.
  let start = 0;
  if (contour.closed) {
    const firstHidden = points.findIndex((p, i) => i < n && isHidden.has(p.id));
    if (firstHidden === -1) {
      runCache.set(contour, [contour]);
      return [contour];
    }
    start = (firstHidden + 1) % points.length;
  }
  const runs: Contour[] = [];
  let current: (typeof points)[number][] = [];
  const flush = () => {
    if (current.length >= 2) {
      runs.push({ id: `${contour.id}~${runs.length}`, points: current, closed: false });
    }
    current = [];
  };
  for (let k = 0; k < n; k++) {
    const i = (start + k) % points.length;
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (!a || !b) continue;
    if (isHidden.has(a.id)) {
      flush();
      continue;
    }
    if (current.length === 0) current.push(a);
    current.push(b);
  }
  flush();
  runCache.set(contour, runs);
  return runs;
}
