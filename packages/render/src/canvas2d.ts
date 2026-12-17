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
import type { Vec2 } from "@kare/geometry";
import { IMAGE_CACHE_LIMIT, staleKeys } from "./image-cache";
import { freshImage } from "./fresh-images";
import { drawImageMesh } from "./image-mesh";
import { createScratchCanvas, scratchContext, type ScratchCanvas } from "./scratch-canvas";
import { createBrushImages, shapeDualStamps, shapeStamps, type BrushImages } from "./brushes";
import { createGrainImages, drawBrushStamps, type GrainImages } from "./grain";
import { splitSceneAt, type Renderer } from "./renderer";
import { viewMatrix, type Viewport } from "./viewport";
import { drawGrid, drawOverlay } from "./canvas2d-overlay";
import { drawPerspective } from "./perspective-overlay";
import { type Context2D, type Canvas2DTheme, DEFAULT_CANVAS_THEME } from "./canvas2d-theme";
export { DEFAULT_CANVAS_THEME } from "./canvas2d-theme";
export type { Canvas2DTheme } from "./canvas2d-theme";

export { weightColor, drawEditorOverlay } from "./canvas2d-overlay";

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
  grains: GrainImages,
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
          // İkili fırçanın ikinci ucu (v2.26) yalnızca biçimdir: siyahla renklendirilir.
          const dual = brush.settings.dual;
          const dualImage = dual ? brushes.tinted(dual.brushId, "#000000") : null;
          drawBrushStamps(ctx, shapeStamps(shape, scene.frame), image, ctx.globalAlpha, {
            grain: brush.settings.grain,
            grains,
            dual:
              dual && dualImage
                ? { stamps: shapeDualStamps(shape, scene.frame), image: dualImage, mode: dual.mode }
                : null,
          });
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
  // Fırça dokuları (v2.26): dokümanın dokuları da resimlerle aynı önbellekten.
  let textureSources: ReadonlyMap<string, string> = new Map();
  const grains = createGrainImages((id) => {
    const src = textureSources.get(id);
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
    return cached === "failed" ? null : freshImage(src);
  };

  return {
    render(scene, viewport, overlay = EMPTY_OVERLAY, ghosts = []) {
      brushSources = scene.brushes;
      textureSources = scene.textures;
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
      if (below) drawScene(ctx, below, images, brushes, grains, output, undefined, canvases);
      for (const ghost of ghosts) {
        drawScene(ctx, ghost.scene, images, brushes, grains, output, ghost, canvases);
      }
      drawScene(ctx, above, images, brushes, grains, output, undefined, canvases);

      if (!output) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (overlay.grid) drawGrid(ctx, overlay.grid, scene, viewport, theme);
        if (overlay.perspective) {
          drawPerspective(ctx, overlay.perspective, scene, viewport, theme);
        }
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
