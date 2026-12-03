import type { Command } from "../command";
import type { KareDocument, ParticleSettings } from "../document";
import type { Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { patchDocument } from "./animation";

// Parçacık katmanı komutları (v2.24).

/** Parçacık ayarlarını değiştirir (verilen alanlar; yayıcı alanı bütün olarak). */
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
      l.type === "particles" ? { ...l, particles: { ...l.particles, ...patch } } : l,
    ),
  });
}
