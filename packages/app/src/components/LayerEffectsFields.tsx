import { useContext } from "react";
import { InFloatingPanel } from "./FloatingPanel";
import {
  BLEND_MODES,
  clearColorEffect,
  DEFAULT_GLOW,
  DEFAULT_TINT,
  findLayer,
  getChannel,
  setLayerLook,
  setLayerValues,
  type ColorEffectProperty,
  type LayerGlow,
  type LayerTint,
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
  /** Katmanın kendi karesi: renk efektleri bu kareye yazılır (otomatik anahtar, v2.23). */
  frame: number;
  interpolation: string;
  /** Katmanın bu karedeki efektleri (canlandırılmış değerlerle); yoksa kayıtlılar. */
  resolved?: LayerEffects | null;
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
export function LayerEffectsFields({
  store,
  layer,
  frame,
  interpolation,
  resolved,
}: LayerEffectsFieldsProps) {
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
  // Renk efektleri (v2.23): sayısal değerler canlandırılır (0. kare dışında anahtar yazar).
  const shown: LayerEffects = resolved ?? effects;
  const setColorValue = (property: ColorEffectProperty, value: number, transaction?: string) =>
    store.execute(
      setLayerValues(
        store.getState().doc,
        layer.id,
        { [property]: value },
        frame,
        "Layer effects",
        interpolation,
      ),
      transaction,
    );
  const keyMark = (property: ColorEffectProperty) => {
    const channel = getChannel(store.getState().doc.animation, {
      kind: "layer",
      layerId: layer.id,
      property,
    });
    if (!channel) return "";
    return channel.keys.some((k) => k.frame === frame) ? "◆" : "◇";
  };
  const toggleEffect = (property: "tint" | "glow", on: boolean) => {
    if (on) {
      setEffects(property === "tint" ? { tint: DEFAULT_TINT } : { glow: DEFAULT_GLOW });
    } else {
      store.execute(clearColorEffect(store.getState().doc, layer.id, property));
    }
  };
  const setTint = (patch: Partial<LayerTint>, transaction?: string) => {
    const tint = current().effects.tint ?? DEFAULT_TINT;
    setEffects({ tint: { ...tint, ...patch } }, transaction);
  };
  const setGlow = (patch: Partial<LayerGlow>, transaction?: string) => {
    const glow = current().effects.glow ?? DEFAULT_GLOW;
    setEffects({ glow: { ...glow, ...patch } }, transaction);
  };
  const tinted = effects.tint !== undefined || keyMark("tint") !== "";
  const glowing = effects.glow !== undefined || keyMark("glow") !== "";
  const percent = (value: number) => Math.round(value * 100);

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
      <p
        className="effects-subhead"
        title={t("Color effects can be animated: changing them on a frame after 0 adds a key.")}
      >
        {t("Color")}
      </p>
      <div className="prop-row" title={t("Shifts every color around the color wheel")}>
        <span className="prop-label">
          {t("Hue")}
          <span className="key-mark">{keyMark("hue")}</span>
        </span>
        <NumberField
          className="axis-field"
          label="°"
          value={Math.round(shown.hue ?? 0)}
          min={-180}
          max={180}
          onCommit={(hue, tx) => setColorValue("hue", hue, tx)}
        />
      </div>
      <div className="prop-row" title={t("0% is gray, 100% the colors as drawn, more is stronger")}>
        <span className="prop-label">
          {t("Saturation")}
          <span className="key-mark">{keyMark("saturation")}</span>
        </span>
        <NumberField
          className="axis-field"
          label="%"
          value={percent(shown.saturation ?? 1)}
          min={0}
          max={400}
          onCommit={(value, tx) => setColorValue("saturation", value / 100, tx)}
        />
      </div>
      <div
        className="prop-row"
        title={t("0% is black, 100% the colors as drawn, more is brighter")}
      >
        <span className="prop-label">
          {t("Brightness")}
          <span className="key-mark">{keyMark("brightness")}</span>
        </span>
        <NumberField
          className="axis-field"
          label="%"
          value={percent(shown.brightness ?? 1)}
          min={0}
          max={400}
          onCommit={(value, tx) => setColorValue("brightness", value / 100, tx)}
        />
      </div>
      <label
        className="check-row"
        title={t("Paints the layer with one color (a white flash when hit, a silhouette)")}
      >
        <input
          type="checkbox"
          checked={tinted}
          onChange={(e) => toggleEffect("tint", e.target.checked)}
        />
        {t("Tint")}
      </label>
      {tinted && (
        <>
          <div className="prop-row">
            <span className="prop-label">{t("Color")}</span>
            <ColorSwatch
              label={t("Tint")}
              value={shown.tint?.color ?? DEFAULT_TINT.color}
              onChange={(color, tx) => {
                if (color) setTint({ color }, tx);
              }}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">
              {t("Amount")}
              <span className="key-mark">{keyMark("tint")}</span>
            </span>
            <NumberField
              className="axis-field"
              label="%"
              value={percent(shown.tint?.amount ?? 0)}
              min={0}
              max={100}
              onCommit={(value, tx) => setColorValue("tint", value / 100, tx)}
            />
          </div>
        </>
      )}
      <label className="check-row" title={t("A soft colored light around the layer")}>
        <input
          type="checkbox"
          checked={glowing}
          onChange={(e) => toggleEffect("glow", e.target.checked)}
        />
        {t("Glow")}
      </label>
      {glowing && (
        <>
          <div className="prop-row">
            <span className="prop-label">{t("Color")}</span>
            <ColorSwatch
              label={t("Glow")}
              value={shown.glow?.color ?? DEFAULT_GLOW.color}
              onChange={(color, tx) => {
                if (color) setGlow({ color }, tx);
              }}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">
              {t("Amount")}
              <span className="key-mark">{keyMark("glow")}</span>
            </span>
            <NumberField
              className="axis-field"
              label="%"
              value={percent(shown.glow?.opacity ?? 0)}
              min={0}
              max={100}
              onCommit={(value, tx) => setColorValue("glow", value / 100, tx)}
            />
          </div>
          <div className="prop-row">
            <span className="prop-label">{t("Size")}</span>
            <NumberField
              className="axis-field"
              label=""
              value={shown.glow?.blur ?? DEFAULT_GLOW.blur}
              min={0}
              max={1000}
              onCommit={(blur, tx) => setGlow({ blur }, tx)}
            />
          </div>
        </>
      )}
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
