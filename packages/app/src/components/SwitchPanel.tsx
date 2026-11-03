import {
  activeSwitchChild,
  setSwitchChild,
  type DocumentStore,
  type KareDocument,
  type SwitchLayer,
} from "@kare/core";
import type { Editor } from "@kare/tools";
import { PanelSection } from "./PanelSection";

interface SwitchPanelProps {
  doc: KareDocument;
  store: DocumentStore;
  editor: Editor;
  layer: SwitchLayer;
  frame: number;
  /** Kare kare: o karede yeni (veya kopya) çizim. */
  onAddDrawing: (copyCurrent: boolean) => void;
}

/**
 * Switch katmanının alt katmanları: bu karede hangisinin görüneceğini seç (otomatik anahtar)
 * ve kare kare çizim için yeni çizim ekle.
 */
export function SwitchPanel({ doc, store, editor, layer, frame, onAddDrawing }: SwitchPanelProps) {
  const visible = activeSwitchChild(layer, doc.animation, frame);
  const children = [...layer.children].reverse();

  return (
    <PanelSection id="switch" title={`Switch · ${layer.name}`}>
      {children.length === 0 ? (
        <p className="hint">
          Add drawings with New drawing below, or drag layers into this switch layer. One of them is
          shown at a time.
        </p>
      ) : (
        <ul className="layer-list switch-list" aria-label="Switch layers">
          {children.map((child) => (
            <li
              key={child.id}
              className={`layer-row ${child.id === visible ? "active" : ""}`}
              aria-selected={child.id === visible}
              title="Show this layer from the current frame on"
              onClick={() => store.execute(setSwitchChild(doc, layer.id, child.id, frame))}
              onDoubleClick={() => editor.setActiveLayer(child.id)}
            >
              <span className="switch-mark" aria-hidden="true">
                {child.id === visible ? "●" : "○"}
              </span>
              <span className="layer-name">{child.name}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="button-grid">
        <button
          type="button"
          title="Add an empty drawing shown from this frame on (Shift+N)"
          onClick={() => onAddDrawing(false)}
        >
          New drawing
        </button>
        <button
          type="button"
          disabled={visible === null}
          title="Copy the drawing shown at this frame and show the copy from here on (Alt+Shift+N)"
          onClick={() => onAddDrawing(true)}
        >
          Duplicate drawing
        </button>
      </div>
      <p className="hint">Click: show from this frame. Double-click: edit that drawing.</p>
    </PanelSection>
  );
}
