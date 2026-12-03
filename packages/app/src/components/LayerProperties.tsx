// Katman ayarları (yan panel): maske, yama, kılavuz ve saydamlık. Dönüşüm alanları (Move,
// Scale, Pivot, Angle) v2.5'ten beri seçenek çubuğunda, araca göre (TransformFields).
import {
  createId,
  getChannel,
  isOrderable,
  setAnimatedOrder,
  setGroupMask,
  setLayerValues,
  setLayerGuide,
  setPatchLayer,
  type AnimatableLayerProperty,
  type DocumentStore,
  type KareDocument,
  type Layer,
  type LayerValues,
  type ResolvedLayer,
} from "@kare/core";
import { useRef } from "react";
import { PanelSection } from "./PanelSection";

import { t } from "../i18n";
interface LayerPropertiesProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: Layer;
  /** Katmanın geçerli karedeki çözülmüş hali; alanlar bu değerleri gösterir. */
  resolved: ResolvedLayer | undefined;
  frame: number;
  interpolation: string;
}

export function LayerProperties({
  doc,
  store,
  layer,
  resolved,
  frame,
  interpolation,
}: LayerPropertiesProps) {
  // Kaydırıcıyı sürüklerken gelen tüm değişiklikler tek undo adımı olsun.
  const opacityTransaction = useRef<string | undefined>(undefined);
  const opacity = resolved?.ownOpacity ?? layer.opacity;

  /** Canlandırılabilen özellikler geçerli kareye yazılır (otomatik anahtar). */
  const setValues = (values: LayerValues, transaction?: string, current = doc) =>
    store.execute(
      setLayerValues(current, layer.id, values, frame, "Transform layer", interpolation),
      transaction,
    );

  /** ◆ bu karede anahtar var, ◇ canlandırılmış ama bu karede anahtar yok. */
  const keyMark = (property: AnimatableLayerProperty) => {
    const channel = getChannel(doc.animation, { kind: "layer", layerId: layer.id, property });
    if (!channel) return "";
    return channel.keys.some((k) => k.frame === frame) ? "◆" : "◇";
  };

  return (
    // Katman listesinin hemen altında, ayırıcı çizgisiz: hangi katmanın ayarları olduğu belli olsun.
    <PanelSection
      id="layerSettings"
      title={t("{name} settings", { name: layer.name })}
      className="attached"
    >
      {layer.type === "group" && (
        <>
          <label
            className="check-row"
            title={t(
              "The bottom layer of this group decides where the other layers show: only the parts inside its filled shapes are visible (e.g. a pupil inside the eye).",
            )}
          >
            <input
              type="checkbox"
              checked={layer.mask !== undefined}
              onChange={(e) =>
                store.execute(
                  setGroupMask(
                    store.getState().doc,
                    layer.id,
                    e.target.checked ? { show: false } : null,
                  ),
                )
              }
            />

            {t("Mask with bottom layer")}
          </label>
          {layer.mask && (
            <label
              className="check-row"
              title={t("Also draw the mask layer itself (normally it is hidden).")}
            >
              <input
                type="checkbox"
                checked={layer.mask.show}
                onChange={(e) =>
                  store.execute(
                    setGroupMask(store.getState().doc, layer.id, { show: e.target.checked }),
                  )
                }
              />

              {t("Show mask")}
            </label>
          )}
        </>
      )}
      {isOrderable(layer) && (
        <label
          className="check-row"
          title={t(
            "Lets the layers inside change their front-to-back order over time (e.g. an arm moves in front of the body). While on, moving a layer inside this one on a frame other than 0 sets a layer order key instead of changing the order for the whole animation.",
          )}
        >
          <input
            type="checkbox"
            checked={layer.animatedOrder === true}
            onChange={(e) =>
              store.execute(setAnimatedOrder(store.getState().doc, layer.id, e.target.checked))
            }
          />

          {t("Animated layer order")}
        </label>
      )}
      {layer.type === "vector" && (
        <label
          className="check-row"
          title={t(
            "A patch layer is not drawn itself. Inside its shapes, the fills of the layers below it in the same group are drawn again without their lines, hiding the seam where two parts meet (like Moho's patch layer).",
          )}
        >
          <input
            type="checkbox"
            checked={layer.patch === true}
            onChange={(e) =>
              store.execute(setPatchLayer(store.getState().doc, layer.id, e.target.checked))
            }
          />

          {t("Patch layer")}
        </label>
      )}
      {!(layer.type === "vector" && layer.note) && (
        <label
          className="check-row"
          title={t(
            "A guide layer is for sketches and reference drawings: it shows faded while you edit, but never in the player, exports or onion skins. On a group, everything inside becomes a guide.",
          )}
        >
          <input
            type="checkbox"
            checked={layer.guide === true}
            onChange={(e) =>
              store.execute(setLayerGuide(store.getState().doc, layer.id, e.target.checked))
            }
          />

          {t("Guide (editor only)")}
        </label>
      )}
      <div className="prop-row">
        <span className="prop-label">
          {t("Opacity")}
          <span className="key-mark">{keyMark("opacity")}</span>
        </span>
        <div className="range-field">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(opacity * 100)}
            aria-label={t("Opacity")}
            onPointerDown={() => (opacityTransaction.current = createId("tx"))}
            onPointerUp={() => (opacityTransaction.current = undefined)}
            onChange={(e) =>
              setValues(
                { opacity: Number(e.target.value) / 100 },
                opacityTransaction.current,
                store.getState().doc,
              )
            }
          />
          <span>{Math.round(opacity * 100)}%</span>
        </div>
      </div>
    </PanelSection>
  );
}
