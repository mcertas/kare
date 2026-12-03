import { useContext } from "react";
import { InFloatingPanel } from "./FloatingPanel";
import { findLayer, setLayerTiming, type DocumentStore, type Layer } from "@kare/core";
import { NumberField } from "./NumberField";

import { t } from "../i18n";
interface LayerTimeFieldsProps {
  store: DocumentStore;
  layer: Layer;
}

/**
 * Katman ayarlarında katlanır "Time" bölümü: katmanın (ve altındakilerin) animasyonunu kaydırma
 * ve hızlandırma/yavaşlatma. Zaman değiştirilmişse bölüm açık başlar.
 */
export function LayerTimeFields({ store, layer }: LayerTimeFieldsProps) {
  const floating = useContext(InFloatingPanel);
  const offset = layer.timing?.offset ?? 0;
  const speed = layer.timing?.speed ?? 1;

  const set = (patch: { offset?: number; speed?: number }, transaction?: string) => {
    const doc = store.getState().doc;
    const now = findLayer(doc, layer.id)?.timing ?? { offset: 0, speed: 1 };
    store.execute(setLayerTiming(doc, layer.id, { ...now, ...patch }), transaction);
  };

  return (
    <details className="effects-section" open={floating || layer.timing !== undefined}>
      <summary>{t("Time")}</summary>
      <div
        className="prop-row"
        title={t(
          "Starts this layer's animation (and its children's) this many frames later. Negative: earlier.",
        )}
      >
        <span className="prop-label">{t("Offset")}</span>
        <NumberField
          className="axis-field"
          label={t("fr")}
          value={offset}
          min={-100000}
          max={100000}
          onCommit={(value, tx) => set({ offset: Math.round(value) }, tx)}
        />
      </div>
      <div
        className="prop-row"
        title={t(
          "Plays this layer's animation faster or slower: 50% is half speed, 200% twice as fast.",
        )}
      >
        <span className="prop-label">{t("Speed")}</span>
        <NumberField
          className="axis-field"
          label="%"
          value={Math.round(speed * 1000) / 10}
          min={1}
          max={10000}
          onCommit={(value, tx) => {
            if (value > 0) set({ speed: value / 100 }, tx);
          }}
        />
      </div>
    </details>
  );
}
