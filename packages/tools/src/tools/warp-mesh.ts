import { setWarpPointPositions, type Id, type ResolvedWarpLayer } from "@kare/core";
import { invert, transformPoint, type Rect, type Vec2 } from "@kare/geometry";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";

/** Tıklama toleransı, ekran pikseli. */
const HIT_RADIUS_PX = 6;
const NUDGE = 1;
const NUDGE_LARGE = 10;

interface Drag {
  readonly layerId: Id;
  readonly transaction: string;
  /** Sürükleme başında imleç, warp katmanı koordinatında. */
  readonly start: Vec2;
  /** Taşınan noktaların başlangıçtaki görünen konumları. */
  readonly from: ReadonlyMap<Id, Vec2>;
}

/** Görünen ızgara noktaları, dünya koordinatında. */
function worldPoints(warp: ResolvedWarpLayer): { id: Id; at: Vec2 }[] {
  return warp.mesh.points.map((p) => ({ id: p.id, at: transformPoint(warp.matrix, p) }));
}

function hitMeshPoint(warp: ResolvedWarpLayer, e: ToolPointerEvent): Id | null {
  const radius = HIT_RADIUS_PX * e.worldPixelSize;
  let best: { id: Id; distance: number } | null = null;
  for (const { id, at } of worldPoints(warp)) {
    const distance = Math.hypot(at.x - e.worldPoint.x, at.y - e.worldPoint.y);
    if (distance <= radius && (!best || distance < best.distance)) best = { id, distance };
  }
  return best?.id ?? null;
}

function toLocal(warp: ResolvedWarpLayer, p: Vec2): Vec2 {
  const inverse = invert(warp.matrix);
  return inverse ? transformPoint(inverse, p) : p;
}

/**
 * Seçili ızgara noktalarını görünen konumlarından `delta` (warp koordinatında) kadar taşır.
 * Aksiyon farkları düşülerek kayda/kanala yazılır.
 */
function moveBy(
  ctx: ToolContext,
  warp: ResolvedWarpLayer,
  from: ReadonlyMap<Id, Vec2>,
  delta: Vec2,
  transaction?: string,
) {
  const positions = new Map<Id, Vec2>();
  for (const [id, p] of from) {
    const offset = warp.pointOffsets.get(id) ?? { x: 0, y: 0 };
    positions.set(id, { x: p.x + delta.x - offset.x, y: p.y + delta.y - offset.y });
  }
  ctx.execute(
    setWarpPointPositions(ctx.doc(), warp.id, positions, ctx.frame(), ctx.interpolation()),
    transaction,
  );
}

function selectedPositions(warp: ResolvedWarpLayer, selection: ReadonlySet<Id>) {
  return new Map(
    warp.mesh.points.flatMap((p) =>
      selection.has(p.id) ? [[p.id, { x: p.x, y: p.y }] as const] : [],
    ),
  );
}

/**
 * Warp katmanının ızgara noktalarını düzenler. Noktaya tıkla: seç (Shift: seçime ekle/çıkar);
 * sürükle: seçili noktaları taşı. Boşlukta sürükle: kutu ile seç. Ok tuşları seçili noktaları
 * kaydırır. Izgara noktaları şekil noktaları gibi otomatik anahtar alır; aksiyon düzenlerken
 * aksiyona yazılır (kadranla sürülen büküm).
 */
export function createWarpMeshTool(): Tool {
  let drag: Drag | null = null;
  let box: { readonly start: Vec2; readonly end: Vec2; readonly additive: boolean } | null = null;
  let hover: Id | null = null;

  const setHover = (ctx: ToolContext, id: Id | null) => {
    if (id === hover) return;
    hover = id;
    ctx.invalidate();
  };

  const boxRect = (): Rect | null =>
    box && {
      x: Math.min(box.start.x, box.end.x),
      y: Math.min(box.start.y, box.end.y),
      width: Math.abs(box.end.x - box.start.x),
      height: Math.abs(box.end.y - box.start.y),
    };

  return {
    id: "warp-mesh",
    label: "Warp Mesh",
    shortcut: "g",
    cursor: "default",
    hint: "Select a warp layer, then drag its mesh points to bend everything inside it. Shift+click adds to the selection; drag on empty space to box-select. Edit an action to drive the bend with a dial.",

    pointerDown(e, ctx) {
      const warp = ctx.resolvedWarpLayer();
      if (!warp) return;
      const hit = hitMeshPoint(warp, e);
      if (!hit) {
        box = { start: e.worldPoint, end: e.worldPoint, additive: e.shiftKey };
        if (!e.shiftKey) ctx.setSelection([]);
        return;
      }
      const selection = new Set(ctx.selection());
      if (e.shiftKey) {
        if (!selection.delete(hit)) selection.add(hit);
        ctx.setSelection(selection);
        return;
      }
      if (!selection.has(hit)) ctx.setSelection([hit]);
      drag = {
        layerId: warp.id,
        transaction: ctx.beginTransaction(),
        start: toLocal(warp, e.worldPoint),
        from: selectedPositions(warp, ctx.selection()),
      };
    },

    pointerMove(e, ctx) {
      const warp = ctx.resolvedWarpLayer();
      if (!warp) return;
      if (box) {
        box = { ...box, end: e.worldPoint };
        ctx.invalidate();
        return;
      }
      if (!drag) {
        setHover(ctx, hitMeshPoint(warp, e));
        return;
      }
      if (warp.id !== drag.layerId) return;
      const p = toLocal(warp, e.worldPoint);
      moveBy(
        ctx,
        warp,
        drag.from,
        { x: p.x - drag.start.x, y: p.y - drag.start.y },
        drag.transaction,
      );
    },

    pointerUp(_e, ctx) {
      const rect = boxRect();
      const warp = ctx.resolvedWarpLayer();
      if (rect && warp) {
        const inside = worldPoints(warp)
          .filter(
            ({ at }) =>
              at.x >= rect.x &&
              at.x <= rect.x + rect.width &&
              at.y >= rect.y &&
              at.y <= rect.y + rect.height,
          )
          .map((p) => p.id);
        ctx.setSelection(box?.additive ? [...ctx.selection(), ...inside] : inside);
      }
      box = null;
      drag = null;
      ctx.invalidate();
    },

    pointerLeave(ctx) {
      setHover(ctx, null);
    },

    keyDown(e, ctx) {
      const step = e.shiftKey ? NUDGE_LARGE : NUDGE;
      const delta =
        e.key === "ArrowLeft"
          ? { x: -step, y: 0 }
          : e.key === "ArrowRight"
            ? { x: step, y: 0 }
            : e.key === "ArrowUp"
              ? { x: 0, y: -step }
              : e.key === "ArrowDown"
                ? { x: 0, y: step }
                : null;
      const warp = ctx.resolvedWarpLayer();
      if (!delta || !warp) return false;
      const from = selectedPositions(warp, ctx.selection());
      if (from.size > 0) moveBy(ctx, warp, from, delta);
      return true;
    },

    overlay() {
      const selectionRect = boxRect();
      return { hoverMeshPointId: drag ? null : hover, ...(selectionRect ? { selectionRect } : {}) };
    },

    deactivate() {
      drag = null;
      box = null;
      hover = null;
    },
  };
}
