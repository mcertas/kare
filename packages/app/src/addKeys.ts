import {
  findLayer,
  keyLayer,
  layerKeyFrame,
  type BoneValues,
  type Command,
  type DocumentStore,
} from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import type { Editor } from "@kare/tools";

/**
 * Etkin katmanın bu karedeki değerlerini anahtar yapan komut: seçili noktalar (yoksa hepsi),
 * kemik katmanında seçili kemik (yoksa hepsi), switch katmanında görünen çizim. Zaman
 * çizelgesindeki "Add key" ve sağ tık menüleri kullanır.
 */
export function addKeysCommand(store: DocumentStore, editor: Editor): Command | null {
  const doc = store.getState().doc;
  const { activeLayerId, selection, selectedBoneId, frame, actionId, interpolation } =
    editor.getState();
  const layer = activeLayerId === null ? undefined : findLayer(doc, activeLayerId);
  const resolved = layer && editor.getScene().layers.find((l) => l.id === layer.id);
  if (!layer || !resolved) return null;
  const { x, y, rotation, scaleX, scaleY } = resolved.transform;
  const points = new Map<string, Vec2>();
  if (resolved.kind === "vector") {
    for (const p of resolved.shapes.flatMap((s) => s.contours.flatMap((c) => c.points))) {
      if (selection.size === 0 || selection.has(p.id)) points.set(p.id, p);
    }
  }
  const bones = new Map<string, BoneValues>();
  if (resolved.kind === "bone") {
    for (const bone of resolved.bones) {
      if (selectedBoneId === null || selectedBoneId === bone.id) bones.set(bone.id, bone.ownValues);
    }
  }
  return keyLayer(
    doc,
    layer.id,
    actionId === null ? layerKeyFrame(doc, layer.id, frame) : frame,
    {
      layer: { x, y, rotation, scaleX, scaleY, opacity: resolved.ownOpacity },
      points,
      bones,
      ...(resolved.kind === "switch" && resolved.activeChildId
        ? { switchChild: resolved.activeChildId }
        : {}),
    },
    interpolation,
  );
}
