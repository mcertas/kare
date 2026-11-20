import {
  createShapeTween,
  shapeTweenWarnings,
  type DocumentStore,
  type KareDocument,
  type Shape,
  type VectorLayer,
} from "@kare/core";
import { useState } from "react";
import { askConfirm } from "./ConfirmDialog";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";

interface ShapeTweenPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: VectorLayer;
  /** Seçili iki şekil. */
  shapes: readonly Shape[];
  /** Dönüşümün başladığı kare (etkin katmanın karesi). */
  frame: number;
  interpolation: string;
  onDone: () => void;
}

/** Seçili iki şekil arasında dönüşüm (v1.14): alttaki şekil üsttekine dönüşür. */
export function ShapeTweenPanel({
  doc,
  store,
  layer,
  shapes,
  frame,
  interpolation,
  onDone,
}: ShapeTweenPanelProps) {
  const [swapped, setSwapped] = useState(false);
  const [length, setLength] = useState(12);
  // Çizim sırasına göre: alttaki "from", üstteki "to"; Swap çevirir.
  const [lower, upper] = [...shapes].sort(
    (a, b) => layer.shapes.indexOf(a) - layer.shapes.indexOf(b),
  );
  if (!lower || !upper) return null;
  const from = swapped ? upper : lower;
  const to = swapped ? lower : upper;
  const toFrame = frame + length;
  const name = (s: Shape) => (s === lower ? "lower shape" : "upper shape");

  const create = async () => {
    const warnings = shapeTweenWarnings(doc, layer.id, from.id, to.id);
    if (warnings.length > 0) {
      const ok = await askConfirm(`${warnings.join(" ")} Create the shape tween anyway?`, {
        confirm: "Create tween",
      });
      if (!ok) return;
    }
    const current = store.getState().doc;
    store.execute(
      createShapeTween(current, layer.id, from.id, to.id, {
        fromFrame: frame,
        toFrame,
        interpolation,
      }),
    );
    onDone();
  };

  return (
    <PanelSection id="shape-tween" title="Shape Tween">
      <p className="hint">
        The {name(from)} turns into the {name(to)}, from this frame ({frame}) to frame {toFrame}.
        The {name(to)} is used up: its outline becomes keys on the other shape.
      </p>
      <div className="prop-row">
        <span className="prop-label">Direction</span>
        <button
          type="button"
          title="Swap which shape turns into which"
          onClick={() => setSwapped(!swapped)}
        >
          {swapped ? "Upper → lower" : "Lower → upper"} (Swap)
        </button>
      </div>
      <NumberField
        label="Length (frames)"
        value={length}
        min={1}
        max={10000}
        live={false}
        onCommit={(n) => setLength(Math.max(1, Math.round(n)))}
      />
      <button
        type="button"
        className="wide"
        title="Rebuilds the first shape with matching points and keys them from its own outline to the other shape's outline"
        onClick={() => void create()}
      >
        Create tween
      </button>
    </PanelSection>
  );
}
