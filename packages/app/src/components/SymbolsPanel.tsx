import {
  commitSymbolView,
  createId,
  deleteSymbol,
  detachSymbol,
  findSymbol,
  insertSymbolInstance,
  renameSymbol,
  setSymbolLoop,
  symbolDocument,
  symbolInstances,
  type DocumentStore,
  type KareDocument,
  type Layer,
} from "@kare/core";
import type { Editor, EditorState } from "@kare/tools";
import { useRef } from "react";
import { askConfirm, showAlert } from "./ConfirmDialog";
import { NumberField } from "./NumberField";
import { PanelSection } from "./PanelSection";

interface SymbolsPanelProps {
  /** Asıl doküman ve depo: semboller ana dokümanda tutulur. */
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  editorState: EditorState;
  /** Etkin katman (ana dokümanda; sembol düzenlenirken sembolün içindeki). */
  layer: Layer | undefined;
}

/**
 * Bağlı semboller (v2.0): düzenlenen sembol (Done), etkin sembol örneğinin ayarları ve
 * dokümandaki sembollerin listesi (ekle, düzenle, sil).
 */
export function SymbolsPanel({ doc, store, editor, editorState, layer }: SymbolsPanelProps) {
  const symbols = doc.symbols ?? [];
  // Ad yazılırken bütün harfler tek undo adımı.
  const nameTx = useRef<string | undefined>(undefined);
  const editing = editorState.symbolId === null ? undefined : findSymbol(doc, editorState.symbolId);

  if (editing) {
    const count = symbolInstances(doc, editing.id).length;
    const setLength = (frames: number) => {
      const current = store.getState().doc;
      const def = findSymbol(current, editing.id);
      if (!def) return;
      const view = symbolDocument(current, def);
      const next = { ...view, meta: { ...view.meta, duration: Math.max(1, Math.round(frames)) } };
      store.execute(commitSymbolView(current, editing.id, next, "Symbol length"));
    };
    return (
      <PanelSection id="symbols" title="Symbol">
        <p className="hint">
          Editing &ldquo;{editing.name}&rdquo;. Changes appear in all {count} instance
          {count === 1 ? "" : "s"}.
        </p>
        <label className="field">
          <span>Name</span>
          <input
            type="text"
            value={editing.name}
            onFocus={() => (nameTx.current = createId("tx"))}
            onBlur={() => (nameTx.current = undefined)}
            onChange={(e) =>
              store.execute(
                renameSymbol(store.getState().doc, editing.id, e.target.value),
                nameTx.current,
              )
            }
          />
        </label>
        <NumberField
          label="Length (frames)"
          value={editing.duration}
          min={1}
          max={100000}
          live={false}
          onCommit={setLength}
        />
        <button type="button" className="wide" onClick={() => editor.setEditingSymbol(null)}>
          Done
        </button>
      </PanelSection>
    );
  }

  const instance = layer?.type === "symbol" ? layer : undefined;
  const instanceOf = instance && findSymbol(doc, instance.symbolId);
  if (symbols.length === 0 && !instance) return null;

  const insert = (symbolId: string) => {
    const current = store.getState().doc;
    const { command, layerId } = insertSymbolInstance(
      current,
      symbolId,
      null,
      current.layers.length,
    );
    store.execute(command);
    editor.setActiveLayer(layerId);
  };

  const remove = async (symbolId: string, name: string) => {
    const count = symbolInstances(store.getState().doc, symbolId).length;
    const ok = await askConfirm(
      count === 0
        ? `Delete the symbol "${name}"?`
        : `Delete the symbol "${name}" and its ${count} instance${count === 1 ? "" : "s"}?`,
      { confirm: "Delete symbol" },
    );
    if (ok) store.execute(deleteSymbol(store.getState().doc, symbolId));
  };

  return (
    <PanelSection id="symbols" title="Symbols">
      {instance && (
        <>
          <p className="hint">
            {instanceOf
              ? `Instance of "${instanceOf.name}" (${instanceOf.duration} frames). Move, turn, scale, fade and time it like any layer; edit the symbol to change every instance.`
              : "This symbol is missing from the project."}
          </p>
          {instanceOf && (
            <>
              <label className="check-row" title="Start the symbol again when it reaches its end">
                <input
                  type="checkbox"
                  checked={instance.loop !== false}
                  onChange={(e) =>
                    store.execute(
                      setSymbolLoop(store.getState().doc, instance.id, e.target.checked),
                    )
                  }
                />
                Loop
              </label>
              <button
                type="button"
                className="wide"
                onClick={() => editor.setEditingSymbol(instanceOf.id)}
              >
                Edit symbol
              </button>
              <button
                type="button"
                className="wide"
                title="Turn this instance into ordinary layers (a copy of the symbol's layers). The symbol and its other instances don't change."
                onClick={() => {
                  const { command, warnings } = detachSymbol(store.getState().doc, instance.id);
                  store.execute(command);
                  if (warnings.length > 0) void showAlert(warnings.join(" "));
                }}
              >
                Detach from symbol
              </button>
            </>
          )}
        </>
      )}
      {symbols.length > 0 && (
        <ul className="symbol-list">
          {symbols.map((s) => {
            const count = symbolInstances(doc, s.id).length;
            return (
              <li key={s.id} className="symbol-row">
                <span className="symbol-name" title={`${count} instance${count === 1 ? "" : "s"}`}>
                  {s.name} <span className="muted">×{count}</span>
                </span>
                <button
                  type="button"
                  title="Add an instance of this symbol"
                  onClick={() => insert(s.id)}
                >
                  Insert
                </button>
                <button
                  type="button"
                  title="Edit the symbol (all instances change)"
                  onClick={() => editor.setEditingSymbol(s.id)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  title="Delete the symbol and its instances"
                  onClick={() => void remove(s.id, s.name)}
                >
                  Delete
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </PanelSection>
  );
}
