import {
  addBrush,
  findBrush,
  listBrushes,
  type DocumentStore,
  type KareDocument,
  type ShapeStyle,
  type StrokeBrush,
} from "@kare/core";
import { useRef, useState } from "react";
import { readBrushFile } from "../brushImport";
import { BrushDialog } from "./BrushDialog";

interface BrushFieldsProps {
  /** Asıl doküman ve depo: içe aktarılan fırçalar dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  brush: StrokeBrush | undefined;
  /** Önizlemenin rengi ve kalınlığı (geçerli çizgi). */
  color: string | null;
  width: number;
  /** Seçili şekillere ve yeni şekillere uygular (`undefined`: düz çizgi). */
  onChange: (patch: Partial<ShapeStyle>, transaction?: string) => void;
}

/**
 * Çizginin fırçası (Color bölümünde, Width'in altında): yerleşik ve içe aktarılmış fırçalar
 * arasından seçim ve görüntüden fırça yapma. Width dışındaki ayarlar Settings… ile açılan
 * pencerededir.
 */
export function BrushFields({ doc, store, brush, color, width, onChange }: BrushFieldsProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const known = brush && findBrush(doc, brush.id);

  const select = (id: string) => {
    const found = id ? findBrush(doc, id) : undefined;
    onChange({ brush: found && { id: found.id, settings: found.defaults } });
  };

  const importFile = async (file: File) => {
    setError(null);
    try {
      const imported = await readBrushFile(file);
      store.execute(addBrush(store.getState().doc, imported));
      onChange({ brush: { id: imported.id, settings: imported.defaults } });
    } catch {
      setError(`Couldn't read ${file.name} as an image.`);
    }
  };

  return (
    <div className="brush-fields">
      <div className="prop-row" title="Draw the stroke with a brush instead of a plain line">
        <span className="prop-label">Brush</span>
        <select value={brush?.id ?? ""} aria-label="Brush" onChange={(e) => select(e.target.value)}>
          <option value="">Plain line</option>
          <optgroup label="Built-in">
            {listBrushes().map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </optgroup>
          {doc.brushes.length > 0 && (
            <optgroup label="In this project">
              {doc.brushes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </optgroup>
          )}
          {brush && !known && <option value={brush.id}>Missing brush</option>}
        </select>
        <button
          type="button"
          disabled={!brush}
          title="Spacing, jitter, taper and other brush settings"
          onClick={() => setSettingsOpen(true)}
        >
          Settings…
        </button>
      </div>
      <button
        type="button"
        className="wide"
        title="Make a brush from an image (PNG with transparency works best). Dark, opaque parts take the stroke color."
        onClick={() => fileInput.current?.click()}
      >
        Import brush image…
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/webp,image/gif,image/jpeg"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void importFile(file);
        }}
      />
      {error && <p className="hint warn">{error}</p>}
      {brush && !known && (
        <p className="hint warn">
          This brush is not in the project; the stroke is drawn as a plain line.
        </p>
      )}
      {settingsOpen && brush && (
        <BrushDialog
          doc={doc}
          store={store}
          brush={brush}
          color={color}
          width={width}
          onApply={(next, transaction) => onChange({ brush: next }, transaction)}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
