import type { Rect, Segment, Vec2 } from "@kare/geometry";

export type OverlayPointState = "normal" | "selected" | "hover";

export interface OverlayPoint extends Vec2 {
  readonly state: OverlayPointState;
}

/**
 * Editörün sahnenin üstüne çizdiği yardımcılar (nokta tutamaçları, vurgular, seçim kutusu).
 * Dokümana ait değildir, dışa aktarmada çizilmez. Koordinatlar dünya koordinatıdır;
 * renderer bunları zoom'dan bağımsız sabit piksel boyutunda çizer.
 */
export interface Overlay {
  readonly points: readonly OverlayPoint[];
  readonly highlightedSegments: readonly Segment[];
  readonly previewLine: Segment | null;
  readonly selectionRect: Rect | null;
}

export const EMPTY_OVERLAY: Overlay = {
  points: [],
  highlightedSegments: [],
  previewLine: null,
  selectionRect: null,
};
