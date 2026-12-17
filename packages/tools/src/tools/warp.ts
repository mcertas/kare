import { locateLayer, type KareDocument, type Layer, type WarpLayer } from "@kare/core";
import type { Tool, ToolContext } from "../tool";
import { createMeshDrawing } from "./draw-mesh";
import { createMeshBending } from "./warp-mesh";

/** Aracın bir kipi: kimliği, kısayolu ve ipucu ortak araçtadır. */
export type ToolMode = Omit<Tool, "id" | "label" | "shortcut" | "cursor" | "hint">;

/** Katmanı büken warp: kendisi ya da (içindeki resim etkinse) doğrudan üstü. */
export function warpOf(doc: KareDocument, layer: Layer | null | undefined): WarpLayer | null {
  if (!layer) return null;
  const warp = layer.type === "warp" ? layer : locateLayer(doc.layers, layer.id)?.parent;
  return warp?.type === "warp" ? warp : null;
}

/**
 * Warp (ADR 0091): 0. karede ağı resmin üstüne çizer, 1. kareden sonra aynı noktaları sürükleyince
 * büker. Düzenli ızgarada çizilecek bir şey yoktur; o her karede bükülür.
 */
export function createWarpTool(): Tool {
  const draw = createMeshDrawing();
  const bend = createMeshBending();
  /** Süren sürüklemenin kipi; arada kip değişmez. */
  let held: ToolMode | null = null;

  const mode = (ctx: ToolContext): ToolMode => {
    const warp = warpOf(ctx.doc(), ctx.activeNode());
    return ctx.frame() === 0 && (!warp || warp.mesh.net) ? draw : bend;
  };

  return {
    id: "warp-mesh",
    label: "Warp",
    shortcut: "g",
    cursor: "crosshair",
    hint: "Bend a picture. On frame 0, draw lines over it: click to add connected points along the parts that should move, click a point to connect to it, click a line to add a point on it, drag a point to place it better, Esc starts a new line. On later frames, drag the points to bend the picture. On a warp layer with a grid, drag the grid points on any frame. Shift+click selects more points, drag on empty space to box-select while bending; ] turns on soft selection (nearby points follow less), [ turns it down.",

    pointerDown(e, ctx) {
      const node = ctx.activeNode();
      const warp = warpOf(ctx.doc(), node);
      // İçindeki resim etkinken de üstündeki warp düzenlenir.
      if (warp && node && warp.id !== node.id) ctx.setActiveLayer(warp.id);
      held = mode(ctx);
      held.pointerDown?.(e, ctx);
    },
    pointerMove: (e, ctx) => (held ?? mode(ctx)).pointerMove?.(e, ctx),
    pointerUp(e, ctx) {
      (held ?? mode(ctx)).pointerUp?.(e, ctx);
      held = null;
    },
    pointerLeave(ctx) {
      draw.pointerLeave?.(ctx);
      bend.pointerLeave?.(ctx);
    },
    keyDown: (e, ctx) => mode(ctx).keyDown?.(e, ctx) ?? false,
    overlay: (ctx) => (held ?? mode(ctx)).overlay?.(ctx) ?? {},
    deactivate(ctx) {
      held = null;
      draw.deactivate?.(ctx);
      bend.deactivate?.(ctx);
    },
  };
}
