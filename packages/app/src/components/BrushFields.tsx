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
import { BrushPreview, SWATCH_SIZE, swatchInk } from "./BrushPreview";
import { Icon } from "./Icon";

import { t } from "../i18n";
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

/** Panelde düğme olarak duran yerleşik fırça sayısı; diğerleri Settings penceresindedir. */
export const QUICK_BRUSH_COUNT = 3;

/**
 * Çizginin fırçası (Color bölümünde, Width'in altında): düz çizgi ve ilk üç yerleşik fırça
 * yan yana ikon düğmeleri; bütün fırçalar (içe aktarılanlar dahil), ayarlar ve görüntüden
 * fırça yapma ayarlar düğmesiyle açılan penceredir.
 */
export function BrushFields({ doc, store, brush, color, width, onChange }: BrushFieldsProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const known = brush && findBrush(doc, brush.id);
  const quick = listBrushes().slice(0, QUICK_BRUSH_COUNT);
  const other = brush && !quick.some((b) => b.id === brush.id) ? known : undefined;
  const ink = swatchInk();

  const select = (id: string | null) => {
    const found = id ? findBrush(doc, id) : undefined;
    onChange({ brush: found && { id: found.id, settings: found.defaults } });
  };

  return (
    <div className="brush-fields">
      <div className="prop-row brush-row">
        <span className="prop-label">{t("Brush")}</span>
        <div className="brush-buttons" role="group" aria-label={t("Brush")}>
          <button
            type="button"
            className="icon-button brush-button"
            aria-pressed={!brush}
            aria-label={t("Plain line")}
            title={t("Plain line (no brush)")}
            onClick={() => select(null)}
          >
            <Icon name="plain-line" size={26} />
          </button>
          {quick.map((b) => (
            <button
              key={b.id}
              type="button"
              className="icon-button brush-button"
              aria-pressed={brush?.id === b.id}
              aria-label={b.name}
              title={b.name}
              onClick={() => select(b.id)}
            >
              <BrushPreview
                doc={doc}
                brush={{ id: b.id, settings: b.defaults }}
                color={ink}
                width={width}
                size={SWATCH_SIZE}
                mode="tip"
                label={b.name}
              />
            </button>
          ))}
          <button
            type="button"
            className="icon-button brush-button"
            aria-pressed={other !== undefined}
            aria-label={t("All brushes and settings")}
            title={`${t("All brushes, brush settings (spacing, jitter, taper…) and loading a brush from an image")}${other ? `\n${t("Current: {name}", { name: other.name })}` : ""}`}
            onClick={() => setSettingsOpen(true)}
          >
            <Icon name="settings" size={18} />
          </button>
        </div>
      </div>
      {other && <p className="hint">{t("Brush: {name}", { name: other.name })}</p>}
      {brush && !known && (
        <p className="hint warn">
          {t("This brush is not in the project; the stroke is drawn as a plain line.")}
        </p>
      )}
      {settingsOpen && (
        <BrushDialog
          // Fırça değişince taslak ayarlar onunla yeniden başlar.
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
