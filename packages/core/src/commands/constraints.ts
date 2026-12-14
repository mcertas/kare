import { upsertKey, withChannel } from "../animation";
import { evaluateBoneValues, type BoneValues } from "../bones";
import type { Command } from "../command";
import { poseBones } from "../constraints";
import type { AnimatableBoneProperty, Bone, Channel, KareDocument } from "../document";
import type { Id } from "../ids";
import { findLayer, mapLayer } from "../layers";
import { bonePathContextAt, bonesAtFrame } from "../scene";
import { patchDocument } from "./animation";
import { lastFrame } from "../frames";

// Kısıtları pişirme (v2.15): oyun çıktısı ve kısıt tanımayan programlar için.

const PROPERTIES: readonly AnimatableBoneProperty[] = ["x", "y", "angle", "length", "scale"];

/**
 * Kemik katmanının kısıtlarını (açı sınırı, takip, IK, yol, dönüşüm) anahtarlara pişirir:
 * kısıtların değiştirdiği her kemik özelliğine her karede, kısıtlı değeriyle doğrusal anahtar yazılır ve
 * katmanın bütün kısıtları kaldırılır. Aksiyonlar, gecikme ve fizik pişirilmez; onlar yeni
 * anahtarların üstüne eskisi gibi uygulanır. Kareler kemik katmanının kendi zamanındadır.
 */
export function bakeBoneConstraints(doc: KareDocument, layerId: Id): Command {
  const layer = findLayer(doc, layerId);
  if (layer?.type !== "bone") throw new Error(`Bone layer not found: ${layerId}`);
  if (!layer.bones.some((b) => b.constraints)) throw new Error("No bone constraints to bake");
  const frames = lastFrame(doc.meta) + 1;
  const poses: { own: Map<Id, BoneValues>; posed: ReadonlyMap<Id, BoneValues> }[] = [];
  for (let f = 0; f < frames; f++) {
    const bones = bonesAtFrame(layer.bones, doc.animation, f);
    const own = new Map(bones.map((b) => [b.id, evaluateBoneValues(doc.animation, b, f)]));
    poses.push({ own, posed: poseBones(bones, own, bonePathContextAt(doc, layerId, f)).values });
  }
  let animation = doc.animation;
  for (const bone of layer.bones) {
    for (const property of PROPERTIES) {
      const changed = poses.some(
        ({ own, posed }) =>
          Math.abs((posed.get(bone.id)?.[property] ?? 0) - (own.get(bone.id)?.[property] ?? 0)) >
          1e-6,
      );
      if (!changed) continue;
      let channel: Channel<number> | undefined;
      for (let f = 0; f < frames; f++) {
        const value = poses[f]?.posed.get(bone.id)?.[property] ?? bone[property];
        channel = upsertKey(channel, {
          frame: f,
          value: Math.round(value * 1000) / 1000,
          interpolation: "linear",
        });
      }
      animation = withChannel(animation, { kind: "bone", boneId: bone.id, property }, channel);
    }
  }
  // Yol konumu kanalları da kalkar (kısıtla birlikte anlamsız).
  for (const bone of layer.bones) {
    if (animation.bones[bone.id]?.path) {
      animation = withChannel(
        animation,
        { kind: "bone", boneId: bone.id, property: "path" },
        undefined,
      );
    }
  }
  const bones = layer.bones.map((b): Bone => {
    const { constraints: _baked, ...rest } = b;
    void _baked;
    return rest;
  });
  return patchDocument(doc, "Bake constraints", {
    layers: mapLayer(doc.layers, layerId, (l) => (l.type === "bone" ? { ...l, bones } : l)),
    animation,
  });
}
