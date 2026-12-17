import { matrixScale, strokeBrush, type OverlayPaintStroke } from "@kare/core";
import { invert, transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import { smoothStroke, type StrokeSample } from "../stroke-smoothing";
import {
  createStabilizer,
  MAX_SMOOTHING_PX,
  pressureOpacity,
  rasterPointScale,
  type RasterStroke,
  type RasterStrokePoint,
  type Tool,
  type ToolContext,
  type RasterBrushToolId,
  type ToolPointerEvent,
  hasOwnBrush,
  rasterBrushOf,
} from "../tool";

// Raster fırçası ve silgisi (v2.0). İz katman pikseli cinsinden toplanır; bırakınca arayüzün
// RasterPainter'ı pikselleri hesaplar ve çizimin yeni resmi tek bir komutla kaydedilir.

const SIZE_STEP = 1.25;
/** Renk yoksa (çizgi ve dolgu kapalı) fırça bu renkle boyar. */
const FALLBACK_COLOR = "#16171b";

type Kind = "paint" | "erase" | "smudge";

const SPECS: Record<
  Kind,
  { id: RasterBrushToolId; label: string; shortcut: string; hint: string }
> = {
  paint: {
    id: "paint-brush",
    label: "Paint Brush",
    shortcut: "5",
    hint: "Paint pixels on a raster layer with the line color (a light touch of the pen makes it thinner and fainter, tilting the pen makes it wider). Size (or [ and ]) sets the brush size.",
  },
  smudge: {
    id: "smudge",
    label: "Smudge",
    shortcut: "8",
    hint: "Smudge pixels on a raster layer: drag the colors under the brush along (pen pressure makes it thinner). Uses the Paint Brush brush unless you pick one for Smudge in the Brushes panel; Strength sets how far the color is carried. Size (or [ and ]) sets the size.",
  },
  erase: {
    id: "raster-eraser",
    label: "Raster Eraser",
    shortcut: "6",
    hint: "Erase pixels on a raster layer (round with Plain line). Uses the Paint Brush brush unless you pick one for the eraser in the Brushes panel. Size (or [ and ]) sets the eraser size.",
  },
};

interface Stroke {
  readonly layerId: string;
  /** Dünyadan katman pikseline. */
  readonly inverse: Mat2D;
  /** Katman pikselinden dünyaya (ıslak boya önizlemesi, v2.26). */
  readonly matrix: Mat2D;
  /** Katman pikselinden dünyaya ölçek (önizleme kalınlığı için). */
  readonly scale: number;
  /** Bir ekran pikselinin dünya birimi karşılığı (yumuşatmanın ölçüsü). */
  readonly pixel: number;
  /** Ham örnekler, dünya koordinatında; çizilirken ve bırakınca aynı yumuşatmadan geçer. */
  readonly raw: StrokeSample[];
  /** Basınç koyuluğu da değiştirsin mi (iz başlarkenki ayar). */
  readonly fade: boolean;
  /** Fırçalı iz (v2.26): iz başlarken seçili fırça; düz çizgide yok. */
  readonly brush: RasterStroke["brush"];
}

/** İzlerin tohumu için sayaç: her iz farklı rastgele damgalar alır, oturumda tekrarlanabilir. */
let strokeCount = 0;

export function createRasterBrushTool(kind: Kind): Tool {
  const spec = SPECS[kind];
  let stroke: Stroke | null = null;
  /** İmlecin dünya konumu ve o andaki katman ölçeği (fırça dairesi için). */
  let cursor: { at: Vec2; scale: number } | null = null;
  /** Tarayıcının tahmin ettiği sonraki konumlar, dünya koordinatı (yalnızca önizleme, v2.9). */
  let predicted: readonly Vec2[] = [];
  /** Bırakılmış ama resme henüz işlenmemiş izler. */
  let pending: OverlayPaintStroke[] = [];
  /** Çizgi dengeleyici (v2.9), dünya koordinatında; katman pikseline sonra çevrilir. */
  let stabilizer = createStabilizer(0);

  const target = (ctx: ToolContext) => {
    const node = ctx.activeNode();
    if (node?.type !== "raster") return null;
    const m = ctx.resolvedNode(node.id)?.matrix;
    const inverse = m && invert(m);
    return m && inverse
      ? { layerId: node.id, inverse, matrix: m, scale: matrixScale(m) || 1 }
      : null;
  };

  const sample = (e: ToolPointerEvent, at: Vec2 = e.worldPoint): StrokeSample => {
    return {
      x: at.x,
      y: at.y,
      ...(e.pressure === undefined ? {} : { pressure: e.pressure }),
      ...(e.tilt === undefined ? {} : { tilt: e.tilt }),
    };
  };

  /** Yumuşatılmış iz: dünya koordinatında ve katman pikselinde, aynı sırayla. */
  const shape = (s: Stroke, extra: readonly Vec2[] = []) => {
    const last = s.raw.at(-1);
    const world = smoothStroke([...s.raw, ...extra.map((p) => ({ ...last, ...p }))], s.pixel);
    const points = world.map((p): RasterStrokePoint => ({
      ...p,
      ...transformPoint(s.inverse, p),
      ...(s.fade && p.pressure !== undefined ? { opacity: pressureOpacity(p.pressure) } : {}),
    }));
    return { world, points };
  };

  /** Seçili fırça (Color bölümünde; silgi hep yuvarlak). İçe aktarılmışsa görüntüsüyle. */
  const brushOf = (ctx: ToolContext, layerId: string): RasterStroke["brush"] => {
    // Smudge düz çizgide yumuşak yuvarlak uçla yayar (v2.26). Silgi de seçili fırçanın biçimiyle
    // siler (v2.26); düz çizgide yuvarlak.
    // Silgi ve Smudge kendi fırçalarını seçebilir (v2.26); seçmedilerse Paint Brush'ınki.
    const own = hasOwnBrush(spec.id) ? ctx.rasterBrush(spec.id) : undefined;
    const chosen = rasterBrushOf(spec.id, ctx.currentStyle().brush, own);
    // Smudge düz çizgide yumuşak yuvarlak uçla yayar.
    const brush = kind === "smudge" ? (chosen ?? strokeBrush("builtin:soft-round")) : chosen;
    if (!brush) return undefined;
    const doc = ctx.doc();
    const src = doc.brushes.find((b) => b.id === brush.id)?.src;
    const grainId = brush.settings.grain?.textureId;
    const grainSrc = grainId && (doc.textures ?? []).find((t) => t.id === grainId)?.src;
    const dualId = brush.settings.dual?.brushId;
    const dualSrc = dualId && doc.brushes.find((b) => b.id === dualId)?.src;
    return {
      id: brush.id,
      settings: brush.settings,
      ...(src ? { src } : {}),
      ...(grainSrc ? { grainSrc } : {}),
      ...(dualSrc ? { dualSrc } : {}),
      seed: `${layerId}#${strokeCount++}`,
    };
  };

  const colorOf = (ctx: ToolContext) => {
    const { stroke: line, fill } = ctx.currentStyle();
    return line ?? fill ?? FALLBACK_COLOR;
  };

  const preview = (
    ctx: ToolContext,
    s: Stroke,
    extra: readonly Vec2[] = [],
  ): OverlayPaintStroke => {
    const size = ctx.rasterSize(spec.id);
    const { world, points } = shape(s, extra);
    const scales = points.map(rasterPointScale);
    // Islak boya ve Smudge (v2.26): karışım alttaki piksellere bağlı; önizleme çizimin kopyasında
    // boyacıyla aynı hesapla yapılır. Çizimin resmi sahnede (görünen çizim) bulunur.
    const mixes = s.brush && (kind === "smudge" || (kind === "paint" && s.brush.settings.wet));
    const drawing = ctx.resolvedNode(s.layerId);
    const wet =
      mixes && drawing?.kind === "image"
        ? {
            src: drawing.src,
            width: drawing.width,
            height: drawing.height,
            matrix: s.matrix,
            points: points.map((p, i) => ({
              x: p.x,
              y: p.y,
              scale: scales[i] ?? 1,
              opacity: p.opacity ?? 1,
            })),
            size,
            ...(kind === "smudge" ? { smudge: ctx.smudgeStrength() } : {}),
          }
        : null;
    const brush = kind === "smudge" && !wet ? undefined : s.brush;
    return {
      points: world,
      width: size * s.scale,
      scales,
      ...(s.fade ? { opacities: points.map((p) => p.opacity ?? 1) } : {}),
      color: colorOf(ctx),
      erase: kind !== "paint",
      // Fırçalı izin önizlemesi bırakınca basılacak damgalarla aynı (v2.26).
      ...(brush ? { brush: { ...brush, scales } } : {}),
      ...(wet ? { wet } : {}),
    };
  };

  return {
    id: spec.id,
    label: spec.label,
    shortcut: spec.shortcut,
    cursor: "crosshair",
    showsPoints: false,
    // Smudge yaymak içindir, düz kılavuz çizgisi gerekmez.
    perspectiveSnap: kind !== "smudge",
    hint: spec.hint,

    pointerDown(e, ctx) {
      const t = target(ctx);
      // Raster olmayan katmanda boyamaz; nedeni seçenek çubuğunda yazar (v2.10.1: ayrıca
      // açılır bildirim yok, aynı uyarı iki kez görünmesin).
      if (!t) return;
      stabilizer = createStabilizer(ctx.pen().smoothing * MAX_SMOOTHING_PX * e.worldPixelSize);
      stabilizer.push({ x: e.worldPoint.x, y: e.worldPoint.y });
      stroke = {
        ...t,
        pixel: e.worldPixelSize,
        raw: [sample(e)],
        fade: kind === "paint" && ctx.pen().fade,
        brush: brushOf(ctx, t.layerId),
      };
      cursor = { at: e.worldPoint, scale: t.scale };
      ctx.invalidate();
    },

    pointerMove(e, ctx) {
      const t = stroke ?? target(ctx);
      cursor = t ? { at: e.worldPoint, scale: t.scale } : null;
      const smoothing = ctx.pen().smoothing > 0;
      predicted = stroke && !smoothing ? (e.worldPredicted ?? []) : [];
      if (stroke) {
        const held = stabilizer.push({ x: e.worldPoint.x, y: e.worldPoint.y });
        if (held) stroke.raw.push(sample(e, { x: held.x, y: held.y }));
      }
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      const done = stroke;
      stroke = null;
      predicted = [];
      ctx.invalidate();
      if (!done) return;
      done.raw.push(sample(e));
      // İz resme işlenene dek ekranda kalır.
      const waiting = preview(ctx, done);
      pending.push(waiting);
      const settle = () => {
        pending = pending.filter((p) => p !== waiting);
        ctx.invalidate();
      };
      ctx
        .paintRaster(done.layerId, {
          points: shape(done).points,
          size: ctx.rasterSize(spec.id),
          color: colorOf(ctx),
          erase: kind === "erase",
          ...(done.brush ? { brush: done.brush } : {}),
          ...(kind === "smudge" ? { smudge: ctx.smudgeStrength() } : {}),
        })
        .then(settle, settle);
    },

    pointerLeave(ctx) {
      cursor = null;
      ctx.invalidate();
    },

    keyDown(e, ctx) {
      if (e.key === "Escape" && stroke) {
        stroke = null;
        ctx.invalidate();
        return true;
      }
      if (e.key !== "]" && e.key !== "[") return false;
      const size = ctx.rasterSize(spec.id);
      ctx.setRasterSize(spec.id, e.key === "]" ? size * SIZE_STEP : size / SIZE_STEP);
      return true;
    },

    overlay(ctx) {
      const size = ctx.rasterSize(spec.id);
      return {
        ...(stroke ? { paintStroke: preview(ctx, stroke, predicted) } : {}),
        // Islak boyanın önizlemesi alttaki resme bağlı: yeni iz sürerken eskisi gösterilmez.
        pendingStrokes: stroke ? pending.filter((p) => !p.wet) : pending,
        ...(cursor ? { brush: { center: cursor.at, radius: (size / 2) * cursor.scale } } : {}),
      };
    },

    deactivate() {
      stroke = null;
      cursor = null;
      predicted = [];
    },
  };
}

export const createPaintBrushTool = () => createRasterBrushTool("paint");
export const createRasterEraserTool = () => createRasterBrushTool("erase");
export const createSmudgeTool = () => createRasterBrushTool("smudge");
