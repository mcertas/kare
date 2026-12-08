// Canvas2D editör kaplamaları (canvas2d.ts'ten ayrıldı): noktalar ve kollar, kemikler, iğneler,
// kemik bölgeleri, ağırlık noktaları, ızgara ve hareket yolu. Sahnenin üstüne, ekran pikseliyle
// çizilir; dışa aktarmaya girmez.

import {
  polylineDualStamps,
  polylineStamps,
  type Overlay,
  type OverlayPaintStroke,
  type OverlayBone,
  type OverlayMotionPath,
  type OverlayBoneRegion,
  type OverlayWeightPoint,
  type OverlayPoint,
  type ResolvedScene,
} from "@kare/core";
import type { Cubic, Segment, Vec2 } from "@kare/geometry";

import { createBrushImages, type BrushImage } from "./brushes";
import { createGrainImages, drawBrushStamps } from "./grain";
import { createScratchCanvas, scratchContext, type ScratchCanvas } from "./scratch-canvas";
import { viewMatrix, worldToScreen, type Viewport } from "./viewport";
import { drawPerspective } from "./perspective-overlay";
import { startWetProgress, stampWetStroke, type WetOptions, type WetProgress } from "./wet";
import { type Context2D, type Canvas2DTheme, DEFAULT_CANVAS_THEME } from "./canvas2d-theme";

/**
 * Fırçalı raster izinin önizlemesinde içe aktarılmış fırçaların görüntüleri (v2.26). Kaplama
 * eşzamanlı çizildiği için görüntü arkada yüklenir; yüklenene kadar iz düz çizgiyle görünür
 * (kalem her kıpırdadığında yeniden çizilir).
 */
const overlaySources = new Map<string, string>();
const overlayBitmaps = new Map<string, ImageBitmap | "loading" | "failed">();
const overlayBrushes = createBrushImages((id) => overlayBitmap(overlaySources.get(id)));
const overlayGrains = createGrainImages((id) => overlayBitmap(overlaySources.get(id)));

/** Görüntüyü arkada yükler; hazırsa bitmap. */
function overlayBitmap(src: string | undefined): ImageBitmap | null {
  if (!src) return null;
  const hit = overlayBitmaps.get(src);
  if (hit === undefined) {
    overlayBitmaps.set(src, "loading");
    void fetch(src)
      .then((r) => r.blob())
      .then((blob) => createImageBitmap(blob))
      .then(
        (bitmap) => overlayBitmaps.set(src, bitmap),
        () => overlayBitmaps.set(src, "failed"),
      );
  }
  return hit instanceof ImageBitmap ? hit : null;
}

/** Fırçalı izi bırakınca basılacak damgalarla çizer; görüntü hazır değilse `false`. */
function drawBrushedPaint(
  ctx: Context2D,
  paint: OverlayPaintStroke,
  screen: (p: Vec2) => Vec2,
  zoom: number,
): boolean {
  const brush = paint.brush;
  if (!brush) return false;
  if (brush.src) {
    // Aynı kimlikle başka görüntü gelirse (fırça değişti) önbellek yenilensin.
    if (overlaySources.get(brush.id) !== brush.src) overlayBrushes.forget(brush.id);
    overlaySources.set(brush.id, brush.src);
  }
  const grainId = brush.settings.grain?.textureId;
  if (grainId && brush.grainSrc) overlaySources.set(grainId, brush.grainSrc);
  const dual = brush.settings.dual;
  if (dual && brush.dualSrc) overlaySources.set(dual.brushId, brush.dualSrc);
  const dualImage = dual ? overlayBrushes.tinted(dual.brushId, "#000000") : null;
  const color = paint.erase ? "#ffffff" : paint.color;
  const image: BrushImage | null = brush.settings.tint
    ? overlayBrushes.tinted(brush.id, color)
    : overlayBrushes.tip(brush.id);
  if (!image) return false;
  const points = paint.points.map((p, i) => ({
    ...screen(p),
    scale: brush.scales[i] ?? brush.scales.at(-1) ?? 1,
  }));
  const stamps = polylineStamps(points, paint.width * zoom, brush.settings, brush.seed);
  ctx.save();
  if (paint.erase) ctx.globalAlpha = 0.75;
  drawBrushStamps(ctx, stamps, image, ctx.globalAlpha, {
    grain: brush.settings.grain,
    grains: overlayGrains,
    dual:
      dual && dualImage
        ? {
            stamps: polylineDualStamps(points, paint.width * zoom, brush.settings, brush.seed),
            image: dualImage,
            mode: dual.mode,
          }
        : null,
  });
  ctx.restore();
  return true;
}

/** Islak boya önizlemesinin çalışma tuvali (çizimin kopyası; gerekince büyür). */
let wetCanvas: ScratchCanvas | null = null;

/** Önizlemesi sürmekte olan ıslak iz: kaç damgası basıldı ve karışımın durumu. */
let wetSession: {
  key: string;
  count: number;
  lastX: number;
  lastY: number;
  progress: WetProgress;
} | null = null;

/**
 * Islak boya ve Smudge önizlemesi (v2.26): görünen çizimin kopyasına iz, bırakınca basılacağı
 * hesapla basılır ve izin kapladığı kısım katmanın yerine çizilir. Çizimin resmi ya da fırça
 * görüntüsü henüz yüklenmediyse `false` (düz önizlemeye düşülür).
 */
function drawWetPreview(ctx: Context2D, paint: OverlayPaintStroke, viewport: Viewport): boolean {
  const wet = paint.wet;
  const brush = paint.brush;
  if (!wet || !brush || wet.width <= 0 || wet.height <= 0) return false;
  const drawing = wet.src ? overlayBitmap(wet.src) : null;
  if (wet.src && !drawing) return false;
  if (brush.src) {
    if (overlaySources.get(brush.id) !== brush.src) overlayBrushes.forget(brush.id);
    overlaySources.set(brush.id, brush.src);
  }
  const settings = brush.settings;
  const grainId = settings.grain?.textureId;
  if (grainId && brush.grainSrc) overlaySources.set(grainId, brush.grainSrc);
  const dual = settings.dual;
  if (dual && brush.dualSrc) overlaySources.set(dual.brushId, brush.dualSrc);
  const shape = overlayBrushes.tinted(brush.id, "#000000");
  if (!shape) return false;
  if (!wetCanvas || wetCanvas.width < wet.width || wetCanvas.height < wet.height) {
    wetCanvas = createScratchCanvas(
      Math.max(wet.width, wetCanvas?.width ?? 0),
      Math.max(wet.height, wetCanvas?.height ?? 0),
    );
  }
  const work = wetCanvas && scratchContext(wetCanvas, { willReadFrequently: true });
  if (!wetCanvas || !work) return false;
  work.setTransform(1, 0, 0, 1, 0, 0);
  work.globalCompositeOperation = "source-over";
  work.globalAlpha = 1;
  const stamps = polylineStamps(wet.points, wet.size, settings, brush.seed);
  const dualImage = dual ? overlayBrushes.tinted(dual.brushId, "#000000") : null;
  const options: WetOptions = {
    color: paint.color,
    spacing: settings.spacing,
    size: wet.size,
    ...(settings.wet && wet.smudge === undefined ? { wet: settings.wet } : {}),
    ...(wet.smudge !== undefined ? { smudge: wet.smudge } : {}),
    grain: settings.grain,
    grains: overlayGrains,
    dual:
      dual && dualImage
        ? {
            stamps: polylineDualStamps(wet.points, wet.size, settings, brush.seed),
            image: dualImage,
            mode: dual.mode,
          }
        : null,
  };
  // Uzun izde her harekette bütün izi yeniden basmak yavaştı (600 damga ~1 sn): aynı izin önceki
  // damgaları değişmediyse yalnızca yenileri basılır. İncelme (taper) bütün izin uzunluğuna,
  // kâğıt dokusu ve ikili fırça bütün izin maskesine bağlı olduğu için onlarda baştan basılır.
  const key = JSON.stringify([
    wet.src ?? "",
    wet.width,
    wet.height,
    wet.size,
    wet.smudge ?? null,
    paint.color,
    brush.id,
    brush.seed,
    settings,
  ]);
  const incremental =
    settings.taperStart === 0 &&
    settings.taperEnd === 0 &&
    !(settings.grain && settings.grain.mode === "paper") &&
    !dual;
  const session = wetSession;
  const last = session && session.count > 0 ? stamps[session.count - 1] : undefined;
  const resume =
    incremental &&
    session !== null &&
    session.key === key &&
    session.count <= stamps.length &&
    (session.count === 0 ||
      (last !== undefined && last.x === session.lastX && last.y === session.lastY));
  if (resume) {
    stampWetStroke(work, stamps.slice(session.count), shape, options, session.progress);
  } else {
    work.clearRect(0, 0, wet.width, wet.height);
    if (drawing) work.drawImage(drawing, 0, 0, wet.width, wet.height);
    const progress = incremental
      ? startWetProgress(work, options, wet.width, wet.height)
      : undefined;
    stampWetStroke(work, stamps, shape, options, progress);
    wetSession = progress ? { key, count: 0, lastX: 0, lastY: 0, progress } : null;
  }
  const end = stamps[stamps.length - 1];
  if (wetSession && end) {
    wetSession.count = stamps.length;
    wetSession.lastX = end.x;
    wetSession.lastY = end.y;
  }
  if (stamps.length === 0) return true;
  // İzin kapladığı kısım (katman pikseli), katmanın dünyadaki yerine.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const st of stamps) {
    minX = Math.min(minX, st.x - st.size);
    minY = Math.min(minY, st.y - st.size);
    maxX = Math.max(maxX, st.x + st.size);
    maxY = Math.max(maxY, st.y + st.size);
  }
  const x0 = Math.max(0, Math.floor(minX));
  const y0 = Math.max(0, Math.floor(minY));
  const x1 = Math.min(wet.width, Math.ceil(maxX));
  const y1 = Math.min(wet.height, Math.ceil(maxY));
  if (x1 <= x0 || y1 <= y0) return true;
  const [va, vb, vc, vd, ve, vf] = viewMatrix(viewport);
  const [la, lb, lc, ld, le, lf] = wet.matrix;
  ctx.save();
  ctx.transform(va, vb, vc, vd, ve, vf);
  ctx.transform(la, lb, lc, ld, le, lf);
  ctx.drawImage(wetCanvas, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
  return true;
}

/** Ekran pikseli cinsinden tutamaç boyutları. */
export const HANDLE_SIZE = 7;

export const HANDLE_SIZE_HOVER = 9;

export const CURVE_HANDLE_RADIUS = 3.5;

/** Kemiğin ekrandaki en geniş yeri: boyunun %16'sı, en fazla bu kadar piksel. */
export const BONE_MAX_WIDTH = 9;

export const BONE_ORIGIN_RADIUS = 3.5;

/** Seçili kemiğin uç tutamağının yarıçapı (v2.6), ekran pikseli. */
export const BONE_TIP_RADIUS = 4.5;

/**
 * Kemik: başlangıçta küçük bir daire, oradan uca incelen baklava. Seçili kemik vurgu
 * rengiyle, üzerine gelinen kalın kenarla, önizleme kesik çizgiyle çizilir.
 */
export function drawBone(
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
export function drawPin(ctx: Context2D, o: Vec2, bone: OverlayBone, theme: Canvas2DTheme) {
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
export function drawBoneRegion(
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

export const WEIGHT_POINT_RADIUS = 4;

export function drawWeightPoint(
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

/** Izgara çizgileri arasında en az bu kadar ekran pikseli; sıksa her n. çizgi çizilir. */
export const MIN_GRID_PX = 6;

/** Kağıdın üstünde soluk hizalama ızgarası (ekran uzayında, keskin 1 piksellik çizgiler). */
export function drawGrid(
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
export function drawMotionPath(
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

export function drawOverlay(
  ctx: Context2D,
  overlay: Overlay,
  viewport: Viewport,
  theme: Canvas2DTheme,
) {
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
  if (
    paint &&
    paint.points.length > 0 &&
    !drawWetPreview(ctx, paint, viewport) &&
    !drawBrushedPaint(ctx, paint, screen, viewport.zoom)
  ) {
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
  if (overlay.perspective) drawPerspective(ctx, overlay.perspective, scene, viewport, theme);
  drawOverlay(ctx, overlay, viewport, theme);
}
