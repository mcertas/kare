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
import { MenuBar, type Menu } from "./MenuBar";

export interface FileActions {
  open(): void;
  save(): void;
  saveAs(): void;
  export(): void;
  preview(): void;
  documentSettings(): void;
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

  // Düzen, Pencere ve Yardım menüleri ileride buraya eklenecek.
  const menus: Menu[] = [
    {
      label: "Dosya",
      entries: [
        { label: "Yeni", onSelect: () => void startNewDocument(dirty) },
        { label: "Aç…", shortcut: "Ctrl+O", onSelect: actions.open },
        "separator",
        { label: "Kaydet", shortcut: "Ctrl+S", onSelect: actions.save },
        { label: "Farklı kaydet…", shortcut: "Ctrl+Shift+S", onSelect: actions.saveAs },
        "separator",
        { label: "Doküman ayarları…", onSelect: actions.documentSettings },
        "separator",
        { label: "Dışa aktar…", shortcut: "Ctrl+E", onSelect: actions.export },
        { label: "Önizle", onSelect: actions.preview },
      ],
    },
  ];

  return (
    <header className="topbar">
      <span className="logo">
        <img src="/icon-192.png" alt="" width={24} height={24} />
        kare
      </span>
      <MenuBar menus={menus} />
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
          className="icon-only"
          onClick={store.undo}
          disabled={!canUndo(state)}
          aria-label="Geri al"
          title={undoLabel ? `Geri al: ${undoLabel} (Ctrl+Z)` : "Geri al (Ctrl+Z)"}
        >
          <HistoryIcon direction="undo" />
        </button>
        <button
          type="button"
          className="icon-only"
          onClick={store.redo}
          disabled={!canRedo(state)}
          aria-label="Yinele"
          title={redoLabel ? `Yinele: ${redoLabel} (Ctrl+Y)` : "Yinele (Ctrl+Y)"}
        >
          <HistoryIcon direction="redo" />
        </button>
      </div>
    </header>
  );
}

/** Standart geri al / yinele simgesi: kıvrık ok; yinele, geri alın aynası. */
function HistoryIcon({ direction }: { direction: "undo" | "redo" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      style={direction === "redo" ? { transform: "scaleX(-1)" } : undefined}
    >
      <path
        d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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
