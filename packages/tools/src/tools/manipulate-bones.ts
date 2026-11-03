import {
  matrixAngle,
  setBoneValues,
  type BoneValuePatch,
  type BoneValues,
  type Id,
} from "@kare/core";
import {
  IDENTITY,
  distance,
  invert,
  multiply,
  transformPoint,
  type Mat2D,
  type Vec2,
} from "@kare/geometry";
import { angleOf, hitBone, nearestAngle, worldBones, type BoneHit } from "../bones";
import type { Tool, ToolContext } from "../tool";

const ANGLE_SNAP_DEG = 15;

interface Drag {
  readonly boneId: Id;
  readonly layerId: Id;
  readonly part: BoneHit["part"];
  /** Alt: döndürmek yerine boyunu değiştir. */
  readonly stretch: boolean;
  readonly transaction: string;
  readonly start: BoneValues;
  /** Ebeveyn kemiğin (kökte katmanın) dünya matrisi, sürükleme başında. */
  readonly parentWorld: Mat2D;
  readonly parentInverse: Mat2D;
  /** Kemiğin dünyadaki başlangıç noktası. */
  readonly origin: Vec2;
}

/**
 * Kemikleri seçer ve hareket ettirir (ileri kinematik: çocuklar birlikte döner). Kemiğe
 * tıkla: seç. Gövdesinden sürükle: başlangıç noktası etrafında döndür (Shift: 15°).
 * Alt+sürükle: boyunu değiştir. Başlangıç noktasından sürükle: kemiği taşı. Değerler geçerli
 * kareye yazılır (otomatik anahtar).
 */
export function createManipulateBonesTool(): Tool {
  let drag: Drag | null = null;
  let hover: Id | null = null;

  const apply = (ctx: ToolContext, d: Drag, values: BoneValuePatch) => {
    ctx.execute(
      setBoneValues(
        ctx.doc(),
        d.layerId,
        d.boneId,
        values,
        ctx.frame(),
        "Move bone",
        ctx.interpolation(),
      ),
      d.transaction,
    );
  };

  const setHover = (ctx: ToolContext, id: Id | null) => {
    if (id === hover) return;
    hover = id;
    ctx.invalidate();
  };

  return {
    id: "manipulate-bones",
    label: "Manipulate Bones",
    shortcut: "m",
    cursor: "default",
    showsPoints: false,
    hint: "Click a bone to select it. Drag it to rotate (Shift: 15° steps), Alt+drag to change its length, drag its round end to move it. Child bones follow.",

    pointerDown(e, ctx) {
      const layer = ctx.resolvedBoneLayer();
      if (!layer) return;
      const hit = hitBone(ctx, e);
      ctx.setSelectedBone(hit?.boneId ?? null);
      if (!hit) return;
      const target = worldBones(ctx).find((wb) => wb.bone.id === hit.boneId);
      if (!target) return;
      const parent = layer.bones.find((b) => b.id === target.bone.parentId);
      const parentWorld = multiply(layer.matrix, parent?.matrix ?? IDENTITY);
      const parentInverse = invert(parentWorld);
      if (!parentInverse) return;
      drag = {
        boneId: hit.boneId,
        layerId: layer.id,
        part: hit.part,
        stretch: e.altKey,
        transaction: ctx.beginTransaction(),
        start: target.bone.values,
        parentWorld,
        parentInverse,
        origin: target.origin,
      };
    },

    pointerMove(e, ctx) {
      if (!drag) {
        setHover(ctx, hitBone(ctx, e)?.boneId ?? null);
        return;
      }
      const p = e.worldPoint;
      if (drag.part === "origin") {
        const local = transformPoint(drag.parentInverse, p);
        apply(ctx, drag, { x: local.x, y: local.y });
        return;
      }
      if (drag.stretch) {
        // Kemik matrisi ebeveynin ve kendi ölçeğini içerir; boy ölçeksiz birimde.
        const scale = Math.hypot(drag.parentWorld[0], drag.parentWorld[1]) * drag.start.scale;
        if (scale > 0) apply(ctx, drag, { length: distance(drag.origin, p) / scale });
        return;
      }
      let angle = nearestAngle(
        angleOf(drag.origin, p) - matrixAngle(drag.parentWorld),
        drag.start.angle,
      );
      if (e.shiftKey) angle = Math.round(angle / ANGLE_SNAP_DEG) * ANGLE_SNAP_DEG;
      apply(ctx, drag, { angle });
    },

    pointerUp() {
      drag = null;
    },

    pointerLeave(ctx) {
      setHover(ctx, null);
    },

    overlay() {
      return { hoverBoneId: drag ? null : hover };
    },

    deactivate() {
      drag = null;
      hover = null;
    },
  };
}
