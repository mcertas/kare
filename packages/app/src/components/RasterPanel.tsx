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

import { t } from "../i18n";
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
      t("Delete this drawing? The frames that showed it show the drawing before it."),
      { confirm: t("Delete drawing") },
    );
    if (ok) store.execute(deleteRasterDrawing(store.getState().doc, layer.id, drawingId));
  };

  return (
    <PanelSection id="raster" title={t("Raster")}>
      <p className="hint">
        {drawingId === null
          ? t("No drawing yet: paint with Paint Brush (5) to start one on this frame.")
          : since === undefined
            ? t("Drawing {n} of {total}. Each drawing stays until the next one on the timeline.", {
                n: index + 1,
                total: layer.drawings.length,
              })
            : t(
                "Drawing {n} of {total}, shown from frame {frame}. Each drawing stays until the next one on the timeline.",
                { n: index + 1, total: layer.drawings.length, frame: since },
              )}
      </p>
      <p className="hint">
        {t(
          "{width} × {height} pixels. Paint Brush (5) uses the line color; Raster Eraser (6) erases.",
          { width: layer.width, height: layer.height },
        )}
      </p>
      <div className="button-grid">
        <button
          type="button"
          title={t("Start an empty drawing on this frame (frame-by-frame animation)")}
          onClick={() => add(false)}
        >
          {t("New drawing")}
        </button>
        <button
          type="button"
          title={t("Start a copy of the visible drawing on this frame, to change it a little")}
          onClick={() => add(true)}
        >
          {t("Duplicate drawing")}
        </button>
      </div>
      <button
        type="button"
        className="wide"
        disabled={drawingId === null}
        onClick={() => void remove()}
      >
        {t("Delete drawing")}
      </button>
    </PanelSection>
  );
}
