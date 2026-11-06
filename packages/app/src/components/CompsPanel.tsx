import {
  addComp,
  applyComp,
  compMatches,
  createId,
  deleteComp,
  renameComp,
  updateComp,
  type DocumentStore,
  type Id,
  type KareDocument,
} from "@kare/core";
import { useState } from "react";
import { Icon } from "./Icon";
import { PanelSection } from "./PanelSection";

interface CompsPanelProps {
  doc: KareDocument;
  store: DocumentStore;
}

/**
 * Katman düzenleri (layer comps): hangi katmanların görünür olduğunu adıyla kaydet; listeden
 * birine tıklayınca katmanların görünürlüğü o düzene döner. Dışa aktarırken de seçilebilir.
 */
export function CompsPanel({ doc, store }: CompsPanelProps) {
  const [renaming, setRenaming] = useState<Id | null>(null);
  const comps = doc.comps ?? [];

  const save = () => {
    const id = createId("comp");
    store.execute(addComp(store.getState().doc, `Comp ${comps.length + 1}`, id));
    setRenaming(id);
  };

  const rename = (id: Id, name: string) => {
    setRenaming(null);
    const trimmed = name.trim();
    const comp = comps.find((c) => c.id === id);
    if (trimmed && comp && trimmed !== comp.name) {
      store.execute(renameComp(store.getState().doc, id, trimmed));
    }
  };

  return (
    <PanelSection id="comps" title="Layer Comps">
      {comps.length > 0 && (
        <ul className="layer-list comp-list" aria-label="Layer comps">
          {comps.map((comp) => {
            const current = compMatches(doc, comp.id);
            return (
              <li
                key={comp.id}
                className={`layer-row ${current ? "active" : ""}`}
                aria-current={current}
                title="Click to show only this comp's layers"
                onClick={() => {
                  if (!current) store.execute(applyComp(store.getState().doc, comp.id));
                }}
              >
                <span className="comp-mark" aria-hidden="true">
                  {current ? "◉" : "○"}
                </span>
                {renaming === comp.id ? (
                  <input
                    className="layer-name-input"
                    defaultValue={comp.name}
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                    onBlur={(e) => rename(comp.id, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setRenaming(null);
                      e.stopPropagation();
                    }}
                  />
                ) : (
                  <span
                    className="layer-name"
                    title="Double-click to rename"
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setRenaming(comp.id);
                    }}
                  >
                    {comp.name}
                  </span>
                )}
                <button
                  type="button"
                  className="icon-button"
                  title="Update: save the layers visible now into this comp"
                  aria-label={`Update ${comp.name}`}
                  disabled={current}
                  onClick={(e) => {
                    e.stopPropagation();
                    store.execute(updateComp(store.getState().doc, comp.id));
                  }}
                >
                  <Icon name="refresh" size={14} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  title="Delete comp (the layers stay)"
                  aria-label={`Delete ${comp.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    store.execute(deleteComp(store.getState().doc, comp.id));
                  }}
                >
                  <Icon name="trash" size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        className="wide"
        title="Save which layers are visible now under a name. Layers added later are hidden in the comp."
        onClick={save}
      >
        Save visible layers as comp
      </button>
    </PanelSection>
  );
}
