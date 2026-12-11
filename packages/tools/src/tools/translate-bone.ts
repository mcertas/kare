import { setBoneValues, type BoneValues, type Id } from "@kare/core";
import { IDENTITY, invert, multiply, transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import { hitBone, worldBones } from "../bones";
import type { Tool, ToolContext } from "../tool";

interface Drag {
  readonly boneId: Id;
  readonly layerId: Id;
  readonly transaction: string;
  /** Ebeveynin (kökte katmanın) ters dünya matrisi, sürükleme başında. */
  readonly parentInverse: Mat2D;
  /** Sürükleme başında imlecin ebeveyn koordinatındaki yeri. */
  readonly grab: Vec2;
  /** Kemiğin kendi (kısıtsız) konumu, sürükleme başında. */
  readonly start: Pick<BoneValues, "x" | "y">;
}

/**
 * Translate Bone (Moho'daki gibi, ADR 0081): kemiği gövdesinin ya da başlangıcının herhangi bir
 * yerinden tutup taşır; açısı ve boyu değişmez, çocukları birlikte gider. Tutulan yer imlecin
 * altında kalır (kemik zıplamaz). Shift: yatay ya da dikey. IK hedefi gibi bağımsız kemikleri
 * taşımanın yolu budur. 0'dan sonraki karelerde anahtar yazar, 0. karede kurulum konumunu değiştirir.
 */
export function createTranslateBoneTool(): Tool {
  let drag: Drag | null = null;
  let hover: Id | null = null;

  const setHover = (ctx: ToolContext, id: Id | null) => {
    if (id === hover) return;
    hover = id;
    ctx.invalidate();
  };

  return {
    id: "translate-bone",
    label: "Translate Bone",
    // Bütün harf ve rakamlar dolu; kullanıcı Keyboard Shortcuts'tan atayabilir (Moho'da Z).
    shortcut: "",
    cursor: "move",
    showsPoints: false,
    hint: "Drag a bone to move it; it keeps its angle and length and its child bones go with it (Shift: only across or up and down). Use it to move an IK target bone. On frames after 0 it makes keys; on frame 0 it changes the setup pose.",

    pointerDown(e, ctx) {
      const layer = ctx.resolvedBoneLayer();
      if (!layer) return;
      const hit = hitBone(ctx, e);
      ctx.setSelectedBone(hit?.boneId ?? null);
      if (!hit) return;
      const target = worldBones(ctx).find((wb) => wb.bone.id === hit.boneId);
      if (!target) return;
      const parent = layer.bones.find((b) => b.id === target.bone.parentId);
      const parentInverse = invert(multiply(layer.matrix, parent?.matrix ?? IDENTITY));
      if (!parentInverse) return;
      drag = {
        boneId: hit.boneId,
        layerId: layer.id,
        transaction: ctx.beginTransaction(),
        parentInverse,
        grab: transformPoint(parentInverse, e.worldPoint),
        start: { x: target.bone.ownValues.x, y: target.bone.ownValues.y },
      };
    },

    pointerMove(e, ctx) {
      if (!drag) {
        setHover(ctx, hitBone(ctx, e)?.boneId ?? null);
        return;
      }
      const p = transformPoint(drag.parentInverse, e.worldPoint);
      let dx = p.x - drag.grab.x;
      let dy = p.y - drag.grab.y;
      if (e.shiftKey) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      ctx.execute(
        setBoneValues(
          ctx.doc(),
          drag.layerId,
          drag.boneId,
          { x: drag.start.x + dx, y: drag.start.y + dy },
          ctx.frame(),
          "Move bone",
          ctx.interpolation(),
        ),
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
      return { hoverBoneId: drag ? null : hover };
    },

    deactivate() {
      drag = null;
      hover = null;
    },
  };
}
