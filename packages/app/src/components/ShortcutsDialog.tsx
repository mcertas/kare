import { useEffect, useRef, useState } from "react";
import { useFocusOnOpen } from "./focusOnOpen";
import {
  effectiveShortcuts,
  findConflict,
  type AppAction,
  type ShortcutOverrides,
} from "../actions/actions";
import { eventToShortcut } from "../actions/shortcuts";
import { askConfirm } from "./ConfirmDialog";

interface ShortcutsDialogProps {
  actions: readonly AppAction[];
  overrides: ShortcutOverrides;
  onChange: (overrides: ShortcutOverrides) => void;
  onClose: () => void;
}

/**
 * Klavye kısayolları: tüm eylemler kategorilere göre listelenir. "Change"e basıp yeni tuş
 * kombinasyonuna basınca atanır; başka eylemle çakışırsa uyarılır ve onaylanırsa diğerinden
 * kaldırılır.
 */
export function ShortcutsDialog({ actions, overrides, onChange, onClose }: ShortcutsDialogProps) {
  const [recording, setRecording] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  // Açılınca odak pencerede: Esc hemen kapatır (v2.10.1).
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusOnOpen(dialogRef);
  const categories = [...new Set(actions.map((a) => a.category))];

  // Kayıt sırasında tuşlar uygulamaya ulaşmasın: yakalama aşamasında dinle.
  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecording(null);
        return;
      }
      const shortcut = eventToShortcut(e);
      if (!shortcut) return;
      const conflict = findConflict(actions, overrides, shortcut, recording);
      const assign = () => {
        const next: Record<string, readonly string[]> = { ...overrides, [recording]: [shortcut] };
        if (conflict) {
          next[conflict.id] = effectiveShortcuts(conflict, overrides).filter((s) => s !== shortcut);
        }
        onChange(next);
      };
      // Kayıt biter (dinleyici kalkar), sonra çakışma varsa sorulur.
      setRecording(null);
      if (!conflict) {
        assign();
        return;
      }
      void askConfirm(`${shortcut} is used by "${conflict.label}". Assign it here instead?`, {
        confirm: "Assign",
      }).then((ok) => ok && assign());
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recording, actions, overrides, onChange]);

  const visible = (a: AppAction) =>
    !filter.trim() ||
    `${a.category} ${a.label}`.toLowerCase().includes(filter.trim().toLowerCase());

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && !recording && onClose()}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="modal shortcuts-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        onKeyDown={(e) => {
          if (e.key === "Escape" && !recording) onClose();
          e.stopPropagation();
        }}
      >
        <h2 id="shortcuts-title">Keyboard shortcuts</h2>
        <input
          className="text-input shortcuts-filter"
          placeholder="Filter…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <div className="shortcuts-list">
          {categories.map((category) => {
            const items = actions.filter((a) => a.category === category && visible(a));
            if (items.length === 0) return null;
            return (
              <section key={category}>
                <h3>{category}</h3>
                {items.map((action) => {
                  const shortcuts = effectiveShortcuts(action, overrides);
                  const changed = action.id in overrides;
                  return (
                    <div key={action.id} className="shortcut-row">
                      <span>{action.label}</span>
                      <span className="shortcut-keys">
                        {recording === action.id ? (
                          <em>Press keys… (Esc to cancel)</em>
                        ) : shortcuts.length > 0 ? (
                          shortcuts.map((s) => <kbd key={s}>{s}</kbd>)
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </span>
                      <button type="button" onClick={() => setRecording(action.id)}>
                        Change
                      </button>
                      <button
                        type="button"
                        disabled={!changed}
                        title="Back to the default shortcut"
                        onClick={() => {
                          onChange(
                            Object.fromEntries(
                              Object.entries(overrides).filter(([id]) => id !== action.id),
                            ),
                          );
                        }}
                      >
                        Reset
                      </button>
                    </div>
                  );
                })}
              </section>
            );
          })}
        </div>
        <div className="modal-actions">
          <button
            type="button"
            disabled={Object.keys(overrides).length === 0}
            onClick={() =>
              void askConfirm("Reset all shortcuts to their defaults?", { confirm: "Reset" }).then(
                (ok) => ok && onChange({}),
              )
            }
          >
            Reset all
          </button>
          <button type="button" className="primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
