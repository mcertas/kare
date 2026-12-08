import { add, distance, normalize, scale, sub, type Segment, type Vec2 } from "@kare/geometry";
import type { Command } from "./command";
import type { KareDocument, PerspectiveGuide, PerspectiveKind } from "./document";

/**
 * Perspektif kılavuzu (v2.26, ADR 0077): sahnenin kaçış noktaları. Yalnızca editörde görünür;
 * çizgiler kılavuz doğrularına yapışabilir. Buradaki işlevler saftır (dünya koordinatı).
 */

/** Kılavuzun kullandığı kaçış noktaları (türüne göre ilk 1, 2 ya da 3). */
export function activeVanishingPoints(guide: PerspectiveGuide): readonly Vec2[] {
  return guide.vanishing.slice(0, guide.kind);
}

/** Ufuk çizgisinin birim yönü: tek noktalıda yatay, diğerlerinde ilk iki noktadan geçer. */
export function horizonDirection(guide: PerspectiveGuide): Vec2 {
  if (guide.kind === 1) return { x: 1, y: 0 };
  const [a, b] = guide.vanishing;
  const d = normalize(sub(b, a));
  if (d.x === 0 && d.y === 0) return { x: 1, y: 0 };
  // Yön soldan sağa olsun (dik yön hep aynı tarafa baksın).
  return d.x < 0 || (d.x === 0 && d.y < 0) ? scale(d, -1) : d;
}

/**
 * `at` noktasından geçen kılavuz doğrularının birim yönleri: her kaçış noktasına doğru; tek
 * noktalıda ayrıca yatay ve dikey, iki noktalıda ufka dik (dikey kenarlar).
 */
export function perspectiveDirections(guide: PerspectiveGuide, at: Vec2): Vec2[] {
  const directions: Vec2[] = [];
  for (const vp of activeVanishingPoints(guide)) {
    if (distance(vp, at) > 1e-6) directions.push(normalize(sub(vp, at)));
  }
  const h = horizonDirection(guide);
  const vertical = { x: -h.y, y: h.x };
  if (guide.kind === 1) directions.push(h, vertical);
  if (guide.kind === 2) directions.push(vertical);
  return directions;
}

/**
 * Çizginin `start`tan `current`a ilk hareketine en yakın kılavuz yönü (doğrular iki yönlüdür).
 * Hareket yoksa `null`.
 */
export function nearestPerspectiveDirection(
  guide: PerspectiveGuide,
  start: Vec2,
  current: Vec2,
): Vec2 | null {
  const move = normalize(sub(current, start));
  if (move.x === 0 && move.y === 0) return null;
  let best: Vec2 | null = null;
  let bestSin = Infinity;
  for (const d of perspectiveDirections(guide, start)) {
    const sin = Math.abs(move.x * d.y - move.y * d.x);
    if (sin < bestSin) {
      bestSin = sin;
      best = d;
    }
  }
  return best;
}

/** `p`nin `origin`dan `direction` yönünde geçen doğru üzerindeki izdüşümü. */
export function projectOnLine(origin: Vec2, direction: Vec2, p: Vec2): Vec2 {
  const d = sub(p, origin);
  return add(origin, scale(direction, d.x * direction.x + d.y * direction.y));
}

/** Sayfa (sahne) boyutu. */
export interface PageSize {
  readonly width: number;
  readonly height: number;
}

/** Yeni kılavuzun kaçış noktaları: ufuk sayfanın %40'ında; yanlardakiler sayfanın dışında. */
export function defaultPerspective(kind: PerspectiveKind, page: PageSize): PerspectiveGuide {
  const { width: w, height: h } = page;
  const y = h * 0.4;
  return {
    kind,
    vanishing:
      kind === 1
        ? [
            { x: w / 2, y },
            { x: w * 1.3, y },
            { x: w / 2, y: h * 2.2 },
          ]
        : [
            { x: -w * 0.3, y },
            { x: w * 1.3, y },
            { x: w / 2, y: h * 2.2 },
          ],
  };
}

/**
 * Türü değiştirir; noktalar olabildiğince yerinde kalır. Tek noktalıdan çok noktalıya geçerken
 * ilk nokta ufukta yanlara açılır (iki nokta üst üste binmesin); tersinde iki noktanın ortasına
 * gelir (tek noktalı kılavuzun noktası genelde sayfanın üstündedir).
 */
export function withPerspectiveKind(
  guide: PerspectiveGuide,
  kind: PerspectiveKind,
  page: PageSize,
): PerspectiveGuide {
  if (guide.kind === kind) return guide;
  if (guide.kind === 1 && kind > 1) {
    const fresh = defaultPerspective(kind, page);
    const [a] = guide.vanishing;
    const dy = a.y - fresh.vanishing[0].y;
    return {
      kind,
      vanishing: [
        { x: fresh.vanishing[0].x, y: fresh.vanishing[0].y + dy },
        { x: fresh.vanishing[1].x, y: fresh.vanishing[1].y + dy },
        guide.vanishing[2],
      ],
    };
  }
  if (kind === 1) {
    // Çok noktalıdan tek noktalıya: nokta ufukta ikisinin ortasına (genelde sayfanın üstü).
    const [a, b, c] = guide.vanishing;
    return { kind, vanishing: [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b, c] };
  }
  return { ...guide, kind };
}

/** Kılavuz çizgileri: ufuk ve her kaçış noktasından sayfayı tarayan ışınlar. */
export interface PerspectiveLines {
  readonly horizon: Segment;
  readonly rays: readonly Segment[];
}

/** Sayfanın ortasında ışınlar arası hedef aralık: sayfanın uzun kenarının bu kadarda biri. */
const RAY_SPACING_PARTS = 16;
/** Bir kaçış noktasından en çok bu kadar ışın. */
const MAX_RAYS = 96;

/** Kılavuz çizgileri (dünya koordinatı); çizici bunları sayfaya kırpar. */
export function perspectiveLines(guide: PerspectiveGuide, page: PageSize): PerspectiveLines {
  const { width: w, height: h } = page;
  const center = { x: w / 2, y: h / 2 };
  const diagonal = Math.hypot(w, h);
  const corners = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const rays: Segment[] = [];
  for (const vp of activeVanishingPoints(guide)) {
    const toCenter = sub(center, vp);
    const dist = Math.hypot(toCenter.x, toCenter.y);
    const reach = dist + diagonal * 2;
    const base = Math.atan2(toCenter.y, toCenter.x);
    const inside = vp.x >= 0 && vp.x <= w && vp.y >= 0 && vp.y <= h;
    let from = -Math.PI;
    let to = Math.PI;
    if (!inside) {
      // Sayfa dışındaki noktadan sayfa 180°'den dar bir açıyla görünür.
      const rel = corners.map((c) => {
        let a = Math.atan2(c.y - vp.y, c.x - vp.x) - base;
        while (a > Math.PI) a -= 2 * Math.PI;
        while (a < -Math.PI) a += 2 * Math.PI;
        return a;
      });
      from = Math.min(...rel);
      to = Math.max(...rel);
    }
    const spacing = Math.max(w, h) / RAY_SPACING_PARTS;
    let step = Math.atan2(spacing, Math.max(dist, 1e-6));
    step = Math.min(Math.max(step, (to - from) / MAX_RAYS), Math.PI / 24);
    // Işınlar sayfa ortasına giden doğrultuya hizalı (kılavuz kaydırılınca titremesin).
    const first = Math.ceil(from / step);
    const last = Math.floor(to / step);
    for (let i = first; i <= last; i++) {
      const a = base + i * step;
      rays.push({ a: vp, b: add(vp, { x: Math.cos(a) * reach, y: Math.sin(a) * reach }) });
    }
  }
  const dir = horizonDirection(guide);
  const anchor = guide.vanishing[0];
  const span = diagonal * 4 + distance(anchor, center) * 2;
  return {
    horizon: { a: add(anchor, scale(dir, -span)), b: add(anchor, scale(dir, span)) },
    rays,
  };
}

/** Kılavuzun geçerli olup olmadığı (sonlu koordinatlar). */
export function isValidPerspective(guide: PerspectiveGuide): boolean {
  return (
    (guide.kind === 1 || guide.kind === 2 || guide.kind === 3) &&
    guide.vanishing.length === 3 &&
    guide.vanishing.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
  );
}

/** Etkin sahnenin perspektif kılavuzunu koyar ya da (`null`) kaldırır; tek undo adımı. */
export function setPerspective(
  doc: KareDocument,
  guide: PerspectiveGuide | null,
  label = guide ? "Edit perspective" : "Remove perspective",
): Command {
  if (guide && !isValidPerspective(guide)) throw new Error("Invalid perspective guide");
  const previous = doc.perspective;
  const put = (d: KareDocument, g: PerspectiveGuide | undefined): KareDocument => {
    const { perspective: _old, ...rest } = d;
    void _old;
    return g ? { ...rest, perspective: g } : rest;
  };
  return {
    label,
    apply: (d) => put(d, guide ?? undefined),
    revert: (d) => put(d, previous),
  };
}
