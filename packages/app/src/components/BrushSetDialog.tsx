import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import { t, translate } from "../i18n";
import { alphaToPngUrl, type ConvertedBrush } from "../import/brushTips";

// Fırça seti içe aktarma penceresi (v2.26): dosyadaki fırçalar uçlarıyla listelenir; hangilerinin
// alınacağı seçilir. kare'de karşılığı olmayan ayarlar her fırçanın altında yazar.

interface DialogProps {
  readonly name: string;
  readonly brushes: readonly ConvertedBrush[];
  readonly onClose: (chosen: number[] | null) => void;
}

export function BrushSetDialog({ name, brushes, onClose }: DialogProps) {
  const [chosen, setChosen] = useState<ReadonlySet<number>>(() => new Set(brushes.keys()));
  const okRef = useRef<HTMLButtonElement>(null);
  // Uçların küçük resimleri bir kez üretilir.
  const previews = useMemo(() => brushes.map((b) => alphaToPngUrl(b.tip)), [brushes]);

  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose(null);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const toggle = (i: number) => {
    const next = new Set(chosen);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setChosen(next);
  };

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose(null)}
    >
      <div
        className="modal brush-set-import"
        role="dialog"
        aria-modal="true"
        aria-labelledby="brush-set-title"
      >
        <h2 id="brush-set-title">{t("Import brushes")}</h2>
        <p className="hint">
          {t(
            "{name} has {count} brushes. Pick the ones to add to this project; they are saved inside the project file.",
            { name, count: brushes.length },
          )}
        </p>
        <div className="brush-set-actions">
          <button type="button" onClick={() => setChosen(new Set(brushes.keys()))}>
            {t("Select all")}
          </button>
          <button type="button" onClick={() => setChosen(new Set())}>
            {t("Select none")}
          </button>
        </div>
        <ul className="brush-set-list" aria-label={t("Brushes in the file")}>
          {brushes.map((brush, i) => (
            <li key={i}>
              <label className="check-row">
                <input type="checkbox" checked={chosen.has(i)} onChange={() => toggle(i)} />
                <img className="brush-set-tip" src={previews[i]} alt="" width={32} height={32} />
                <span>{brush.name}</span>
              </label>
              {brush.notes.length > 0 && (
                <p className="hint">
                  {t("Differs from the original: {list}", {
                    list: brush.notes.map((n) => translate(n)).join(", "),
                  })}
                </p>
              )}
            </li>
          ))}
        </ul>
        <div className="modal-actions">
          <button type="button" onClick={() => onClose(null)}>
            {t("Cancel")}
          </button>
          <button
            ref={okRef}
            type="button"
            className="primary"
            disabled={chosen.size === 0}
            onClick={() => onClose([...chosen].sort((a, b) => a - b))}
          >
            {t("Import {count}", { count: chosen.size })}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Pencereyi açar; seçilen fırçaların sıraları ya da vazgeçilirse `null`. */
export function askBrushSet(
  name: string,
  brushes: readonly ConvertedBrush[],
): Promise<number[] | null> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const close = (chosen: number[] | null) => {
      root.unmount();
      host.remove();
      previous?.focus();
      resolve(chosen);
    };
    root.render(<BrushSetDialog name={name} brushes={brushes} onClose={close} />);
  });
}
