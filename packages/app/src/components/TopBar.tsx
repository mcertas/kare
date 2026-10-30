import {
  canRedo,
  canUndo,
  renameDocument,
  type DocumentStore,
  type HistoryState,
} from "@kare/core";
import { useState } from "react";
import type { SaveStatus } from "../App";
import { clearAutosave } from "../autosave";

export interface FileActions {
  open(): void;
  save(): void;
  saveAs(): void;
  export(): void;
  preview(): void;
}

interface TopBarProps {
  store: DocumentStore;
  state: HistoryState;
  saveStatus: SaveStatus;
  /** Açık/kaydedilmiş dosyanın adı; hiç kaydedilmediyse `null`. */
  fileName: string | null;
  /** Son dosya kaydından sonra değişiklik var mı? */
  dirty: boolean;
  actions: FileActions;
}

function statusText(status: SaveStatus): string {
  if (!status) return "";
  if (status.kind === "restored") return "Önceki çalışma geri yüklendi";
  if (status.kind === "error") return "Tarayıcıya kaydedilemedi";
  const time = status.at.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  return `Tarayıcıya kaydedildi · ${time}`;
}

async function startNewDocument(dirty: boolean) {
  const message = dirty
    ? "Yeni dokümana başlansın mı? Dosyaya kaydedilmemiş değişiklikler kaybolacak."
    : "Yeni dokümana başlansın mı?";
  if (!window.confirm(message)) return;
  await clearAutosave();
  window.location.reload();
}

export function TopBar({ store, state, saveStatus, fileName, dirty, actions }: TopBarProps) {
  const name = state.doc.meta.name;
  const undoLabel = state.past.at(-1)?.label;
  const redoLabel = state.future[0]?.label;

  const rename = (next: string) => {
    const trimmed = next.trim();
    if (trimmed && trimmed !== name) store.execute(renameDocument(store.getState().doc, trimmed));
  };

  return (
    <header className="topbar">
      <span className="logo">
        <img src="/icon-192.png" alt="" width={24} height={24} />
        kare
      </span>
      {/* key: undo/redo ile ad değişince alan yeni değerle yeniden kurulur. */}
      <NameField key={name} value={name} onCommit={rename} />
      <span className="file-name" title={dirty ? "Kaydedilmemiş değişiklikler var" : undefined}>
        {fileName ?? "Kaydedilmedi"}
        {dirty && " •"}
      </span>
      <span className={`save-status ${saveStatus?.kind === "error" ? "error" : ""}`}>
        {statusText(saveStatus)}
      </span>
      <div className="topbar-actions">
        <button
          type="button"
          title="Boş bir dokümanla baştan başla"
          onClick={() => void startNewDocument(dirty)}
        >
          Yeni
        </button>
        <button type="button" title="Proje dosyası aç (Ctrl+O)" onClick={actions.open}>
          Aç
        </button>
        <button type="button" title="Kaydet (Ctrl+S)" onClick={actions.save}>
          Kaydet
        </button>
        <button type="button" title="Farklı kaydet (Ctrl+Shift+S)" onClick={actions.saveAs}>
          Farklı kaydet
        </button>
        <button
          type="button"
          title="Resim dizisi, GIF veya video olarak dışa aktar (Ctrl+E)"
          onClick={actions.export}
        >
          Dışa aktar
        </button>
        <button type="button" title="Oynatıcıda yeni sekmede aç" onClick={actions.preview}>
          Önizle
        </button>
        <span className="divider" />
        <button
          type="button"
          onClick={store.undo}
          disabled={!canUndo(state)}
          title={undoLabel ? `Geri al: ${undoLabel} (Ctrl+Z)` : "Geri al (Ctrl+Z)"}
        >
          Geri al
        </button>
        <button
          type="button"
          onClick={store.redo}
          disabled={!canRedo(state)}
          title={redoLabel ? `Yinele: ${redoLabel} (Ctrl+Y)` : "Yinele (Ctrl+Y)"}
        >
          Yinele
        </button>
      </div>
    </header>
  );
}

interface NameFieldProps {
  value: string;
  onCommit: (value: string) => void;
}

function NameField({ value, onCommit }: NameFieldProps) {
  const [draft, setDraft] = useState(value);

  return (
    <input
      className="doc-name"
      aria-label="Doküman adı"
      value={draft}
      spellCheck={false}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => onCommit(draft)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          const input = e.currentTarget;
          setDraft(value);
          // Taslak sıfırlandıktan sonra blur olsun ki vazgeçilen ad kaydedilmesin.
          requestAnimationFrame(() => input.blur());
        }
      }}
    />
  );
}
