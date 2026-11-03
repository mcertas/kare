import { projectOnSegment } from "@kare/geometry";
import { updateBone, type Id } from "@kare/core";
import { hitBone, worldBones } from "../bones";
import type { Tool, ToolContext } from "../tool";

interface Drag {
  readonly boneId: Id;
  readonly layerId: Id;
  readonly transaction: string;
  readonly start: number;
  /** Sürükleme başında imlecin kemiğe uzaklığı, dünya biriminde. */
  readonly startDistance: number;
  /** Kemik biriminden dünya birimine ölçek. */
  readonly scale: number;
}

/**
 * Kemiğin etki alanını (esnek bağlamadaki gücünü) ayarlar. Kemiğe tıkla: seç. Sürükle:
 * imleç kemikten uzaklaştıkça alan büyür, yaklaştıkça küçülür. Alan değeri kemiğe aittir,
 * canlandırılmaz; seçili kemik yoksa boşlukta sürüklemek bir şey yapmaz.
 */
export function createBoneStrengthTool(): Tool {
  let drag: Drag | null = null;
  let hover: Id | null = null;

  const distanceTo = (ctx: ToolContext, boneId: Id, p: { x: number; y: number }) => {
    const wb = worldBones(ctx).find((b) => b.bone.id === boneId);
    if (!wb) return null;
    return {
      distance: projectOnSegment(p, wb.origin, wb.tip).distance,
      scale: Math.hypot(wb.matrix[0], wb.matrix[1]),
    };
  };

  const setHover = (ctx: ToolContext, id: Id | null) => {
    if (id === hover) return;
    hover = id;
    ctx.invalidate();
  };

  return {
    id: "bone-strength",
    label: "Bone Strength",
    shortcut: "s",
    cursor: "ew-resize",
    showsPoints: false,
    hint: "Click a bone to select it, then drag away from or toward it to grow or shrink its shaded area of influence. Flexi-bound shapes follow the bones whose areas they are in.",

    pointerDown(e, ctx) {
      const layer = ctx.activeBoneLayer();
      if (!layer) return;
      const hit = hitBone(ctx, e);
      if (hit) ctx.setSelectedBone(hit.boneId);
      const boneId = hit?.boneId ?? ctx.selectedBone();
      const bone = layer.bones.find((b) => b.id === boneId);
      const measured = bone && distanceTo(ctx, bone.id, e.worldPoint);
      if (!bone || !measured || measured.scale <= 0) return;
      drag = {
        boneId: bone.id,
        layerId: layer.id,
        transaction: ctx.beginTransaction(),
        start: bone.strength,
        startDistance: measured.distance,
        scale: measured.scale,
      };
    },

    pointerMove(e, ctx) {
      if (!drag) {
        setHover(ctx, hitBone(ctx, e)?.boneId ?? null);
        return;
      }
      const measured = distanceTo(ctx, drag.boneId, e.worldPoint);
      if (!measured) return;
      const strength = Math.max(
        0,
        drag.start + (measured.distance - drag.startDistance) / drag.scale,
      );
      ctx.execute(
        updateBone(ctx.doc(), drag.layerId, drag.boneId, { strength }, "Bone strength"),
        drag.transaction,
      );
    },

    pointerUp() {
      drag = null;
    },

    pointerLeave(ctx) {
      setHover(ctx, null);
    },

    overlay() {
      return { hoverBoneId: drag ? null : hover, boneRegions: "all" };
    },

    deactivate() {
      drag = null;
      hover = null;
    },
  };
}
