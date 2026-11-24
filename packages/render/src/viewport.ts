import type { Mat2D, Rect, Vec2 } from "@kare/geometry";

/**
 * Tuvalin kamerası. Ekran koordinatları CSS pikselidir ve tuvalin sol üstünden ölçülür.
 * Dünya → ekran: `ekran = R(rotation) · dünya · zoom + pan` (v2.11: görünüm döndürülebilir).
 * Döndürme yalnızca editörün görünümüdür; dokümana ve çıktıya etkisi yoktur.
 */
export interface Viewport {
  /** Tuvalin CSS piksel boyutu. */
  readonly width: number;
  readonly height: number;
  /** Cihaz piksel oranı (retina ekranlarda 2). */
  readonly pixelRatio: number;
  /** Dünya orijininin ekrandaki konumu. */
  readonly panX: number;
  readonly panY: number;
  readonly zoom: number;
  /** Görünümün döndürülmesi, radyan (ekranda saat yönü pozitif); yoksa 0. */
  readonly rotation?: number;
}

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 64;

/** Döndürürken bu açıların (90°'nin katları) bu kadar yakınına gelince oraya yapışılır. */
export const ROTATION_SNAP = (5 * Math.PI) / 180;

function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** Açıyı (-π, π] aralığına getirir. */
export function normalizeAngle(angle: number): number {
  const turn = 2 * Math.PI;
  let a = angle % turn;
  if (a <= -Math.PI) a += turn;
  if (a > Math.PI) a -= turn;
  // -0 yerine 0: görünümde "-0°" yazmasın.
  return a === 0 ? 0 : a;
}

/** Açı 90°'nin bir katına `ROTATION_SNAP`'ten yakınsa o kata yapışır. */
export function snapRotation(angle: number, tolerance = ROTATION_SNAP): number {
  const quarter = Math.PI / 2;
  const nearest = Math.round(angle / quarter) * quarter;
  return normalizeAngle(Math.abs(angle - nearest) <= tolerance ? nearest : angle);
}

export function createViewport(width: number, height: number, pixelRatio = 1): Viewport {
  return { width, height, pixelRatio, panX: 0, panY: 0, zoom: 1, rotation: 0 };
}

export function viewMatrix(v: Viewport): Mat2D {
  const r = v.rotation ?? 0;
  if (r === 0) return [v.zoom, 0, 0, v.zoom, v.panX, v.panY];
  const c = Math.cos(r) * v.zoom;
  const s = Math.sin(r) * v.zoom;
  return [c, s, -s, c, v.panX, v.panY];
}

export function worldToScreen(v: Viewport, p: Vec2): Vec2 {
  const r = v.rotation ?? 0;
  if (r === 0) return { x: p.x * v.zoom + v.panX, y: p.y * v.zoom + v.panY };
  const c = Math.cos(r) * v.zoom;
  const s = Math.sin(r) * v.zoom;
  return { x: c * p.x - s * p.y + v.panX, y: s * p.x + c * p.y + v.panY };
}

export function screenToWorld(v: Viewport, p: Vec2): Vec2 {
  const r = v.rotation ?? 0;
  const x = (p.x - v.panX) / v.zoom;
  const y = (p.y - v.panY) / v.zoom;
  if (r === 0) return { x, y };
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: c * x + s * y, y: -s * x + c * y };
}

export function panBy(v: Viewport, dx: number, dy: number): Viewport {
  return { ...v, panX: v.panX + dx, panY: v.panY + dy };
}

/** `anchor` dünya noktası ekranda `screenPoint`'e düşecek biçimde kaydırır. */
function pinWorldPoint(v: Viewport, anchor: Vec2, screenPoint: Vec2): Viewport {
  const at = worldToScreen({ ...v, panX: 0, panY: 0 }, anchor);
  return { ...v, panX: screenPoint.x - at.x, panY: screenPoint.y - at.y };
}

/** Yakınlaştırır; imlecin altındaki dünya noktası ekranda yerinde kalır. */
export function zoomAt(v: Viewport, screenPoint: Vec2, factor: number): Viewport {
  const anchor = screenToWorld(v, screenPoint);
  return pinWorldPoint({ ...v, zoom: clampZoom(v.zoom * factor) }, anchor, screenPoint);
}

/** Görünümü `screenPoint` çevresinde `angle` radyan döndürür (o nokta yerinde kalır). */
export function rotateAt(v: Viewport, screenPoint: Vec2, angle: number): Viewport {
  return setRotation(v, (v.rotation ?? 0) + angle, screenPoint);
}

/**
 * Görünümün açısını `rotation` yapar; `screenPoint` (verilmezse tuvalin ortası) altındaki dünya
 * noktası yerinde kalır.
 */
export function setRotation(v: Viewport, rotation: number, screenPoint?: Vec2): Viewport {
  const center = screenPoint ?? { x: v.width / 2, y: v.height / 2 };
  const anchor = screenToWorld(v, center);
  return pinWorldPoint({ ...v, rotation: normalizeAngle(rotation) }, anchor, center);
}

/**
 * Dikdörtgeni kenar boşluğu bırakarak ekrana sığdırır ve ortalar. Görünüm döndürülmüşse
 * dikdörtgenin döndürülmüş hâli sığdırılır.
 */
export function fitRect(v: Viewport, rect: Rect, padding = 40): Viewport {
  const availableW = Math.max(1, v.width - padding * 2);
  const availableH = Math.max(1, v.height - padding * 2);
  const r = v.rotation ?? 0;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  const w = rect.width * c + rect.height * s;
  const h = rect.width * s + rect.height * c;
  const zoom = clampZoom(Math.min(availableW / w, availableH / h));
  return pinWorldPoint(
    { ...v, zoom },
    { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
    { x: v.width / 2, y: v.height / 2 },
  );
}

/** Tuval boyutu değişince görünümün merkezini sabit tutar. */
export function resizeViewport(
  v: Viewport,
  width: number,
  height: number,
  pixelRatio: number,
): Viewport {
  return {
    ...v,
    width,
    height,
    pixelRatio,
    panX: v.panX + (width - v.width) / 2,
    panY: v.panY + (height - v.height) / 2,
  };
}
