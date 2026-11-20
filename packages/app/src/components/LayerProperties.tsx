import {
  centerLayerPivot,
  createId,
  isLayerTransformAnimated,
  layerLocalBounds,
  getChannel,
  setGroupMask,
  setLayerValues,
  setLayerGuide,
  setPatchLayer,
  updateLayer,
  type AnimatableLayerProperty,
  type DocumentStore,
  type KareDocument,
  type Layer,
  type LayerTransform,
  type LayerValues,
  type ResolvedLayer,
} from "@kare/core";
import { useRef } from "react";
import { PanelSection } from "./PanelSection";
import { NumberField } from "./NumberField";
import { LayerEffectsFields } from "./LayerEffectsFields";
import { LayerTimeFields } from "./LayerTimeFields";
import { LayerDepthFields } from "./LayerDepthFields";
import { LayerPathFields } from "./LayerPathFields";

interface LayerPropertiesProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: Layer;
  /** Katmanın geçerli karedeki çözülmüş hali; alanlar bu değerleri gösterir. */
  resolved: ResolvedLayer | undefined;
  frame: number;
  interpolation: string;
}

type Axis = { key: keyof LayerTransform; label: string };

/** Her satır bir işlev ve onun X/Y (veya tek) değerleri. */
const ROWS: { label: string; min: number; max: number; axes: Axis[] }[] = [
  {
    label: "Move",
    min: -100000,
    max: 100000,
    axes: [
      { key: "x", label: "X" },
      { key: "y", label: "Y" },
    ],
  },
  {
    label: "Scale",
    min: -100,
    max: 100,
    axes: [
      { key: "scaleX", label: "X" },
      { key: "scaleY", label: "Y" },
    ],
  },
  {
    label: "Pivot",
    min: -100000,
    max: 100000,
    axes: [
      { key: "pivotX", label: "X" },
      { key: "pivotY", label: "Y" },
    ],
  },
  { label: "Angle", min: -36000, max: 36000, axes: [{ key: "rotation", label: "°" }] },
];

const round = (n: number) => Math.round(n * 1000) / 1000;

const isAnimatable = (
  key: keyof LayerTransform,
): key is Exclude<keyof LayerTransform, "pivotX" | "pivotY"> =>
  key !== "pivotX" && key !== "pivotY";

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
  const transform = resolved?.transform ?? layer.transform;
  const opacity = resolved?.ownOpacity ?? layer.opacity;
  const canCenterPivot =
    !isLayerTransformAnimated(doc, layer.id) && layerLocalBounds(layer, doc.symbols) !== null;

  /** Canlandırılabilen özellikler geçerli kareye yazılır (otomatik anahtar). */
  const setValues = (values: LayerValues, transaction?: string, current = doc) =>
    store.execute(
      setLayerValues(current, layer.id, values, frame, "Transform layer", interpolation),
      transaction,
    );

  const setPivot = (patch: Partial<LayerTransform>, transaction?: string) =>
    store.execute(
      updateLayer(
        doc,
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
    // Katman listesinin hemen altında, ayırıcı çizgisiz: hangi katmanın ayarları olduğu belli olsun.
    <PanelSection id="layerSettings" title={`${layer.name} settings`} className="attached">
      {layer.type === "group" && (
        <>
          <label
            className="check-row"
            title="The bottom layer of this group decides where the other layers show: only the parts inside its filled shapes are visible (e.g. a pupil inside the eye)."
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
            Mask with bottom layer
          </label>
          {layer.mask && (
            <label
              className="check-row"
              title="Also draw the mask layer itself (normally it is hidden)."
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
              Show mask
            </label>
          )}
        </>
      )}
      {layer.type === "vector" && (
        <label
          className="check-row"
          title="A patch layer is not drawn itself. Inside its shapes, the fills of the layers below it in the same group are drawn again without their lines, hiding the seam where two parts meet (like Moho's patch layer)."
        >
          <input
            type="checkbox"
            checked={layer.patch === true}
            onChange={(e) =>
              store.execute(setPatchLayer(store.getState().doc, layer.id, e.target.checked))
            }
          />
          Patch layer
        </label>
      )}
      {!(layer.type === "vector" && layer.note) && (
        <label
          className="check-row"
          title="A guide layer is for sketches and reference drawings: it shows faded while you edit, but never in the player, exports or onion skins. On a group, everything inside becomes a guide."
        >
          <input
            type="checkbox"
            checked={layer.guide === true}
            onChange={(e) =>
              store.execute(setLayerGuide(store.getState().doc, layer.id, e.target.checked))
            }
          />
          Guide (editor only)
        </label>
      )}
      <div className="prop-row">
        <span className="prop-label">
          Opacity<span className="key-mark">{keyMark("opacity")}</span>
        </span>
        <div className="range-field">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(opacity * 100)}
            aria-label="Opacity"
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
      {ROWS.map((row) => (
        <div key={row.label} className="prop-row">
          <span className="prop-label">{row.label}</span>
          {row.axes.map(({ key, label }) => (
            <NumberField
              key={key}
              className="axis-field"
              label={isAnimatable(key) ? `${label}${keyMark(key)}` : label}
              value={round(transform[key])}
              min={row.min}
              max={row.max}
              onCommit={(value, tx) =>
                isAnimatable(key) ? setValues({ [key]: value }, tx) : setPivot({ [key]: value }, tx)
              }
            />
          ))}
        </div>
      ))}
      <button
        type="button"
        className="wide"
        title="Reset position, angle and scale at this frame (pivot is kept)"
        onClick={() => setValues({ x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 })}
      >
        Reset transform
      </button>
      <button
        type="button"
        className="wide"
        disabled={!canCenterPivot}
        title={
          canCenterPivot
            ? "Move the pivot (the point the layer turns and scales around) to the middle of its drawing; the layer stays where it is"
            : "The pivot of an animated layer can't be moved; set it before animating"
        }
        onClick={() => store.execute(centerLayerPivot(store.getState().doc, layer.id))}
      >
        Center pivot
      </button>
      <LayerPathFields
        key={`path-${layer.id}`}
        doc={doc}
        store={store}
        layer={layer}
        frame={frame}
        keyMark={keyMark("path")}
        onProgress={(path, tx) => setValues({ path }, tx, store.getState().doc)}
      />
      <LayerTimeFields key={`time-${layer.id}`} store={store} layer={layer} />
      <LayerDepthFields key={`depth-${layer.id}`} store={store} layer={layer} />
      <LayerEffectsFields key={layer.id} store={store} layer={layer} />
    </PanelSection>
  );
}
