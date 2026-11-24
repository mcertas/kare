import {
  canNestSymbol,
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
  type Command,
  type DocumentStore,
  type KareDocument,
  type Layer,
  type SymbolDefinition,
  type SymbolLayer,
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
 * dokümandaki sembollerin listesi (ekle, düzenle, sil). Bir sembol düzenlenirken (v2.4) liste
 * başka sembollerin örneklerini onun içine ekler (döngü yaratanlar kapalı); sembolün içindeki
 * örnekler de ayarlanır, düzenlenir ve ayrılır.
 */
export function SymbolsPanel({ doc, store, editor, editorState, layer }: SymbolsPanelProps) {
  const symbols = doc.symbols ?? [];
  // Ad yazılırken bütün harfler tek undo adımı.
  const nameTx = useRef<string | undefined>(undefined);
  const editing = editorState.symbolId === null ? undefined : findSymbol(doc, editorState.symbolId);
  // Örnek ve ekleme komutları düzenlenen dokümana (sembol düzenlenirken sembolün görünümüne).
  const target = (): KareDocument => (editing ? editor.document() : store.getState().doc);
  const run = (command: Command) => {
    if (editing) editor.execute(command);
    else store.execute(command);
  };

  const instance = layer?.type === "symbol" ? layer : undefined;
  if (!editing && symbols.length === 0 && !instance) return null;

  return (
    <>
      {editing && (
        <EditingSection editing={editing} doc={doc} store={store} editor={editor} nameTx={nameTx} />
      )}
      <PanelSection id="symbols" title="Symbols">
        {instance && (
          <InstanceSection
            instance={instance}
            doc={doc}
            editor={editor}
            target={target}
            run={run}
          />
        )}
        {symbols.length > 0 && (
          <SymbolList
            symbols={symbols}
            doc={doc}
            store={store}
            editor={editor}
            editing={editing}
            target={target}
            run={run}
          />
        )}
      </PanelSection>
    </>
  );
}

function EditingSection({
  editing,
  doc,
  store,
  editor,
  nameTx,
}: {
  editing: SymbolDefinition;
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  nameTx: React.MutableRefObject<string | undefined>;
}) {
  const count = symbolInstances(doc, editing.id).length;
  // İç içe düzenlemede (v2.7) Done dıştaki sembole döner.
  const outerId = editor.symbolTrail().at(-1);
  const outer = outerId === undefined ? undefined : findSymbol(doc, outerId);
  const setLength = (frames: number) => {
    const current = store.getState().doc;
    const def = findSymbol(current, editing.id);
    if (!def) return;
    const view = symbolDocument(current, def);
    const next = { ...view, meta: { ...view.meta, duration: Math.max(1, Math.round(frames)) } };
    store.execute(commitSymbolView(current, editing.id, next, "Symbol length"));
  };
  return (
    <PanelSection id="symbol-editing" title="Symbol">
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
      <button
        type="button"
        className="wide"
        title={outer ? `Go back to editing "${outer.name}"` : "Go back to the main animation"}
        onClick={() => editor.exitSymbol()}
      >
        {outer ? `Done (back to "${outer.name}")` : "Done"}
      </button>
      {outer && (
        <button
          type="button"
          className="wide"
          title="Leave every symbol and go back to the main animation"
          onClick={() => editor.setEditingSymbol(null)}
        >
          Back to main animation
        </button>
      )}
    </PanelSection>
  );
}

function InstanceSection({
  instance,
  doc,
  editor,
  target,
  run,
}: {
  instance: SymbolLayer;
  doc: KareDocument;
  editor: Editor;
  target: () => KareDocument;
  run: (command: Command) => void;
}) {
  const instanceOf = findSymbol(doc, instance.symbolId);
  return (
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
              onChange={(e) => run(setSymbolLoop(target(), instance.id, e.target.checked))}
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
              const { command, warnings } = detachSymbol(target(), instance.id);
              run(command);
              if (warnings.length > 0) void showAlert(warnings.join(" "));
            }}
          >
            Detach from symbol
          </button>
        </>
      )}
    </>
  );
}

function SymbolList({
  symbols,
  doc,
  store,
  editor,
  editing,
  target,
  run,
}: {
  symbols: readonly SymbolDefinition[];
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  editing: SymbolDefinition | undefined;
  target: () => KareDocument;
  run: (command: Command) => void;
}) {
  const insert = (symbolId: string) => {
    const current = target();
    const { command, layerId } = insertSymbolInstance(
      current,
      symbolId,
      null,
      current.layers.length,
    );
    run(command);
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
    <ul className="symbol-list">
      {symbols.map((s) => {
        const count = symbolInstances(doc, s.id).length;
        const nestable = canNestSymbol(doc, s.id, editing?.id ?? null);
        return (
          <li key={s.id} className="symbol-row">
            <span className="symbol-name" title={`${count} instance${count === 1 ? "" : "s"}`}>
              {s.name} <span className="muted">×{count}</span>
            </span>
            <button
              type="button"
              disabled={!nestable}
              title={
                nestable
                  ? editing
                    ? `Add an instance of this symbol inside "${editing.name}"`
                    : "Add an instance of this symbol"
                  : "A symbol can't contain itself or a symbol that contains it"
              }
              onClick={() => insert(s.id)}
            >
              Insert
            </button>
            {!editing && (
              <>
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
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
