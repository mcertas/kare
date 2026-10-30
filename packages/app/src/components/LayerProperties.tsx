import {
  createId,
  getChannel,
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
import { useRef } from "react";
import { NumberField } from "./NumberField";

interface LayerPropertiesProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: Layer;
  /** Katmanın geçerli karedeki çözülmüş hali; alanlar bu değerleri gösterir. */
  resolved: ResolvedLayer | undefined;
  frame: number;
  interpolation: string;
}

type Field = { key: keyof LayerTransform; label: string; min: number; max: number };

const FIELDS: Field[] = [
  { key: "x", label: "X", min: -100000, max: 100000 },
  { key: "y", label: "Y", min: -100000, max: 100000 },
  { key: "rotation", label: "Açı (°)", min: -36000, max: 36000 },
  { key: "scaleX", label: "Ölçek X", min: -100, max: 100 },
  { key: "scaleY", label: "Ölçek Y", min: -100, max: 100 },
  { key: "pivotX", label: "Pivot X", min: -100000, max: 100000 },
  { key: "pivotY", label: "Pivot Y", min: -100000, max: 100000 },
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

  /** Canlandırılabilen özellikler geçerli kareye yazılır (otomatik anahtar). */
  const setValues = (values: LayerValues, transaction?: string, current = doc) =>
    store.execute(
      setLayerValues(current, layer.id, values, frame, "Katmanı dönüştür", interpolation),
      transaction,
    );

  const setPivot = (patch: Partial<LayerTransform>) =>
    store.execute(
      updateLayer(doc, layer.id, { transform: { ...layer.transform, ...patch } }, "Pivotu taşı"),
    );

  /** ◆ bu karede anahtar var, ◇ canlandırılmış ama bu karede anahtar yok. */
  const keyMark = (property: AnimatableLayerProperty) => {
    const channel = getChannel(doc.animation, { kind: "layer", layerId: layer.id, property });
    if (!channel) return "";
    return channel.keys.some((k) => k.frame === frame) ? " ◆" : " ◇";
  };

  return (
    // Katman listesinin hemen altında, ayırıcı çizgisiz: hangi katmanın ayarları olduğu belli olsun.
    <section className="attached">
      <h2>{layer.name} ayarları</h2>
      <label className="field">
        <span>Saydamlık{keyMark("opacity")}</span>
        <div className="range-field">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(opacity * 100)}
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
      </label>
      <div className="transform-grid">
        {FIELDS.map(({ key, label, min, max }) => (
          <NumberField
            key={key}
            label={isAnimatable(key) ? label + keyMark(key) : label}
            value={round(transform[key])}
            min={min}
            max={max}
            onCommit={(value) =>
              isAnimatable(key) ? setValues({ [key]: value }) : setPivot({ [key]: value })
            }
          />
        ))}
      </div>
      <button
        type="button"
        className="wide"
        title="Konum, açı ve ölçeği bu karede sıfırla (pivot korunur)"
        onClick={() => setValues({ x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 })}
      >
        Dönüşümü sıfırla
      </button>
    </section>
  );
}
