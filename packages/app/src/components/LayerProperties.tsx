import {
  createId,
  updateLayer,
  type DocumentStore,
  type KareDocument,
  type Layer,
  type LayerTransform,
} from "@kare/core";
import { useRef } from "react";
import { NumberField } from "./NumberField";

interface LayerPropertiesProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: Layer;
}

const FIELDS: { key: keyof LayerTransform; label: string; min: number; max: number }[] = [
  { key: "x", label: "X", min: -100000, max: 100000 },
  { key: "y", label: "Y", min: -100000, max: 100000 },
  { key: "rotation", label: "Açı (°)", min: -36000, max: 36000 },
  { key: "scaleX", label: "Ölçek X", min: -100, max: 100 },
  { key: "scaleY", label: "Ölçek Y", min: -100, max: 100 },
  { key: "pivotX", label: "Pivot X", min: -100000, max: 100000 },
  { key: "pivotY", label: "Pivot Y", min: -100000, max: 100000 },
];

const round = (n: number) => Math.round(n * 1000) / 1000;

export function LayerProperties({ doc, store, layer }: LayerPropertiesProps) {
  // Kaydırıcıyı sürüklerken gelen tüm değişiklikler tek undo adımı olsun.
  const opacityTransaction = useRef<string | undefined>(undefined);

  const setTransform = (patch: Partial<LayerTransform>) =>
    store.execute(
      updateLayer(
        doc,
        layer.id,
        { transform: { ...layer.transform, ...patch } },
        "Katmanı dönüştür",
      ),
    );

  return (
    <section>
      <h2>Katman · {layer.name}</h2>
      <label className="field">
        <span>Saydamlık</span>
        <div className="range-field">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(layer.opacity * 100)}
            onPointerDown={() => (opacityTransaction.current = createId("tx"))}
            onPointerUp={() => (opacityTransaction.current = undefined)}
            onChange={(e) =>
              store.execute(
                updateLayer(
                  store.getState().doc,
                  layer.id,
                  { opacity: Number(e.target.value) / 100 },
                  "Saydamlığı değiştir",
                ),
                opacityTransaction.current,
              )
            }
          />
          <span>{Math.round(layer.opacity * 100)}%</span>
        </div>
      </label>
      <div className="transform-grid">
        {FIELDS.map(({ key, label, min, max }) => (
          <NumberField
            key={key}
            label={label}
            value={round(layer.transform[key])}
            min={min}
            max={max}
            onCommit={(value) => setTransform({ [key]: value })}
          />
        ))}
      </div>
      <button
        type="button"
        className="wide"
        title="Konum, açı ve ölçeği sıfırla (pivot korunur)"
        onClick={() => setTransform({ x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 })}
      >
        Dönüşümü sıfırla
      </button>
    </section>
  );
}
