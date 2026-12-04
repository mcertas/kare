// Şekillerin bir karedeki hali (scene.ts'ten ayrıldı): nokta anahtarları, aksiyon farkları, kemik
// bükmesi, titreme, stil anahtarları ve çizgi açılması; değişmeyen şekiller önbellekte.

import { transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import { pointActionDelta, type ActiveAction } from "./actions";
import { channelValue } from "./animation";

import { NO_COLOR } from "./document";
import type {
  Channel,
  Animation,
  Contour,
  Layer,
  Shape,
  ShapeStyle,
  StyleChannels,
  Wobble,
} from "./document";
import type { Id } from "./ids";
import { layerPointIds } from "./layers";
import { resolveAutoHandles } from "./path";
import { trimContour } from "./follow";
import { hashSeed, seededRandom } from "./brush";

import { shapeHiddenByBones } from "./visibility";
import { type ResolvedShape } from "./scene-types";
import type { Rig } from "./scene-deform";

/** Noktanın bu karedeki konumu: kanal varsa kanaldan, yoksa kayıttan; aksiyon farkıyla. */
export function animatedPosition(
  p: { readonly id: Id; readonly x: number; readonly y: number },
  animation: Animation,
  frame: number,
  offsets: ReadonlyMap<Id, Vec2>,
): Vec2 {
  const channel = animation.points[p.id];
  const base = (channel && channelValue(channel, frame, `point:${p.id}`)) ?? p;
  const offset = offsets.get(p.id);
  return offset ? { x: base.x + offset.x, y: base.y + offset.y } : base;
}

/** Canlandırılmış nokta konumlarını uygular; değişmeyen konturlar aynı nesne kalır. */
export function animateContour(
  contour: Contour,
  animation: Animation,
  frame: number,
  offsets: ReadonlyMap<Id, Vec2>,
): Contour {
  let changed = false;
  const points = contour.points.map((p) => {
    const position = animatedPosition(p, animation, frame, offsets);
    if (position.x === p.x && position.y === p.y) return p;
    changed = true;
    return { ...p, x: position.x, y: position.y };
  });
  return changed ? { ...contour, points } : contour;
}

/** Katmandaki (şekil ya da ızgara) noktalara aksiyonların eklediği konum farkları. */
export function pointOffsetsFor(
  layer: Layer,
  actives: readonly ActiveAction[],
): ReadonlyMap<Id, Vec2> {
  const out = new Map<Id, Vec2>();
  if (actives.length === 0) return out;
  for (const id of layerPointIds(layer)) {
    const d = pointActionDelta(actives, id);
    if (d) out.set(id, d);
  }
  return out;
}

/** Matrisin doğrusal kısmı (kollar gibi bağıl vektörler için). */
export function linear(m: Mat2D, v: Vec2): Vec2 {
  return { x: m[0] * v.x + m[2] * v.y, y: m[1] * v.x + m[3] * v.y };
}

/** Kemiğe bağlı noktaları taşır; kolları da döndürür. Değişmeyen kontur aynı nesne kalır. */
export function deformContour(contour: Contour, deforms: ReadonlyMap<Id, Mat2D>): Contour {
  if (deforms.size === 0) return contour;
  let changed = false;
  const points = contour.points.map((p) => {
    const m = deforms.get(p.id);
    if (!m) return p;
    changed = true;
    return {
      ...p,
      ...transformPoint(m, p),
      handleIn: linear(m, p.handleIn),
      handleOut: linear(m, p.handleOut),
    };
  });
  return changed ? { ...contour, points } : contour;
}

/** Stil kanallarının bu karedeki değerleri; kanalı olmayan özellik kayıtlı değerinde. */
export function animatedStyle(
  style: ShapeStyle,
  channels: StyleChannels | undefined,
  frame: number,
  shapeId: Id,
) {
  if (!channels) return style;
  // Noise tohumu kanalın adresi: her şeklin titremesi ayrı, eğri düzenleyicideki gibi.
  const seed = (property: keyof StyleChannels) => `style:${shapeId}:${property}`;
  const color = (channel: StyleChannels["fill"], base: string | null) => {
    const value = channel && channelValue(channel, frame);
    return value === undefined ? base : value === NO_COLOR ? null : value;
  };
  const width =
    channels.strokeWidth && channelValue(channels.strokeWidth, frame, seed("strokeWidth"));
  const fraction = (
    channel: Channel<number> | undefined,
    base: number | undefined,
    property: keyof StyleChannels,
  ) => {
    const value = channel && channelValue(channel, frame, seed(property));
    return value === undefined ? base : Math.min(1, Math.max(0, value));
  };
  const strokeStart = fraction(channels.strokeStart, style.strokeStart, "strokeStart");
  const strokeEnd = fraction(channels.strokeEnd, style.strokeEnd, "strokeEnd");
  return {
    ...style,
    fill: color(channels.fill, style.fill),
    stroke: color(channels.stroke, style.stroke),
    strokeWidth: width === undefined ? style.strokeWidth : Math.max(0, width),
    ...(strokeStart !== undefined ? { strokeStart } : {}),
    ...(strokeEnd !== undefined ? { strokeEnd } : {}),
  };
}

/**
 * Vektör titremesi: her nokta, karenin titreme dilimine ve kendi kimliğine bağlı tohumla en çok
 * `amount` kadar kayar. Otomatik kollar kaydırılmış konumlardan hesaplanır, eğri yumuşak kalır.
 */
export function wobbleContour(contour: Contour, wobble: Wobble, frame: number): Contour {
  if (wobble.amount <= 0) return contour;
  const slice = Math.floor(frame / Math.max(1, Math.round(wobble.every)));
  return {
    ...contour,
    points: contour.points.map((p) => {
      const random = seededRandom(hashSeed(`${p.id}@${slice}`));
      const angle = random() * 2 * Math.PI;
      const distance = Math.sqrt(random()) * wobble.amount;
      return { ...p, x: p.x + Math.cos(angle) * distance, y: p.y + Math.sin(angle) * distance };
    }),
  };
}

// Kıpırdamayan çizimlerin önbelleği (kare kare paketi): uzun bir switch'in yüzlerce çizimi her
// karede yeniden çözülüyordu (240 çizimde kare başına 45 ms). Doküman verisi değiştirilemez
// olduğu için sonuç girdi nesnesine bağlı saklanabilir; girdi değişince yeni nesne gelir.

/** Otomatik kolları çözülmüş konturlar. */
export const resolvedContours = new WeakMap<Contour, Contour>();

export function cachedAutoHandles(contour: Contour): Contour {
  let resolved = resolvedContours.get(contour);
  if (!resolved) {
    resolved = resolveAutoHandles(contour);
    resolvedContours.set(contour, resolved);
  }
  return resolved;
}

/** Konturun canlandırılmış noktası var mı; `animation.points` nesnesi değişince yeniden bakılır. */
export const animatedContours = new WeakMap<
  Contour,
  { readonly channels: Animation["points"]; readonly animated: boolean }
>();

export function hasAnimatedPoints(contour: Contour, animation: Animation): boolean {
  const hit = animatedContours.get(contour);
  if (hit?.channels === animation.points) return hit.animated;
  const animated = contour.points.some((p) => animation.points[p.id] !== undefined);
  animatedContours.set(contour, { channels: animation.points, animated });
  return animated;
}

/** Hiç değişmeden çözülen şekillerin çözülmüş hali (her karede aynı nesne). */
export const resolvedStaticShapes = new WeakMap<Shape, ResolvedShape>();

export function resolveShapes(
  shapes: readonly Shape[],
  animation: Animation,
  frame: number,
  deforms: ReadonlyMap<Id, Mat2D>,
  offsets: ReadonlyMap<Id, Vec2>,
): readonly ResolvedShape[] {
  return shapes.map((shape) => {
    // Önce konumlar canlandırılır (aksiyon farklarıyla), kemiklerle taşınır ve titrer, sonra
    // otomatik kollar yeni konumlardan hesaplanır.
    const wobble = shape.style.wobble;
    let unchanged = !wobble;
    const contours = shape.contours.map((c) => {
      const animated =
        offsets.size > 0 || hasAnimatedPoints(c, animation)
          ? animateContour(c, animation, frame, offsets)
          : c;
      const moved = deformContour(animated, deforms);
      if (moved === c && !wobble) return cachedAutoHandles(c);
      unchanged = false;
      return resolveAutoHandles(wobble ? wobbleContour(moved, wobble, frame) : moved);
    });
    const style = animatedStyle(shape.style, animation.shapes?.[shape.id], frame, shape.id);
    const start = style.strokeStart ?? 0;
    const end = style.strokeEnd ?? 1;
    // Çizgi açılması: çizgi konturları uzunluk oranıyla kırpılır, dolgu tam kalır.
    const strokeContours =
      start > 0 || end < 1
        ? contours.flatMap((c) => {
            const trimmed = trimContour(c, start, end);
            return trimmed ? [trimmed] : [];
          })
        : undefined;
    // Değişen kontur ya da stil yoksa aynı nesneyi kullan (gereksiz kopya yapma).
    if (
      !strokeContours &&
      style === shape.style &&
      contours.every((c, i) => c === shape.contours[i])
    ) {
      return shape;
    }
    if (unchanged && !strokeContours && style === shape.style) {
      const hit = resolvedStaticShapes.get(shape);
      if (hit) return hit;
      const resolved: ResolvedShape = { ...shape, contours };
      resolvedStaticShapes.set(shape, resolved);
      return resolved;
    }
    return { ...shape, contours, style, ...(strokeContours ? { strokeContours } : {}) };
  });
}

/**
 * Bütün noktaları gizli kemiklere bağlı şekilleri çıkarır (v2.23). Kayıtlı şekillerin noktaları
 * kullanılır (çözülmüş konturlar aynı noktaları taşır).
 */
export function withoutHiddenShapes(
  resolved: readonly ResolvedShape[],
  shapes: readonly Shape[],
  rig: Rig | null,
): readonly ResolvedShape[] {
  if (!rig || rig.hidden.size === 0) return resolved;
  const hidden = new Set(
    shapes.filter((s) => shapeHiddenByBones(s, rig, rig.hidden)).map((s) => s.id),
  );
  return hidden.size === 0 ? resolved : resolved.filter((s) => !hidden.has(s.id));
}
