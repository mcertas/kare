import { upsertKey, withChannel } from "../animation";
import { evaluateBoneValues } from "../bones";
import type { Command } from "../command";
import type { Bone, BonePhysics, Channel, KareDocument } from "../document";
import type { Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { bonePhysicsAt } from "../scene";
import { patchDocument } from "./animation";

// Kemik fiziği komutları (v2.13).

/** Kemiğin fiziğini açar, ayarlarını değiştirir ya da (`null`) kapatır. */
export function setBonePhysics(
  doc: KareDocument,
  layerId: Id,
  boneId: Id,
  physics: BonePhysics | null,
): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "bone") throw new Error(`Bone layer not found: ${layerId}`);
  if (!layer.bones.some((b) => b.id === boneId)) throw new Error(`Bone not found: ${boneId}`);
  const bones = layer.bones.map((b): Bone => {
    if (b.id !== boneId) return b;
    if (physics) return { ...b, physics };
    const { physics: _off, ...rest } = b;
    void _off;
    return rest;
  });
  return patchDocument(doc, physics ? "Bone physics" : "Turn off bone physics", {
    layers: mapLayer(doc.layers, layerId, (l) => (l.type === "bone" ? { ...l, bones } : l)),
  });
}

/**
 * Fiziği pişirir: fizikli kemiklerin (ya da yalnızca `boneIds`) açısı her kareye anahtar olarak
 * yazılır (animasyonun kendi açısı + fiziğin farkı) ve fizikleri kapatılır. Sonra anahtarlar
 * elle düzeltilebilir. Kareler kemik katmanının kendi zamanındadır.
 */
export function bakeBonePhysics(doc: KareDocument, layerId: Id, boneIds?: readonly Id[]): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "bone") throw new Error(`Bone layer not found: ${layerId}`);
  const targets = layer.bones.filter(
    (b) => b.physics && (boneIds === undefined || boneIds.includes(b.id)),
  );
  if (targets.length === 0) throw new Error("No bone with physics to bake");
  const frames = Math.max(1, doc.meta.duration);
  const offsets = Array.from({ length: frames }, (_, f) => bonePhysicsAt(layer, doc.animation, f));
  let animation = doc.animation;
  for (const bone of targets) {
    let channel: Channel<number> | undefined;
    for (let f = 0; f < frames; f++) {
      const angle = evaluateBoneValues(doc.animation, bone, f).angle;
      const value = Math.round((angle + (offsets[f]?.get(bone.id) ?? 0)) * 1000) / 1000;
      channel = upsertKey(channel, { frame: f, value, interpolation: "linear" });
    }
    animation = withChannel(
      animation,
      { kind: "bone", boneId: bone.id, property: "angle" },
      channel,
    );
  }
  const baked = new Set(targets.map((b) => b.id));
  const bones = layer.bones.map((b): Bone => {
    if (!baked.has(b.id)) return b;
    const { physics: _baked, ...rest } = b;
    void _baked;
    return rest;
  });
  return patchDocument(doc, "Bake physics", {
    layers: mapLayer(doc.layers, layerId, (l) => (l.type === "bone" ? { ...l, bones } : l)),
    animation,
  });
}
