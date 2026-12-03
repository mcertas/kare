import { useContext } from "react";
import { InFloatingPanel } from "./FloatingPanel";
import {
  centerLayerPivot,
  createId,
  evaluateLayerProperties,
  isLayerTransformAnimated,
  findLayer,
  flattenLayers,
  setFollowPath,
  type DocumentStore,
  type KareDocument,
  type Layer,
} from "@kare/core";
import { NumberField } from "./NumberField";

import { t } from "../i18n";
interface LayerPathFieldsProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: Layer;
  /** Anahtarların yazıldığı kare (katmanın kendi zamanında). */
  frame: number;
  /** İlerlemeyi geçerli kareye yazar (otomatik anahtar). */
  onProgress: (progress: number, transaction?: string) => void;
  /** ◆ / ◇ işareti. */
  keyMark: string;
}

/** Başka vektör katmanlarındaki şekiller: yol olarak seçilebilir. */
function pathChoices(doc: KareDocument, layerId: string) {
  return flattenLayers(doc.layers).flatMap(({ layer }) =>
    layer.type === "vector" && layer.id !== layerId
      ? layer.shapes.map((shape, i) => ({
          value: `${layer.id}/${shape.id}`,
          label: `${layer.name} · shape ${i + 1}`,
          layerId: layer.id,
          shapeId: shape.id,
        }))
      : [],
  );
}

/**
 * Katman ayarlarında katlanır "Path" bölümü: katman başka bir katmandaki şeklin yolunu izler.
 * İlerleme canlandırılır; Orient katmanı yolun yönüne döndürür.
 */
export function LayerPathFields({
  doc,
  store,
  layer,
  frame,
  onProgress,
  keyMark,
}: LayerPathFieldsProps) {
  const floating = useContext(InFloatingPanel);
  const follow = layer.followPath;
  const choices = pathChoices(doc, layer.id);
  const progress = evaluateLayerProperties(doc.animation, layer, frame).path;

  const choose = (value: string) => {
    const current = store.getState().doc;
    const choice = choices.find((c) => c.value === value);
    const now = findLayer(current, layer.id)?.followPath;
    const transaction = createId("tx");
    // Yol seçilince pivot çizimin ortasına alınır (dönme ve ölçek yolda o noktanın etrafında).
    if (choice && !now && !isLayerTransformAnimated(current, layer.id)) {
      store.execute(centerLayerPivot(current, layer.id), transaction);
    }
    store.execute(
      setFollowPath(
        store.getState().doc,
        layer.id,
        choice
          ? {
              layerId: choice.layerId,
              shapeId: choice.shapeId,
              progress: now?.progress ?? 0,
              orient: now?.orient ?? false,
            }
          : null,
      ),
      transaction,
    );
  };

  return (
    <details className="effects-section" open={floating || follow !== undefined}>
      <summary>{t("Path")}</summary>
      <div
        className="prop-row"
        title={t(
          "The center of the layer's drawing travels along this shape's line. Move X / Y shift the layer off the path.",
        )}
      >
        <span className="prop-label">{t("Follow")}</span>
        <select
          className="prop-wide"
          aria-label={t("Follow path")}
          value={follow ? `${follow.layerId}/${follow.shapeId}` : ""}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">{t("None")}</option>
          {choices.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      {choices.length === 0 && !follow && (
        <p className="hint">{t("Draw the path as a shape on another vector layer first.")}</p>
      )}
      {follow && (
        <>
          <div
            className="prop-row"
            title={t(
              "How far along the path: 0% is the first point, 100% the end. Animate it with keys; on a closed path, 150% is one and a half laps.",
            )}
          >
            <span className="prop-label">
              {t("Progress")}
              <span className="key-mark">{keyMark}</span>
            </span>
            <NumberField
              className="axis-field"
              label="%"
              value={Math.round(progress * 1000) / 10}
              min={-100000}
              max={100000}
              onCommit={(value, tx) => onProgress(value / 100, tx)}
            />
          </div>
          <label
            className="check-row"
            title={t("Turn the layer to face the direction of the path")}
          >
            <input
              type="checkbox"
              checked={follow.orient}
              onChange={(e) => {
                const current = store.getState().doc;
                store.execute(
                  setFollowPath(current, layer.id, { ...follow, orient: e.target.checked }),
                );
              }}
            />

            {t("Orient along path")}
          </label>
        </>
      )}
    </details>
  );
}
