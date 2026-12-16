import { useEffect, useMemo, useRef, useState } from "react";
import {
  effectiveShortcuts,
  fuzzyScore,
  type AppAction,
  type ShortcutOverrides,
} from "../actions/actions";
import { keywordScore } from "../actions/keywords";
import { t, translate } from "../i18n";

interface CommandPaletteProps {
  actions: readonly AppAction[];
  overrides: ShortcutOverrides;
  onClose: () => void;
}

const MAX_RESULTS = 12;

/** Yazarak komut bulup çalıştırma (Ctrl+Space). ↑/↓ seç, Enter çalıştır, Esc kapat. */
export function CommandPalette({ actions, overrides, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => {
    const scored = actions
      .filter((a) => !a.hidden && (a.enabled?.() ?? true))
      .flatMap((a) => {
        // Hem etkin dildeki hem İngilizce adla bulunabilsin.
        const label = translate(a.label);
        const score = Math.max(
          fuzzyScore(query, `${t(a.category)} ${label}`) ?? -Infinity,
          fuzzyScore(query, `${a.category} ${a.label}`) ?? -Infinity,
        );
        const labelScore = Math.max(
          fuzzyScore(query, label) ?? -Infinity,
          fuzzyScore(query, a.label) ?? -Infinity,
        );
        const best = Math.max(score, labelScore + 1, keywordScore(query, a.id) ?? -Infinity);
        return best === -Infinity ? [] : [{ action: a, score: best }];
      });
    // Sorgu boşsa liste sırası (kategori sırası) korunur.
    if (query.trim()) scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, MAX_RESULTS).map((r) => r.action);
  }, [actions, query]);

  useEffect(() => setIndex(0), [query]);

  useEffect(() => {
    listRef.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const run = (action: AppAction | undefined) => {
    if (!action) return;
    onClose();
    // Palet kapandıktan sonra çalışsın ki odak ve klavye olayları karışmasın.
    requestAnimationFrame(() => action.run());
  };

  return (
    <div
      className="modal-backdrop palette-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="command-palette"
        role="dialog"
        aria-modal="true"
        aria-label={t("Command palette")}
      >
        <input
          className="palette-input"
          autoFocus
          placeholder={t("Type a command…")}
          value={query}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={results[index] ? `palette-${results[index].id}` : undefined}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setIndex((i) => Math.min(results.length - 1, i + 1));
            else if (e.key === "ArrowUp") setIndex((i) => Math.max(0, i - 1));
            else if (e.key === "Enter") run(results[index]);
            else if (e.key === "Escape") onClose();
            else return;
            e.preventDefault();
            e.stopPropagation();
          }}
        />
        <ul className="palette-results" id="palette-results" role="listbox" ref={listRef}>
          {results.length === 0 && <li className="palette-empty">{t("No matching commands")}</li>}
          {results.map((action, i) => (
            <li
              key={action.id}
              id={`palette-${action.id}`}
              role="option"
              aria-selected={i === index}
              className={i === index ? "active" : ""}
              onPointerEnter={() => setIndex(i)}
              onClick={() => run(action)}
            >
              <span className="palette-category">{t(action.category)}</span>
              <span className="palette-label">{translate(action.label)}</span>
              {effectiveShortcuts(action, overrides)[0] && (
                <kbd>{effectiveShortcuts(action, overrides)[0]}</kbd>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
