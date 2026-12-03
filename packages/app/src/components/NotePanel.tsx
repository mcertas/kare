import {
  createId,
  NOTE_COLORS,
  setLayerNote,
  withAutoPivot,
  type DocumentStore,
  type NoteContent,
  type VectorLayer,
} from "@kare/core";
import { useRef } from "react";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";

import { msg, t } from "../i18n";
interface NotePanelProps {
  store: DocumentStore;
  layer: VectorLayer & { readonly note: NoteContent };
}

const COLOR_NAMES: Record<string, string> = {
  "#fff3a3": msg("Yellow"),
  "#ffd1dc": msg("Pink"),
  "#c9f2d0": msg("Green"),
  "#cfe3ff": msg("Blue"),
};

/** Not katmanının yazısı, genişliği, yazı boyu ve rengi. Not canlandırılmaz. */
export function NotePanel({ store, layer }: NotePanelProps) {
  const note = layer.note;
  // Bir yazma oturumu (alana girip çıkana kadar) tek undo adımıdır.
  const typing = useRef<string | null>(null);

  const set = (patch: Partial<NoteContent>, transaction?: string, label = "Edit note") => {
    const current = store.getState().doc;
    store.execute(
      withAutoPivot(current, setLayerNote(current, layer.id, patch, label), layer.id),
      transaction,
    );
  };

  return (
    <PanelSection id="note" title={t("Note")}>
      <p className="hint">{t("Notes show only while editing: never in exports or the player.")}</p>
      <textarea
        key={layer.id}
        className="text-content"
        aria-label={t("Note")}
        rows={4}
        value={note.content}
        // Yeni not hemen yazılabilsin: içerik seçili gelir.
        autoFocus={note.content === "Note"}
        onFocus={(e) => {
          typing.current = createId("nt");
          if (note.content === "Note") e.currentTarget.select();
        }}
        onBlur={() => (typing.current = null)}
        onKeyDown={(e) => e.stopPropagation()}
        onChange={(e) => set({ content: e.target.value }, typing.current ?? undefined, "Type note")}
      />
      <div className="prop-row">
        <span className="prop-label">{t("Width")}</span>
        <NumberField
          className="axis-field"
          label=""
          value={Math.round(note.width)}
          min={40}
          max={10000}
          onCommit={(width, tx) => set({ width }, tx, "Note width")}
        />
        <NumberField
          className="axis-field"
          label={t("Size")}
          value={note.size}
          min={4}
          max={500}
          onCommit={(size, tx) => set({ size }, tx, "Note text size")}
        />
      </div>
      <div className="prop-row" role="radiogroup" aria-label={t("Note color")}>
        <span className="prop-label">{t("Color")}</span>
        <div className="note-colors">
          {NOTE_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={note.color === color}
              className={`note-color ${note.color === color ? "selected" : ""}`}
              style={{ background: color }}
              title={t(COLOR_NAMES[color] ?? color)}
              aria-label={t(COLOR_NAMES[color] ?? color)}
              onClick={() => set({ color }, undefined, "Note color")}
            />
          ))}
        </div>
      </div>
    </PanelSection>
  );
}
