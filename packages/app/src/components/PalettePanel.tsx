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
import { useState } from "react";
import { t } from "../i18n";
import { nextSetName, nextSwatchName, paletteEntries } from "../palette";
import { ColorSwatch } from "./ColorPicker";
import { Icon } from "./Icon";
import { useMenu } from "./MenuHost";
import { InfoTip } from "./InfoTip";
import { selectedStyleShapes } from "./StyleFields";

// Renk paleti paneli (v2.26): adlı renk örnekleri ve renk takımları. Bir örneğin rengini
// değiştirmek ona bağlı bütün şekilleri değiştirir; takım değiştirmek (ör. Gündüz → Gece) bütün
// bağlı renkleri birden değiştirir. Örnek, seçili şekillere dolgu ya da çizgi olarak uygulanır.

interface PalettePanelProps {
  /** Palet ana dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  /** Düzenlenen doküman (sembol ya da aksiyon): seçili şekillerin bağlı renkleri buradan. */
  editDoc: KareDocument;
  editor: Editor;
  editorState: EditorState;
}

/**
 * Seçili şekillerin (seçim yoksa yeni şekillerin) bağlı olduğu örnekler: dolgu ve çizgi ayrı.
 * Panel bu satırları işaretler.
 */
function linkedSwatches(doc: KareDocument, editorState: EditorState) {
  const shapes = selectedStyleShapes(doc, editorState);
  const styles = shapes.length > 0 ? shapes.map((s) => s.style) : [editorState.style];
  return {
    fill: new Set(styles.flatMap((s) => (s.fillSwatch ? [s.fillSwatch] : []))),
    stroke: new Set(styles.flatMap((s) => (s.strokeSwatch ? [s.strokeSwatch] : []))),
  };
}

export function PalettePanel({ doc, store, editDoc, editor, editorState }: PalettePanelProps) {
  const menu = useMenu();
  const entries = paletteEntries(doc);
  const palette = doc.palette;
  const current = () => store.getState().doc;
  const linked = linkedSwatches(editDoc, editorState);
  // Takım adı yalnızca "Rename" ile düzenlenir (önceden seçimin yanında hep açık bir kutuydu ve
  // neyin adını değiştirdiği belli değildi).
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const activeSet = palette?.sets.find((s) => s.id === palette.active);

  const addColor = () => {
    const color = editorState.style.fill ?? editorState.style.stroke ?? "#808080";
    store.execute(addSwatch(current(), nextSwatchName(current()), color));
  };

  /** Seçicide sürükleme tek geri alma adımıdır; hazır renk seçmek kendi adımı. */
  const setColor = (id: string, color: string | null, transaction?: string) => {
    if (color === null) return;
    store.execute(updateSwatch(current(), id, { color }), transaction ?? createId("tx"));
  };

  const finishRename = () => {
    if (!renaming) return;
    const name = renaming.name.trim();
    if (name !== "") store.execute(renamePaletteSet(current(), renaming.id, name));
    setRenaming(null);
  };

  return (
    <div className="palette-panel">
      <p className="hint">
        {t(
          "Named colors for your characters. Shapes using a palette color change when you edit it, and switching the color set (Day, Night…) recolors them all.",
        )}
      </p>

      {palette && activeSet && (
        <div className="palette-sets">
          <div className="palette-set-row">
            <span className="palette-set-label">
              {t("Color set")}
              <InfoTip
                text={t(
                  "A color set gives every palette color another value (Day, Night, a costume…). Switching the set recolors every shape linked to the palette. New set copies the current one.",
                )}
              />
            </span>
            {renaming ? (
              <input
                className="prop-name-input"
                aria-label={t("New name for the color set {name}", { name: activeSet.name })}
                value={renaming.name}
                autoFocus
                onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
                onBlur={finishRename}
                onKeyDown={(e) => {
                  if (e.key === "Enter") finishRename();
                  if (e.key === "Escape") setRenaming(null);
                  e.stopPropagation();
                }}
              />
            ) : (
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
            )}
          </div>
          <div className="palette-set-actions">
            <button
              type="button"
              disabled={renaming !== null}
              title={t("Rename the color set {name}", { name: activeSet.name })}
              onClick={() => setRenaming({ id: activeSet.id, name: activeSet.name })}
            >
              {t("Rename")}
            </button>
            <button
              type="button"
              title={t("Copy this color set as a new one (for night, a costume…) and switch to it")}
              onClick={() => store.execute(addPaletteSet(current(), nextSetName(current())))}
            >
              {t("New set")}
            </button>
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
          {entries.map((entry) => {
            const usedAsFill = linked.fill.has(entry.id);
            const usedAsStroke = linked.stroke.has(entry.id);
            return (
              <li
                key={entry.id}
                className={usedAsFill || usedAsStroke ? "palette-row in-use" : "palette-row"}
                onContextMenu={(e) =>
                  menu.open(e, entry.name, () => [
                    {
                      label: t("Use as fill"),
                      checked: usedAsFill,
                      onSelect: () =>
                        editor.perform({
                          type: "style",
                          patch: { fill: entry.color, fillSwatch: entry.id },
                        }),
                    },
                    {
                      label: t("Use as stroke"),
                      checked: usedAsStroke,
                      onSelect: () =>
                        editor.perform({
                          type: "style",
                          patch: { stroke: entry.color, strokeSwatch: entry.id },
                        }),
                    },
                    "separator",
                    {
                      label: t("Duplicate"),
                      title: t("A new palette color that starts with this one"),
                      onSelect: () =>
                        store.execute(addSwatch(current(), nextSwatchName(current()), entry.color)),
                    },
                    {
                      label: t("Delete"),
                      title: t("Shapes keep their color"),
                      onSelect: () => store.execute(deleteSwatch(current(), entry.id)),
                    },
                  ])
                }
              >
                <ColorSwatch
                  label={t("Color of {name}", { name: entry.name })}
                  showLabel={false}
                  allowNone={false}
                  value={entry.color}
                  onChange={(color, transaction) => setColor(entry.id, color, transaction)}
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
                {/* Basılı düğme: seçili şekil (ya da yeni şekiller) bu renge bağlı. */}
                <button
                  type="button"
                  aria-pressed={usedAsFill}
                  title={
                    usedAsFill
                      ? t("The fill is linked to this color")
                      : t("Use as the fill of the selected shapes and new shapes")
                  }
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
                  aria-pressed={usedAsStroke}
                  title={
                    usedAsStroke
                      ? t("The stroke is linked to this color")
                      : t("Use as the stroke of the selected shapes and new shapes")
                  }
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
            );
          })}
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
