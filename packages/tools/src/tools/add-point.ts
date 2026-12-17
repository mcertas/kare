import {
  addShape,
  createId,
  createPoint,
  createShape,
  DEFAULT_STYLE,
  insertPoint,
  setContourClosed,
  setShapeStyle,
  splitSegment,
  updatePoints,
  type Id,
  type PathPoint,
  type PointPatch,
} from "@kare/core";
import { flattenCubic, isZero, length, normalize, scale, sub, type Vec2 } from "@kare/geometry";
import { beginPointDrag, drawingEnd, findPoint, type PointDrag } from "../points";
import { fillLink, strokeLink, type Tool, type ToolContext, type ToolPointerEvent } from "../tool";

/** Bu kadar (ekran pikseli) kayan basış hâlâ tıklamadır: köşe keskin kalır. */
const CLICK_PX = 4;
/** Shift ile kolun oturduğu açı adımı. */
const ANGLE_STEP = Math.PI / 4;

type Side = "handleIn" | "handleOut";

/** Basılı tutup sürükleyerek verilen kıvrım (ADR 0088). */
interface CurveDrag {
  readonly layerId: Id;
  readonly pointId: Id;
  readonly transaction: string;
  /** Basılan yer ve noktanın yeri (ızgarada ikisi ayrı olabilir). */
  readonly start: Vec2;
  readonly at: Vec2;
  /** Çizimin sürdüğü yöndeki kol; başa ekleniyorsa `handleIn`. */
  readonly forward: Side;
  /** Noktanın kıvrım verilmeden önceki hâli; imleç geri gelince ona dönülür. */
  readonly original: Pick<PathPoint, "mode" | "handleIn" | "handleOut">;
  /** Şekli kapatan nokta: çizgi geriden gelir, ileri giden kenarı zaten çizilidir. */
  readonly closing: boolean;
  /** Son uygulanan hâl; `null`: henüz tıklama sayılıyor. */
  shown: Pick<PathPoint, "mode" | "handleIn" | "handleOut"> | null;
}

const ZERO: Vec2 = { x: 0, y: 0 };

const snapAngle = (v: Vec2): Vec2 => {
  const angle = Math.round(Math.atan2(v.y, v.x) / ANGLE_STEP) * ANGLE_STEP;
  const size = length(v);
  return { x: Math.cos(angle) * size, y: Math.sin(angle) * size };
};

/**
 * Tıklanan yere nokta ekler. Seçili nokta açık bir konturun ucundaysa yeni nokta ona bağlanır;
 * böylece art arda tıklayarak çizgi çizilir. Tıklamak keskin köşe yapar; basılı tutup sürüklemek
 * yeni noktanın kollarını çeker (ADR 0088), ekleme ile kıvrım tek undo adımı olur. Var olan
 * noktayı ya da çizginin içine eklenen noktayı sürüklemek onu taşır. Şekil kapanınca geçerli
 * dolgu rengiyle boyanır.
 */
export function createAddPointTool(): Tool {
  let drag: PointDrag | null = null;
  let curve: CurveDrag | null = null;
  let hover: Vec2 | null = null;

  /** İmlece göre kollar: ikisi karşılıklı, Alt ile yalnızca biri. */
  const bend = (c: CurveDrag, e: ToolPointerEvent): NonNullable<CurveDrag["shown"]> => {
    const pull = sub(e.point, c.at);
    const v = e.shiftKey ? snapAngle(pull) : pull;
    const back: Side = c.forward === "handleIn" ? "handleOut" : "handleIn";
    const last = c.shown ?? c.original;
    if (c.closing) {
      // Gelen kol imlecin karşısında; giden kenarın kıvrımı boyunu korur, yönü düzelir.
      const kept = length(c.original[c.forward]) || length(v);
      const ahead = e.altKey ? c.original[c.forward] : scale(normalize(v), kept);
      return {
        mode: e.altKey ? "corner" : "smooth",
        ...({ [c.forward]: ahead, [back]: scale(v, -1) } as Record<Side, Vec2>),
      };
    }
    return {
      mode: e.altKey ? "corner" : "smooth",
      ...({ [c.forward]: v, [back]: e.altKey ? last[back] : scale(v, -1) } as Record<Side, Vec2>),
    };
  };

  const dragCurve = (c: CurveDrag, e: ToolPointerEvent, ctx: ToolContext) => {
    const click = length(sub(e.point, c.start)) <= CLICK_PX * e.pixelSize;
    if (click && !c.shown) return;
    const next = click ? c.original : bend(c, e);
    c.shown = click ? null : next;
    const patch: PointPatch = {
      mode: next.mode,
      handleIn: next.handleIn,
      handleOut: next.handleOut,
    };
    ctx.execute(
      updatePoints(ctx.doc(), c.layerId, new Map([[c.pointId, patch]]), "Curve point"),
      c.transaction,
    );
  };

  return {
    id: "add-point",
    label: "Add Point",
    shortcut: "a",
    cursor: "crosshair",
    hint: "Click: add a sharp corner, connected to the previous point. Click and drag: add a smooth one; the farther you drag, the rounder the curve (Shift: 45° steps, Alt: bend only the next line). Click a line: insert a point. Click the first point: close and fill the shape. Drag a point that is already there: move it. Esc: finish drawing.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      const transaction = ctx.beginTransaction();
      const hit = ctx.hitTest(e);
      const end = drawingEnd(layer, ctx.selection());

      if (hit?.kind === "point") {
        if (end && hit.pointId === end.other.id && end.contour.points.length >= 3) {
          ctx.execute(setContourClosed(ctx.doc(), layer.id, end.contour.id, true), transaction);
          const { other } = end;
          curve = {
            layerId: layer.id,
            pointId: other.id,
            transaction,
            start: e.point,
            at: e.point,
            forward: end.end === "end" ? "handleOut" : "handleIn",
            original:
              other.mode === "auto"
                ? { mode: other.mode, handleIn: ZERO, handleOut: ZERO }
                : { mode: other.mode, handleIn: other.handleIn, handleOut: other.handleOut },
            closing: true,
            shown: null,
          };
          const current = ctx.currentStyle();
          const fill = current.fill;
          if (end.shape.style.fill === null && fill !== null) {
            const ids = new Set([end.shape.id]);
            ctx.execute(
              setShapeStyle(ctx.doc(), layer.id, ids, { fill, ...fillLink(current) }),
              transaction,
            );
          }
          ctx.setSelection([]);
          return;
        }
        // Var olan noktaya tıklamak onu seçer; çizime oradan devam edilebilir.
        ctx.setSelection([hit.pointId]);
        drag = beginPointDrag(ctx, e.point, transaction);
        return;
      }

      const pointId = createId("pt");
      const doc = ctx.doc();
      const at = ctx.snap(e.point, e);
      if (hit?.kind === "segment") {
        ctx.execute(
          splitSegment(doc, layer.id, hit.contourId, hit.index, hit.t, pointId),
          transaction,
        );
        // Kenarın içindeki nokta şekli bozmadan girer; sürüklenirse taşınır.
        ctx.setSelection([pointId]);
        drag = beginPointDrag(ctx, e.point, transaction);
        return;
      }
      if (end) {
        const index = end.end === "end" ? end.contour.points.length : 0;
        const point = createPoint(at.x, at.y, pointId);
        ctx.execute(insertPoint(doc, layer.id, end.contour.id, index, point), transaction);
      } else {
        const current = ctx.currentStyle();
        const { stroke, strokeWidth, brush } = current;
        // Çizgisiz yeni şekil görünmez olurdu; açık şekil için varsayılan çizgiyi kullan.
        const style = {
          stroke: stroke ?? DEFAULT_STYLE.stroke,
          strokeWidth,
          ...(brush ? { brush } : {}),
          ...(stroke ? strokeLink(current) : {}),
        };
        const shape = createShape([createPoint(at.x, at.y, pointId)], style);
        ctx.execute(addShape(doc, layer.id, shape), transaction);
      }

      ctx.setSelection([pointId]);
      curve = {
        layerId: layer.id,
        pointId,
        transaction,
        start: e.point,
        at,
        forward: end?.end === "start" ? "handleIn" : "handleOut",
        original: { mode: "corner", handleIn: ZERO, handleOut: ZERO },
        closing: false,
        shown: null,
      };
    },

    pointerMove(e, ctx) {
      if (curve) {
        dragCurve(curve, e, ctx);
        return;
      }
      if (drag) {
        drag.update(e.point, e);
        return;
      }
      hover = e.point;
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      drag = null;
      curve = null;
      hover = e.point;
      ctx.invalidate();
    },

    pointerLeave(ctx) {
      hover = null;
      ctx.invalidate();
    },

    overlay(ctx) {
      // Önizleme, ucun geçerli karedeki (canlandırılmış) konumundan başlar.
      const layer = ctx.resolvedLayer();
      if (curve?.shown && layer) {
        // Çekilen kollar, noktanın görünen yerinde.
        const { handleIn, handleOut } = curve.shown;
        const at = findPoint(layer, curve.pointId);
        const anchor = at?.contour.points[at.index];
        if (!anchor) return {};
        return {
          handles: [handleIn, handleOut]
            .filter((h) => !isZero(h))
            .map((h) => ({
              anchor,
              tip: { x: anchor.x + h.x, y: anchor.y + h.y },
              hover: false,
            })),
        };
      }
      if (drag || curve || !hover || !layer) return {};
      const end = drawingEnd(layer, ctx.selection());
      if (!end) return {};
      const { from } = end;
      const handle = end.end === "end" ? from.handleOut : from.handleIn;
      if (isZero(handle)) return { previewLine: { a: from, b: hover } };
      // Kollu uçtan sonraki çizgi kıvrık başlar; önizleme de öyle.
      const bent = { x: from.x + handle.x, y: from.y + handle.y };
      return { previewPolyline: flattenCubic([from, bent, hover, hover]) };
    },

    deactivate() {
      drag = null;
      curve = null;
      hover = null;
    },
  };
}
