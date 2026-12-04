import type { Command } from "../command";
import type { KareDocument, LayerEffects, ParticleSettings } from "../document";
import type { Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import {
  PARTICLE_PRESETS,
  particlePreset,
  particlePresetEffects,
  type ParticlePreset,
} from "../particles";
import { patchDocument } from "./animation";

// Parçacık katmanı komutları (v2.24).

/**
 * Parçacık ayarlarını değiştirir (verilen alanlar; yayıcı alanı bütün olarak). `undefined`
 * verilen isteğe bağlı alan kalkar (ör. şekil yayıcıdan dikdörtgene dönmek).
 */
export function setParticleSettings(
  doc: KareDocument,
  layerId: Id,
  patch: Partial<ParticleSettings>,
  label = "Particle settings",
): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "particles") throw new Error(`Particle layer not found: ${layerId}`);
  return patchDocument(doc, label, {
    layers: mapLayer(doc.layers, layerId, (l) =>
      l.type === "particles"
        ? {
            ...l,
            particles: Object.fromEntries(
              Object.entries({ ...l.particles, ...patch }).filter(([, v]) => v !== undefined),
            ) as unknown as ParticleSettings,
          }
        : l,
    ),
  });
}

/** Hazır ayarların eklediği efekt alanları. */
const PRESET_EFFECT_KEYS = ["blur", "glow"] as const;

/** Bu efekt değeri bir hazır ayarın eklediğiyle aynı mı (kullanıcı değiştirmemiş)? */
function fromPreset(key: (typeof PRESET_EFFECT_KEYS)[number], value: unknown): boolean {
  return PARTICLE_PRESETS.some((preset) => {
    const added = particlePresetEffects(preset)?.[key];
    return added !== undefined && JSON.stringify(added) === JSON.stringify(value);
  });
}

/**
 * Hazır ayarı uygular (v2.24): ayarların hepsi değişir, desen (tohum) korunur. Ateş ve duman
 * katmana bulanıklık (ateş ışıma da) ekler. Önceki hazır ayarın eklediği ve değiştirilmemiş
 * efektler kalkar (dumana geçince ateşin ışıması kalmasın); kullanıcının kendi efektleri
 * korunur. Tek geri alma adımı.
 */
export function applyParticlePreset(
  doc: KareDocument,
  layerId: Id,
  preset: ParticlePreset,
): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "particles") throw new Error(`Particle layer not found: ${layerId}`);
  const { seed, emitter, emitterShape } = layer.particles;
  // Şekil yayıcı hazır ayarla değişmez (yalnızca nasıl doğup uçtukları değişir).
  const particles = {
    ...particlePreset(preset, doc.meta),
    seed,
    ...(emitterShape ? { emitter, emitterShape } : {}),
  };
  const kept = Object.fromEntries(
    Object.entries(layer.effects ?? {}).filter(
      ([key, value]) =>
        !(PRESET_EFFECT_KEYS as readonly string[]).includes(key) ||
        !fromPreset(key as (typeof PRESET_EFFECT_KEYS)[number], value),
    ),
  ) as LayerEffects;
  const effects: LayerEffects = { ...kept, ...particlePresetEffects(preset) };
  return patchDocument(doc, "Particle preset", {
    layers: mapLayer(doc.layers, layerId, (l) => {
      if (l.type !== "particles") return l;
      const { effects: _old, ...rest } = l;
      void _old;
      return Object.keys(effects).length > 0
        ? { ...rest, particles, effects }
        : { ...rest, particles };
    }),
  });
}
