import { useEffect, useMemo, useRef, useState } from "react";
import {
  effectiveShortcuts,
  fuzzyScore,
  type AppAction,
  type ShortcutOverrides,
} from "../actions/actions";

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
        const score = fuzzyScore(query, `${a.category} ${a.label}`);
        const labelScore = fuzzyScore(query, a.label);
        const best = Math.max(score ?? -Infinity, labelScore === null ? -Infinity : labelScore + 1);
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
      <div className="command-palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <input
          className="palette-input"
          autoFocus
          placeholder="Type a command…"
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
          {results.length === 0 && <li className="palette-empty">No matching commands</li>}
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
              <span className="palette-category">{action.category}</span>
              <span className="palette-label">{action.label}</span>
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
