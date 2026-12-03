import { omitKeys } from "../animation";
import type { Command } from "../command";
import type { ColorEffectProperty, KareDocument, LayerEffects } from "../document";
import type { Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";

// Renk efektleri (v2.23): bir efekti kayıttan ve kanalından birlikte kaldırma.

const FIELD: Record<ColorEffectProperty, keyof LayerEffects> = {
  hue: "hue",
  saturation: "saturation",
  brightness: "brightness",
  tint: "tint",
  glow: "glow",
};

/**
 * Renk efektini kapatır: kayıtlı ayarı (renklendirmede ve ışımada rengiyle birlikte) ve
 * anahtarları silinir; katman her karede efektsiz çizilir.
 */
export function clearColorEffect(
  doc: KareDocument,
  layerId: Id,
  property: ColorEffectProperty,
): Command {
  const layer = findLayer(doc, layerId);
  if (!layer) throw new Error(`Layer not found: ${layerId}`);
  const effects = Object.fromEntries(
    Object.entries(layer.effects ?? {}).filter(([key]) => key !== FIELD[property]),
  ) as LayerEffects;
  const channels = doc.animation.layers[layerId];
  const rest = channels ? omitKeys(channels, [property]) : undefined;
  const layers =
    rest && Object.keys(rest).length > 0
      ? { ...doc.animation.layers, [layerId]: rest }
      : omitKeys(doc.animation.layers, [layerId]);
  return patchDocument(doc, "Layer effects", {
    layers: mapLayer(doc.layers, layerId, (l) => {
      const { effects: _old, ...without } = l;
      void _old;
      return (Object.keys(effects).length > 0 ? { ...without, effects } : without) as typeof l;
    }),
    ...(channels?.[property] ? { animation: { ...doc.animation, layers } } : {}),
  });
}
