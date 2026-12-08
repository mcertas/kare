import { setBoneValues, type Id } from "@kare/core";
import type { Vec2 } from "@kare/geometry";
import { hitBone, worldBones } from "../bones";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";

/** Kemiğin boyu en az bu kadar olur (sıfır boy pin kemiktir). */
const MIN_LENGTH = 1;

interface Drag {
  readonly boneId: Id;
  readonly layerId: Id;
  readonly transaction: string;
  /** Kemiğin dünyadaki başlangıcı ve yönü (birim). */
  readonly origin: Vec2;
  readonly direction: Vec2;
  /** Tutulan noktanın kemik boyunca uzaklığı (dünya birimi). */
  readonly grab: number;
  /** Sürükleme başındaki son boy ve kısıtların/aksiyonların katkısı. */
  readonly length: number;
  readonly offset: number;
  /**
   * Doğrudan çocuklar: kemik boyunca konumları (ebeveyn koordinatında x) boyla orantılı kayar,
   * böylece uçtaki çocuk ucu izler (Moho'daki gibi). `offset`: kısıt/aksiyon katkısı.
   */
  readonly children: readonly { readonly id: Id; readonly x: number; readonly offset: number }[];
}

const along = (d: Drag, p: Vec2) =>
  (p.x - d.origin.x) * d.direction.x + (p.y - d.origin.y) * d.direction.y;

/**
 * Kemiğin boyunu değiştirir (v2.26, ADR 0079; Moho'nun Scale Bone aracı gibi): kemiği tutup
 * boyunca sürükle; boy, tutulan noktanın uzaklığıyla orantılı değişir; çocuk kemikler ucu
 * izler. Bağlı çizim yalnızca kemiğin ayarlarında Squash & stretch açıksa uzar ve kısalır
 * (Moho'da "Squash and stretch scaling" kapalıyken çizim uzamaz). Değer geçerli kareye yazılır
 * (otomatik anahtar); 0. karede kurulum boyu değişir.
 */
export function createScaleBoneTool(): Tool {
  let drag: Drag | null = null;
  let hover: Id | null = null;

  const setHover = (ctx: ToolContext, id: Id | null) => {
    if (id === hover) return;
    hover = id;
    ctx.invalidate();
  };

  const lengthFor = (d: Drag, e: ToolPointerEvent) => {
    return Math.max(MIN_LENGTH, d.length * (along(d, e.worldPoint) / d.grab));
  };

  return {
    id: "scale-bone",
    label: "Scale Bone",
    shortcut: "0",
    cursor: "ew-resize",
    showsPoints: false,
    hint: "Drag a bone along its length to make it longer or shorter; child bones follow its tip. The drawing bound to it stretches and squashes only when Squash & stretch is on in the bone's settings. Makes keys on frames after 0; on frame 0 it changes the setup length.",

    pointerDown(e, ctx) {
      const layer = ctx.resolvedBoneLayer();
      if (!layer) return;
      const hit = hitBone(ctx, e);
      ctx.setSelectedBone(hit?.boneId ?? null);
      if (!hit) return;
      const target = worldBones(ctx).find((wb) => wb.bone.id === hit.boneId);
      if (!target) return;
      const bone = layer.bones.find((b) => b.id === hit.boneId);
      const source = ctx.activeBoneLayer()?.bones.find((b) => b.id === hit.boneId);
      if (!bone || source?.pin) {
        if (source?.pin) ctx.notify("A pin bone has no length.");
        return;
      }
      const dx = target.tip.x - target.origin.x;
      const dy = target.tip.y - target.origin.y;
      const worldLength = Math.hypot(dx, dy);
      if (worldLength <= 0) return;
      const direction = { x: dx / worldLength, y: dy / worldLength };
      const d: Drag = {
        boneId: hit.boneId,
        layerId: layer.id,
        transaction: ctx.beginTransaction(),
        origin: target.origin,
        direction,
        grab: 0,
        length: bone.values.length,
        offset: bone.values.length - bone.ownValues.length,
        children: (ctx.activeBoneLayer()?.bones ?? [])
          .filter((b) => b.parentId === hit.boneId)
          .flatMap((b) => {
            const r = layer.bones.find((rb) => rb.id === b.id);
            return r ? [{ id: b.id, x: r.values.x, offset: r.values.x - r.ownValues.x }] : [];
          }),
      };
      // Başlangıca çok yakın tutulduysa oran sıçramasın: uçtan tutulmuş sayılır.
      const grab = along(d, e.worldPoint);
      drag = { ...d, grab: grab > worldLength * 0.15 ? grab : worldLength };
    },

    pointerMove(e, ctx) {
      if (!drag) {
        setHover(ctx, hitBone(ctx, e)?.boneId ?? null);
        return;
      }
      const length = lengthFor(drag, e);
      const ratio = drag.length > 0 ? length / drag.length : 1;
      const write = (id: Id, values: Parameters<typeof setBoneValues>[3]) =>
        ctx.execute(
          setBoneValues(
            ctx.doc(),
            drag?.layerId ?? "",
            id,
            values,
            ctx.frame(),
            "Scale bone",
            ctx.interpolation(),
          ),
          drag?.transaction,
        );
      write(drag.boneId, { length: length - drag.offset });
      for (const child of drag.children) write(child.id, { x: child.x * ratio - child.offset });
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
