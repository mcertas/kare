import {
  findBrush,
  listBrushes,
  type KareDocument,
  type ShapeStyle,
  type StrokeBrush,
} from "@kare/core";
import { BrushPreview, SWATCH_SIZE, swatchInk } from "./BrushPreview";
import { Icon } from "./Icon";

import { t } from "../i18n";
interface BrushFieldsProps {
  /** Asıl doküman: içe aktarılan fırçalar dokümana aittir. */
  doc: KareDocument;
  brush: StrokeBrush | undefined;
  /** Önizlemenin kalınlığı (geçerli çizgi). */
  width: number;
  /** Seçili şekillere ve yeni şekillere uygular (`undefined`: düz çizgi). */
  onChange: (patch: Partial<ShapeStyle>, transaction?: string) => void;
  /** Fırçalar panelini açar (bütün fırçalar, kütüphane, içe aktarma, ayarlar). */
  onOpenBrushes?: (() => void) | undefined;
}

/** Seçenek çubuğunda düğme olarak duran yerleşik fırça sayısı; diğerleri Fırçalar panelindedir. */
export const QUICK_BRUSH_COUNT = 3;

/**
 * Çizginin fırçası (seçenek çubuğunda): düz çizgi ve ilk üç yerleşik fırça yan yana ikon
 * düğmeleri; yanında yazılı "Brushes…" düğmesi Fırçalar panelini açar (bütün fırçalar,
 * kütüphane, içe aktarma, ayarlar). Önceden küçük bir ⚙ simgesiydi ve gözden kaçıyordu. Başka
 * bir fırça seçiliyse düğmede onun adı yazar.
 */
export function BrushFields({ doc, brush, width, onChange, onOpenBrushes }: BrushFieldsProps) {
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
          {onOpenBrushes && (
            <button
              type="button"
              className="brush-more"
              aria-pressed={other !== undefined}
              title={t(
                "All brushes, the brush library, importing brushes and brush settings (spacing, jitter, taper…)",
              )}
              onClick={onOpenBrushes}
            >
              {other ? `${other.name}…` : t("Brushes…")}
            </button>
          )}
        </div>
      </div>
      {brush && !known && (
        <p className="hint warn">
          {t("This brush is not in the project; the stroke is drawn as a plain line.")}
        </p>
      )}
    </div>
  );
}
