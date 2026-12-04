import {
  particleMatrix,
  EMPTY_OVERLAY,
  hasColorEffects,
  hasVariableWidth,
  hitTestScene,
  strokeOutline,
  strokeRuns,
  isStraight,
  segmentCount,
  segmentEnds,
  type Contour,
  type Overlay,
  type OverlayBone,
  type OverlayMotionPath,
  type OverlayBoneRegion,
  type OverlayWeightPoint,
  type OverlayPoint,
  type BlendMode,
  type TextContent,
  type NoteContent,
  noteBoxSize,
  noteLines,
  NOTE_LINE_HEIGHT,
  NOTE_PADDING,
  type LayerEffects,
  type Particle,
  type ParticleShape,
  type ResolvedLayer,
  type ResolvedShape,
  type ResolvedScene,
  type ShapeStyle,
} from "@kare/core";
import type { Cubic, Segment, Vec2 } from "@kare/geometry";
import { IMAGE_CACHE_LIMIT, staleKeys } from "./image-cache";
import { drawImageMesh } from "./image-mesh";
import { createScratchCanvas, scratchContext, type ScratchCanvas } from "./scratch-canvas";
import { createBrushImages, drawStamps, shapeStamps, type BrushImages } from "./brushes";
import { splitSceneAt, type Renderer } from "./renderer";
import { viewMatrix, worldToScreen, type Viewport } from "./viewport";

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Canvas2DTheme {
  readonly workspace: string;
  readonly paper: string;
  readonly paperBorder: string;
  readonly paperShadow: string;
  readonly accent: string;
  readonly accentFill: string;
  readonly handleFill: string;
  readonly handleStroke: string;
}

export const DEFAULT_CANVAS_THEME: Canvas2DTheme = {
  workspace: "#1b1c1f",
  paper: "#ffffff",
  paperBorder: "rgba(0, 0, 0, 0.4)",
  paperShadow: "rgba(0, 0, 0, 0.5)",
  accent: "#3d74ff",
  accentFill: "rgba(61, 116, 255, 0.12)",
  handleFill: "#ffffff",
  handleStroke: "#16171b",
};

/** Ekran pikseli cinsinden tutamaç boyutları. */
const HANDLE_SIZE = 7;
const HANDLE_SIZE_HOVER = 9;
const CURVE_HANDLE_RADIUS = 3.5;

/** Konturu geçerli yola ekler; kolsuz parçalar düz çizgi, diğerleri kübik bezier olur. */
function traceContour(ctx: Context2D, contour: Contour) {
  const first = contour.points[0];
  if (!first) return;
  ctx.moveTo(first.x, first.y);
  for (let i = 0; i < segmentCount(contour); i++) {
    const ends = segmentEnds(contour, i);
    if (!ends) continue;
    const { a, b } = ends;
    if (isStraight(a, b)) {
      ctx.lineTo(b.x, b.y);
    } else {
      ctx.bezierCurveTo(
        a.x + a.handleOut.x,
        a.y + a.handleOut.y,
        b.x + b.handleIn.x,
        b.y + b.handleIn.y,
        b.x,
        b.y,
      );
    }
  }
  if (contour.closed) ctx.closePath();
}

/** `src` için çözülmüş görüntü; henüz yüklenmediyse `null` döner ve yüklemeyi başlatır. */
type ImageSource = (src: string) => ImageBitmap | null;

function drawPaper(ctx: Context2D, scene: ResolvedScene, theme: Canvas2DTheme, viewport: Viewport) {
  const { zoom, pixelRatio: dpr } = viewport;
  ctx.save();
  // Gölge ayarları dönüşümden etkilenmez, cihaz pikseli cinsindendir.
  ctx.shadowColor = theme.paperShadow;
  ctx.shadowBlur = 24 * dpr;
  ctx.shadowOffsetY = 4 * dpr;
  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, 0, scene.width, scene.height);
  ctx.restore();

  ctx.strokeStyle = theme.paperBorder;
  ctx.lineWidth = 1 / zoom;
  ctx.strokeRect(0, 0, scene.width, scene.height);
}

/** Onion skin için: tüm dolgu ve çizgiler bu renkte, saydamlık bu oranda. */
interface Tint {
  readonly color: string;
  readonly opacity: number;
  /** Yalnızca ana hatlar (onion skin, v2.23). */
  readonly outline?: boolean;
}

/** Ana hat modunda çizgi kalınlığı, ekran pikseli. */
const OUTLINE_WIDTH_PX = 1.25;

/** Taslak katmanlarının editördeki saydamlık çarpanı. */
export const GUIDE_OPACITY = 0.5;

/**
 * Taslak katmanları (v1.14): çıktıda ve onion skin hayaletinde atılır; editörde soluk çizilir.
 * Saydamlık üst gruplarınkiyle çarpılmış olduğundan her taslak katmanı bir kez çarpılır (alt
 * katmanların oranı değişmez, yalıtılmış grup da bir kez soluklaşır).
 */
export function withGuides(scene: ResolvedScene, hide: boolean): ResolvedScene {
  if (!scene.layers.some((l) => l.guide)) return scene;
  const fix = (layers: readonly ResolvedLayer[]): ResolvedLayer[] =>
    hide
      ? layers.filter((l) => !l.guide)
      : layers.map((l) => (l.guide ? { ...l, opacity: l.opacity * GUIDE_OPACITY } : l));
  return {
    ...scene,
    layers: fix(scene.layers),
    ...(scene.trails ? { trails: scene.trails.map((t) => ({ ...t, layers: fix(t.layers) })) } : {}),
  };
}

function drawScene(
  root: Context2D,
  input: ResolvedScene,
  images: ImageSource,
  brushes: BrushImages,
  clip: boolean,
  tint?: Tint,
  canvases: ScratchPool = createScratchPool(),
) {
  const scene = withGuides(input, clip || tint !== undefined);
  // Efektli katmanlar kendi tuvallerine çizilir; o sırada `ctx` o tuvali gösterir.
  let ctx = root;
  /** Yalıtılmış üst katmanın saydamlığı (alt katmanların saydamlığı buna bölünür). */
  let alphaBase = 1;
  /** Onion skin hayaletinin saydamlığı; yalıtılmış katmanın içinde 1 (dışta uygulanır). */
  let tintFactor = tint?.opacity ?? 1;
  ctx.save();
  if (clip) {
    ctx.beginPath();
    ctx.rect(0, 0, scene.width, scene.height);
    ctx.clip();
  }

  const view = ctx.getTransform();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Katman ağacı: düz listede ebeveyn çocuklarından önce gelir ve kardeşler çizim sırasındadır.
  const treeOf = (s: ResolvedScene) => {
    const map = new Map<string | null, ResolvedLayer[]>();
    for (const layer of s.layers) {
      const list = map.get(layer.parentId);
      if (list) list.push(layer);
      else map.set(layer.parentId, [layer]);
    }
    return map;
  };
  // Hareket bulanıklığı izi çizilirken önceki karenin ağacına geçilir.
  let children = treeOf(scene);
  const trailTrees = new Map<number, Map<string | null, ResolvedLayer[]>>();
  let inTrail = false;
  const isContainer = (layer: ResolvedLayer) =>
    layer.kind === "group" ||
    layer.kind === "bone" ||
    layer.kind === "switch" ||
    layer.kind === "warp";

  /**
   * Şekilleri geçerli dönüşümle çizer (vektör katmanı ve çizim parçacık, v2.25); `fillsOnly`:
   * çizgiler atlanır (patch için).
   */
  const drawShapes = (shapes: readonly ResolvedShape[], fillsOnly: boolean) => {
    for (const shape of shapes) {
      const { fill, stroke, strokeWidth, fillRule } = shape.style;

      // Yalnızca kapalı konturlar doldurulur; hepsi tek yolda, böylece delikler oluşur.
      const closed = shape.contours.filter((c) => c.closed && c.points.length > 1);
      if (fill !== null && closed.length > 0) {
        ctx.beginPath();
        for (const contour of closed) traceContour(ctx, contour);
        ctx.fillStyle = tint?.color ?? fillPaint(ctx, shape.style, fill, scene, images);
        ctx.fill(fillRule);
      }

      // Patch katmanının altında yalnızca dolgular yeniden çizilir.
      if (fillsOnly) continue;

      // Fırçalı çizgi damgalarla basılır; fırça görüntüsü yoksa (bilinmeyen fırça, görüntü
      // henüz yüklenmedi) düz çizgiye düşülür.
      const brush = shape.style.brush;
      if (brush && stroke !== null && strokeWidth > 0) {
        const color = tint?.color ?? stroke;
        const image =
          brush.settings.tint || tint ? brushes.tinted(brush.id, color) : brushes.tip(brush.id);
        if (image) {
          drawStamps(ctx, shapeStamps(shape, scene.frame), image, ctx.globalAlpha);
          continue;
        }
      }

      if (stroke !== null && strokeWidth > 0) {
        // Gizli kenarlar çizilmez (görünür parçalar ayrı açık konturlardır). Değişken
        // kalınlıklı parçalar dış hatlarıyla doldurulur, diğerleri düz çizilir.
        // Çizgi açılması varsa yalnızca açılmış kısım çizilir (dolgu yukarıda tam çizildi).
        const runs = (shape.strokeContours ?? shape.contours).flatMap(strokeRuns);
        const plain = runs.filter((c) => !hasVariableWidth(c));
        const color = tint?.color ?? stroke;
        if (plain.length > 0) {
          ctx.beginPath();
          for (const contour of plain) traceContour(ctx, contour);
          ctx.strokeStyle = color;
          ctx.lineWidth = strokeWidth;
          ctx.stroke();
        }
        if (plain.length < runs.length) {
          ctx.beginPath();
          for (const contour of runs) {
            if (plain.includes(contour)) continue;
            for (const polygon of outlineOf(contour, strokeWidth)) tracePolygon(ctx, polygon);
          }
          ctx.fillStyle = color;
          ctx.fill("nonzero");
        }
      }
    }
  };

  /** Vektör ya da resim katmanını çizer; `fillsOnly`: çizgiler atlanır (patch için). */
  const drawLeaf = (layer: ResolvedLayer, fillsOnly: boolean) => {
    if (isContainer(layer)) return;
    ctx.setTransform(view);
    ctx.transform(...layer.matrix);
    // Saydamlık üst grupların saydamlığıyla çarpılmıştır; yalıtılmış (kendi tuvalinde çizilen)
    // bir üst grubun saydamlığı ise birleştirirken bir kez uygulanır.
    ctx.globalAlpha = (layer.opacity / alphaBase) * tintFactor;

    if (layer.kind === "image") {
      const image = images(layer.src);
      if (image && layer.mesh) drawImageMesh(ctx, image, layer.width, layer.height, layer.mesh);
      else if (image) ctx.drawImage(image, 0, 0, layer.width, layer.height);
      return;
    }

    // Parçacıklar (v2.24): patch'in dolgu tekrarında çizilmez; hayalette tek renk.
    if (layer.kind === "particles") {
      if (fillsOnly) return;
      if (layer.sprite) {
        // Çizim parçacık (v2.25): her parçacıkta kaynak katmanın şekilleri.
        const { center, size, shapes } = layer.sprite;
        const base = ctx.globalAlpha;
        const layerTransform = ctx.getTransform();
        for (const p of layer.particles) {
          if (p.alpha <= 0 || p.size <= 0) continue;
          ctx.setTransform(layerTransform);
          ctx.transform(...particleMatrix(p, center, size));
          ctx.globalAlpha = base * p.alpha;
          drawShapes(shapes, false);
        }
        ctx.globalAlpha = base;
        return;
      }
      drawParticles(ctx, layer.shape, layer.particles, tint?.color);
      return;
    }

    // Metin şekillerin altında çizilir (metin katmanında genelde şekil yoktur).
    if (layer.text && !fillsOnly) drawText(ctx, layer.text, tint?.color);
    // Not yalnızca editörde görünür (clip = output modu); hayalette ve izde çizilmez.
    if (layer.note && !clip && !fillsOnly && !tint && !inTrail) drawNote(ctx, layer.note);

    if (tint?.outline) {
      // Ana hatlar: bütün konturlar (dolgunun kenarı dahil) ekranda sabit ince çizgi.
      const m = ctx.getTransform();
      const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
      ctx.beginPath();
      for (const shape of layer.shapes) {
        for (const contour of shape.contours) traceContour(ctx, contour);
      }
      ctx.strokeStyle = tint.color;
      ctx.lineWidth = OUTLINE_WIDTH_PX / scale;
      ctx.stroke();
      return;
    }

    drawShapes(layer.shapes, fillsOnly);
  };

  /** Katmanın (ve kapsa altındakilerin) dolu alanını geçerli yola ekler (maske ve patch). */
  const addArea = (layer: ResolvedLayer) => {
    if (!layer.visible) return;
    if (isContainer(layer)) {
      for (const child of children.get(layer.id) ?? []) addArea(child);
      return;
    }
    ctx.setTransform(view);
    ctx.transform(...layer.matrix);
    if (layer.kind === "image") {
      ctx.rect(0, 0, layer.width, layer.height);
      return;
    }
    if (layer.kind !== "vector") return;
    for (const shape of layer.shapes) {
      if (shape.style.fill === null) continue;
      for (const contour of shape.contours) {
        if (contour.closed && contour.points.length > 1) traceContour(ctx, contour);
      }
    }
  };

  /** Bir kabın alt katmanlarını sırayla çizer: maskeler, patch katmanları, iç içe kaplar. */
  /** Efektleri, karışım modu ya da (kapsa) yarı saydamlığı olan katman ayrı çizilip birleşir. */
  const needsIsolation = (layer: ResolvedLayer) =>
    layer.blend !== "normal" ||
    !!layer.effects?.shadow ||
    (layer.effects?.blur ?? 0) > 0 ||
    hasColorEffects(layer.effects) ||
    (isContainer(layer) && layer.opacity / alphaBase < 0.999);

  /**
   * Katmanı (ve altındakileri) boş bir tuvale çizer, sonra karışım modu, gölge ve bulanıklıkla
   * asıl tuvale koyar. Grup saydamlığı da böylece tek resim olarak uygulanır (üst üste binen alt
   * katmanlar koyulaşmaz).
   */
  const isolate = (layer: ResolvedLayer, draw: () => void, fade = 1) => {
    const parent = ctx;
    const parentBase = alphaBase;
    const parentTint = tintFactor;
    const scratch = canvases.acquire(parent.canvas.width, parent.canvas.height);
    if (!scratch) {
      draw();
      return;
    }
    ctx = scratch.ctx;
    ctx.setTransform(view);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    alphaBase = layer.opacity;
    tintFactor = 1;
    draw();
    ctx = parent;
    alphaBase = parentBase;
    tintFactor = parentTint;

    const effects = layer.effects;
    // Renklendirme (v2.23): katmanın kendi pikselleri renge boyanır (saydamlık korunur).
    const tintAmount = effects?.tint?.amount ?? 0;
    if (effects?.tint && tintAmount > 0) {
      const s = scratch.ctx;
      s.save();
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.globalCompositeOperation = "source-atop";
      s.globalAlpha = Math.min(1, tintAmount);
      s.fillStyle = effects.tint.color;
      s.fillRect(0, 0, scratch.canvas.width, scratch.canvas.height);
      s.restore();
    }

    const scale = Math.sqrt(Math.abs(view.a * view.d - view.b * view.c)) || 1;
    parent.save();
    parent.setTransform(1, 0, 0, 1, 0, 0);
    parent.globalAlpha = (layer.opacity / parentBase) * parentTint * fade;
    parent.globalCompositeOperation = COMPOSITE[layer.blend];
    const blur = effects?.blur ?? 0;
    const filter = colorFilter(effects, blur * scale);
    if (filter && "filter" in parent) parent.filter = filter;
    // Işıma (v2.23): yalnızca gölgesi düşen kopyalar (görüntü tuvalin dışında, gölgesi
    // yerinde), katmanın arkasında. Yumuşak gölge kenarda çok silik kaldığı için iki kez.
    const glow = effects?.glow;
    if (glow && glow.opacity > 0) {
      const offset = scratch.canvas.width + 64;
      parent.shadowColor = withAlpha(glow.color, Math.min(1, glow.opacity));
      parent.shadowBlur = glow.blur * scale;
      parent.shadowOffsetX = offset;
      parent.shadowOffsetY = 0;
      parent.drawImage(scratch.canvas, -offset, 0);
      parent.drawImage(scratch.canvas, -offset, 0);
      parent.shadowColor = "transparent";
      parent.shadowBlur = 0;
      parent.shadowOffsetX = 0;
    }
    const shadow = effects?.shadow;
    if (shadow) {
      parent.shadowColor = withAlpha(shadow.color, shadow.opacity);
      parent.shadowBlur = shadow.blur * scale;
      parent.shadowOffsetX = shadow.x * scale;
      parent.shadowOffsetY = shadow.y * scale;
    }
    parent.drawImage(scratch.canvas, 0, 0);
    parent.restore();
    canvases.release(scratch);
  };

  /**
   * Hareket bulanıklığı: katmanın önceki karelerdeki hali, en eskisi en silik olmak üzere,
   * katmanın arkasına çizilir.
   */
  const drawTrails = (layer: ResolvedLayer) => {
    const trails = scene.trails ?? [];
    const depth = Math.min(layer.effects?.motionBlur ?? 0, trails.length);
    const current = children;
    inTrail = true;
    for (let k = depth; k >= 1; k--) {
      const past = trails[k - 1];
      const ghost = past?.layers.find((l) => l.id === layer.id);
      if (!past || !ghost || !ghost.visible || ghost.opacity <= 0) continue;
      let tree = trailTrees.get(k);
      if (!tree) {
        tree = treeOf(past);
        trailTrees.set(k, tree);
      }
      children = tree;
      isolate(ghost, () => drawOne([ghost], ghost, 0, false), 1 - k / (depth + 1));
    }
    children = current;
    inTrail = false;
  };

  const drawList = (list: readonly ResolvedLayer[], fillsOnly: boolean) => {
    list.forEach((layer, index) => {
      if (!layer.visible || layer.opacity <= 0) return;
      if (!fillsOnly && !tint && !inTrail && (layer.effects?.motionBlur ?? 0) > 0) {
        drawTrails(layer);
      }
      // Onion skin hayaletlerinde ve patch'in dolgu tekrarında efekt yok.
      if (
        !fillsOnly &&
        !tint &&
        !(layer.kind === "vector" && layer.patch) &&
        needsIsolation(layer)
      ) {
        isolate(layer, () => drawOne(list, layer, index, fillsOnly));
        return;
      }
      drawOne(list, layer, index, fillsOnly);
    });
  };

  /** Tek katmanı çizer: patch, yaprak (vektör/resim) ya da kap (maskeli olabilir). */
  function drawOne(
    list: readonly ResolvedLayer[],
    layer: ResolvedLayer,
    index: number,
    fillsOnly: boolean,
  ) {
    {
      if (layer.kind === "vector" && layer.patch) {
        if (fillsOnly) return;
        // Yama alanında alttaki kardeşlerin dolguları çizgisiz yeniden çizilir.
        ctx.save();
        ctx.beginPath();
        addArea({ ...layer, patch: false });
        ctx.clip("nonzero");
        drawList(list.slice(0, index), true);
        ctx.restore();
        return;
      }
      if (!isContainer(layer)) {
        drawLeaf(layer, fillsOnly);
        return;
      }
      const kids = children.get(layer.id) ?? [];
      const [maskLayer, ...rest] = kids;
      if (layer.kind !== "group" || !layer.mask || !maskLayer || !maskLayer.visible) {
        drawList(kids, fillsOnly);
        return;
      }
      // Grup maskesi: en alttaki katmanın dolu alanı diğerlerini kırpar.
      if (layer.mask.show) drawList([maskLayer], fillsOnly);
      ctx.save();
      ctx.beginPath();
      addArea(maskLayer);
      ctx.clip("nonzero");
      drawList(rest, fillsOnly);
      ctx.restore();
    }
  }

  drawList(children.get(null) ?? [], false);
  root.globalAlpha = 1;
  root.restore();
}

/**
 * Metin katmanının yazısı (katman koordinatında). `reveal` görünen harf oranıdır: satırlar
 * sırayla, harf harf açılır (daktilo).
 */
/** Metin katmanının CSS yazı tipi (çizerken ve ölçerken aynı). */
export function textFont(text: TextContent): string {
  // Boşluk içeren font adı tırnak içinde verilir ("Times New Roman").
  const family = /[\s,]/.test(text.font) && !text.font.includes('"') ? `"${text.font}"` : text.font;
  return `${text.italic ? "italic " : ""}${text.bold ? "bold " : ""}${text.size}px ${family}, sans-serif`;
}

export function drawText(
  ctx: Context2D,
  text: TextContent & { readonly reveal: number },
  tint: string | undefined,
) {
  const lines = text.content.split("\n");
  const total = lines.reduce((n, l) => n + [...l].length, 0);
  let remaining = Math.round(total * text.reveal);
  if (remaining <= 0) return;
  ctx.save();
  ctx.font = textFont(text);
  ctx.textAlign = text.align;
  ctx.textBaseline = "top";
  ctx.fillStyle = tint ?? text.color;
  for (const [i, line] of lines.entries()) {
    if (remaining <= 0) break;
    const chars = [...line];
    const shown = chars.slice(0, remaining).join("");
    remaining -= chars.length;
    // Kısmi satırda hizalama tam satıra göre kalsın: sola hizalı değilse tam satır ölçülür.
    let x = text.x;
    if (text.align !== "left" && shown.length < line.length) {
      const full = ctx.measureText(line).width;
      x = text.align === "center" ? text.x - full / 2 : text.x - full;
      ctx.textAlign = "left";
    } else {
      ctx.textAlign = text.align;
    }
    ctx.fillText(shown, x, text.y + i * text.size * text.lineHeight);
  }
  ctx.restore();
}

/** Yapışkan not: renkli kağıt, ince kenar ve kaydırılmış yazı (katman koordinatında). */
export function drawNote(ctx: Context2D, note: NoteContent) {
  const lines = noteLines(note);
  const { width, height } = noteBoxSize(note);
  const pad = NOTE_PADDING * note.size;
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.18)";
  ctx.shadowBlur = note.size * 0.4;
  ctx.shadowOffsetY = note.size * 0.12;
  ctx.fillStyle = note.color;
  ctx.fillRect(note.x, note.y, width, height);
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
  ctx.lineWidth = Math.max(1, note.size * 0.04);
  ctx.strokeRect(note.x, note.y, width, height);
  ctx.font = `${note.size}px Arial, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#1f2328";
  for (const [i, line] of lines.entries()) {
    ctx.fillText(line, note.x + pad, note.y + pad + i * note.size * NOTE_LINE_HEIGHT);
  }
  ctx.restore();
}

/** Karışım modlarının Canvas karşılıkları. */
const COMPOSITE: Record<BlendMode, GlobalCompositeOperation> = {
  normal: "source-over",
  multiply: "multiply",
  screen: "screen",
  overlay: "overlay",
  darken: "darken",
  lighten: "lighten",
  add: "lighter",
};

/** `#rrggbb` ve saydamlık → `rgba(...)`. */
function withAlpha(color: string, alpha: number): string {
  const n = parseInt(color.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

interface Scratch {
  readonly canvas: ScratchCanvas;
  readonly ctx: Context2D;
}

/** Efektli katmanlar için yeniden kullanılan tuvaller (her çizimde yenisini açmamak için). */
interface ScratchPool {
  acquire(width: number, height: number): Scratch | null;
  release(scratch: Scratch): void;
}

function createScratchPool(): ScratchPool {
  const free: Scratch[] = [];
  return {
    acquire(width, height) {
      const found = free.findIndex((s) => s.canvas.width === width && s.canvas.height === height);
      const scratch = found === -1 ? null : free.splice(found, 1)[0];
      if (scratch) {
        scratch.ctx.setTransform(1, 0, 0, 1, 0, 0);
        scratch.ctx.clearRect(0, 0, width, height);
        return scratch;
      }
      const canvas = createScratchCanvas(width, height);
      const ctx = canvas && scratchContext(canvas);
      return canvas && ctx ? { canvas, ctx } : null;
    },
    release(scratch) {
      free.push(scratch);
    },
  };
}

/**
 * Değişken kalınlıklı konturun dış hatları; kontur nesnesi değişmedikçe (canlanmayan şekiller)
 * yeniden hesaplanmaz.
 */
const outlineCache = new WeakMap<Contour, { width: number; polygons: Vec2[][] }>();

function outlineOf(contour: Contour, width: number): Vec2[][] {
  const cached = outlineCache.get(contour);
  if (cached && cached.width === width) return cached.polygons;
  const polygons = strokeOutline(contour, width);
  outlineCache.set(contour, { width, polygons });
  return polygons;
}

function tracePolygon(ctx: Context2D, polygon: readonly Vec2[]) {
  polygon.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

/** Kemiğin ekrandaki en geniş yeri: boyunun %16'sı, en fazla bu kadar piksel. */
const BONE_MAX_WIDTH = 9;
const BONE_ORIGIN_RADIUS = 3.5;
/** Seçili kemiğin uç tutamağının yarıçapı (v2.6), ekran pikseli. */
const BONE_TIP_RADIUS = 4.5;

/**
 * Kemik: başlangıçta küçük bir daire, oradan uca incelen baklava. Seçili kemik vurgu
 * rengiyle, üzerine gelinen kalın kenarla, önizleme kesik çizgiyle çizilir.
 */
function drawBone(
  ctx: Context2D,
  bone: OverlayBone,
  screen: (p: Vec2) => Vec2,
  theme: Canvas2DTheme,
) {
  const o = screen(bone.origin);
  if (bone.pin) {
    drawPin(ctx, o, bone, theme);
    return;
  }
  const t = screen(bone.tip);
  const dx = t.x - o.x;
  const dy = t.y - o.y;
  const length = Math.hypot(dx, dy);
  const width = Math.min(BONE_MAX_WIDTH, length * 0.16);
  // Kemik doğrultusunda birim vektör ve ona dik vektör.
  const ux = length > 0 ? dx / length : 1;
  const uy = length > 0 ? dy / length : 0;
  const wide = { x: o.x + dx * 0.18, y: o.y + dy * 0.18 };

  ctx.save();
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(o.x, o.y);
  ctx.lineTo(wide.x - uy * width, wide.y + ux * width);
  ctx.lineTo(t.x, t.y);
  ctx.lineTo(wide.x + uy * width, wide.y - ux * width);
  ctx.closePath();
  const selected = bone.state === "selected";
  ctx.globalAlpha = bone.state === "preview" ? 0.5 : bone.state === "inactive" ? 0.35 : 0.85;
  ctx.fillStyle = selected ? theme.accent : bone.color;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = selected ? theme.handleFill : theme.handleStroke;
  ctx.lineWidth = bone.state === "hover" ? 2 : 1;
  if (bone.state === "preview") ctx.setLineDash([4, 3]);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(o.x, o.y, BONE_ORIGIN_RADIUS, 0, 2 * Math.PI);
  ctx.fillStyle = theme.handleFill;
  ctx.fill();
  ctx.stroke();
  // Uç tutamağı (v2.6): sürükleyince uç imleci izler (açı ve boy).
  if (bone.tipHandle) {
    ctx.beginPath();
    ctx.arc(t.x, t.y, BONE_TIP_RADIUS, 0, 2 * Math.PI);
    ctx.fillStyle = theme.handleFill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.accent;
    ctx.stroke();
  }
  ctx.restore();
}

/** Pin kemik: kemiğin renginde iğne başı (halka ve orta nokta), ekranda sabit boyda. */
function drawPin(ctx: Context2D, o: Vec2, bone: OverlayBone, theme: Canvas2DTheme) {
  const selected = bone.state === "selected";
  ctx.save();
  ctx.globalAlpha = bone.state === "inactive" ? 0.35 : 0.9;
  ctx.beginPath();
  ctx.moveTo(o.x, o.y);
  ctx.lineTo(o.x - 4, o.y - 9);
  ctx.arc(o.x, o.y - 12, 5, Math.PI * 0.75, Math.PI * 2.25);
  ctx.closePath();
  ctx.fillStyle = selected ? theme.accent : bone.color;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = selected ? theme.handleFill : theme.handleStroke;
  ctx.lineWidth = bone.state === "hover" ? 2 : 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(o.x, o.y, BONE_ORIGIN_RADIUS, 0, 2 * Math.PI);
  ctx.fillStyle = theme.handleFill;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Kemiğin etki alanı: kemik parçasının çevresinde yarıçaplı kapsül, kemiğin renginde
 * saydam. Seçili kemiğinki daha belirgin ve kesik çizgiyle çevrili.
 */
function drawBoneRegion(
  ctx: Context2D,
  region: OverlayBoneRegion,
  screen: (p: Vec2) => Vec2,
  zoom: number,
) {
  const o = screen(region.origin);
  const t = screen(region.tip);
  const r = region.radius * zoom;
  if (r <= 0) return;
  const angle = Math.atan2(t.y - o.y, t.x - o.x);
  ctx.save();
  ctx.beginPath();
  // Uçta yarım daire, başlangıçta yarım daire: kapsül.
  ctx.arc(t.x, t.y, r, angle - Math.PI / 2, angle + Math.PI / 2);
  ctx.arc(o.x, o.y, r, angle + Math.PI / 2, angle + (3 * Math.PI) / 2);
  ctx.closePath();
  ctx.globalAlpha = region.selected ? 0.22 : 0.1;
  ctx.fillStyle = region.color;
  ctx.fill();
  ctx.globalAlpha = region.selected ? 0.9 : 0.35;
  ctx.strokeStyle = region.color;
  ctx.lineWidth = 1;
  if (region.selected) ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.restore();
}

/** Ağırlık rengi: 0 mavi, 0,5 yeşil-sarı, 1 kırmızı (ısı haritası). */
export function weightColor(weight: number): string {
  const w = Math.min(1, Math.max(0, weight));
  const hue = 240 * (1 - w);
  return `hsl(${Math.round(hue)}, 85%, 50%)`;
}

const WEIGHT_POINT_RADIUS = 4;

function drawWeightPoint(
  ctx: Context2D,
  p: OverlayWeightPoint,
  screen: (p: Vec2) => Vec2,
  theme: Canvas2DTheme,
) {
  const s = screen(p);
  ctx.beginPath();
  ctx.arc(s.x, s.y, WEIGHT_POINT_RADIUS, 0, 2 * Math.PI);
  ctx.fillStyle = weightColor(p.weight);
  ctx.fill();
  ctx.strokeStyle = theme.handleStroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * Dolgunun boyası: doku (resmi yüklendiyse), gradyan ya da düz renk. Koordinatlar katmanın
 * kendi koordinatındadır (bağlamın dönüşümü katmanın matrisi).
 */
function fillPaint(
  ctx: Context2D,
  style: ShapeStyle,
  fill: string,
  scene: ResolvedScene,
  images: ImageSource,
): string | CanvasGradient | CanvasPattern {
  const texture = style.fillTexture;
  const src = texture && scene.textures.get(texture.textureId);
  const image = src ? images(src) : null;
  if (texture && image) {
    const pattern = ctx.createPattern(image, "repeat");
    if (pattern) {
      // Sıra: kaydır, döndür, ölçekle (kaydırma katman biriminde, desenin dönüşünden bağımsız).
      pattern.setTransform(
        new DOMMatrix()
          .translateSelf(texture.x ?? 0, texture.y ?? 0)
          .rotateSelf(texture.angle)
          .scaleSelf(texture.scale),
      );
      return pattern;
    }
  }
  const gradient = style.fillGradient;
  if (gradient && gradient.stops.length >= 2) {
    const { from, to } = gradient;
    const paint =
      gradient.type === "radial"
        ? ctx.createRadialGradient(
            from.x,
            from.y,
            0,
            from.x,
            from.y,
            Math.hypot(to.x - from.x, to.y - from.y),
          )
        : ctx.createLinearGradient(from.x, from.y, to.x, to.y);
    for (const stop of gradient.stops) {
      paint.addColorStop(Math.min(1, Math.max(0, stop.offset)), stop.color);
    }
    return paint;
  }
  return fill;
}

/** Izgara çizgileri arasında en az bu kadar ekran pikseli; sıksa her n. çizgi çizilir. */
const MIN_GRID_PX = 6;

/** Kağıdın üstünde soluk hizalama ızgarası (ekran uzayında, keskin 1 piksellik çizgiler). */
function drawGrid(
  ctx: Context2D,
  size: number,
  scene: { readonly width: number; readonly height: number },
  viewport: Viewport,
  theme: Canvas2DTheme,
) {
  let step = size;
  while (step * viewport.zoom < MIN_GRID_PX) step *= 2;
  ctx.save();
  ctx.beginPath();
  if ((viewport.rotation ?? 0) === 0) {
    const topLeft = worldToScreen(viewport, { x: 0, y: 0 });
    const bottomRight = worldToScreen(viewport, { x: scene.width, y: scene.height });
    for (let x = 0; x <= scene.width + 1e-9; x += step) {
      const sx = Math.round(worldToScreen(viewport, { x, y: 0 }).x) + 0.5;
      ctx.moveTo(sx, topLeft.y);
      ctx.lineTo(sx, bottomRight.y);
    }
    for (let y = 0; y <= scene.height + 1e-9; y += step) {
      const sy = Math.round(worldToScreen(viewport, { x: 0, y }).y) + 0.5;
      ctx.moveTo(topLeft.x, sy);
      ctx.lineTo(bottomRight.x, sy);
    }
  } else {
    // Döndürülmüş görünümde (v2.11) çizgiler eğiktir; piksele yuvarlamak bir şey kazandırmaz.
    const line = (a: Vec2, b: Vec2) => {
      const sa = worldToScreen(viewport, a);
      const sb = worldToScreen(viewport, b);
      ctx.moveTo(sa.x, sa.y);
      ctx.lineTo(sb.x, sb.y);
    };
    for (let x = 0; x <= scene.width + 1e-9; x += step) {
      line({ x, y: 0 }, { x, y: scene.height });
    }
    for (let y = 0; y <= scene.height + 1e-9; y += step) {
      line({ x: 0, y }, { x: scene.width, y });
    }
  }
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** Editör katmanı ekran uzayında çizilir; böylece tutamaçlar zoom'dan bağımsız boyuttadır. */
/**
 * Hareket yolu: kareleri birleştiren ince çizgi, her karede küçük nokta (sık noktalar = yavaş),
 * anahtarlarda kare işaret, geçerli karede halka.
 */
function drawMotionPath(
  ctx: Context2D,
  path: OverlayMotionPath,
  screen: (p: Vec2) => Vec2,
  theme: Canvas2DTheme,
) {
  const points = path.points.map(screen);
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.accent;
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.handleStroke;
  for (const i of path.keys) {
    const p = points[i];
    if (!p) continue;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    ctx.strokeRect(p.x - 4, p.y - 4, 8, 8);
  }
  const current = path.current === null ? undefined : points[path.current];
  if (current) {
    ctx.beginPath();
    ctx.arc(current.x, current.y, 6, 0, 2 * Math.PI);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawOverlay(ctx: Context2D, overlay: Overlay, viewport: Viewport, theme: Canvas2DTheme) {
  const screen = (p: Vec2) => worldToScreen(viewport, p);
  const line = ({ a, b }: Segment) => {
    const sa = screen(a);
    const sb = screen(b);
    ctx.beginPath();
    ctx.moveTo(sa.x, sa.y);
    ctx.lineTo(sb.x, sb.y);
    ctx.stroke();
  };
  const curve = ([p0, p1, p2, p3]: Cubic) => {
    const [s0, s1, s2, s3] = [screen(p0), screen(p1), screen(p2), screen(p3)];
    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.bezierCurveTo(s1.x, s1.y, s2.x, s2.y, s3.x, s3.y);
    ctx.stroke();
  };

  if (overlay.motionPath) drawMotionPath(ctx, overlay.motionPath, screen, theme);

  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  overlay.highlightedCurves.forEach(curve);

  if (overlay.previewLine) {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    line(overlay.previewLine);
    ctx.restore();
  }

  // Raster fırça izi (v2.0): bırakılınca piksellere basılacak iz, kalınlığı ve rengiyle.
  const paint = overlay.paintStroke;
  if (paint && paint.points.length > 0) {
    ctx.save();
    ctx.lineWidth = Math.max(1, paint.width * viewport.zoom);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = paint.erase ? "rgba(255, 255, 255, 0.75)" : paint.color;
    ctx.beginPath();
    paint.points.forEach((p, i) => {
      const s = screen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    // Tek tıklama: nokta olarak görünsün.
    if (paint.points.length === 1) {
      const s = screen(paint.points[0] as Vec2);
      ctx.lineTo(s.x + 0.01, s.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (overlay.previewPolyline && overlay.previewPolyline.length > 1) {
    ctx.save();
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    overlay.previewPolyline.forEach((p, i) => {
      const s = screen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  const polygon = (points: readonly Vec2[]) => {
    ctx.beginPath();
    points.forEach((p, i) => {
      const s = screen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
  };

  if (overlay.meshLines.length > 0) {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.7;
    overlay.meshLines.forEach(line);
    ctx.restore();
  }

  if (overlay.selectionPolygon) {
    polygon(overlay.selectionPolygon);
    ctx.fillStyle = theme.accentFill;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (const region of overlay.boneRegions) {
    if (!region.selected) drawBoneRegion(ctx, region, screen, viewport.zoom);
  }
  for (const region of overlay.boneRegions) {
    if (region.selected) drawBoneRegion(ctx, region, screen, viewport.zoom);
  }
  if (overlay.boneLinks.length > 0) {
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = theme.accent;
    overlay.boneLinks.forEach(line);
    ctx.restore();
  }
  for (const bone of overlay.bones) drawBone(ctx, bone, screen, theme);
  // Ağırlığı yüksek noktalar üstte kalsın.
  const weighted = [...overlay.weightPoints].sort((a, b) => a.weight - b.weight);
  for (const p of weighted) drawWeightPoint(ctx, p, screen, theme);

  if (overlay.brush) {
    const c = screen(overlay.brush.center);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.x, c.y, overlay.brush.radius * viewport.zoom, 0, 2 * Math.PI);
    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.handleFill;
    ctx.stroke();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = theme.handleStroke;
    ctx.stroke();
    ctx.restore();
  }

  const box = overlay.layerBox;
  if (box) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.accent;
    polygon(box.corners);
    ctx.stroke();
    const [tl, tr] = box.corners;
    if (tl && tr) line({ a: { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 }, b: box.rotateHandle });

    ctx.fillStyle = theme.handleFill;
    for (const corner of box.corners) {
      const s = screen(corner);
      ctx.fillRect(Math.round(s.x) - 3.5, Math.round(s.y) - 3.5, 7, 7);
      ctx.strokeRect(Math.round(s.x) - 3.5, Math.round(s.y) - 3.5, 7, 7);
    }
    const r = screen(box.rotateHandle);
    ctx.beginPath();
    ctx.arc(r.x, r.y, 4.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();

    // Pivot: daire içinde artı.
    const p = screen(box.pivot);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, 2 * Math.PI);
    ctx.moveTo(p.x - 8, p.y);
    ctx.lineTo(p.x + 8, p.y);
    ctx.moveTo(p.x, p.y - 8);
    ctx.lineTo(p.x, p.y + 8);
    ctx.stroke();
  }

  ctx.lineWidth = 1;
  for (const handle of overlay.handles) {
    ctx.strokeStyle = theme.accent;
    line({ a: handle.anchor, b: handle.tip });
    const tip = screen(handle.tip);
    ctx.beginPath();
    ctx.arc(
      tip.x,
      tip.y,
      handle.hover ? CURVE_HANDLE_RADIUS + 1.5 : CURVE_HANDLE_RADIUS,
      0,
      2 * Math.PI,
    );
    ctx.fillStyle = handle.hover ? theme.accent : theme.handleFill;
    ctx.fill();
    ctx.stroke();
  }

  const drawPoint = (p: OverlayPoint) => {
    const s = screen(p);
    const size = p.state === "hover" ? HANDLE_SIZE_HOVER : HANDLE_SIZE;
    const x = Math.round(s.x - size / 2) + 0.5;
    const y = Math.round(s.y - size / 2) + 0.5;
    ctx.fillStyle = p.state === "selected" ? theme.accent : theme.handleFill;
    ctx.strokeStyle = p.state === "normal" ? theme.handleStroke : theme.accent;
    ctx.fillRect(x, y, size, size);
    ctx.strokeRect(x, y, size, size);
  };
  // Seçili ve vurgulu noktalar üstte kalsın.
  for (const p of overlay.points) if (p.state === "normal") drawPoint(p);
  for (const p of overlay.points) if (p.state !== "normal") drawPoint(p);
}

export interface Canvas2DOptions {
  theme?: Canvas2DTheme;
  /** Bir resim yüklendiğinde çağrılır; çağıran yeniden çizim istemeli. */
  onImageLoad?: () => void;
  /**
   * `editor`: çalışma alanı, kağıt gölgesi ve editör katmanıyla. `output`: yalnızca doküman
   * alanı, dışına taşan kısım kırpılır (dışa aktarma ve oynatıcı).
   */
  mode?: "editor" | "output";
  /** `output` modunda zemin rengi; `null` saydam (PNG). Varsayılan: kağıt rengi. */
  background?: string | null;
}

/**
 * Yalnızca editör yardımcıları (ızgara ve araç katmanı), saydam tuvale (v2.8): sahneyi WebGPU
 * çizerken üstteki Canvas2D tuvali bunu çizer.
 */
export function drawEditorOverlay(
  ctx: Context2D,
  scene: ResolvedScene,
  viewport: Viewport,
  overlay: Overlay,
  theme: Canvas2DTheme = DEFAULT_CANVAS_THEME,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(viewport.pixelRatio, 0, 0, viewport.pixelRatio, 0, 0);
  if (overlay.grid) drawGrid(ctx, overlay.grid, scene, viewport, theme);
  drawOverlay(ctx, overlay, viewport, theme);
}

/**
 * Canvas2D renderer. Bağlamı (context) dışarıdan alır ve global DOM'a dokunmaz
 * (resimler `fetch` + `createImageBitmap` ile çözülür); böylece ileride OffscreenCanvas ile
 * bir Worker içinde de çalışabilir.
 */
export function createCanvas2DRenderer(ctx: Context2D, options: Canvas2DOptions = {}): Renderer {
  const theme = options.theme ?? DEFAULT_CANVAS_THEME;
  const output = options.mode === "output";
  const background = options.background === undefined ? theme.paper : options.background;
  const cache = new Map<string, ImageBitmap | Promise<void> | "failed">();
  /** Resmin son kullanıldığı çizim (v2.10.1): kullanılmayanlar önbellekten bırakılır. */
  const lastUse = new Map<string, number>();
  let renders = 0;
  // İçe aktarılmış fırçaların görüntüleri resimlerle aynı önbellekten yüklenir.
  let brushSources: ReadonlyMap<string, string> = new Map();
  const brushes = createBrushImages((id) => {
    const src = brushSources.get(id);
    return src ? images(src) : null;
  });

  const load = (src: string): Promise<void> => {
    const pending = fetch(src)
      .then((response) => response.blob())
      .then((blob) => createImageBitmap(blob))
      .then(
        (bitmap) => {
          cache.set(src, bitmap);
          options.onImageLoad?.();
        },
        () => {
          cache.set(src, "failed");
        },
      );
    cache.set(src, pending);
    return pending;
  };

  // Efektli katmanların ara tuvalleri çizimler arasında yeniden kullanılır.
  const canvases = createScratchPool();

  const images: ImageSource = (src) => {
    lastUse.set(src, renders);
    const cached = cache.get(src);
    if (cached instanceof ImageBitmap) return cached;
    if (cached === undefined) void load(src);
    return null;
  };

  return {
    render(scene, viewport, overlay = EMPTY_OVERLAY, ghosts = []) {
      brushSources = scene.brushes;
      const dpr = viewport.pixelRatio;
      const view = viewMatrix(viewport);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (output) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      } else {
        ctx.fillStyle = theme.workspace;
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      }

      ctx.setTransform(
        dpr * view[0],
        dpr * view[1],
        dpr * view[2],
        dpr * view[3],
        dpr * view[4],
        dpr * view[5],
      );
      if (!output) {
        drawPaper(ctx, scene, theme, viewport);
      } else if (background !== null) {
        // Zemin yalnızca doküman alanına; oynatıcıda dışı boş kalır.
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, scene.width, scene.height);
      }
      // Onion skin: komşu karelerin soluk, renklendirilmiş kopyaları etkin katmanın altında
      // (v2.23; önce sahnenin en altındaydı ve opak bir arka plan onları örtüyordu).
      const under = ghosts.find((g) => g.under !== undefined)?.under;
      const [below, above] = under ? splitSceneAt(scene, under) : [null, scene];
      if (below) drawScene(ctx, below, images, brushes, output, undefined, canvases);
      for (const ghost of ghosts) {
        drawScene(ctx, ghost.scene, images, brushes, output, ghost, canvases);
      }
      drawScene(ctx, above, images, brushes, output, undefined, canvases);

      if (!output) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (overlay.grid) drawGrid(ctx, overlay.grid, scene, viewport, theme);
        drawOverlay(ctx, overlay, viewport, theme);
      }
      // Raster boyamada her darbe yeni bir resimdir: kullanılmayanlar bırakılır.
      for (const src of staleKeys(lastUse, renders, IMAGE_CACHE_LIMIT)) {
        const entry = cache.get(src);
        if (entry instanceof Promise) continue;
        if (entry instanceof ImageBitmap) entry.close();
        cache.delete(src);
        lastUse.delete(src);
      }
      renders++;
    },

    async prepare(scene) {
      const pending: Promise<void>[] = [];
      const sources = [
        ...scene.layers.flatMap((layer) => (layer.kind === "image" ? [layer.src] : [])),
        ...scene.brushes.values(),
        ...scene.textures.values(),
      ];
      for (const src of sources) {
        lastUse.set(src, renders);
        const cached = cache.get(src);
        if (cached === undefined) pending.push(load(src));
        else if (cached instanceof Promise) pending.push(cached);
      }
      await Promise.all(pending);
    },

    hitTest(scene, point, tolerance) {
      return hitTestScene(scene, point, tolerance);
    },
  };
}

/**
 * Katman efektlerinin CSS süzgeci (v2.23): ton, doygunluk, parlaklık, sonra bulanıklık. Efekt
 * yoksa boş metin.
 */
export function colorFilter(effects: LayerEffects | null, blurPixels: number): string {
  const parts: string[] = [];
  const hue = effects?.hue ?? 0;
  if (hue % 360 !== 0) parts.push(`hue-rotate(${hue}deg)`);
  const saturation = effects?.saturation ?? 1;
  if (saturation !== 1) parts.push(`saturate(${Math.max(0, saturation)})`);
  const brightness = effects?.brightness ?? 1;
  if (brightness !== 1) parts.push(`brightness(${Math.max(0, brightness)})`);
  if (blurPixels > 0) parts.push(`blur(${blurPixels}px)`);
  return parts.join(" ");
}

/**
 * Parçacıkları çizer (v2.24), katman koordinatında: nokta dolu daire, kare kendi açısıyla
 * dönen kare, çizgi hız doğrultusunda arkaya uzanan yuvarlak uçlu çizgi. `color` verilirse
 * (onion skin) hepsi o renkte.
 */
export function drawParticles(
  ctx: Context2D,
  shape: ParticleShape,
  particles: readonly Particle[],
  color?: string,
): void {
  if (particles.length === 0) return;
  const base = ctx.globalAlpha;
  const RAD = Math.PI / 180;
  ctx.save();
  ctx.lineCap = "round";
  for (const p of particles) {
    if (p.alpha <= 0 || p.size <= 0) continue;
    ctx.globalAlpha = base * p.alpha;
    const fill = color ?? p.color;
    if (shape === "dot") {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === "square") {
      const c = Math.cos(p.angle * RAD);
      const sn = Math.sin(p.angle * RAD);
      const h = p.size / 2;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(p.x + (-h * c - -h * sn), p.y + (-h * sn + -h * c));
      ctx.lineTo(p.x + (h * c - -h * sn), p.y + (h * sn + -h * c));
      ctx.lineTo(p.x + (h * c - h * sn), p.y + (h * sn + h * c));
      ctx.lineTo(p.x + (-h * c - h * sn), p.y + (-h * sn + h * c));
      ctx.closePath();
      ctx.fill();
    } else {
      const dx = Math.cos(p.angle * RAD) * p.length;
      const dy = Math.sin(p.angle * RAD) * p.length;
      ctx.strokeStyle = fill;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x - dx, p.y - dy);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}
