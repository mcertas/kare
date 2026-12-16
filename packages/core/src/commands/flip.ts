import type { Vec2 } from "@kare/geometry";
import { channelValue, evaluateLayerProperties, upsertKey, withChannel } from "../animation";
import type { Command } from "../command";
import type { Channel, KareDocument, Shape } from "../document";
import type { Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";

// Çizimi ve katmanı çevirme (ADR 0084).

/** `horizontal`: sol ile sağ, `vertical`: üst ile alt yer değiştirir. */
export type FlipAxis = "horizontal" | "vertical";

const label = (axis: FlipAxis) => (axis === "horizontal" ? "Flip horizontally" : "Flip vertically");

/**
 * Şekilleri ortak kutularının ortasından çevirir. Çizimin kendisi değişir: kayıtlı noktalar,
 * kollar, gradyan ve noktaların bütün anahtarları birlikte çevrilir; hareket aynı kalır,
 * aynadaki gibi olur. Kutu `frame` karesindeki konumlardan hesaplanır.
 */
export function flipShapes(
  doc: KareDocument,
  layerId: Id,
  shapeIds: ReadonlySet<Id>,
  axis: FlipAxis,
  frame = 0,
): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "vector") throw new Error(`Vector layer not found: ${layerId}`);
  const key = axis === "horizontal" ? "x" : "y";
  const channels = doc.animation.points;
  const points = layer.shapes
    .filter((s) => shapeIds.has(s.id))
    .flatMap((s) => s.contours.flatMap((c) => c.points));
  if (points.length === 0) return patchDocument(doc, label(axis), {});
  const now = points.map((p) => {
    const channel = channels[p.id];
    return ((channel && channelValue(channel, frame)) ?? p)[key];
  });
  const sum = Math.min(...now) + Math.max(...now);
  const mirror = <T extends Vec2>(p: T): T => ({ ...p, [key]: sum - p[key] });
  const turn = <T extends Vec2>(v: T): T => ({ ...v, [key]: v[key] === 0 ? 0 : -v[key] });

  const flip = (shape: Shape): Shape => {
    const { fillGradient } = shape.style;
    return {
      ...shape,
      ...(fillGradient
        ? {
            style: {
              ...shape.style,
              fillGradient: {
                ...fillGradient,
                from: mirror(fillGradient.from),
                to: mirror(fillGradient.to),
              },
            },
          }
        : {}),
      contours: shape.contours.map((c) => ({
        ...c,
        points: c.points.map((p) => ({
          ...mirror(p),
          handleIn: turn(p.handleIn),
          handleOut: turn(p.handleOut),
        })),
      })),
    };
  };
  const moved = Object.fromEntries(
    points.flatMap((p): [Id, Channel<Vec2>][] => {
      const channel = channels[p.id];
      return channel
        ? [
            [
              p.id,
              { ...channel, keys: channel.keys.map((k) => ({ ...k, value: mirror(k.value) })) },
            ],
          ]
        : [];
    }),
  );
  return patchDocument(doc, label(axis), {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "vector"
        ? { ...l, shapes: l.shapes.map((s) => (shapeIds.has(s.id) ? flip(s) : s)) }
        : l,
    ),
    ...(Object.keys(moved).length > 0
      ? { animation: { ...doc.animation, points: { ...channels, ...moved } } }
      : {}),
  });
}

/**
 * Katmanı pivotundan çevirir (ölçeğin işareti değişir). 0. karede her karede; başka karede o
 * kareden itibaren: bir önceki kareye kadar eski yönü tutan bir anahtar yazılır, böylece katman
 * dönerken incelmez, birden döner. Sonraki anahtarlar da çevrilir.
 */
export function flipLayer(doc: KareDocument, layerId: Id, axis: FlipAxis, frame = 0): Command {
  const layer = findLayer(doc, layerId);
  if (!layer) throw new Error(`Layer not found: ${layerId}`);
  const property = axis === "horizontal" ? "scaleX" : "scaleY";
  const ref = { kind: "layer", layerId, property } as const;
  const channel = doc.animation.layers[layerId]?.[property];
  const negate = (value: number) => (value === 0 ? 0 : -value);
  if (frame <= 0) {
    return patchDocument(doc, label(axis), {
      layers: mapLayer(doc.layers, layerId, (l) => ({
        ...l,
        transform: { ...l.transform, [property]: negate(l.transform[property]) },
      })),
      ...(channel
        ? {
            animation: withChannel(doc.animation, ref, {
              ...channel,
              keys: channel.keys.map((k) => ({ ...k, value: negate(k.value) })),
            }),
          }
        : {}),
    });
  }
  const at = (f: number) => evaluateLayerProperties(doc.animation, layer, f).transform[property];
  const before = channel?.keys.filter((k) => k.frame < frame) ?? [];
  const exact = channel?.keys.find((k) => k.frame === frame);
  const after = channel?.keys.filter((k) => k.frame > frame) ?? [];
  let next: Channel<number> = { keys: before };
  if (before.length === 0) {
    next = upsertKey(next, { frame: 0, value: at(0), interpolation: "step" });
  }
  next = upsertKey(next, { frame: frame - 1, value: at(frame - 1), interpolation: "step" });
  const own = exact ?? before.at(-1);
  next = {
    keys: [
      ...next.keys,
      {
        ...(own ?? {}),
        frame,
        value: negate(at(frame)),
        interpolation: own?.interpolation ?? "linear",
      },
      ...after.map((k) => ({ ...k, value: negate(k.value) })),
    ],
  };
  return patchDocument(doc, label(axis), { animation: withChannel(doc.animation, ref, next) });
}
