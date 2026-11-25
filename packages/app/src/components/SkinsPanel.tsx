// Kostümler (v2.12): kemik ya da grup katmanının çizim takımları. Etkin kostüm, içerideki
// switch katmanlarının hangi çizimi göstereceğini seçer; animasyon aynı kalır.
import {
  addSkin,
  deleteSkin,
  renameSkin,
  setActiveSkin,
  switchesInside,
  type DocumentStore,
  type KareDocument,
  type SkinnableLayer,
} from "@kare/core";
import { useState } from "react";
import { askConfirm } from "./ConfirmDialog";
import { PanelSection } from "./PanelSection";

interface SkinsPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  layer: SkinnableLayer;
  /** Yeni kostüm bu karede görünen çizimlerle başlar. */
  frame: number;
}

export function SkinsPanel({ doc, store, layer, frame }: SkinsPanelProps) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const skins = layer.skins ?? [];
  const switches = switchesInside(layer);
  // Silinmiş switch'lerin eski seçimleri sayılmaz.
  const inside = new Set(switches.map((s) => s.id));
  const controlled = new Set(
    skins.flatMap((s) => Object.keys(s.choices)).filter((id) => inside.has(id)),
  );
  const active = skins.find((s) => s.id === layer.activeSkin);

  const create = () => {
    const { command } = addSkin(store.getState().doc, layer.id, frame);
    store.execute(command);
  };

  const remove = async (id: string, name: string) => {
    const ok = await askConfirm(`Delete the skin "${name}"? Its drawing choices are lost.`, {
      confirm: "Delete",
    });
    if (ok) store.execute(deleteSkin(store.getState().doc, layer.id, id));
  };

  return (
    <PanelSection id="skins" title={`Skins · ${layer.name}`}>
      {switches.length === 0 ? (
        <p className="hint">
          A skin picks which drawing each switch layer inside {layer.name} shows (another outfit,
          the back of the head). Add switch layers with the drawings to choose from first.
        </p>
      ) : (
        <>
          {skins.length > 0 && (
            <ul className="layer-list switch-list" aria-label="Skins">
              <li
                className={`layer-row ${active ? "" : "active"}`}
                aria-selected={!active}
                title="No skin: every switch layer follows its own keys"
                onClick={() => store.execute(setActiveSkin(doc, layer.id, null))}
              >
                <span className="switch-mark" aria-hidden="true">
                  {active ? "○" : "●"}
                </span>
                <span className="layer-name hidden-layer">None</span>
              </li>
              {skins.map((skin) => (
                <li
                  key={skin.id}
                  className={`layer-row ${skin.id === active?.id ? "active" : ""}`}
                  aria-selected={skin.id === active?.id}
                  title="Wear this skin. Double-click to rename"
                  onClick={() => store.execute(setActiveSkin(doc, layer.id, skin.id))}
                >
                  <span className="switch-mark" aria-hidden="true">
                    {skin.id === active?.id ? "●" : "○"}
                  </span>
                  {renaming === skin.id ? (
                    <input
                      className="layer-name-input"
                      defaultValue={skin.name}
                      autoFocus
                      aria-label="Skin name"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter") e.currentTarget.blur();
                        if (e.key === "Escape") setRenaming(null);
                      }}
                      onBlur={(e) => {
                        setRenaming(null);
                        const name = e.target.value.trim();
                        if (name && name !== skin.name) {
                          store.execute(renameSkin(store.getState().doc, layer.id, skin.id, name));
                        }
                      }}
                    />
                  ) : (
                    <span className="layer-name" onDoubleClick={() => setRenaming(skin.id)}>
                      {skin.name}
                    </span>
                  )}
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Delete skin ${skin.name}`}
                    title="Delete this skin"
                    onClick={(e) => {
                      e.stopPropagation();
                      void remove(skin.id, skin.name);
                    }}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="wide"
            title={
              skins.length === 0
                ? "Make a skin from the drawings the switch layers show now; it controls all of them"
                : "Make another skin, starting from the drawings shown now"
            }
            onClick={create}
          >
            New skin
          </button>
          <p className="hint">
            {skins.length === 0
              ? `A skin remembers which drawing each of the ${switches.length} switch ${
                  switches.length === 1 ? "layer" : "layers"
                } inside shows. Make one, then another, and pick drawings in the Switch section: each skin keeps its own.`
              : active
                ? `Wearing ${active.name}. Picking a drawing in a switch it controls (${controlled.size} of ${switches.length}) changes the skin, not the keys.`
                : "No skin: the switch layers follow their own keys."}
          </p>
        </>
      )}
    </PanelSection>
  );
}
