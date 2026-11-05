import type { Vec2 } from "@kare/geometry";
import { channelKey, channelValue, getChannel, type ChannelRef } from "./animation";
import type { Animation, Channel } from "./document";

/** Eğri editöründe çizilen bir sayısal eğri: kanal ve (konum kanalıysa) bileşeni. */
export interface CurveRef {
  readonly channel: ChannelRef;
  /** Konum (Vec2) kanallarında hangi bileşen; sayı kanallarında `undefined`. */
  readonly component?: "x" | "y";
}

/** Kanal değerinin eğride gösterilen sayısı; switch gibi sayı olmayan kanallar için `null`. */
export function curveNumber(value: unknown, component?: "x" | "y"): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "object" && value !== null && component) {
    return (value as Vec2)[component];
  }
  return null;
}

/**
 * Eğriyi `from`–`to` kareleri arasında `step` aralıkla örnekler. Değerler oynatmadaki ile aynı
 * fonksiyondan (`channelValue`) gelir; eğri editöründe görülen, oynatmada görülendir.
 */
export function sampleCurve(
  animation: Animation,
  curve: CurveRef,
  from: number,
  to: number,
  step = 0.25,
): Vec2[] {
  // Kanal türü (sayı, konum, metin) ne olursa olsun değer `curveNumber` ile sayıya çevrilir.
  const channel = getChannel(animation, curve.channel) as
    Channel<number | Vec2 | string> | undefined;
  if (!channel) return [];
  const points: Vec2[] = [];
  for (let frame = from; frame <= to + 1e-9; frame += step) {
    const value = curveNumber(
      channelValue(channel, frame, channelKey(curve.channel)),
      curve.component,
    );
    if (value !== null) points.push({ x: frame, y: value });
  }
  return points;
}
