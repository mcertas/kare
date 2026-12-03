import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  buildPsdImport,
  psdHasTags,
  type PsdFile,
  type PsdImportOptions,
  type PsdSummary,
} from "../import/psd";

import { msg, t } from "../i18n";
// PSD içe aktarma penceresi (v2.3): içe aktarmadan önce neyin kurulacağını (resimler, kemikler,
// switch'ler…) gösterir; gizli katmanları atlama seçeneği özeti hemen günceller.

/** Sayılı ifade: İngilizcede tekil/çoğul ayrı anahtar (v2.23). */
const plural = (n: number, one: string, many: string) => (n === 1 ? t(one, { n }) : t(many, { n }));

/** Özetin satırları ("12 pictures", "2 bones (1 bends)"…). */
export function summaryLines(summary: PsdSummary): string[] {
  const lines = [plural(summary.images, msg("{n} picture"), msg("{n} pictures"))];
  if (summary.bones > 0) {
    lines.push(
      plural(summary.bones, msg("{n} bone"), msg("{n} bones")) +
        (summary.flexible > 0
          ? ` (${plural(summary.flexible, msg("{n} picture bends"), msg("{n} pictures bend"))})`
          : ""),
    );
  }
  if (summary.switches > 0) {
    lines.push(plural(summary.switches, msg("{n} switch layer"), msg("{n} switch layers")));
  }
  if (summary.masks > 0)
    lines.push(plural(summary.masks, msg("{n} masked group"), msg("{n} masked groups")));
  if (summary.merged > 0)
    lines.push(plural(summary.merged, msg("{n} merged group"), msg("{n} merged groups")));
  if (summary.ignored > 0) lines.push(t("{n} left out with [ignore]", { n: summary.ignored }));
  if (summary.hidden > 0) lines.push(t("{n} hidden left out", { n: summary.hidden }));
  return lines;
}

interface DialogProps {
  readonly fileName: string;
  /** Kök katmanın adı (dosya adı, uzantısız). */
  readonly name: string;
  readonly file: PsdFile;
  /** Yeniden içe aktarma (v2.3): güncellenecek katman ve seçeneklere göre değişiklik özeti. */
  readonly update?: PsdUpdatePreview;
  readonly onClose: (options: PsdImportOptions | null) => void;
}

/** Yeniden içe aktarmada pencerenin gösterdiği: hedefin adı ve değişikliklerin satırları. */
export interface PsdUpdatePreview {
  readonly targetName: string;
  readonly describe: (options: PsdImportOptions) => { lines: string[] } | { error: string };
}

function Dialog({ fileName, name, file, update, onClose }: DialogProps) {
  const [skipHidden, setSkipHidden] = useState(false);
  const okRef = useRef<HTMLButtonElement>(null);
  const tagged = useMemo(() => psdHasTags(file), [file]);
  const preview = useMemo((): { lines: string[] } | { error: string } => {
    if (update) return update.describe({ skipHidden });
    const built = buildPsdImport(file, name, { skipHidden });
    return built.ok ? { lines: summaryLines(built.result.summary) } : { error: built.error };
  }, [file, name, skipHidden, update]);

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
        <h2 id="psd-title">
          {update
            ? t("Update {layer} from {file}", { layer: update.targetName, file: fileName })
            : t("Import {file}", { file: fileName })}
        </h2>
        {"lines" in preview ? (
          <>
            <p className="hint">{update ? t("kare will change:") : t("kare will add:")}</p>
            <ul className="psd-summary">
              {preview.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {update && (
              <p className="hint">
                {t(
                  "Bones, bindings and animation are kept. Layers no longer in the file are not deleted.",
                )}
              </p>
            )}
            {!update && !tagged && (
              <p className="hint">
                {t(
                  "Tip: tags in layer names, like {example}, build a rig while importing. See the user guide (Files and export → Import PSD).",
                  {
                    example: "arm [bone]",
                  },
                )}
              </p>
            )}
          </>
        ) : (
          <p className="hint warn">{preview.error}</p>
        )}
        <label className="check-row">
          <input
            type="checkbox"
            checked={skipHidden}
            onChange={(e) => setSkipHidden(e.target.checked)}
          />

          {t("Skip hidden layers")}
        </label>
        <div className="modal-actions">
          <button type="button" onClick={() => onClose(null)}>
            {t("Cancel")}
          </button>
          <button
            ref={okRef}
            type="button"
            className="primary"
            disabled={!("lines" in preview)}
            onClick={() => onClose({ skipHidden })}
          >
            {update ? t("Update") : t("Import")}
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
  update?: PsdUpdatePreview,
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
    root.render(
      <Dialog fileName={fileName} name={name} file={file} update={update} onClose={close} />,
    );
  });
}
