import {
  activeSceneId,
  addScene,
  createId,
  deleteScene,
  duplicateScene,
  moveScene,
  renameScene,
  sceneList,
  switchScene,
  type DocumentStore,
  type KareDocument,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { useRef } from "react";
import { askConfirm } from "./ConfirmDialog";
import { PanelSection } from "./PanelSection";

interface ScenesPanelProps {
  /** Asıl doküman ve depo: sahneler ana dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
}

/**
 * Sahneler (v2.0): projedeki sahnelerin listesi. Tıklanan sahneye geçilir; etkin sahnenin adı
 * değiştirilir, sahne eklenir, çoğaltılır, sıralanır ve silinir.
 */
export function ScenesPanel({ doc, store, editor }: ScenesPanelProps) {
  const scenes = sceneList(doc);
  const active = activeSceneId(doc);
  const index = scenes.findIndex((s) => s.id === active);
  const current = scenes[index];
  const nameTx = useRef<string | undefined>(undefined);

  /** Sembol ya da aksiyon düzenleniyorsa önce ondan çıkılır; sahne ana dokümanda değişir. */
  const leaveEditing = () => {
    editor.setEditingSymbol(null);
    editor.setEditingAction(null);
  };

  const run = (make: (d: KareDocument) => { command: Parameters<DocumentStore["execute"]>[0] }) => {
    leaveEditing();
    store.execute(make(store.getState().doc).command);
  };

  const remove = async () => {
    if (!current) return;
    const ok = await askConfirm(`Delete the scene "${current.name}" and everything in it?`, {
      confirm: "Delete scene",
    });
    if (!ok) return;
    leaveEditing();
    store.execute(deleteScene(store.getState().doc, current.id));
  };

  return (
    <PanelSection id="scenes" title="Scenes">
      <ul className="scene-list" aria-label="Scenes">
        {scenes.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              className={`scene-row ${s.id === active ? "active" : ""}`}
              aria-current={s.id === active ? "true" : undefined}
              title={s.id === active ? "The scene you are editing" : "Go to this scene"}
              onClick={() => {
                if (s.id === active) return;
                leaveEditing();
                store.execute(switchScene(store.getState().doc, s.id));
              }}
            >
              <span className="scene-number">{i + 1}</span>
              <span className="scene-name">{s.name}</span>
              {s.content && <span className="muted">{s.content.duration} fr</span>}
            </button>
          </li>
        ))}
      </ul>
      {current && (
        <label className="field">
          <span>Name</span>
          <input
            type="text"
            value={current.name}
            onFocus={() => (nameTx.current = createId("tx"))}
            onBlur={() => (nameTx.current = undefined)}
            onChange={(e) =>
              store.execute(
                renameScene(store.getState().doc, current.id, e.target.value),
                nameTx.current,
              )
            }
          />
        </label>
      )}
      <div className="button-grid">
        <button
          type="button"
          title="Add an empty scene after this one"
          onClick={() => run((d) => addScene(d))}
        >
          New scene
        </button>
        <button
          type="button"
          title="Copy this scene with its layers, animation and sound"
          onClick={() => run((d) => duplicateScene(d))}
        >
          Duplicate
        </button>
        <button
          type="button"
          disabled={index <= 0}
          title="Move this scene earlier"
          onClick={() => current && store.execute(moveScene(store.getState().doc, current.id, -1))}
        >
          Move up
        </button>
        <button
          type="button"
          disabled={index === -1 || index >= scenes.length - 1}
          title="Move this scene later"
          onClick={() => current && store.execute(moveScene(store.getState().doc, current.id, 1))}
        >
          Move down
        </button>
      </div>
      <button
        type="button"
        className="wide"
        disabled={scenes.length <= 1}
        title="Delete this scene"
        onClick={() => void remove()}
      >
        Delete scene
      </button>
    </PanelSection>
  );
}
