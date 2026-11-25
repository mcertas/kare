import {
  imageGridPointId,
  paintWeight,
  setPointWeights,
  type BoneWeights,
  type Id,
  type ResolvedImageLayer,
} from "@kare/core";
import { distance, transformPoint, type Vec2 } from "@kare/geometry";
import { hitBone } from "../bones";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";

/** Fırça yarıçapı, ekran pikseli. */
export const DEFAULT_BRUSH_PX = 40;
const MIN_BRUSH_PX = 5;
const MAX_BRUSH_PX = 300;
/** `[` / `]` ile yarıçap değişim oranı. */
const BRUSH_STEP = 1.25;
/** Fırçanın merkezinde bir darbenin ağırlığa etkisi (0–1). */
const DAB_AMOUNT = 0.2;
/** Fare bu kadar ilerleyince (yarıçapa oranla) yeni darbe; olay sıklığından bağımsız olsun. */
const DAB_SPACING = 0.25;

interface Stroke {
  readonly layerId: Id;
  readonly boneId: Id;
  readonly mode: "add" | "remove";
  readonly transaction: string;
  /** Son darbenin yeri, dünya koordinatında. */
  last: Vec2;
}

/**
 * Etkin katman esnek bağlı bir resim ya da raster katmanıysa (v2.14) onun çözülmüş hâli:
 * ızgara noktaları boyanır.
 */
export function activeBentImage(ctx: ToolContext): ResolvedImageLayer | null {
  const node = ctx.activeNode();
  if (!node || (node.type !== "image" && node.type !== "raster")) return null;
  const resolved = ctx.resolvedNode(node.id);
  return resolved?.kind === "image" && resolved.boneWeights && resolved.mesh ? resolved : null;
}

/**
 * Esnek bağlama ağırlıklarını boyar: seçili kemiğin noktalar üzerindeki etkisini fırçayla
 * artırır (Alt: azaltır). Noktalar seçili kemiğin ağırlığına göre renklenir (mavi: hiç,
 * kırmızı: tam). Kemik seçmek için Ctrl+tıkla ya da paneldeki listeyi kullan; `[` ve `]`
 * fırçayı küçültüp büyütür.
 */
export function createPaintWeightsTool(): Tool {
  let brushPx = DEFAULT_BRUSH_PX;
  let stroke: Stroke | null = null;
  /** İmlecin dünya konumu (fırça dairesi için). */
  let cursor: Vec2 | null = null;

  const dab = (ctx: ToolContext, s: Stroke, e: ToolPointerEvent) => {
    s.last = e.worldPoint;
    const image = activeBentImage(ctx);
    if (image?.mesh && image.boneWeights) {
      // Resmin ızgarası (v2.14): noktalar ekranda görünen (bükülmüş) yerlerinde boyanır.
      const radius = brushPx * e.worldPixelSize;
      const changes = new Map<Id, BoneWeights>();
      image.mesh.points.forEach((p, k) => {
        const d = distance(transformPoint(image.matrix, p), e.worldPoint);
        if (d > radius) return;
        const amount = DAB_AMOUNT * (1 - (d / radius) ** 2);
        const current = image.boneWeights?.[k] ?? {};
        changes.set(imageGridPointId(image.id, k), paintWeight(current, s.boneId, amount, s.mode));
      });
      if (changes.size > 0) {
        ctx.execute(setPointWeights(ctx.doc(), s.layerId, changes), s.transaction);
      }
      return;
    }
    const layer = ctx.resolvedLayer();
    if (!layer) return;
    const radius = brushPx * e.pixelSize;
    const changes = new Map<Id, BoneWeights>();
    for (const shape of layer.shapes) {
      for (const contour of shape.contours) {
        for (const p of contour.points) {
          const d = distance(p, e.point);
          if (d > radius) continue;
          // Kenara doğru yumuşakça azalan etki.
          const amount = DAB_AMOUNT * (1 - (d / radius) ** 2);
          const current = layer.boneWeights.get(p.id) ?? {};
          changes.set(p.id, paintWeight(current, s.boneId, amount, s.mode));
        }
      }
    }
    if (changes.size > 0) {
      ctx.execute(setPointWeights(ctx.doc(), s.layerId, changes), s.transaction);
    }
  };

  return {
    id: "paint-weights",
    label: "Paint Weights",
    shortcut: "w",
    cursor: "crosshair",
    showsPoints: false,
    hint: "On a layer inside a bone layer: paint to make the selected bone move these points more (Alt: less). Red = follows the bone fully, blue = not at all. Ctrl+click a bone to pick it; [ and ] change the brush size.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer() ?? activeBentImage(ctx);
      const rig = ctx.resolvedRig();
      if (!layer || !rig) return;
      if (e.modKey || ctx.selectedBone() === null) {
        const hit = hitBone(ctx, e, rig);
        if (hit) {
          ctx.setSelectedBone(hit.boneId);
          return;
        }
      }
      const boneId = ctx.selectedBone();
      if (boneId === null || !rig.bones.some((b) => b.id === boneId)) return;
      stroke = {
        layerId: layer.id,
        boneId,
        mode: e.altKey ? "remove" : "add",
        transaction: ctx.beginTransaction(),
        last: e.worldPoint,
      };
      dab(ctx, stroke, e);
    },

    pointerMove(e, ctx) {
      cursor = e.worldPoint;
      ctx.invalidate();
      if (!stroke) return;
      if (distance(stroke.last, e.worldPoint) < brushPx * e.worldPixelSize * DAB_SPACING) return;
      dab(ctx, stroke, e);
    },

    pointerUp() {
      stroke = null;
    },

    pointerLeave(ctx) {
      cursor = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      if (e.key !== "[" && e.key !== "]") return false;
      const next = e.key === "]" ? brushPx * BRUSH_STEP : brushPx / BRUSH_STEP;
      brushPx = Math.min(MAX_BRUSH_PX, Math.max(MIN_BRUSH_PX, next));
      ctx.invalidate();
      return true;
    },

    overlay(ctx) {
      const brush =
        cursor && ctx.resolvedRig() && (ctx.activeLayer() ?? activeBentImage(ctx))
          ? { center: cursor, radius: brushPx * ctx.viewPixelSize() }
          : undefined;
      return { showWeights: true, ...(brush ? { brush } : {}) };
    },

    deactivate() {
      stroke = null;
      cursor = null;
    },
  };
}
