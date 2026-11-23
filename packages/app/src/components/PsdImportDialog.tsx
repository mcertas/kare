import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  buildPsdImport,
  psdHasTags,
  type PsdFile,
  type PsdImportOptions,
  type PsdSummary,
} from "../import/psd";

// PSD içe aktarma penceresi (v2.3): içe aktarmadan önce neyin kurulacağını (resimler, kemikler,
// switch'ler…) gösterir; gizli katmanları atlama seçeneği özeti hemen günceller.

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Özetin satırları ("12 pictures", "2 bones (1 bends)"…). */
export function summaryLines(summary: PsdSummary): string[] {
  const lines = [plural(summary.images, "picture")];
  if (summary.bones > 0) {
    lines.push(
      plural(summary.bones, "bone") +
        (summary.flexible > 0 ? ` (${plural(summary.flexible, "picture")} bend)` : ""),
    );
  }
  if (summary.switches > 0) lines.push(plural(summary.switches, "switch layer"));
  if (summary.masks > 0) lines.push(plural(summary.masks, "masked group"));
  if (summary.merged > 0) lines.push(plural(summary.merged, "merged group"));
  if (summary.ignored > 0) lines.push(`${summary.ignored} left out with [ignore]`);
  if (summary.hidden > 0) lines.push(`${summary.hidden} hidden left out`);
  return lines;
}

interface DialogProps {
  readonly fileName: string;
  /** Kök katmanın adı (dosya adı, uzantısız). */
  readonly name: string;
  readonly file: PsdFile;
  readonly onClose: (options: PsdImportOptions | null) => void;
}

function Dialog({ fileName, name, file, onClose }: DialogProps) {
  const [skipHidden, setSkipHidden] = useState(false);
  const okRef = useRef<HTMLButtonElement>(null);
  const tagged = useMemo(() => psdHasTags(file), [file]);
  const result = useMemo(
    () => buildPsdImport(file, name, { skipHidden }),
    [file, name, skipHidden],
  );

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

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose(null)}
    >
      <div className="modal psd-import" role="dialog" aria-modal="true" aria-labelledby="psd-title">
        <h2 id="psd-title">Import {fileName}</h2>
        {result.ok ? (
          <>
            <p className="hint">kare will add:</p>
            <ul className="psd-summary">
              {summaryLines(result.result.summary).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {!tagged && (
              <p className="hint">
                Tip: tags in layer names, like <code>arm [bone]</code>, build a rig while importing.
                See the user guide (Files and export → Import PSD).
              </p>
            )}
          </>
        ) : (
          <p className="hint warn">{result.error}</p>
        )}
        <label className="check-row">
          <input
            type="checkbox"
            checked={skipHidden}
            onChange={(e) => setSkipHidden(e.target.checked)}
          />
          Skip hidden layers
        </label>
        <div className="modal-actions">
          <button type="button" onClick={() => onClose(null)}>
            Cancel
          </button>
          <button
            ref={okRef}
            type="button"
            className="primary"
            disabled={!result.ok}
            onClick={() => onClose({ skipHidden })}
          >
            Import
          </button>
        </div>
      </div>
    </div>
  );
}

/** Pencereyi açar; kullanıcı içe aktarırsa seçenekler, vazgeçerse `null`. */
export function askPsdImport(
  fileName: string,
  name: string,
  file: PsdFile,
): Promise<PsdImportOptions | null> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const close = (options: PsdImportOptions | null) => {
      root.unmount();
      host.remove();
      previous?.focus();
      resolve(options);
    };
    root.render(<Dialog fileName={fileName} name={name} file={file} onClose={close} />);
  });
}
