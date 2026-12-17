import {
  addNetPoint,
  createId,
  findLayer,
  linkNetPoints,
  MAX_NET_POINTS,
  moveNetRest,
  nextLayerName,
  startWarpNet,
  warpField,
  warpPoint,
  warpPoints,
  wrapInWarpLayer,
  type Id,
  type WarpLayer,
} from "@kare/core";
import { invert, transformPoint, type Vec2 } from "@kare/geometry";
import type { ToolContext, ToolPointerEvent } from "../tool";
import { warpOf, type ToolMode } from "./warp";

// Warp aracının 0. karedeki kipi (ADR 0089, 0091): resmin üstüne nokta ve çizgi çizerek ağı kurar.
// Ağı resme oturtur, resmi bükmez.

/** Nokta ve çizgi yakalama, ekran pikseli. */
const HIT_PX = 8;
/** Bu kadar kayan basış hâlâ tıklamadır. */
const CLICK_PX = 3;
/** Shift ile ok tuşunun adımı. */
const NUDGE_LARGE = 10;

/** Bükülmüş `at` noktasının dinlenme yeri: bükümün tersi, yaklaştırarak. */
function unwarp(layer: WarpLayer, at: Vec2): Vec2 {
  const field = warpField(layer.mesh, warpPoints(layer.mesh));
  if (!field) return at;
  let rest = at;
  for (let i = 0; i < 30; i++) {
    const p = warpPoint(field, rest);
    rest = { x: rest.x + at.x - p.x, y: rest.y + at.y - p.y };
  }
  return rest;
}

export function createMeshDrawing(): ToolMode {
  let drag: {
    readonly layerId: Id;
    readonly ids: ReadonlySet<Id>;
    readonly transaction: string;
    readonly start: Vec2;
    readonly startWorld: Vec2;
    done: Vec2;
  } | null = null;
  let hover: Vec2 | null = null;

  /** Etkin katmanın çizilen ağı. */
  const netLayer = (ctx: ToolContext): WarpLayer | null => {
    const warp = warpOf(ctx.doc(), ctx.activeNode());
    return warp?.mesh.net ? warp : null;
  };

  const local = (ctx: ToolContext, layerId: Id, p: Vec2): Vec2 => {
    const inverse = invert(ctx.worldMatrix(layerId));
    return inverse ? transformPoint(inverse, p) : p;
  };

  const hitPoint = (ctx: ToolContext, layer: WarpLayer, e: ToolPointerEvent): Id | null => {
    const m = ctx.worldMatrix(layer.id);
    let best: { id: Id; d: number } | null = null;
    for (const p of warpPoints(layer.mesh)) {
      const at = transformPoint(m, p);
      const d = Math.hypot(at.x - e.worldPoint.x, at.y - e.worldPoint.y);
      if (d <= HIT_PX * e.worldPixelSize && (!best || d < best.d)) best = { id: p.id, d };
    }
    return best?.id ?? null;
  };

  const hitEdge = (ctx: ToolContext, layer: WarpLayer, e: ToolPointerEvent) => {
    const { net } = layer.mesh;
    if (!net) return null;
    const m = ctx.worldMatrix(layer.id);
    const world = new Map(net.points.map((p) => [p.id, transformPoint(m, p)]));
    let best: { index: number; t: number; d: number } | null = null;
    net.edges.forEach(([from, to], index) => {
      const a = world.get(from);
      const b = world.get(to);
      if (!a || !b) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = dx * dx + dy * dy;
      if (l === 0) return;
      const raw = ((e.worldPoint.x - a.x) * dx + (e.worldPoint.y - a.y) * dy) / l;
      const t = Math.min(1, Math.max(0, raw));
      const d = Math.hypot(a.x + t * dx - e.worldPoint.x, a.y + t * dy - e.worldPoint.y);
      if (d <= HIT_PX * e.worldPixelSize && (!best || d < best.d)) best = { index, t, d };
    });
    return best as { index: number; t: number } | null;
  };

  /** Çizginin süreceği nokta: tek seçili ağ noktası. */
  const chainEnd = (ctx: ToolContext, layer: WarpLayer | null): Id | undefined => {
    const [id, ...more] = ctx.selection();
    return id !== undefined && more.length === 0 && layer?.mesh.net?.points.some((p) => p.id === id)
      ? id
      : undefined;
  };

  return {
    pointerDown(e, ctx) {
      const node = ctx.activeNode();
      if (!node) return;
      const transaction = ctx.beginTransaction();
      let layer = netLayer(ctx);
      if (!layer) {
        const { command, layerId } = wrapInWarpLayer(
          ctx.doc(),
          node.id,
          nextLayerName(ctx.doc().layers, "Warp"),
        );
        ctx.execute(command, transaction);
        ctx.execute(startWarpNet(ctx.doc(), layerId), transaction);
        ctx.setActiveLayer(layerId);
        const wrapped = findLayer(ctx.doc(), layerId);
        if (wrapped?.type !== "warp") return;
        layer = wrapped;
      }
      const from = chainEnd(ctx, layer);
      const start = local(ctx, layer.id, e.worldPoint);
      const hit = hitPoint(ctx, layer, e);
      let id = hit;
      const selection = new Set(ctx.selection());
      if (hit && e.shiftKey) {
        if (!selection.delete(hit)) selection.add(hit);
        ctx.setSelection(selection);
        return;
      }
      // Birkaç nokta seçiliyken birini tutmak hepsini taşır.
      const group = hit !== null && selection.size > 1 && selection.has(hit);
      if (hit) {
        if (from !== undefined && from !== hit) {
          ctx.execute(linkNetPoints(ctx.doc(), layer.id, from, hit), transaction);
        }
      } else {
        if ((layer.mesh.net?.points.length ?? 0) >= MAX_NET_POINTS) {
          ctx.notify("This mesh has the most points it can hold.");
          return;
        }
        id = createId("pt");
        const edge = hitEdge(ctx, layer, e) ?? undefined;
        ctx.execute(
          addNetPoint(
            ctx.doc(),
            layer.id,
            { id, rest: unwarp(layer, start), at: start },
            { from, edge },
          ),
          transaction,
        );
      }
      if (id === null) return;
      if (!group) ctx.setSelection([id]);
      drag = {
        layerId: layer.id,
        ids: group ? selection : new Set([id]),
        transaction,
        start,
        startWorld: e.worldPoint,
        done: { x: 0, y: 0 },
      };
    },

    pointerMove(e, ctx) {
      hover = e.worldPoint;
      if (!drag) {
        ctx.invalidate();
        return;
      }
      const moved = Math.hypot(
        e.worldPoint.x - drag.startWorld.x,
        e.worldPoint.y - drag.startWorld.y,
      );
      const still = drag.done.x === 0 && drag.done.y === 0;
      if (still && moved <= CLICK_PX * e.worldPixelSize) return;
      const p = local(ctx, drag.layerId, e.worldPoint);
      const total = { x: p.x - drag.start.x, y: p.y - drag.start.y };
      const delta = { x: total.x - drag.done.x, y: total.y - drag.done.y };
      drag.done = total;
      ctx.execute(moveNetRest(ctx.doc(), drag.layerId, drag.ids, delta), drag.transaction);
    },

    pointerUp() {
      drag = null;
    },

    pointerLeave(ctx) {
      hover = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      const layer = netLayer(ctx);
      const selection = ctx.selection();
      if (!layer || selection.size === 0) return false;
      const step = e.shiftKey ? NUDGE_LARGE : 1;
      const by: Record<string, Vec2> = {
        ArrowLeft: { x: -step, y: 0 },
        ArrowRight: { x: step, y: 0 },
        ArrowUp: { x: 0, y: -step },
        ArrowDown: { x: 0, y: step },
      };
      const delta = by[e.key];
      if (!delta) return false;
      const origin = local(ctx, layer.id, { x: 0, y: 0 });
      const p = local(ctx, layer.id, delta);
      ctx.execute(
        moveNetRest(ctx.doc(), layer.id, selection, { x: p.x - origin.x, y: p.y - origin.y }),
      );
      return true;
    },

    overlay(ctx) {
      const layer = netLayer(ctx);
      const from = chainEnd(ctx, layer);
      const p = warpPoints(layer?.mesh).find((q) => q.id === from);
      if (drag || !layer || !p || !hover) return {};
      return { meshPreview: { a: transformPoint(ctx.worldMatrix(layer.id), p), b: hover } };
    },

    deactivate() {
      drag = null;
      hover = null;
    },
  };
}
