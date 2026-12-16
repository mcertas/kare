import {
  centerLayerPivot,
  getChannel,
  isLayerTransformAnimated,
  layerLocalBounds,
  setLayerValues,
  updateLayer,
  type AnimatableLayerProperty,
  type DocumentStore,
  type KareDocument,
  type Layer,
  type LayerTransform,
  type LayerValues,
  type ResolvedLayer,
} from "@kare/core";
import { NumberField } from "./NumberField";

import { msg, t } from "../i18n";
import { keyedFieldItems } from "../menus/fieldMenu";
// Katmanın dönüşüm alanları (v2.5): seçenek çubuğunda araca göre gösterilir (Transform Layer:
// Move, Scale, Angle; Move: Move; Rotate: Angle; Pivot: Pivot). Önceden yan paneldeydi.

export type TransformFieldGroup = "move" | "scale" | "angle" | "pivot";

type Axis = { key: keyof LayerTransform; label: string };

const GROUPS: Record<
  TransformFieldGroup,
  { label: string; min: number; max: number; axes: Axis[] }
> = {
  move: {
    label: msg("Move"),
    min: -100000,
    max: 100000,
    axes: [
      { key: "x", label: "X" },
      { key: "y", label: "Y" },
    ],
  },
  scale: {
    label: msg("Scale"),
    min: -100,
    max: 100,
    axes: [
      { key: "scaleX", label: "X" },
      { key: "scaleY", label: "Y" },
    ],
  },
  angle: { label: msg("Angle"), min: -36000, max: 36000, axes: [{ key: "rotation", label: "°" }] },
  pivot: {
    label: msg("Pivot"),
    min: -100000,
    max: 100000,
    axes: [
      { key: "pivotX", label: "X" },
      { key: "pivotY", label: "Y" },
    ],
  },
};

const round = (n: number) => Math.round(n * 1000) / 1000;

const isAnimatable = (
  key: keyof LayerTransform,
): key is Exclude<keyof LayerTransform, "pivotX" | "pivotY"> =>
  key !== "pivotX" && key !== "pivotY";

interface TransformFieldsProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: Layer;
  /** Katmanın geçerli karedeki çözülmüş hali; alanlar bu değerleri gösterir. */
  resolved: ResolvedLayer | undefined;
  /** Anahtarların yazılacağı kare (katman zamanı kaydırılmışsa katmanın kendi karesi). */
  frame: number;
  interpolation: string;
  groups: readonly TransformFieldGroup[];
  /** Reset transform düğmesi (Transform Layer aracında). */
  reset?: boolean;
  /** Center pivot düğmesi (Pivot aracında). */
  centerPivot?: boolean;
}

export function TransformFields({
  doc,
  store,
  layer,
  resolved,
  frame,
  interpolation,
  groups,
  reset = false,
  centerPivot = false,
}: TransformFieldsProps) {
  const transform = resolved?.transform ?? layer.transform;
  const canCenterPivot =
    !isLayerTransformAnimated(doc, layer.id) && layerLocalBounds(layer, doc.symbols) !== null;

  /** Canlandırılabilen özellikler geçerli kareye yazılır (otomatik anahtar). */
  const valuesCommand = (values: LayerValues) =>
    setLayerValues(store.getState().doc, layer.id, values, frame, "Transform layer", interpolation);
  const setValues = (values: LayerValues, transaction?: string) =>
    store.execute(valuesCommand(values), transaction);

  const setPivot = (patch: Partial<LayerTransform>, transaction?: string) =>
    store.execute(
      updateLayer(
        store.getState().doc,
        layer.id,
        { transform: { ...layer.transform, ...patch }, customPivot: true },
        "Move pivot",
      ),
      transaction,
    );

  /** ◆ bu karede anahtar var, ◇ canlandırılmış ama bu karede anahtar yok. */
  const keyMark = (property: AnimatableLayerProperty) => {
    const channel = getChannel(doc.animation, { kind: "layer", layerId: layer.id, property });
    if (!channel) return "";
    return channel.keys.some((k) => k.frame === frame) ? "◆" : "◇";
  };

  return (
    <>
      {groups.map((group) => {
        const row = GROUPS[group];
        return (
          <div key={group} className="prop-row transform-row">
            <span className="prop-label">{t(row.label)}</span>
            {row.axes.map(({ key, label }) => (
              <NumberField
                key={key}
                className="axis-field"
                label={isAnimatable(key) ? `${label}${keyMark(key)}` : label}
                value={round(transform[key])}
                min={row.min}
                max={row.max}
                menuItems={
                  isAnimatable(key)
                    ? () =>
                        keyedFieldItems({
                          store,
                          channel: { kind: "layer", layerId: layer.id, property: key },
                          frame,
                          initial: key === "scaleX" || key === "scaleY" ? 1 : 0,
                          value: transform[key],
                          write: (value) => valuesCommand({ [key]: value }),
                        })
                    : undefined
                }
                onCommit={(value, tx) =>
                  isAnimatable(key)
                    ? setValues({ [key]: value }, tx)
                    : setPivot({ [key]: value }, tx)
                }
              />
            ))}
          </div>
        );
      })}
      {reset && (
        <button
          type="button"
          title={t("Reset position, angle and scale at this frame (pivot is kept)")}
          onClick={() => setValues({ x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 })}
        >
          {t("Reset")}
        </button>
      )}
      {centerPivot && (
        <button
          type="button"
          disabled={!canCenterPivot}
          title={
            canCenterPivot
              ? t(
                  "Move the pivot (the point the layer turns and scales around) to the middle of its drawing; the layer stays where it is",
                )
              : t("The pivot of an animated layer can't be moved; set it before animating")
          }
          onClick={() => store.execute(centerLayerPivot(store.getState().doc, layer.id))}
        >
          {t("Center pivot")}
        </button>
      )}
    </>
  );
}
