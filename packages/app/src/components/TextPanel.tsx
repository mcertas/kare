import {
  createId,
  getChannel,
  setLayerText,
  setLayerValues,
  withAutoPivot,
  type DocumentStore,
  type KareDocument,
  type TextAlign,
  type TextContent,
  type VectorLayer,
} from "@kare/core";
import { useRef } from "react";
import { ColorSwatch } from "./ColorPicker";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";

import { msg, t } from "../i18n";
interface TextPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: VectorLayer & { readonly text: TextContent };
  /** Bu karede görünen harf oranı (canlandırılmış olabilir). */
  reveal: number;
  /** Anahtarların yazıldığı kare. */
  frame: number;
  interpolation: string;
}

/** Bilgisayarlarda yaygın bulunan fontlar; dosyaya yalnızca ad yazılır. */
const FONTS = [
  "Arial",
  "Helvetica",
  "Verdana",
  "Trebuchet MS",
  "Georgia",
  "Times New Roman",
  "Courier New",
  "Comic Sans MS",
  "Impact",
  "system-ui",
  "serif",
  "sans-serif",
  "monospace",
];

const ALIGNS: { value: TextAlign; label: string }[] = [
  { value: "left", label: msg("Left") },
  { value: "center", label: msg("Center") },
  { value: "right", label: msg("Right") },
];

/** Metin katmanının yazısı ve görünüşü; Reveal (daktilo) canlandırılır. */
export function TextPanel({ doc, store, layer, reveal, frame, interpolation }: TextPanelProps) {
  const text = layer.text;
  // Bir yazma oturumu (alana girip çıkana kadar) tek undo adımıdır.
  const typing = useRef<string | null>(null);

  const set = (patch: Partial<TextContent>, transaction?: string, label = "Edit text") => {
    const current = store.getState().doc;
    store.execute(
      withAutoPivot(current, setLayerText(current, layer.id, patch, label), layer.id),
      transaction,
    );
  };
  const revealChannel = getChannel(doc.animation, {
    kind: "layer",
    layerId: layer.id,
    property: "reveal",
  });
  const revealMark = revealChannel
    ? revealChannel.keys.some((k) => k.frame === frame)
      ? "◆"
      : "◇"
    : "";

  return (
    <PanelSection id="text" title={t("Text")}>
      <textarea
        key={layer.id}
        className="text-content"
        aria-label={t("Text")}
        rows={3}
        value={text.content}
        onFocus={(e) => {
          typing.current = createId("tx");
          if (text.content === "Text") e.currentTarget.select();
        }}
        onBlur={() => (typing.current = null)}
        onKeyDown={(e) => e.stopPropagation()}
        onChange={(e) => set({ content: e.target.value }, typing.current ?? undefined, "Type text")}
      />
      <label className="prop-row">
        <span className="prop-label">{t("Font")}</span>
        <select
          className="prop-wide"
          aria-label={t("Font")}
          value={text.font}
          onChange={(e) => set({ font: e.target.value }, undefined, "Text font")}
        >
          {(FONTS.includes(text.font) ? FONTS : [text.font, ...FONTS]).map((font) => (
            <option key={font} value={font} style={{ fontFamily: font }}>
              {font}
            </option>
          ))}
        </select>
      </label>
      <div className="prop-row">
        <span className="prop-label">{t("Size")}</span>
        <NumberField
          className="axis-field"
          label=""
          value={text.size}
          min={1}
          max={2000}
          onCommit={(size, tx) => set({ size }, tx, "Text size")}
        />
        <NumberField
          className="axis-field"
          label={t("Lines ×")}
          value={text.lineHeight}
          min={0.5}
          max={5}
          onCommit={(lineHeight, tx) => set({ lineHeight }, tx, "Line spacing")}
        />
      </div>
      <div className="prop-row">
        <span className="prop-label">{t("Color")}</span>
        <ColorSwatch
          label={t("Text color")}
          value={text.color}
          onChange={(color, tx) => {
            if (color) set({ color }, tx, "Text color");
          }}
        />
      </div>
      <div className="prop-row">
        <span className="prop-label">{t("Style")}</span>
        <label className="check-row">
          <input
            type="checkbox"
            checked={text.bold}
            onChange={(e) => set({ bold: e.target.checked }, undefined, "Bold text")}
          />

          {t("Bold")}
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={text.italic}
            onChange={(e) => set({ italic: e.target.checked }, undefined, "Italic text")}
          />

          {t("Italic")}
        </label>
      </div>
      <label className="prop-row">
        <span className="prop-label">{t("Align")}</span>
        <select
          className="prop-wide"
          aria-label={t("Text alignment")}
          value={text.align}
          onChange={(e) => set({ align: e.target.value as TextAlign }, undefined, "Align text")}
        >
          {ALIGNS.map((a) => (
            <option key={a.value} value={a.value}>
              {t(a.label)}
            </option>
          ))}
        </select>
      </label>
      <div
        className="prop-row"
        title={t(
          "How much of the text shows, letter by letter: animate it from 0% to 100% for a typewriter effect",
        )}
      >
        <span className="prop-label">
          {t("Reveal")}
          <span className="key-mark">{revealMark}</span>
        </span>
        <NumberField
          className="axis-field"
          label="%"
          value={Math.round(reveal * 1000) / 10}
          min={0}
          max={100}
          onCommit={(value, tx) =>
            store.execute(
              setLayerValues(
                store.getState().doc,
                layer.id,
                { reveal: value / 100 },
                frame,
                "Reveal text",
                interpolation,
              ),
              tx,
            )
          }
        />
      </div>
    </PanelSection>
  );
}
