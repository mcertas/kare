import { setLayerValues, type Id, type LayerTransform, type OverlayLayerBox } from "@kare/core";
import { distance, invert, transformPoint, type Mat2D, type Rect, type Vec2 } from "@kare/geometry";
import {
  beginPointTransform,
  hitPointIds,
  scaleAxes,
  selectionBounds,
  type PointTransform,
} from "../points";
import type { Tool, ToolContext, ToolPointerEvent } from "../tool";
import { computeBox, localBox } from "./transform-layer";

// Scale aracı (ADR 0087): seçili noktaları merkezlerinden, seçim yoksa etkin katmanı pivotundan
// büyütür ya da küçültür.

/** Tutamaç yarıçapı, ekran pikseli (Transform Layer ile aynı). */
const HANDLE_PX = 8;
/** Ortaya bu kadar (ekran pikseli) yakın tutulan sürüklemede oran birden fırlamaz. */
const SOFT_START_PX = 40;

/** Kutunun tutulan yeri: -1 sol/üst, 1 sağ/alt, 0 o eksen değişmez. İkisi 0 ise her yer. */
interface Grip {
  readonly x: -1 | 0 | 1;
  readonly y: -1 | 0 | 1;
}

const FREE: Grip = { x: 0, y: 0 };
const CORNERS: readonly Grip[] = [
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
];
const SIDES: readonly Grip[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

const gripPoint = (box: Rect, grip: Grip): Vec2 => ({
  x: box.x + (box.width * (grip.x + 1)) / 2,
  y: box.y + (box.height * (grip.y + 1)) / 2,
});

/** Düz çizgide (eni ya da boyu olmayan kutu) yalnızca işe yarayan kenarlar tutulur. */
const usableSides = (box: Rect) =>
  SIDES.filter((g) => (g.x !== 0 ? box.width > 1e-9 : box.height > 1e-9));

/** Tutulan yerden ve imlecin konumundan ölçek çarpanları. Hepsi kutunun koordinatında. */
export function scaleFactors(
  box: Rect,
  grip: Grip,
  anchor: Vec2,
  start: Vec2,
  now: Vec2,
  softStart: number,
): { x: number; y: number } {
  if (grip.x === 0 && grip.y === 0) {
    const from = distance(anchor, start);
    const k = scaleAxes(1 + (distance(anchor, now) - from) / Math.max(from, softStart));
    return { x: k, y: k };
  }
  const h = gripPoint(box, grip);
  const arm = { x: h.x - anchor.x, y: h.y - anchor.y };
  const to = { x: arm.x + now.x - start.x, y: arm.y + now.y - start.y };
  if (grip.x !== 0 && grip.y !== 0) {
    const size = arm.x * arm.x + arm.y * arm.y;
    const k = size < 1e-9 ? 1 : scaleAxes((to.x * arm.x + to.y * arm.y) / size);
    return { x: k, y: k };
  }
  return {
    x: grip.x !== 0 && Math.abs(arm.x) > 1e-9 ? scaleAxes(to.x / arm.x) : 1,
    y: grip.y !== 0 && Math.abs(arm.y) > 1e-9 ? scaleAxes(to.y / arm.y) : 1,
  };
}

interface Drag {
  readonly box: Rect;
  readonly grip: Grip;
  readonly center: Vec2;
  readonly start: Vec2;
  /** Dünyadan, sürükleme başındaki katman koordinatına. */
  readonly toLocal: Mat2D;
  readonly softStart: number;
  readonly apply: (fx: number, fy: number, anchor: Vec2) => void;
}

export function createScaleTool(): Tool {
  let drag: Drag | null = null;

  /** Ölçeklenecek kutu: seçili noktaların kutusu, yoksa katmanınki; matrisi ve merkeziyle. */
  const target = (ctx: ToolContext) => {
    const layer = ctx.resolvedLayer();
    const bounds = layer && selectionBounds(layer, ctx.selection());
    if (layer && bounds) {
      const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      return { points: true as const, box: bounds, matrix: layer.matrix, center };
    }
    const node = ctx.activeNode();
    if (!node) return null;
    const { pivotX, pivotY } = node.transform;
    return {
      points: false as const,
      node,
      box: localBox(ctx, node),
      matrix: ctx.worldMatrix(node.id),
      center: { x: pivotX, y: pivotY },
    };
  };

  const pick = (box: Rect, matrix: Mat2D, e: ToolPointerEvent): Grip =>
    [...CORNERS, ...usableSides(box)].find(
      (g) =>
        distance(transformPoint(matrix, gripPoint(box, g)), e.worldPoint) <=
        HANDLE_PX * e.worldPixelSize,
    ) ?? FREE;

  const layerApply = (ctx: ToolContext, layerId: Id, t: LayerTransform) => {
    const transaction = ctx.beginTransaction();
    return (fx: number, fy: number, anchor: Vec2) => {
      const scaleX = t.scaleX * fx;
      const scaleY = t.scaleY * fy;
      // Pivot dışındaki bir yer sabit kalacaksa (Alt) konum, kaymayı karşılar.
      const rad = (t.rotation * Math.PI) / 180;
      const dx = (anchor.x - t.pivotX) * (t.scaleX - scaleX);
      const dy = (anchor.y - t.pivotY) * (t.scaleY - scaleY);
      const shift = {
        x: Math.cos(rad) * dx - Math.sin(rad) * dy,
        y: Math.sin(rad) * dx + Math.cos(rad) * dy,
      };
      const moved = anchor.x !== t.pivotX || anchor.y !== t.pivotY;
      ctx.execute(
        setLayerValues(
          ctx.doc(),
          layerId,
          { scaleX, scaleY, ...(moved ? { x: t.x + shift.x, y: t.y + shift.y } : {}) },
          ctx.frame(),
          "Scale layer",
          ctx.interpolation(),
        ),
        transaction,
      );
    };
  };

  return {
    id: "scale",
    label: "Scale",
    shortcut: "",
    cursor: "nwse-resize",
    hint: "Drag to make the selected points bigger or smaller around their center. Corner: keeps the proportions. Side: only the width or height. Hold Alt on a handle to keep the opposite side in place. With nothing selected, click a shape to select it, or drag elsewhere to scale the active layer around its pivot.",

    pointerDown(e, ctx) {
      const before = target(ctx);
      if (!before) return;
      const layer = ctx.activeLayer();
      let grip = pick(before.box, before.matrix, e);
      if (layer && !before.points && grip === FREE) {
        // Tek noktanın boyu olmaz: noktasına ya da kenarına basılan şekil bütün olarak seçilir.
        const hit = ctx.hitTest(e);
        if (hit) ctx.setSelection(hitPointIds(layer, { ...hit, kind: "fill" } as typeof hit));
      }
      const now = target(ctx);
      const toLocal = now && invert(now.matrix);
      if (!now || !toLocal) return;
      if (now.points && now.box.width < 1e-9 && now.box.height < 1e-9) {
        ctx.notify("A single point has no size. Select two or more points, or a whole shape.");
        return;
      }
      if (now !== before) grip = pick(now.box, now.matrix, e);
      let apply: Drag["apply"];
      if (now.points) {
        const transform: PointTransform | null = beginPointTransform(ctx);
        if (!transform) return;
        apply = (fx, fy, anchor) => transform.update([fx, 0, 0, fy], anchor);
      } else {
        const resolved = ctx.resolvedNode(now.node.id);
        if (!resolved) return;
        apply = layerApply(ctx, now.node.id, resolved.transform);
      }
      const start = transformPoint(toLocal, e.worldPoint);
      // Bir ekran pikselinin katmandaki karşılığı.
      const pixel = distance(
        start,
        transformPoint(toLocal, { x: e.worldPoint.x + e.worldPixelSize, y: e.worldPoint.y }),
      );
      const { box, center } = now;
      drag = { box, grip, center, start, toLocal, softStart: SOFT_START_PX * pixel, apply };
    },

    pointerMove(e, ctx) {
      if (!drag) return;
      const { box, grip, center, start, toLocal, softStart } = drag;
      const opposite = e.altKey && (grip.x !== 0 || grip.y !== 0);
      const anchor = opposite ? gripPoint(box, { x: -grip.x, y: -grip.y } as Grip) : center;
      const now = transformPoint(toLocal, e.worldPoint);
      const f = scaleFactors(box, grip, anchor, start, now, softStart);
      drag.apply(f.x, f.y, anchor);
      ctx.invalidate();
    },

    pointerUp() {
      drag = null;
    },

    overlay(ctx) {
      const now = target(ctx);
      if (!now || (now.points && now.box.width < 1e-9 && now.box.height < 1e-9)) return {};
      const at = (p: Vec2) => transformPoint(now.matrix, p);
      const layerBox: OverlayLayerBox = {
        corners: now.points
          ? CORNERS.map((g) => at(gripPoint(now.box, g)))
          : computeBox(ctx, now.node, ctx.viewPixelSize()).corners,
        sides: usableSides(now.box).map((g) => at(gripPoint(now.box, g))),
        pivot: at(now.center),
      };
      return { layerBox };
    },

    deactivate() {
      drag = null;
    },
  };
}
