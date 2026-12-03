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

import { t } from "../i18n";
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
  const name = (s: Shape) => (s === lower ? t("lower shape") : t("upper shape"));

  const create = async () => {
    const warnings = shapeTweenWarnings(doc, layer.id, from.id, to.id);
    if (warnings.length > 0) {
      const ok = await askConfirm(
        `${warnings.map((w) => t(w)).join(" ")} ${t("Create the shape tween anyway?")}`,
        {
          confirm: t("Create tween"),
        },
      );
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
    <PanelSection id="shape-tween" title={t("Shape Tween")}>
      <p className="hint">
        {t(
          "The {from} turns into the {to}, from this frame ({frame}) to frame {toFrame}. The {to} is used up: its outline becomes keys on the other shape.",
          { from: name(from), to: name(to), frame, toFrame },
        )}
      </p>
      <div className="prop-row">
        <span className="prop-label">{t("Direction")}</span>
        <button
          type="button"
          title={t("Swap which shape turns into which")}
          onClick={() => setSwapped(!swapped)}
        >
          {swapped ? t("Upper → lower") : t("Lower → upper")} ({t("Swap")})
        </button>
      </div>
      <NumberField
        label={t("Length (frames)")}
        value={length}
        min={1}
        max={10000}
        live={false}
        onCommit={(n) => setLength(Math.max(1, Math.round(n)))}
      />
      <button
        type="button"
        className="wide"
        title={t(
          "Rebuilds the first shape with matching points and keys them from its own outline to the other shape's outline",
        )}
        onClick={() => void create()}
      >
        {t("Create tween")}
      </button>
    </PanelSection>
  );
}
