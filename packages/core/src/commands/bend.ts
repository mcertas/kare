import { transformPoint } from "@kare/geometry";
import type { Command } from "../command";
import type { KareDocument } from "../document";
import type { Id } from "../ids";
import { findLayer } from "../layers";
import { restMatrixInRig, rigOf } from "./bones";
import { refineUnderBrush } from "./vector";

/** Kemik boyunun bu katından uzun kenar dirsekte bükülmez. */
const LONG_EDGE = 0.75;

/**
 * Esnek bağlı çizimin kenarları kemiklere göre çok uzunsa (ör. dört noktalı bir kol dirsekten
 * bükülemez) onları kemik boyunun üçte birine bölen komut; görünüş değişmez. Nokta yeterliyse,
 * çizim esnek bağlı değilse ya da tek kemik etkiliyorsa `null` (ADR 0085).
 */
export function refineForBones(doc: KareDocument, layerId: Id): Command | null {
  const layer = findLayer(doc, layerId);
  const rig = rigOf(doc, layerId);
  const bound = rig?.flexiBindings?.[layerId];
  if (layer?.type !== "vector" || !rig || bound === undefined) return null;
  const lengths = rig.bones
    .filter((b) => (bound === null || bound.includes(b.id)) && b.length > 1)
    .map((b) => b.length * Math.abs(b.scale || 1));
  if (lengths.length < 2) return null;
  // Kemik boyu iskeletin, noktalar katmanın koordinatında.
  const toRig = restMatrixInRig(doc, rig.id, layerId);
  const origin = transformPoint(toRig, { x: 0, y: 0 });
  const unit = transformPoint(toRig, { x: 1, y: 0 });
  const scale = Math.hypot(unit.x - origin.x, unit.y - origin.y) || 1;
  const bone = Math.min(...lengths) / scale;
  const everywhere = (spacing: number) =>
    refineUnderBrush(doc, layerId, { x: 0, y: 0 }, Number.MAX_SAFE_INTEGER, spacing, 200);
  if (!everywhere(bone * LONG_EDGE)) return null;
  const command = everywhere(bone / 3);
  return command && { ...command, label: "Add points for bending" };
}
