import { boneEnds, type Id, type ResolvedBone, type ResolvedBoneLayer } from "@kare/core";
import {
  invert,
  multiply,
  projectOnSegment,
  transformPoint,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import type { ToolContext, ToolPointerEvent } from "./tool";

/** Kemik tutamacı toleransı, ekran pikseli. */
const BONE_HIT_PX = 7;

/** Etkin kemik katmanındaki bir kemik, geçerli karede dünya koordinatında. */
export interface WorldBone {
  readonly layerId: Id;
  readonly bone: ResolvedBone;
  /** Kemik koordinatından dünya koordinatına. */
  readonly matrix: Mat2D;
  readonly origin: Vec2;
  readonly tip: Vec2;
}

/** Bir iskeletin kemikleri dünya koordinatında; varsayılan etkin kemik katmanı. */
export function worldBones(
  ctx: ToolContext,
  layer: ResolvedBoneLayer | null = ctx.resolvedBoneLayer(),
): WorldBone[] {
  if (!layer) return [];
  return layer.bones.map((bone) => {
    const matrix = multiply(layer.matrix, bone.matrix);
    return { layerId: layer.id, bone, matrix, ...boneEnds(matrix, bone.values.length) };
  });
}

export interface BoneHit {
  readonly boneId: Id;
  /**
   * Başlangıç noktası (taşıma), gövde (döndürme) ya da (v2.6) seçili kemiğin uç tutamağı (ucu
   * imlece götürür: açı ve boy birlikte).
   */
  readonly part: "origin" | "body" | "tip";
}

/**
 * İmlecin altındaki görünür kemik; birden çoksa en yakını, başlangıç noktası öncelikli.
 * Varsayılan etkin kemik katmanında arar.
 */
export function hitBone(
  ctx: ToolContext,
  e: ToolPointerEvent,
  layer: ResolvedBoneLayer | null = ctx.resolvedBoneLayer(),
  /**
   * Seçili kemiğin uç tutamağı da tutulabilsin (Manipulate Bones). Tutamak yalnızca Squash &
   * stretch açık kemikte vardır (v2.10.1).
   */
  tipHandle = false,
): BoneHit | null {
  const tolerance = BONE_HIT_PX * e.worldPixelSize;
  let best: { hit: BoneHit; distance: number } | null = null;
  // Uç tutamağı önce: çocuk kemiğin başlangıç noktası çoğu zaman tam bu uçtadır.
  if (tipHandle) {
    const selected = worldBones(ctx, layer).find((wb) => wb.bone.id === ctx.selectedBone());
    const squash =
      selected &&
      ctx.activeBoneLayer()?.bones.find((b) => b.id === selected.bone.id)?.squash !== undefined;
    if (selected && squash && selected.bone.values.length > 0) {
      const toTip = Math.hypot(e.worldPoint.x - selected.tip.x, e.worldPoint.y - selected.tip.y);
      if (toTip <= tolerance) return { boneId: selected.bone.id, part: "tip" };
    }
  }
  for (const wb of worldBones(ctx, layer)) {
    if (wb.bone.hidden && wb.bone.id !== ctx.selectedBone()) continue;
    const toOrigin = Math.hypot(e.worldPoint.x - wb.origin.x, e.worldPoint.y - wb.origin.y);
    const candidates: { part: BoneHit["part"]; distance: number }[] = [
      // Başlangıç noktasını tutmayı kolaylaştırmak için biraz avantaj tanınır.
      { part: "origin", distance: toOrigin - tolerance * 0.5 },
      { part: "body", distance: projectOnSegment(e.worldPoint, wb.origin, wb.tip).distance },
    ];
    for (const c of candidates) {
      if (c.distance > tolerance) continue;
      if (!best || c.distance < best.distance) {
        best = { hit: { boneId: wb.bone.id, part: c.part }, distance: c.distance };
      }
    }
  }
  return best?.hit ?? null;
}

/** Dünya noktasını etkin kemik katmanının koordinatına çevirir. */
export function toBoneLayer(ctx: ToolContext, world: Vec2): Vec2 | null {
  const layer = ctx.resolvedBoneLayer();
  const inverse = layer && invert(layer.matrix);
  return inverse ? transformPoint(inverse, world) : null;
}

export function angleOf(from: Vec2, to: Vec2): number {
  return (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
}

/** `angle`'ı `reference`'a en yakın eşdeğerine getirir (359° → -1° sıçraması olmasın). */
export function nearestAngle(angle: number, reference: number): number {
  return angle - 360 * Math.round((angle - reference) / 360);
}
