import { cubicAt, cubicLength, type Cubic, type Vec2 } from "@kare/geometry";
import { omitKeys, upsertKey, withChannel, withoutShapeChannels } from "./animation";
import type { Command } from "./command";
import { patchDocument } from "./commands/animation";
import {
  createPoint,
  NO_COLOR,
  type AnimatableStyleProperty,
  type Channel,
  type Contour,
  type KareDocument,
  type PathPoint,
  type Shape,
} from "./document";
import { createId, type Id } from "./ids";
import { DEFAULT_INTERPOLATION } from "./interpolation";
import { findLayer, flattenLayers, mapLayer } from "./layers";
import { contourCubics, resolveAutoHandles } from "./path";

// Şekil dönüşümü (v1.14, ADR 0042). Nokta sayıları farklı iki şekil arasındaki dönüşüm, kare'nin
// nokta animasyonuyla yapılır: "from" şekli iki şekle de uyan ortak bir nokta dizisiyle yeniden
// kurulur, noktaları başlangıç karesinde "from", bitiş karesinde "to" konumlarına anahtarlanır ve
// "to" şekli silinir. Böylece eğri düzenleyici, kemikler, aksiyonlar ve dışa aktarma kendiliğinden
// çalışır; dosya formatı değişmez.
//
// Ortak dizi: iki kontur yay uzunluğuyla 0–1 arasında parametrelenir; düzgün aralıklı örneklere
// iki konturun köşe noktaları eklenir. Noktalar "auto"dur (kollar komşulardan hesaplanır, bu
// yüzden her karede doğru eğriyi verir); köşelerin iki yanına çok yakın birer nokta konur ki köşe
// sivri kalsın. İki şekilde de köşe olan yer "corner" noktadır.

/** Bu açıdan (derece) keskin dönen yer köşedir. */
const CORNER_ANGLE = 35;
/**
 * Düzgün örnek sayısı: iki şeklin en çok noktalı konturunun iki katı, sınırlar arasında. Boyuttan
 * bağımsızdır; otomatik kollar büyük eğrileri de az noktayla iyi izler.
 */
const MIN_SAMPLES = 16;
const MAX_SAMPLES = 48;
/** Hizalama: maliyet için örnek ve denenen kaydırma sayısı. */
const ALIGN_SAMPLES = 64;
const ALIGN_SHIFTS = 128;

/** Yay uzunluğuyla parametrelenmiş kontur. */
interface Track {
  readonly points: Vec2[];
  readonly cum: number[];
  readonly length: number;
  readonly closed: boolean;
  /** Özgün noktaların parametresi ve köşe olup olmadığı. */
  readonly vertices: { u: number; corner: boolean }[];
}

const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
const isZero = (v: Vec2) => Math.abs(v.x) < 1e-9 && Math.abs(v.y) < 1e-9;
const firstNonZero = (...vs: Vec2[]) => vs.find((v) => !isZero(v)) ?? { x: 0, y: 0 };
const tangentOut = (c: Cubic) => firstNonZero(sub(c[1], c[0]), sub(c[2], c[0]), sub(c[3], c[0]));
const tangentIn = (c: Cubic) => firstNonZero(sub(c[3], c[2]), sub(c[3], c[1]), sub(c[3], c[0]));

function turnDegrees(a: Vec2, b: Vec2): number {
  if (isZero(a) || isZero(b)) return 0;
  let turn = Math.abs(Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x));
  if (turn > Math.PI) turn = 2 * Math.PI - turn;
  return (turn * 180) / Math.PI;
}

function buildTrack(contour: Contour): Track | null {
  const cubics = contourCubics(resolveAutoHandles(contour));
  if (cubics.length === 0) return null;
  const points: Vec2[] = [];
  const cum: number[] = [];
  const starts: number[] = [];
  let length = 0;
  for (const cubic of cubics) {
    const segment = cubicLength(cubic);
    const n = Math.max(8, Math.min(200, Math.ceil(segment / 2)));
    starts.push(length);
    for (let i = points.length === 0 ? 0 : 1; i <= n; i++) {
      const p = cubicAt(cubic, i / n);
      const prev = points.at(-1);
      if (prev) length += Math.hypot(p.x - prev.x, p.y - prev.y);
      points.push(p);
      cum.push(length);
    }
  }
  if (length <= 1e-9) return null;
  const count = cubics.length;
  const vertices = starts.map((s, i) => {
    const prev = contour.closed || i > 0 ? cubics[(i - 1 + count) % count] : undefined;
    const next = cubics[i] as Cubic;
    const corner = prev ? turnDegrees(tangentIn(prev), tangentOut(next)) > CORNER_ANGLE : false;
    return { u: s / length, corner };
  });
  if (!contour.closed) vertices.push({ u: 1, corner: false });
  return { points, cum, length, closed: contour.closed, vertices };
}

/** Konturda `u` (0–1, kapalıda sarar) parametresindeki nokta. */
function pointAt(track: Track, u: number): Vec2 {
  const t = track.closed ? u - Math.floor(u) : Math.min(1, Math.max(0, u));
  const s = t * track.length;
  const { cum, points } = track;
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((cum[mid] as number) <= s) lo = mid;
    else hi = mid;
  }
  const a = points[lo] as Vec2;
  const b = points[hi] as Vec2;
  const span = (cum[hi] as number) - (cum[lo] as number);
  const k = span > 0 ? (s - (cum[lo] as number)) / span : 0;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

function signedArea(points: readonly Vec2[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i] as Vec2;
    const b = points[(i + 1) % points.length] as Vec2;
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

function centroid(track: Track): Vec2 {
  let x = 0;
  let y = 0;
  for (let i = 0; i < ALIGN_SAMPLES; i++) {
    const p = pointAt(track, i / ALIGN_SAMPLES);
    x += p.x;
    y += p.y;
  }
  return { x: x / ALIGN_SAMPLES, y: y / ALIGN_SAMPLES };
}

/** Konturun yönünü çevirir (noktalar ters sırada, kollar yer değiştirir). */
function reverseContour(contour: Contour): Contour {
  return {
    ...contour,
    points: [...contour.points]
      .reverse()
      .map((p) => ({ ...p, handleIn: p.handleOut, handleOut: p.handleIn })),
  };
}

/**
 * `b`'yi `a`'ya hizalar: aynı yöne çevirir ve (kapalıysa) şekil ortalarına göre en az kayma
 * veren başlangıç kaydırmasını bulur. `b(u + shift)` noktası `a(u)` ile eşleşir.
 */
function align(a: Track, bContour: Contour): { b: Track; shift: number } | null {
  const forward = buildTrack(bContour);
  const backward = buildTrack(reverseContour(bContour));
  if (!forward || !backward) return null;
  const ca = centroid(a);
  const cb = centroid(forward);
  const cost = (b: Track, shift: number) => {
    let sum = 0;
    for (let i = 0; i < ALIGN_SAMPLES; i++) {
      const u = a.closed ? i / ALIGN_SAMPLES : i / (ALIGN_SAMPLES - 1);
      const p = pointAt(a, u);
      const q = pointAt(b, u + shift);
      const dx = p.x - ca.x - (q.x - cb.x);
      const dy = p.y - ca.y - (q.y - cb.y);
      sum += dx * dx + dy * dy;
    }
    return sum;
  };
  if (!a.closed) {
    return cost(forward, 0) <= cost(backward, 0)
      ? { b: forward, shift: 0 }
      : { b: backward, shift: 0 };
  }
  const b =
    Math.sign(signedArea(a.points)) === Math.sign(signedArea(forward.points)) ? forward : backward;
  let best = { shift: 0, cost: Infinity };
  for (let j = 0; j < ALIGN_SHIFTS; j++) {
    const shift = j / ALIGN_SHIFTS;
    const c = cost(b, shift);
    if (c < best.cost) best = { shift, cost: c };
  }
  return { b, shift: best.shift };
}

interface Sample {
  readonly u: number;
  /** Köşe noktası (iki şekilde de köşe) mi? */
  readonly corner: boolean;
  /** Köşe ya da köşe yanı: birleştirmede atılmaz. */
  readonly keep: boolean;
}

/**
 * Ortak parametre dizisi: düzgün örnekler, iki konturun köşe noktaları ve köşelerin iki yanında
 * yakın birer nokta. Çok yakın örnekler birleştirilir.
 */
function sampleParams(a: Track, b: Track | null, shift: number): Sample[] {
  const vertices = Math.max(a.vertices.length, b?.vertices.length ?? 0);
  const n = Math.max(MIN_SAMPLES, Math.min(MAX_SAMPLES, 2 * vertices));
  const wrap = (u: number) => (a.closed ? u - Math.floor(u) : Math.min(1, Math.max(0, u)));
  const delta = 0.15 / n;
  const raw: { u: number; cornerA: boolean; cornerB: boolean; keep: boolean }[] = [];
  const count = a.closed ? n : n + 1;
  for (let i = 0; i < count; i++)
    raw.push({ u: i / n, cornerA: false, cornerB: false, keep: false });
  const addVertex = (u: number, corner: boolean, fromA: boolean) => {
    raw.push({ u: wrap(u), cornerA: fromA && corner, cornerB: !fromA && corner, keep: true });
    if (!corner) return;
    for (const d of [-delta, delta]) {
      const v = u + d;
      if (!a.closed && (v < 0 || v > 1)) continue;
      raw.push({ u: wrap(v), cornerA: false, cornerB: false, keep: true });
    }
  };
  for (const v of a.vertices) addVertex(v.u, v.corner, true);
  if (b) for (const v of b.vertices) addVertex(v.u - shift, v.corner, false);
  raw.sort((p, q) => p.u - q.u);

  // Çok yakın örnekleri birleştir: tutulması gerekeni (köşe) ve köşe bilgilerini koru.
  const minGap = 0.3 / n / 4;
  const merged: { u: number; cornerA: boolean; cornerB: boolean; keep: boolean }[] = [];
  for (const s of raw) {
    const last = merged.at(-1);
    if (last && s.u - last.u < minGap) {
      if (s.keep && !last.keep) last.u = s.u;
      last.cornerA ||= s.cornerA;
      last.cornerB ||= s.cornerB;
      last.keep ||= s.keep;
      continue;
    }
    merged.push({ ...s });
  }
  // Kapalı konturda başa sarılan son örnek ilkine çok yakınsa birleşir.
  const first = merged[0];
  const last = merged.at(-1);
  if (a.closed && first && last && merged.length > 1 && 1 - last.u + first.u < minGap) {
    first.cornerA ||= last.cornerA;
    first.cornerB ||= last.cornerB;
    first.keep ||= last.keep;
    merged.pop();
  }
  return merged.map((s) => ({ u: s.u, corner: s.cornerA && (s.cornerB || !b), keep: s.keep }));
}

/** Dönüşen konturun noktası: başlangıç ("from") ve bitiş ("to") konumu. */
interface TweenPoint {
  readonly point: PathPoint;
  readonly to: Vec2;
}

interface TweenContour {
  readonly contour: Contour;
  readonly targets: readonly TweenPoint[];
}

function makeContour(
  closed: boolean,
  samples: readonly Sample[],
  from: (u: number) => Vec2,
  to: (u: number) => Vec2,
): TweenContour {
  const targets = samples.map((s) => {
    const p = from(s.u);
    const point: PathPoint = { ...createPoint(p.x, p.y), mode: s.corner ? "corner" : "auto" };
    return { point, to: to(s.u) };
  });
  return {
    contour: { id: createId("ctr"), closed, points: targets.map((t) => t.point) },
    targets,
  };
}

/** Konturun boyu: kapalıda alan, açıkta uzunluk (eşleştirme sırası için). */
const sizeOf = (t: Track) => (t.closed ? Math.abs(signedArea(t.points)) : t.length);

/**
 * İki şeklin konturlarını eşleştirip dönüşen konturları kurar. Kapalılar kapalılarla, açıklar
 * açıklarla, büyükten küçüğe eşleşir; eşi olmayan kontur kendi ortasına küçülür ya da ortasından
 * büyüyerek belirir.
 */
export function tweenContours(
  from: readonly Contour[],
  to: readonly Contour[],
): { contours: Contour[]; targets: Map<Id, Vec2> } {
  const tracks = (list: readonly Contour[]) =>
    list.flatMap((c) => {
      const track = buildTrack(c);
      return track ? [{ contour: c, track }] : [];
    });
  const a = tracks(from);
  const b = tracks(to);
  const out: TweenContour[] = [];
  for (const closed of [true, false]) {
    const bySize = (list: typeof a) =>
      list
        .filter((t) => t.track.closed === closed)
        .sort((p, q) => sizeOf(q.track) - sizeOf(p.track));
    const as = bySize(a);
    const bs = bySize(b);
    for (let i = 0; i < Math.max(as.length, bs.length); i++) {
      const ca = as[i];
      const cb = bs[i];
      if (ca && cb) {
        const aligned = align(ca.track, cb.contour);
        if (!aligned) continue;
        const samples = sampleParams(ca.track, aligned.b, aligned.shift);
        out.push(
          makeContour(
            closed,
            samples,
            (u) => pointAt(ca.track, u),
            (u) => pointAt(aligned.b, u + aligned.shift),
          ),
        );
      } else if (ca) {
        const center = centroid(ca.track);
        const samples = sampleParams(ca.track, null, 0);
        out.push(
          makeContour(
            closed,
            samples,
            (u) => pointAt(ca.track, u),
            () => center,
          ),
        );
      } else if (cb) {
        const center = centroid(cb.track);
        const samples = sampleParams(cb.track, null, 0);
        out.push(
          makeContour(
            closed,
            samples,
            () => center,
            (u) => pointAt(cb.track, u),
          ),
        );
      }
    }
  }
  const targets = new Map<Id, Vec2>();
  for (const c of out) for (const t of c.targets) targets.set(t.point.id, t.to);
  return { contours: out.map((c) => c.contour), targets };
}

export interface ShapeTweenOptions {
  readonly fromFrame: number;
  readonly toFrame: number;
  readonly interpolation?: string;
}

const TWEEN_STYLE: readonly AnimatableStyleProperty[] = ["fill", "stroke", "strokeWidth"];

function vectorShapes(doc: KareDocument, layerId: Id): readonly Shape[] {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  return layer.shapes;
}

const pointIdsOf = (shape: Shape) => shape.contours.flatMap((c) => c.points.map((p) => p.id));

/**
 * Dönüşümden önce kullanıcıya söylenecekler: "from" şeklinin nokta anahtarları ve kemik bağları
 * yeni noktalara taşınmaz.
 */
export function shapeTweenWarnings(doc: KareDocument, layerId: Id, fromId: Id, toId: Id): string[] {
  const shapes = vectorShapes(doc, layerId);
  const ids = [fromId, toId].flatMap((id) => {
    const s = shapes.find((x) => x.id === id);
    return s ? pointIdsOf(s) : [];
  });
  const warnings: string[] = [];
  if (ids.some((id) => doc.animation.points[id])) {
    warnings.push("The points of these shapes have keys; they are replaced by the tween.");
  }
  const bound = flattenLayers(doc.layers).some(
    ({ layer: l }) =>
      l.type === "bone" &&
      ids.some((id) => l.pointBindings?.[id] !== undefined || l.pointWeights?.[id] !== undefined),
  );
  if (bound) {
    warnings.push("Some points are bound to bones; the new points are not bound.");
  }
  return warnings;
}

/**
 * Şekil dönüşümü: `fromId` şekli `fromFrame` karesinde kendi görünüşünde, `toFrame` karesinde
 * `toId` şeklinin görünüşünde olacak biçimde anahtarlanır; `toId` şekli silinir. Dolgu, çizgi
 * rengi ve kalınlığı farklıysa onlar da anahtarlanır. Tek undo adımıdır.
 */
export function createShapeTween(
  doc: KareDocument,
  layerId: Id,
  fromId: Id,
  toId: Id,
  { fromFrame, toFrame, interpolation = DEFAULT_INTERPOLATION }: ShapeTweenOptions,
): Command {
  const shapes = vectorShapes(doc, layerId);
  const from = shapes.find((s) => s.id === fromId);
  const to = shapes.find((s) => s.id === toId);
  if (!from || !to || fromId === toId) throw new Error("Shape tween needs two shapes");
  if (!Number.isInteger(fromFrame) || !Number.isInteger(toFrame) || fromFrame < 0 || toFrame < 0) {
    throw new Error("Invalid frames");
  }
  if (fromFrame === toFrame) throw new Error("Shape tween needs two different frames");

  const { contours, targets } = tweenContours(from.contours, to.contours);
  const key = <T>(channel: Channel<T> | undefined, frame: number, value: T) =>
    upsertKey(channel, { frame, value, interpolation });

  let animation = doc.animation;
  animation = {
    ...animation,
    points: omitKeys(animation.points, [...pointIdsOf(from), ...pointIdsOf(to)]),
  };
  for (const contour of contours) {
    for (const p of contour.points) {
      const target = targets.get(p.id);
      if (!target || (Math.abs(target.x - p.x) < 1e-9 && Math.abs(target.y - p.y) < 1e-9)) continue;
      const channel = key(key(undefined, fromFrame, { x: p.x, y: p.y }), toFrame, target);
      animation = withChannel(animation, { kind: "point", pointId: p.id }, channel);
    }
  }
  animation = withoutShapeChannels(animation, [toId]);
  for (const property of TWEEN_STYLE) {
    const value = (s: Shape) => {
      const v = s.style[property];
      return v === null || v === undefined ? NO_COLOR : v;
    };
    const a = value(from);
    const b = value(to);
    if (a === b) continue;
    const channel = animation.shapes?.[fromId]?.[property] as Channel<string | number> | undefined;
    animation = withChannel(
      animation,
      { kind: "style", shapeId: fromId, property },
      key(key(channel, fromFrame, a), toFrame, b),
    );
  }

  const tweened: Shape = { ...from, contours };
  const next = shapes.flatMap((s) => (s.id === fromId ? [tweened] : s.id === toId ? [] : [s]));
  return patchDocument(doc, "Shape tween", {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "vector" ? { ...l, shapes: next } : l,
    ),
    animation,
  });
}
