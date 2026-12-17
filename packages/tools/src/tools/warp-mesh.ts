import { setWarpPointPositions, warpPoints, type Id, type ResolvedWarpLayer } from "@kare/core";
import { invert, transformPoint, type Rect, type Vec2 } from "@kare/geometry";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";

/** Tıklama toleransı, ekran pikseli. */
const HIT_RADIUS_PX = 6;
const NUDGE = 1;
const NUDGE_LARGE = 10;

/** Taşınan nokta: başlangıçtaki görünen konumu ve taşımaya katılma oranı (0–1). */
interface Moved {
  readonly from: Vec2;
  readonly weight: number;
}

interface Drag {
  readonly layerId: Id;
  readonly transaction: string;
  /** Sürükleme başında imleç, warp katmanı koordinatında. */
  readonly start: Vec2;
  /** Tutulan noktanın dünya konumu (yumuşak seçim dairesinin merkezi). */
  readonly anchor: Vec2;
  readonly moved: ReadonlyMap<Id, Moved>;
}

/** Görünen ızgara noktaları, dünya koordinatında. */
function worldPoints(warp: ResolvedWarpLayer): { id: Id; at: Vec2 }[] {
  return warpPoints(warp.mesh).map((p) => ({ id: p.id, at: transformPoint(warp.matrix, p) }));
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
  moved: ReadonlyMap<Id, Moved>,
  delta: Vec2,
  transaction?: string,
) {
  const positions = new Map<Id, Vec2>();
  for (const [id, { from, weight }] of moved) {
    const offset = warp.pointOffsets.get(id) ?? { x: 0, y: 0 };
    positions.set(id, {
      x: from.x + delta.x * weight - offset.x,
      y: from.y + delta.y * weight - offset.y,
    });
  }
  ctx.execute(
    setWarpPointPositions(ctx.doc(), warp.id, positions, ctx.frame(), ctx.interpolation()),
    transaction,
  );
}

/**
 * Taşınacak noktalar: seçililer tam, yumuşak seçim açıksa (`radius` > 0, dünya biriminde)
 * seçili noktalara bu uzaklıktan yakın olanlar uzaklıkla yumuşakça azalan oranda.
 */
function movedPoints(
  warp: ResolvedWarpLayer,
  selection: ReadonlySet<Id>,
  radius = 0,
): Map<Id, Moved> {
  const world = worldPoints(warp);
  const anchors = world.filter((p) => selection.has(p.id)).map((p) => p.at);
  const out = new Map<Id, Moved>();
  warpPoints(warp.mesh).forEach((p, k) => {
    const from = { x: p.x, y: p.y };
    if (selection.has(p.id)) {
      out.set(p.id, { from, weight: 1 });
      return;
    }
    const at = world[k]?.at;
    if (radius <= 0 || !at) return;
    const d = Math.min(...anchors.map((a) => Math.hypot(a.x - at.x, a.y - at.y)));
    if (d >= radius) return;
    const t = 1 - (d / radius) ** 2;
    out.set(p.id, { from, weight: t * t });
  });
  return out;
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
  /** Yumuşak seçim yarıçapı, ekran pikseli; 0 kapalı. */
  const falloff = (ctx: ToolContext) => ctx.toolSize("warp-mesh");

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
    hint: "Select a warp layer, then drag its mesh points to bend everything inside it. Shift+click adds to the selection; drag on empty space to box-select. ] turns on soft selection (nearby points follow less) and grows it, [ shrinks or turns it off. Edit an action to drive the bend with a dial.",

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
      const anchor = worldPoints(warp).find((p) => p.id === hit)?.at ?? e.worldPoint;
      drag = {
        layerId: warp.id,
        transaction: ctx.beginTransaction(),
        start: toLocal(warp, e.worldPoint),
        anchor,
        moved: movedPoints(warp, ctx.selection(), falloff(ctx) * e.worldPixelSize),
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
        drag.moved,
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
      if (ctx.stepToolSize("warp-mesh", e.key)) return true;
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
      // Ok tuşları ekranda kaydırır: kayma katmanın koordinatına çevrilir.
      const inverse = invert(warp.matrix);
      const local = inverse
        ? {
            x: inverse[0] * delta.x + inverse[2] * delta.y,
            y: inverse[1] * delta.x + inverse[3] * delta.y,
          }
        : delta;
      const moved = movedPoints(warp, ctx.selection(), falloff(ctx) * ctx.viewPixelSize());
      if (moved.size > 0) moveBy(ctx, warp, moved, local);
      return true;
    },

    overlay(ctx) {
      const selectionRect = boxRect();
      // Yumuşak seçim açıkken etki alanı tutulan ya da üzerine gelinen noktanın çevresinde.
      const warp = ctx.resolvedWarpLayer();
      const center =
        drag?.anchor ??
        (hover && warp ? worldPoints(warp).find((p) => p.id === hover)?.at : undefined);
      const brush =
        falloff(ctx) > 0 && center
          ? { center, radius: falloff(ctx) * ctx.viewPixelSize() }
          : undefined;
      return {
        hoverMeshPointId: drag ? null : hover,
        ...(selectionRect ? { selectionRect } : {}),
        ...(brush ? { brush } : {}),
      };
    },

    deactivate() {
      drag = null;
      box = null;
      hover = null;
    },
  };
}
