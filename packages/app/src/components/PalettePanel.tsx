import {
  addPaletteSet,
  addSwatch,
  createId,
  deletePaletteSet,
  deleteSwatch,
  renamePaletteSet,
  setActivePaletteSet,
  updateSwatch,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import type { Editor, EditorState } from "@kare/tools";
import { useRef } from "react";
import { t } from "../i18n";
import { nextSetName, nextSwatchName, paletteEntries } from "../palette";
import { Icon } from "./Icon";
import { InfoTip } from "./InfoTip";

// Renk paleti paneli (v2.26): adlı renk örnekleri ve renk takımları. Bir örneğin rengini
// değiştirmek ona bağlı bütün şekilleri değiştirir; takım değiştirmek (ör. Gündüz → Gece) bütün
// bağlı renkleri birden değiştirir. Örnek, seçili şekillere dolgu ya da çizgi olarak uygulanır.

interface PalettePanelProps {
  /** Palet ana dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  editorState: EditorState;
}

export function PalettePanel({ doc, store, editor, editorState }: PalettePanelProps) {
  const entries = paletteEntries(doc);
  const palette = doc.palette;
  // Renk kutusunu sürüklerken değişiklikler tek geri alma adımı olsun.
  const dragging = useRef<{ id: string; transaction: string } | null>(null);
  const current = () => store.getState().doc;

  const addColor = () => {
    const color = editorState.style.fill ?? editorState.style.stroke ?? "#808080";
    store.execute(addSwatch(current(), nextSwatchName(current()), color));
  };

  const setColor = (id: string, color: string) => {
    if (dragging.current?.id !== id) dragging.current = { id, transaction: createId("tx") };
    store.execute(updateSwatch(current(), id, { color }), dragging.current.transaction);
  };

  return (
    <div className="palette-panel">
      <p className="hint">
        {t(
          "Named colors for your characters. Shapes using a palette color change when you edit it, and switching the color set (Day, Night…) recolors them all.",
        )}
      </p>

      {palette && (
        <div className="palette-sets">
          <label className="axis-field">
            <span>{t("Color set")}</span>
            <select
              aria-label={t("Color set")}
              value={palette.active}
              onChange={(e) => store.execute(setActivePaletteSet(current(), e.target.value))}
            >
              {palette.sets.map((set) => (
                <option key={set.id} value={set.id}>
                  {set.name}
                </option>
              ))}
            </select>
            <InfoTip
              text={t(
                "A color set gives every palette color another value (Day, Night, a costume…). Switching the set recolors every shape linked to the palette. New set copies the current one.",
              )}
            />
          </label>
          <div className="palette-set-actions">
            <button
              type="button"
              title={t("Copy this color set as a new one (for night, a costume…) and switch to it")}
              onClick={() => store.execute(addPaletteSet(current(), nextSetName(current())))}
            >
              {t("New set")}
            </button>
            <input
              className="prop-name-input"
              aria-label={t("Color set name")}
              value={palette.sets.find((s) => s.id === palette.active)?.name ?? ""}
              onChange={(e) =>
                store.execute(
                  renamePaletteSet(current(), palette.active, e.target.value),
                  `rename-set-${palette.active}`,
                )
              }
            />
            <button
              type="button"
              className="icon-button"
              disabled={palette.sets.length <= 1}
              aria-label={t("Delete color set")}
              title={t("Delete this color set; shapes take the colors of the first remaining set")}
              onClick={() => store.execute(deletePaletteSet(current(), palette.active))}
            >
              <Icon name="trash" size={16} />
            </button>
          </div>
        </div>
      )}

      {entries.length > 0 && (
        <ul className="palette-list" aria-label={t("Palette colors")}>
          {entries.map((entry) => (
            <li key={entry.id} className="palette-row">
              <input
                type="color"
                className="palette-color-input"
                value={entry.color}
                aria-label={t("Color of {name}", { name: entry.name })}
                onChange={(e) => setColor(entry.id, e.target.value)}
                onBlur={() => (dragging.current = null)}
              />
              <input
                className="prop-name-input"
                value={entry.name}
                aria-label={t("Name of {name}", { name: entry.name })}
                onChange={(e) =>
                  store.execute(
                    updateSwatch(current(), entry.id, { name: e.target.value }),
                    `rename-swatch-${entry.id}`,
                  )
                }
              />
              <button
                type="button"
                title={t("Use as the fill of the selected shapes and new shapes")}
                onClick={() =>
                  editor.perform({
                    type: "style",
                    patch: { fill: entry.color, fillSwatch: entry.id },
                  })
                }
              >
                {t("Fill")}
              </button>
              <button
                type="button"
                title={t("Use as the stroke of the selected shapes and new shapes")}
                onClick={() =>
                  editor.perform({
                    type: "style",
                    patch: { stroke: entry.color, strokeSwatch: entry.id },
                  })
                }
              >
                {t("Stroke")}
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={t("Delete {name}", { name: entry.name })}
                title={t("Delete this palette color; shapes keep their color")}
                onClick={() => store.execute(deleteSwatch(current(), entry.id))}
              >
                <Icon name="trash" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        className="wide"
        title={t("Add the current fill color to the palette")}
        onClick={addColor}
      >
        {t("Add color")}
      </button>
    </div>
  );
}
