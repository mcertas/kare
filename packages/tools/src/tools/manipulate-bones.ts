import {
  boneChain,
  matrixAngle,
  reachToward,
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
import { angleOf, hitBone, nearestAngle, toBoneLayer, worldBones, type BoneHit } from "../bones";
import type { Tool, ToolContext } from "../tool";

const ANGLE_SNAP_DEG = 15;
/** Ctrl+sürüklemede dönen kemik sayısı: kemik ve ebeveyni (kol, bacak). */
export const IK_DRAG_CHAIN = 2;

interface Drag {
  readonly boneId: Id;
  readonly layerId: Id;
  readonly part: BoneHit["part"];
  /** Alt: döndürmek yerine boyunu değiştir. */
  readonly stretch: boolean;
  /** Ctrl: ucu sürükle, ebeveyn de dönsün (ters kinematik). */
  readonly ik: boolean;
  readonly transaction: string;
  /** Sürükleme başında kısıtlar uygulanmış değerler. */
  readonly start: BoneValues;
  /**
   * Kısıtların ve aksiyonların katkısı (son değer − kemiğin kendi değeri); yazarken düşülür.
   */
  readonly offset: BoneValues;
  /** Ebeveyn kemiğin (kökte katmanın) dünya matrisi, sürükleme başında. */
  readonly parentWorld: Mat2D;
  readonly parentInverse: Mat2D;
  /** Kemiğin dünyadaki başlangıç noktası. */
  readonly origin: Vec2;
}

/**
 * Kemikleri seçer ve hareket ettirir (ileri kinematik: çocuklar birlikte döner). Kemiğe
 * tıkla: seç. Gövdesinden sürükle: başlangıç noktası etrafında döndür (Shift: 15°).
 * Alt+sürükle: boyunu değiştir. Ctrl+sürükle: ucu imlece uzanır, ebeveyni de döner (IK).
 * Başlangıç noktasından sürükle: kemiği taşı. Değerler geçerli kareye yazılır (otomatik
 * anahtar); kısıtların (takip, sınır) katkısı yazılan değere eklenmez.
 */
export function createManipulateBonesTool(): Tool {
  let drag: Drag | null = null;
  let hover: Id | null = null;

  const write = (ctx: ToolContext, d: Drag, boneId: Id, values: BoneValuePatch) => {
    ctx.execute(
      setBoneValues(
        ctx.doc(),
        d.layerId,
        boneId,
        values,
        ctx.frame(),
        "Move bone",
        ctx.interpolation(),
      ),
      d.transaction,
    );
  };
  const apply = (ctx: ToolContext, d: Drag, values: BoneValuePatch) =>
    write(ctx, d, d.boneId, values);

  /** Ctrl+sürükleme: kemiğin ucu imlece uzanacak şekilde zinciri döndürür. */
  const reach = (ctx: ToolContext, d: Drag, world: Vec2) => {
    const layer = ctx.activeBoneLayer();
    const resolved = ctx.resolvedBoneLayer();
    const goal = toBoneLayer(ctx, world);
    if (!layer || !resolved || !goal) return;
    const current = new Map(resolved.bones.map((b) => [b.id, b.values]));
    const chain = boneChain(layer.bones, d.boneId, IK_DRAG_CHAIN);
    const solved = reachToward(layer.bones, current, chain, goal);
    for (const id of chain) {
      const bone = resolved.bones.find((b) => b.id === id);
      const angle = solved.get(id)?.angle;
      if (!bone || angle === undefined) continue;
      // Kısıtın katkısı düşülür; açı bir öncekine en yakın eşdeğerine getirilir.
      const own = nearestAngle(
        angle - (bone.values.angle - bone.ownValues.angle),
        bone.ownValues.angle,
      );
      write(ctx, d, id, { angle: own });
    }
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
    hint: "Click a bone to select it. Drag it to rotate (Shift: 15° steps), with Squash & stretch on, drag the handle at its tip to turn and stretch it together with the drawing, Ctrl+drag to pull its tip with the parent bone following (IK), Alt+drag to change only its length, drag its round end to move it. Child bones follow.",

    pointerDown(e, ctx) {
      const layer = ctx.resolvedBoneLayer();
      if (!layer) return;
      const hit = hitBone(ctx, e, undefined, true);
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
        ik: e.modKey && hit.part === "body",
        transaction: ctx.beginTransaction(),
        start: target.bone.values,
        offset: {
          x: target.bone.values.x - target.bone.ownValues.x,
          y: target.bone.values.y - target.bone.ownValues.y,
          angle: target.bone.values.angle - target.bone.ownValues.angle,
          length: target.bone.values.length - target.bone.ownValues.length,
          scale: target.bone.values.scale - target.bone.ownValues.scale,
        },
        parentWorld,
        parentInverse,
        origin: target.origin,
      };
    },

    pointerMove(e, ctx) {
      if (!drag) {
        setHover(ctx, hitBone(ctx, e, undefined, true)?.boneId ?? null);
        return;
      }
      const p = e.worldPoint;
      if (drag.ik) {
        reach(ctx, drag, p);
        return;
      }
      // Uç tutamağı (v2.6): uç imleci izler; açı ve boy birlikte (Shift: açı 15°'lik adımlar).
      // Yalnızca Squash & stretch açık kemikte (v2.10.1): bağlı çizim de uzar ya da kısalır.
      if (drag.part === "tip") {
        let angle = nearestAngle(
          angleOf(drag.origin, p) - matrixAngle(drag.parentWorld),
          drag.start.angle,
        );
        if (e.shiftKey) angle = Math.round(angle / ANGLE_SNAP_DEG) * ANGLE_SNAP_DEG;
        const scale = Math.hypot(drag.parentWorld[0], drag.parentWorld[1]) * drag.start.scale;
        const length = scale > 0 ? distance(drag.origin, p) / scale : drag.start.length;
        apply(ctx, drag, {
          angle: angle - drag.offset.angle,
          length: Math.max(1, length) - drag.offset.length,
        });
        return;
      }
      if (drag.part === "origin") {
        const local = transformPoint(drag.parentInverse, p);
        apply(ctx, drag, { x: local.x - drag.offset.x, y: local.y - drag.offset.y });
        return;
      }
      if (drag.stretch) {
        // Kemik matrisi ebeveynin ve kendi ölçeğini içerir; boy ölçeksiz birimde.
        const scale = Math.hypot(drag.parentWorld[0], drag.parentWorld[1]) * drag.start.scale;
        if (scale > 0) {
          apply(ctx, drag, { length: distance(drag.origin, p) / scale - drag.offset.length });
        }
        return;
      }
      let angle = nearestAngle(
        angleOf(drag.origin, p) - matrixAngle(drag.parentWorld),
        drag.start.angle,
      );
      if (e.shiftKey) angle = Math.round(angle / ANGLE_SNAP_DEG) * ANGLE_SNAP_DEG;
      apply(ctx, drag, { angle: angle - drag.offset.angle });
    },

    pointerUp() {
      drag = null;
    },

    pointerLeave(ctx) {
      setHover(ctx, null);
    },

    overlay() {
      return { hoverBoneId: drag ? null : hover, boneTipHandle: true };
    },

    deactivate() {
      drag = null;
      hover = null;
    },
  };
}
