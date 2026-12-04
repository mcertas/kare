import {
  canRedo,
  canUndo,
  renameDocument,
  type DocumentStore,
  type HistoryState,
} from "@kare/core";
import { useState } from "react";
import type { SaveStatus } from "../appState";
import { MenuBar, type Menu } from "./MenuBar";
import { getLanguage, t, translate } from "../i18n";

interface TopBarProps {
  store: DocumentStore;
  state: HistoryState;
  saveStatus: SaveStatus;
  /** Açık/kaydedilmiş dosyanın adı; hiç kaydedilmediyse `null`. */
  fileName: string | null;
  /** Son dosya kaydından sonra değişiklik var mı? */
  dirty: boolean;
  /** Menü çubuğu; eylem listesinden üretilir. */
  menus: readonly Menu[];
}

function statusText(status: SaveStatus): string {
  // Geri yüklenen çalışma için yazı gösterilmez (kullanıcı isteği).
  if (!status || status.kind === "restored") return "";
  if (status.kind === "error") return t("Couldn't save to the browser");
  const time = status.at.toLocaleTimeString(getLanguage() === "tr" ? "tr-TR" : "en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return t("Saved in browser · {time}", { time });
}

export function TopBar({ store, state, saveStatus, fileName, dirty, menus }: TopBarProps) {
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
      <MenuBar menus={menus} />
      {/* Geri al / yinele menülerin hemen sağında: sağ uçta fark edilmiyordu (v2.23). */}
      <div className="topbar-actions">
        <button
          type="button"
          className="icon-only"
          onClick={store.undo}
          disabled={!canUndo(state)}
          aria-label={t("Undo")}
          title={
            undoLabel
              ? t("Undo: {label} (Ctrl+Z)", { label: translate(undoLabel) })
              : t("Undo (Ctrl+Z)")
          }
        >
          <HistoryIcon direction="undo" />
        </button>
        <button
          type="button"
          className="icon-only"
          onClick={store.redo}
          disabled={!canRedo(state)}
          aria-label={t("Redo")}
          title={
            redoLabel
              ? t("Redo: {label} (Ctrl+Y)", { label: translate(redoLabel) })
              : t("Redo (Ctrl+Y)")
          }
        >
          <HistoryIcon direction="redo" />
        </button>
      </div>
      {/* key: undo/redo ile ad değişince alan yeni değerle yeniden kurulur. */}
      <NameField key={name} value={name} onCommit={rename} />
      <span className="file-name" title={dirty ? t("Unsaved changes") : undefined}>
        {fileName ?? t("Not saved")}
        {dirty && " •"}
      </span>
      <span className={`save-status ${saveStatus?.kind === "error" ? "error" : ""}`}>
        {statusText(saveStatus)}
      </span>
    </header>
  );
}

/** Standart geri al / yinele simgesi: kıvrık ok; yinele, geri alın aynası. */
export function HistoryIcon({ direction }: { direction: "undo" | "redo" }) {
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
      aria-label={t("Document name")}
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
