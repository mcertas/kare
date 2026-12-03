import { channelValue } from "./animation";
import {
  COLOR_EFFECT_PROPERTIES,
  type Animation,
  type ColorEffectProperty,
  type Layer,
  type LayerEffects,
  type LayerGlow,
  type LayerTint,
} from "./document";

// Renk efektleri (v2.23): ton, doygunluk, parlaklık, renklendirme ve ışıma. Sayısal değerleri
// katman kanallarıyla canlandırılır; renkleri ve ışımanın yayılması sabittir.

/** Renklendirme açılınca ya da kanalı varken ayarı yokken kullanılan değerler. */
export const DEFAULT_TINT: LayerTint = { color: "#ffffff", amount: 0.5 };
export const DEFAULT_GLOW: LayerGlow = { color: "#ffe066", blur: 20, opacity: 0.8 };

/** Efektlerin renk bölümü görüntüyü değiştiriyor mu (ayrı çizim gerekir mi)? */
export function hasColorEffects(effects: LayerEffects | null | undefined): boolean {
  if (!effects) return false;
  return (
    (effects.hue ?? 0) % 360 !== 0 ||
    (effects.saturation ?? 1) !== 1 ||
    (effects.brightness ?? 1) !== 1 ||
    (effects.tint?.amount ?? 0) > 0 ||
    (effects.glow?.opacity ?? 0) > 0
  );
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Katmanın `frame` karesindeki efektleri: renk efektlerinin kanalları varsa değerleri o kareden.
 * Kanal yoksa kayıtlı efektlerin kendisi döner (her karede aynı nesne). Efekt yoksa `null`.
 */
export function evaluateLayerEffects(
  animation: Animation,
  layer: Layer,
  frame: number,
): LayerEffects | null {
  const channels = animation.layers[layer.id];
  const animated = channels ? COLOR_EFFECT_PROPERTIES.filter((p) => channels[p] !== undefined) : [];
  if (animated.length === 0) return layer.effects ?? null;
  const value = (property: ColorEffectProperty): number | undefined => {
    const channel = channels?.[property];
    return channel ? channelValue(channel, frame, `layer:${layer.id}:${property}`) : undefined;
  };
  let effects: LayerEffects = { ...layer.effects };
  const hue = value("hue");
  if (hue !== undefined) effects = { ...effects, hue };
  const saturation = value("saturation");
  if (saturation !== undefined) effects = { ...effects, saturation: Math.max(0, saturation) };
  const brightness = value("brightness");
  if (brightness !== undefined) effects = { ...effects, brightness: Math.max(0, brightness) };
  const tint = value("tint");
  if (tint !== undefined) {
    effects = {
      ...effects,
      tint: { ...(effects.tint ?? DEFAULT_TINT), amount: clamp(tint, 0, 1) },
    };
  }
  const glow = value("glow");
  if (glow !== undefined) {
    effects = {
      ...effects,
      glow: { ...(effects.glow ?? DEFAULT_GLOW), opacity: clamp(glow, 0, 1) },
    };
  }
  return effects;
}

/**
 * Renk efektinin kayıtlı değerini yazar (0. karede, kanal yokken). Varsayılan değere dönen
 * ton/doygunluk/parlaklık kayıttan çıkar; renklendirme ve ışımada yalnızca miktar değişir.
 */
export function withEffectBase(
  effects: LayerEffects | undefined,
  property: ColorEffectProperty,
  value: number,
): LayerEffects | undefined {
  const next: Record<string, unknown> = { ...effects };
  if (property === "hue") next.hue = value === 0 ? undefined : value;
  else if (property === "saturation")
    next.saturation = value === 1 ? undefined : Math.max(0, value);
  else if (property === "brightness")
    next.brightness = value === 1 ? undefined : Math.max(0, value);
  else if (property === "tint") {
    next.tint = { ...(effects?.tint ?? DEFAULT_TINT), amount: clamp(value, 0, 1) };
  } else {
    next.glow = { ...(effects?.glow ?? DEFAULT_GLOW), opacity: clamp(value, 0, 1) };
  }
  const clean = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined));
  return Object.keys(clean).length > 0 ? (clean as LayerEffects) : undefined;
}

export function isColorEffectProperty(property: string): property is ColorEffectProperty {
  return (COLOR_EFFECT_PROPERTIES as readonly string[]).includes(property);
}
