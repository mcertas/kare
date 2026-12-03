import { useContext } from "react";
import { InFloatingPanel } from "./FloatingPanel";
import { setLayerParallax, type DocumentStore, type Layer } from "@kare/core";
import { NumberField } from "./NumberField";

import { t } from "../i18n";
interface LayerDepthFieldsProps {
  store: DocumentStore;
  layer: Layer;
}

/**
 * Katman ayarlarında katlanır "Depth" bölümü (v1.10): kamera hareketinin katmana etkisi
 * (parallax). Derinlik ayarlıysa bölüm açık başlar.
 */
export function LayerDepthFields({ store, layer }: LayerDepthFieldsProps) {
  const floating = useContext(InFloatingPanel);
  const parallax = layer.parallax ?? 1;
  return (
    <details className="effects-section" open={floating || layer.parallax !== undefined}>
      <summary>{t("Depth")}</summary>
      <div
        className="prop-row"
        title={t(
          "How much the camera moves this layer (and its children): 100% moves with the camera, 50% half as much (far background), 0% stays fixed on the screen (titles), more than 100% moves more (close foreground).",
        )}
      >
        <span className="prop-label">{t("Parallax")}</span>
        <NumberField
          className="axis-field"
          label="%"
          value={Math.round(parallax * 1000) / 10}
          min={-1000}
          max={1000}
          onCommit={(value, tx) =>
            store.execute(setLayerParallax(store.getState().doc, layer.id, value / 100), tx)
          }
        />
      </div>
      <p className="hint">
        {t(
          "Only matters when the camera moves (Camera tool, 4). 0% keeps the layer fixed on the screen.",
        )}
      </p>
    </details>
  );
}
