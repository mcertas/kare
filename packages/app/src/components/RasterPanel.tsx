import {
  addRasterDrawing,
  deleteRasterDrawing,
  rasterDrawingAt,
  type DocumentStore,
  type KareDocument,
  type RasterLayer,
} from "@kare/core";
import { askConfirm } from "./ConfirmDialog";
import { PanelSection } from "./PanelSection";

interface RasterPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: RasterLayer;
  /** Etkin katmanın karesi. */
  frame: number;
}

/** Raster katmanı (v2.0): bu karedeki çizim ve kare kare çizim düğmeleri. */
export function RasterPanel({ doc, store, layer, frame }: RasterPanelProps) {
  const drawingId = rasterDrawingAt(doc, layer.id, frame);
  const index = layer.drawings.findIndex((d) => d.id === drawingId);
  // Görünen çizimin başladığı kare: kanalda bu kareye kadar onu gösteren son anahtar.
  const keys = doc.animation.switches[layer.id]?.keys ?? [];
  const since = [...keys].reverse().find((k) => k.frame <= frame && k.value === drawingId)?.frame;

  const add = (copyCurrent: boolean) =>
    store.execute(addRasterDrawing(store.getState().doc, layer.id, frame, { copyCurrent }).command);

  const remove = async () => {
    if (drawingId === null) return;
    const ok = await askConfirm(
      "Delete this drawing? The frames that showed it show the drawing before it.",
      { confirm: "Delete drawing" },
    );
    if (ok) store.execute(deleteRasterDrawing(store.getState().doc, layer.id, drawingId));
  };

  return (
    <PanelSection id="raster" title="Raster">
      <p className="hint">
        {drawingId === null
          ? "No drawing yet: paint with Paint Brush (5) to start one on this frame."
          : `Drawing ${index + 1} of ${layer.drawings.length}${
              since === undefined ? "" : `, shown from frame ${since}`
            }. Each drawing stays until the next one on the timeline.`}
      </p>
      <p className="hint">
        {layer.width} × {layer.height} pixels. Paint Brush (5) uses the line color; Raster Eraser
        (6) erases.
      </p>
      <div className="button-grid">
        <button
          type="button"
          title="Start an empty drawing on this frame (frame-by-frame animation)"
          onClick={() => add(false)}
        >
          New drawing
        </button>
        <button
          type="button"
          title="Start a copy of the visible drawing on this frame, to change it a little"
          onClick={() => add(true)}
        >
          Duplicate drawing
        </button>
      </div>
      <button
        type="button"
        className="wide"
        disabled={drawingId === null}
        onClick={() => void remove()}
      >
        Delete drawing
      </button>
    </PanelSection>
  );
}
