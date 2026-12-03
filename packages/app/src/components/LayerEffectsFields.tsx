import { useContext } from "react";
import { InFloatingPanel } from "./FloatingPanel";
import {
  BLEND_MODES,
  findLayer,
  setLayerLook,
  type BlendMode,
  type DocumentStore,
  type Layer,
  type LayerEffects,
  type LayerShadow,
} from "@kare/core";
import { ColorSwatch } from "./ColorPicker";
import { NumberField } from "./NumberField";

import { msg, t } from "../i18n";
interface LayerEffectsFieldsProps {
  store: DocumentStore;
  layer: Layer;
}

const BLEND_LABELS: Record<BlendMode, string> = {
  normal: msg("Normal"),
  multiply: msg("Multiply"),
  screen: msg("Screen"),
  overlay: msg("Overlay"),
  darken: msg("Darken"),
  lighten: msg("Lighten"),
  add: msg("Add"),
};

const DEFAULT_SHADOW: LayerShadow = { x: 4, y: 4, blur: 6, color: "#000000", opacity: 0.5 };

/**
 * Katman ayarlarında katlanır "Effects" bölümü: karışım modu, gölge, bulanıklık ve hareket
 * bulanıklığı. Bir efekt açıksa bölüm açık başlar.
 */
export function LayerEffectsFields({ store, layer }: LayerEffectsFieldsProps) {
  const floating = useContext(InFloatingPanel);
  const effects: LayerEffects = layer.effects ?? {};
  const blend = layer.blend ?? "normal";
  const active = blend !== "normal" || layer.effects !== undefined;

  // Değerler her zaman en güncel dokümandan okunur (canlı alanlar art arda yazar).
  const current = () => {
    const doc = store.getState().doc;
    return { doc, effects: findLayer(doc, layer.id)?.effects ?? {} };
  };
  const setEffects = (patch: Partial<LayerEffects>, transaction?: string) => {
    const { doc, effects: now } = current();
    store.execute(setLayerLook(doc, layer.id, { effects: { ...now, ...patch } }), transaction);
  };
  const setShadow = (patch: Partial<LayerShadow>, transaction?: string) => {
    const shadow = current().effects.shadow ?? DEFAULT_SHADOW;
    setEffects({ shadow: { ...shadow, ...patch } }, transaction);
  };

  return (
    <details className="effects-section" open={floating || active}>
      <summary>{t("Effects")}</summary>
      <div className="prop-row">
        <span className="prop-label">{t("Blend")}</span>
        <select
          className="prop-wide"
          value={blend}
          aria-label={t("Blend mode")}
          title={t("How this layer mixes with the layers below it")}
          onChange={(e) =>
            store.execute(
              setLayerLook(store.getState().doc, layer.id, {
                blend: e.target.value as BlendMode,
              }),
            )
          }
        >
          {BLEND_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {t(BLEND_LABELS[mode])}
            </option>
          ))}
        </select>
      </div>
      <label className="check-row" title={t("A soft drop shadow behind the layer")}>
        <input
          type="checkbox"
          checked={effects.shadow !== undefined}
          onChange={(e) => setEffects({ shadow: e.target.checked ? DEFAULT_SHADOW : undefined })}
        />

        {t("Shadow")}
      </label>
      {effects.shadow && (
        <>
          <div className="prop-row">
            <span className="prop-label">{t("Offset")}</span>
            <NumberField
              className="axis-field"
              label="X"
              value={effects.shadow.x}
              min={-10000}
              max={10000}
              onCommit={(x, tx) => setShadow({ x }, tx)}
            />
            <NumberField
              className="axis-field"
              label="Y"
              value={effects.shadow.y}
              min={-10000}
              max={10000}
              onCommit={(y, tx) => setShadow({ y }, tx)}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">{t("Softness")}</span>
            <NumberField
              className="axis-field"
              label=""
              value={effects.shadow.blur}
              min={0}
              max={1000}
              onCommit={(blur, tx) => setShadow({ blur }, tx)}
            />
            <NumberField
              className="axis-field"
              label="%"
              value={Math.round(effects.shadow.opacity * 100)}
              min={0}
              max={100}
              onCommit={(value, tx) => setShadow({ opacity: value / 100 }, tx)}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">{t("Color")}</span>
            <ColorSwatch
              label={t("Shadow")}
              value={effects.shadow.color}
              onChange={(color, tx) => {
                if (color) setShadow({ color }, tx);
              }}
            />
          </div>
        </>
      )}
      <div className="prop-row">
        <span className="prop-label">{t("Blur")}</span>
        <NumberField
          className="axis-field"
          label=""
          value={effects.blur ?? 0}
          min={0}
          max={1000}
          onCommit={(blur, tx) => setEffects({ blur: blur > 0 ? blur : undefined }, tx)}
        />
      </div>
      <div
        className="prop-row"
        title={t(
          "Draws the layer at its earlier frames behind it, fading out: a trail for fast moves",
        )}
      >
        <span className="prop-label">{t("Motion blur")}</span>
        <NumberField
          className="axis-field"
          label={t("fr")}
          value={effects.motionBlur ?? 0}
          min={0}
          max={30}
          onCommit={(frames, tx) =>
            setEffects({ motionBlur: frames > 0 ? Math.round(frames) : undefined }, tx)
          }
        />
      </div>
    </details>
  );
}
