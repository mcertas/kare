import type { Id } from "@kare/core";
import { distance, pointInPolygons, type Vec2 } from "@kare/geometry";
import { hitBone } from "../bones";
import type { LassoShape, Tool, ToolContext, ToolPointerEvent } from "../tool";

// Lasso (v2.2): noktaları bir alanla seçer (Moho'daki gibi). Shift seçime ekler, Alt seçimden
// çıkarır. Kemik katmanının içindeki çizimde Ctrl+tıklama kemiği seçer; seçenek çubuğundaki
// Bind düğmesi seçili noktaları o kemiğe bağlar.
//
// Seçim biçimleri (v2.5, seçenek çubuğunda): serbest el (sürükle), dikdörtgen ve elips (köşeden
// köşeye sürükle) ve çokgen (köşelere tıkla; ilk noktaya tıklamak ya da Enter
// kapatır, Backspace son köşeyi siler, Esc vazgeçer).

/** Serbest çizgide örnekler arası en az uzaklık, ekran pikseli. */
const SAMPLE_SPACING_PX = 2;
/** Çokgeni kapatmak için ilk noktaya bu kadar yakın tıklanmalı, ekran pikseli. */
const CLOSE_DISTANCE_PX = 8;
/** Elipsin kenarındaki örnek sayısı. */
const ELLIPSE_SAMPLES = 48;

type Mode = "replace" | "add" | "subtract";

interface Selecting {
  readonly shape: LassoShape;
  /** Serbest el ve çokgende köşeler; dikdörtgen ve elipste başlangıç köşesi. */
  readonly path: Vec2[];
  readonly base: ReadonlySet<Id>;
  readonly mode: Mode;
  readonly pixelSize: number;
  /** İmlecin son yeri (dikdörtgen, elips ve çokgenin önizlemesi). */
  cursor: Vec2;
}

/** Dikdörtgenin köşeleri. */
function rectangle(a: Vec2, b: Vec2): Vec2[] {
  return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
}

/** Kutuya çizilen elipsin kenar noktaları. */
function ellipse(a: Vec2, b: Vec2): Vec2[] {
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const rx = Math.abs(b.x - a.x) / 2;
  const ry = Math.abs(b.y - a.y) / 2;
  return Array.from({ length: ELLIPSE_SAMPLES }, (_, i) => {
    const t = (i / ELLIPSE_SAMPLES) * Math.PI * 2;
    return { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) };
  });
}

/** Seçimin şu anki alanı (kapalı çokgen). */
function area(s: Selecting): Vec2[] {
  const start = s.path[0] as Vec2;
  switch (s.shape) {
    case "rectangle":
      return rectangle(start, s.cursor);
    case "ellipse":
      return ellipse(start, s.cursor);
    case "polygon":
      return [...s.path, s.cursor];
    case "freehand":
      return s.path;
  }
}

export function createLassoTool(): Tool {
  let selecting: Selecting | null = null;

  /** Alanın içindeki noktaları seçer (geçerli karedeki görünen konumlarına göre). */
  const finish = (ctx: ToolContext, polygon: readonly Vec2[]) => {
    const ended = selecting;
    selecting = null;
    ctx.invalidate();
    const layer = ctx.resolvedLayer();
    if (!ended || !layer || polygon.length < 3) return;
    const inside = new Set<Id>();
    for (const shape of layer.shapes) {
      for (const contour of shape.contours) {
        for (const p of contour.points) {
          if (pointInPolygons([polygon], p, "nonzero")) inside.add(p.id);
        }
      }
    }
    const next = new Set(ended.base);
    for (const id of inside) {
      if (ended.mode === "subtract") next.delete(id);
      else next.add(id);
    }
    ctx.setSelection(next);
  };

  const start = (e: ToolPointerEvent, ctx: ToolContext) => {
    const mode: Mode = e.altKey ? "subtract" : e.shiftKey ? "add" : "replace";
    selecting = {
      shape: ctx.lassoShape(),
      path: [e.point],
      base: mode === "replace" ? new Set() : new Set(ctx.selection()),
      mode,
      pixelSize: e.pixelSize,
      cursor: e.point,
    };
    if (mode === "replace") ctx.setSelection([]);
    ctx.invalidate();
  };

  const closePolygon = (ctx: ToolContext) => {
    if (selecting?.shape !== "polygon") return false;
    if (selecting.path.length < 3) {
      selecting = null;
      ctx.invalidate();
      return true;
    }
    finish(ctx, selecting.path);
    return true;
  };

  return {
    id: "lasso",
    label: "Lasso",
    shortcut: "3",
    cursor: "crosshair",
    hint: "Select points inside a free-hand line, a rectangle, an ellipse or a polygon (pick the shape in the options bar; for a polygon, click its corners and click the first one or press Enter to close). Shift: add to the selection, Alt: remove from it. On a drawing inside a bone layer, Ctrl+click a bone to pick it, then click Bind in the options bar.",

    pointerDown(e, ctx) {
      const layer = ctx.activeLayer();
      if (!layer) return;
      // Kemik seçimi: çizim bir iskeletin içindeyse Ctrl+tıklama kemiği seçer.
      if (e.modKey) {
        const rig = ctx.resolvedRig();
        const hit = rig && hitBone(ctx, e, rig);
        if (hit) ctx.setSelectedBone(hit.boneId);
        return;
      }
      // Çokgen: her tıklama bir köşe; ilk köşeye tıklamak kapatır.
      if (selecting?.shape === "polygon") {
        const first = selecting.path[0] as Vec2;
        const near = distance(first, e.point) <= CLOSE_DISTANCE_PX * e.pixelSize;
        if (near && selecting.path.length >= 3) {
          closePolygon(ctx);
          return;
        }
        selecting.path.push(e.point);
        selecting.cursor = e.point;
        ctx.invalidate();
        return;
      }
      start(e, ctx);
    },

    pointerMove(e, ctx) {
      if (!selecting) return;
      selecting.cursor = e.point;
      if (selecting.shape === "freehand") {
        const last = selecting.path.at(-1);
        const spacing = SAMPLE_SPACING_PX * selecting.pixelSize;
        if (!last || distance(last, e.point) >= spacing) selecting.path.push(e.point);
      }
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      if (!selecting || selecting.shape === "polygon") return;
      selecting.cursor = e.point;
      if (selecting.shape === "freehand") selecting.path.push(e.point);
      const polygon = area(selecting);
      // Dikdörtgen ve elipste sürüklenmeden bırakılan tıklama alan sayılmaz (seçim temizlenir).
      const start0 = selecting.path[0] as Vec2;
      const tiny =
        selecting.shape !== "freehand" &&
        distance(start0, e.point) < SAMPLE_SPACING_PX * selecting.pixelSize;
      finish(ctx, tiny ? [] : polygon);
    },

    keyDown(e, ctx) {
      if (!selecting) return false;
      if (e.key === "Escape") {
        selecting = null;
        ctx.invalidate();
        return true;
      }
      if (selecting.shape === "polygon") {
        if (e.key === "Enter") return closePolygon(ctx);
        if (e.key === "Backspace") {
          if (selecting.path.length > 1) selecting.path.pop();
          else selecting = null;
          ctx.invalidate();
          return true;
        }
      }
      return false;
    },

    overlay() {
      if (!selecting) return {};
      const points = area(selecting);
      if (points.length < 2) return {};
      const first = points[0] as Vec2;
      // Çokgende son köşeden imlece, sonra ilk köşeye kapanan çizgi.
      return { previewPolyline: [...points, first] };
    },

    deactivate() {
      selecting = null;
    },
  };
}
