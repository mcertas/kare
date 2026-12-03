import {
  addBrush,
  createId,
  deleteBrush,
  findBrush,
  listBrushes,
  updateBrush,
  type BrushSettings,
  type DocumentStore,
  type KareDocument,
  type StrokeBrush,
} from "@kare/core";
import { useRef, useState } from "react";
import { useFocusOnOpen } from "./focusOnOpen";
import { readBrushFile } from "../brushImport";
import { BrushPreview, SWATCH_SIZE, swatchInk } from "./BrushPreview";
import { Icon } from "./Icon";
import { NumberField } from "./NumberField";

import { t } from "../i18n";
interface BrushDialogProps {
  /** Asıl doküman ve depo: içe aktarılan fırçanın adı ve silinmesi dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  /** `undefined`: düz çizgi seçili; pencerede yalnızca görüntüden fırça yapma görünür. */
  brush: StrokeBrush | undefined;
  /** Önizlemenin rengi ve kalınlığı (geçerli çizgi). */
  color: string | null;
  width: number;
  /** Ayarları seçili şekillere ve yeni şekillere uygular (verilen transaction ile). */
  onApply: (brush: StrokeBrush, transaction: string) => void;
  /**
   * Fırçayı hemen seçer (listeden tıklanan ya da içe aktarılan; pencere açık kalır, ayarları
   * gösterilir). `undefined`: düz çizgi.
   */
  onSelect: (brush: StrokeBrush | undefined) => void;
  onClose: () => void;
}

const percent = (n: number) => Math.round(n * 100);

/**
 * Fırça ayarları penceresi (Width hariç; o Color bölümündedir). Değişiklikler önce önizlemede
 * görünür, Apply ile tek undo adımında uygulanır; Cancel ya da Esc vazgeçer. İçe aktarılan
 * fırçanın adı da burada değişir, fırça buradan silinir; görüntüden yeni fırça da burada yapılır.
 */
export function BrushDialog({
  doc,
  store,
  brush,
  color,
  width,
  onApply,
  onSelect,
  onClose,
}: BrushDialogProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  // Açılınca odak pencerede: Esc hemen kapatır (v2.10.1).
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusOnOpen(dialogRef);

  const importFile = async (file: File) => {
    setError(null);
    try {
      const imported = await readBrushFile(file);
      store.execute(addBrush(store.getState().doc, imported));
      onSelect({ id: imported.id, settings: imported.defaults });
    } catch {
      setError(t("Couldn't read {file} as an image.", { file: file.name }));
    }
  };

  // Bütün fırçalar ikon olarak: düz çizgi, yerleşikler ve bu projeye yüklenenler.
  const ink = swatchInk();
  const swatch = (id: string, name: string, settings: BrushSettings) => (
    <button
      key={id}
      type="button"
      className="icon-button brush-button"
      aria-pressed={brush?.id === id}
      aria-label={name}
      title={name}
      onClick={() => onSelect({ id, settings })}
    >
      <BrushPreview
        doc={doc}
        brush={{ id, settings }}
        color={ink}
        width={width}
        size={SWATCH_SIZE}
        mode="tip"
        label={name}
      />
    </button>
  );
  const library = (
    <div className="brush-library">
      <div className="brush-buttons" role="group" aria-label={t("Built-in brushes")}>
        <button
          type="button"
          className="icon-button brush-button"
          aria-pressed={!brush}
          aria-label={t("Plain line")}
          title={t("Plain line (no brush)")}
          onClick={() => onSelect(undefined)}
        >
          <Icon name="plain-line" size={26} />
        </button>
        {listBrushes().map((b) => swatch(b.id, b.name, b.defaults))}
      </div>
      {doc.brushes.length > 0 && (
        <>
          <h3 className="brush-library-title">{t("Loaded brushes")}</h3>
          <div className="brush-buttons" role="group" aria-label={t("Loaded brushes")}>
            {doc.brushes.map((b) => swatch(b.id, b.name, b.defaults))}
          </div>
        </>
      )}
    </div>
  );

  const importer = (
    <>
      <button
        type="button"
        className="wide"
        title={t(
          "Make a brush from an image (PNG with transparency works best). Dark, opaque parts take the stroke color.",
        )}
        onClick={() => fileInput.current?.click()}
      >
        {t("Load brush from image…")}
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
    </>
  );

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="modal brush-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="brush-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          // Yazarken uygulama kısayolları çalışmasın.
          e.stopPropagation();
        }}
      >
        <h2 id="brush-title">{t("Brushes")}</h2>
        {library}
        {brush ? (
          <BrushSettingsForm
            doc={doc}
            store={store}
            brush={brush}
            color={color}
            width={width}
            importer={importer}
            onApply={onApply}
            onClose={onClose}
          />
        ) : (
          <>
            <p className="hint">
              {t(
                "The stroke is a plain line. Pick a brush above, or make one from an image: a black shape on a transparent background works best.",
              )}
            </p>
            {importer}
            <div className="modal-actions">
              <button type="button" onClick={onClose}>
                {t("Close")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface BrushSettingsFormProps {
  doc: KareDocument;
  store: DocumentStore;
  brush: StrokeBrush;
  color: string | null;
  width: number;
  /** Görüntüden fırça yapma düğmesi (pencerenin ortak parçası). */
  importer: React.ReactNode;
  onApply: (brush: StrokeBrush, transaction: string) => void;
  onClose: () => void;
}

/** Seçili fırçanın önizlemesi, adı (içe aktarılmışsa) ve ayarları; Apply ile uygulanır. */
function BrushSettingsForm({
  doc,
  store,
  brush,
  color,
  width,
  importer,
  onApply,
  onClose,
}: BrushSettingsFormProps) {
  const [settings, setSettings] = useState<BrushSettings>(brush.settings);
  const own = doc.brushes.find((b) => b.id === brush.id);
  const [name, setName] = useState(own?.name ?? "");
  const definition = findBrush(doc, brush.id);
  const set = (patch: Partial<BrushSettings>) => setSettings({ ...settings, ...patch });
  const draft: StrokeBrush = { ...brush, settings };

  const apply = () => {
    // Ad ve ayarlar tek undo adımı olsun.
    const transaction = createId("tx");
    const trimmed = name.trim();
    if (own && trimmed && trimmed !== own.name) {
      store.execute(
        updateBrush(store.getState().doc, own.id, { name: trimmed }, "Rename brush"),
        transaction,
      );
    }
    onApply(draft, transaction);
    onClose();
  };

  return (
    <>
      <h3 className="brush-library-title">
        {t("Settings · {name}", { name: definition?.name ?? t("Missing brush") })}
      </h3>

      <BrushPreview doc={doc} brush={draft} color={color ?? "#16171b"} width={width} />
      <p className="hint">{t("The stroke width is set with Width in the options bar.")}</p>

      {own && (
        <div className="prop-row" title={t("Brushes you import are saved inside the project file")}>
          <span className="prop-label">{t("Name")}</span>
          <input
            className="prop-name-input"
            value={name}
            aria-label={t("Brush name")}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            type="button"
            title={t("Delete this brush from the project; strokes that use it become plain lines")}
            onClick={() => {
              store.execute(deleteBrush(store.getState().doc, own.id));
              onClose();
            }}
          >
            {t("Delete brush")}
          </button>
        </div>
      )}

      <div className="prop-row" title={t("Gap between brush stamps, as % of the stroke width")}>
        <span className="prop-label">{t("Spacing")}</span>
        <NumberField
          className="axis-field"
          label="%"
          value={settings.spacing}
          min={1}
          max={1000}
          onCommit={(spacing) => set({ spacing })}
        />
      </div>
      <div className="prop-row" title={t("Random variation for every stamp")}>
        <span className="prop-label">{t("Jitter")}</span>
        <NumberField
          className="axis-field"
          label={t("Angle°")}
          value={settings.angleJitter}
          min={0}
          max={180}
          onCommit={(angleJitter) => set({ angleJitter })}
        />
        <NumberField
          className="axis-field"
          label={t("Size%")}
          value={percent(settings.sizeJitter)}
          min={0}
          max={100}
          onCommit={(v) => set({ sizeJitter: v / 100 })}
        />
      </div>
      <div className="prop-row">
        <span className="prop-label" />
        <NumberField
          className="axis-field"
          label={t("Opacity%")}
          value={percent(settings.opacityJitter)}
          min={0}
          max={100}
          onCommit={(v) => set({ opacityJitter: v / 100 })}
        />
        <NumberField
          className="axis-field"
          label={t("Scatter%")}
          value={percent(settings.scatter)}
          min={0}
          max={500}
          onCommit={(v) => set({ scatter: v / 100 })}
        />
      </div>
      <div className="prop-row" title={t("Thin ends of open strokes, as % of the stroke length")}>
        <span className="prop-label">{t("Taper")}</span>
        <NumberField
          className="axis-field"
          label={t("Start%")}
          value={percent(settings.taperStart)}
          min={0}
          max={50}
          onCommit={(v) => set({ taperStart: v / 100 })}
        />
        <NumberField
          className="axis-field"
          label={t("End%")}
          value={percent(settings.taperEnd)}
          min={0}
          max={50}
          onCommit={(v) => set({ taperEnd: v / 100 })}
        />
      </div>
      <label className="check-row" title={t("Turn each stamp along the stroke")}>
        <input
          type="checkbox"
          checked={settings.align}
          onChange={(e) => set({ align: e.target.checked })}
        />

        {t("Follow stroke direction")}
      </label>
      <label
        className="check-row"
        title={t(
          "Paint the brush in the stroke color: dark parts become the stroke color, light and transparent parts disappear",
        )}
      >
        <input
          type="checkbox"
          checked={settings.tint}
          onChange={(e) => set({ tint: e.target.checked })}
        />

        {t("Tint with stroke color")}
      </label>
      <label
        className="check-row"
        title={t(
          "On: the stroke looks the same on every frame. Off: the random variation changes every frame (a hand-drawn 'boiling' line)",
        )}
      >
        <input
          type="checkbox"
          checked={settings.stable}
          onChange={(e) => set({ stable: e.target.checked })}
        />

        {t("Same on every frame")}
      </label>

      <div className="brush-import">{importer}</div>

      <div className="modal-actions">
        <button
          type="button"
          disabled={!definition}
          title={t("Go back to this brush's own settings")}
          onClick={() => definition && setSettings(definition.defaults)}
        >
          {t("Reset")}
        </button>
        <button type="button" onClick={onClose}>
          {t("Cancel")}
        </button>
        <button type="button" className="primary" onClick={apply}>
          {t("Apply")}
        </button>
      </div>
    </>
  );
}
