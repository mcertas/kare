import type { Cubic, Rect, Segment, Vec2 } from "@kare/geometry";

export type OverlayPointState = "normal" | "selected" | "hover";

export interface OverlayPoint extends Vec2 {
  readonly state: OverlayPointState;
}

/** Bezier kolu: noktadan kol ucuna çizgi ve ucunda tutamaç. */
export interface OverlayHandle {
  readonly anchor: Vec2;
  /** Kol ucunun dünya konumu. */
  readonly tip: Vec2;
  readonly hover: boolean;
}

/**
 * Editörün sahnenin üstüne çizdiği yardımcılar (nokta tutamaçları, vurgular, seçim kutusu).
 * Dokümana ait değildir, dışa aktarmada çizilmez. Koordinatlar dünya koordinatıdır;
 * renderer bunları zoom'dan bağımsız sabit piksel boyutunda çizer.
 */
export interface Overlay {
  readonly points: readonly OverlayPoint[];
  readonly handles: readonly OverlayHandle[];
  readonly highlightedCurves: readonly Cubic[];
  readonly previewLine: Segment | null;
  readonly selectionRect: Rect | null;
}

export const EMPTY_OVERLAY: Overlay = {
  points: [],
  handles: [],
  highlightedCurves: [],
  previewLine: null,
  selectionRect: null,
};
