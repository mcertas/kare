import type { Mat2D, Vec2 } from "@kare/geometry";

/**
 * Tuvalin kamerası. Ekran koordinatları CSS pikselidir ve tuvalin sol üstünden ölçülür.
 * Dünya → ekran: `ekran = dünya * zoom + pan`.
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
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 64;

function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function createViewport(width: number, height: number, pixelRatio = 1): Viewport {
  return { width, height, pixelRatio, panX: 0, panY: 0, zoom: 1 };
}

export function viewMatrix(v: Viewport): Mat2D {
  return [v.zoom, 0, 0, v.zoom, v.panX, v.panY];
}

export function worldToScreen(v: Viewport, p: Vec2): Vec2 {
  return { x: p.x * v.zoom + v.panX, y: p.y * v.zoom + v.panY };
}

export function screenToWorld(v: Viewport, p: Vec2): Vec2 {
  return { x: (p.x - v.panX) / v.zoom, y: (p.y - v.panY) / v.zoom };
}

export function panBy(v: Viewport, dx: number, dy: number): Viewport {
  return { ...v, panX: v.panX + dx, panY: v.panY + dy };
}

/** Yakınlaştırır; imlecin altındaki dünya noktası ekranda yerinde kalır. */
export function zoomAt(v: Viewport, screenPoint: Vec2, factor: number): Viewport {
  const zoom = clampZoom(v.zoom * factor);
  const anchor = screenToWorld(v, screenPoint);
  return {
    ...v,
    zoom,
    panX: screenPoint.x - anchor.x * zoom,
    panY: screenPoint.y - anchor.y * zoom,
  };
}

/** Dikdörtgeni kenar boşluğu bırakarak ekrana sığdırır ve ortalar. */
export function fitRect(v: Viewport, rect: Rect, padding = 40): Viewport {
  const availableW = Math.max(1, v.width - padding * 2);
  const availableH = Math.max(1, v.height - padding * 2);
  const zoom = clampZoom(Math.min(availableW / rect.width, availableH / rect.height));
  return {
    ...v,
    zoom,
    panX: v.width / 2 - (rect.x + rect.width / 2) * zoom,
    panY: v.height / 2 - (rect.y + rect.height / 2) * zoom,
  };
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
