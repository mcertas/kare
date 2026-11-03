import {
  findBrush,
  listBrushes,
  type DocumentStore,
  type KareDocument,
  type ShapeStyle,
  type StrokeBrush,
} from "@kare/core";
import { useState } from "react";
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
 * arasından seçim. Width dışındaki ayarlar ve görüntüden fırça yapma Settings… ile açılan
 * pencerededir.
 */
export function BrushFields({ doc, store, brush, color, width, onChange }: BrushFieldsProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const known = brush && findBrush(doc, brush.id);

  const select = (id: string) => {
    const found = id ? findBrush(doc, id) : undefined;
    onChange({ brush: found && { id: found.id, settings: found.defaults } });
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
          title="Brush settings (spacing, jitter, taper…) and importing a brush from an image"
          onClick={() => setSettingsOpen(true)}
        >
          Settings…
        </button>
      </div>
      {brush && !known && (
        <p className="hint warn">
          This brush is not in the project; the stroke is drawn as a plain line.
        </p>
      )}
      {settingsOpen && (
        <BrushDialog
          // İçe aktarınca yeni fırça seçilir; taslak ayarlar onunla yeniden başlar.
          key={brush?.id ?? "none"}
          doc={doc}
          store={store}
          brush={brush}
          color={color}
          width={width}
          onApply={(next, transaction) => onChange({ brush: next }, transaction)}
          onSelect={(next) => onChange({ brush: next })}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
