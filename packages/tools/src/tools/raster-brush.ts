import { matrixScale, strokeBrush } from "@kare/core";
import { distance, invert, transformPoint, type Mat2D, type Vec2 } from "@kare/geometry";
import {
  createStabilizer,
  MAX_SMOOTHING_PX,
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
/** Örnekler arası en az uzaklık, katman pikseli. */
const SAMPLE_SPACING = 0.75;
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
    hint: "Paint pixels on a raster layer with the line color (pen pressure makes it thinner, tilting the pen makes it wider). Size (or [ and ]) sets the brush size.",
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
  readonly points: RasterStrokePoint[];
  readonly world: Vec2[];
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

  const sample = (e: ToolPointerEvent, inverse: Mat2D): RasterStrokePoint => {
    const p = transformPoint(inverse, e.worldPoint);
    return {
      x: p.x,
      y: p.y,
      ...(e.pressure === undefined ? {} : { pressure: e.pressure }),
      ...(e.tilt === undefined ? {} : { tilt: e.tilt }),
    };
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
        points: [sample(e, t.inverse)],
        world: [e.worldPoint],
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
        if (held) {
          const at = { ...e, worldPoint: { x: held.x, y: held.y } };
          const p = sample(at, stroke.inverse);
          const last = stroke.points.at(-1);
          if (!last || distance(last, p) >= SAMPLE_SPACING) {
            stroke.points.push(p);
            stroke.world.push(at.worldPoint);
          }
        }
      }
      ctx.invalidate();
    },

    pointerUp(e, ctx) {
      const done = stroke;
      stroke = null;
      predicted = [];
      ctx.invalidate();
      if (!done) return;
      done.points.push(sample(e, done.inverse));
      ctx.paintRaster(done.layerId, {
        points: done.points,
        size: ctx.rasterSize(spec.id),
        color: colorOf(ctx),
        erase: kind === "erase",
        ...(done.brush ? { brush: done.brush } : {}),
        ...(kind === "smudge" ? { smudge: ctx.smudgeStrength() } : {}),
      });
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
      const scale = stroke?.scale ?? cursor?.scale ?? 1;
      const scales = stroke ? stroke.points.map(rasterPointScale) : [];
      const last = scales.at(-1) ?? 1;
      // Islak boya ve Smudge (v2.26): karışım alttaki piksellere bağlı; önizleme çizimin kopyasında
      // boyacıyla aynı hesapla yapılır. Çizimin resmi sahnede (görünen çizim) bulunur.
      const mixes =
        stroke?.brush && (kind === "smudge" || (kind === "paint" && stroke.brush.settings.wet));
      const drawing = stroke ? ctx.resolvedNode(stroke.layerId) : null;
      const wet =
        stroke && mixes && drawing?.kind === "image"
          ? {
              src: drawing.src,
              width: drawing.width,
              height: drawing.height,
              matrix: stroke.matrix,
              points: stroke.points.map((p) => ({ x: p.x, y: p.y, scale: rasterPointScale(p) })),
              size,
              ...(kind === "smudge" ? { smudge: ctx.smudgeStrength() } : {}),
            }
          : null;
      const brush = kind === "smudge" && !wet ? undefined : stroke?.brush;
      return {
        ...(stroke
          ? {
              paintStroke: {
                points: predicted.length > 0 ? [...stroke.world, ...predicted] : stroke.world,
                width: size * scale,
                color: colorOf(ctx),
                erase: kind !== "paint",
                // Fırçalı izin önizlemesi bırakınca basılacak damgalarla aynı (v2.26).
                ...(brush
                  ? {
                      brush: {
                        ...brush,
                        scales: [...scales, ...predicted.map(() => last)],
                      },
                    }
                  : {}),
                ...(wet ? { wet } : {}),
              },
            }
          : {}),
        ...(cursor ? { brush: { center: cursor.at, radius: (size / 2) * scale } } : {}),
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
