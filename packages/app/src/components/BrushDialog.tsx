import {
  addBrush,
  addTexture,
  BUILTIN_GRAINS,
  createId,
  DEFAULT_DUAL,
  DEFAULT_GRAIN,
  DEFAULT_WET,
  deleteBrush,
  findBrush,
  listBrushes,
  updateBrush,
  type BrushDual,
  type BrushGrain,
  type BrushSettings,
  type BrushWet,
  type DocumentStore,
  type KareDocument,
  type StrokeBrush,
} from "@kare/core";
import { useEffect, useRef, useState } from "react";
import { addLibraryBrush, LIBRARY_URL, loadLibrary, type LibraryBrush } from "../brushLibrary";
import { useFocusOnOpen } from "./focusOnOpen";
import { decodePng, readBrushFile, readTextureFile } from "../brushImport";
import { largeFileMessage } from "../fileLimits";
import { addConvertedBrushes } from "../import/brushSet";
import type { ConvertedBrush } from "../import/brushTips";
import { askBrushSet } from "./BrushSetDialog";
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

/** Ayarlara dokuyu koyar ya da (`undefined`) alanı tamamen kaldırır. */
function withGrain(settings: BrushSettings, grain: BrushGrain | undefined): BrushSettings {
  const next: { -readonly [K in keyof BrushSettings]: BrushSettings[K] } = { ...settings };
  if (grain) next.grain = grain;
  else delete next.grain;
  return next;
}

/** Ayarlara ıslak boyayı koyar ya da (`undefined`) alanı tamamen kaldırır. */
function withWet(settings: BrushSettings, wet: BrushWet | undefined): BrushSettings {
  const next: { -readonly [K in keyof BrushSettings]: BrushSettings[K] } = { ...settings };
  if (wet) next.wet = wet;
  else delete next.wet;
  return next;
}

/** Ayarlara ikili fırçayı koyar ya da (`undefined`) alanı tamamen kaldırır. */
function withDual(settings: BrushSettings, dual: BrushDual | undefined): BrushSettings {
  const next: { -readonly [K in keyof BrushSettings]: BrushSettings[K] } = { ...settings };
  if (dual) next.dual = dual;
  else delete next.dual;
  return next;
}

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

  const setInput = useRef<HTMLInputElement>(null);
  // Fırça kütüphanesi (v2.26): kare ile gelen telifsiz fırçalar.
  const [shipped, setShipped] = useState<LibraryBrush[]>([]);
  useEffect(() => {
    let alive = true;
    void loadLibrary().then((list) => alive && setShipped(list));
    return () => {
      alive = false;
    };
  }, []);
  const pickShipped = async (entry: LibraryBrush) => {
    setError(null);
    try {
      onSelect(await addLibraryBrush(store, entry));
    } catch {
      setError(t("Couldn't load the brush {name}.", { name: entry.name }));
    }
  };
  const [message, setMessage] = useState<string | null>(null);

  /**
   * Fırça seti (v2.26): Photoshop (.abr) ya da Procreate (.brush, .brushset); fırçalar seçilip
   * projeye eklenir.
   */
  const importSet = async (file: File) => {
    setError(null);
    setMessage(null);
    const tooLarge = largeFileMessage(file);
    if (tooLarge) {
      setError(tooLarge);
      return;
    }
    let brushes: ConvertedBrush[];
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (/\.abr$/i.test(file.name)) {
        // Okuyucu (ag-psd) yalnızca gerekince yüklenir.
        const { readAbrBrushes } = await import("../import/abr");
        brushes = readAbrBrushes(bytes);
      } else {
        const { readProcreateBrushes } = await import("../import/procreate");
        brushes = await readProcreateBrushes(bytes, decodePng);
      }
    } catch {
      setError(t("Couldn't read {file} as Photoshop or Procreate brushes.", { file: file.name }));
      return;
    }
    if (brushes.length === 0) {
      setError(t("{file} has no brushes kare can use.", { file: file.name }));
      return;
    }
    const chosen = brushes.length === 1 ? [0] : await askBrushSet(file.name, brushes);
    if (!chosen || chosen.length === 0) return;
    const added = addConvertedBrushes(
      store,
      chosen.flatMap((i) => brushes[i] ?? []),
    );
    const first = added[0];
    if (first) onSelect(first);
    setMessage(
      added.length === 1
        ? t("Added 1 brush.")
        : t("Added {count} brushes.", { count: added.length }),
    );
  };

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
      {shipped.length > 0 && (
        <>
          <h3 className="brush-library-title">{t("Brush library")}</h3>
          <div
            className="brush-buttons"
            role="group"
            aria-label={t("Brush library")}
            title={t(
              "Free brushes that come with kare (public domain, CC0): by Catherine (Cat's Basics) and Kenney. Picking one adds it to this project.",
            )}
          >
            {shipped.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className="icon-button brush-button"
                aria-label={entry.name}
                title={t("{name} (adds it to this project)", { name: entry.name })}
                onClick={() => void pickShipped(entry)}
              >
                <img
                  className="brush-set-tip"
                  src={`${LIBRARY_URL}${entry.tip}`}
                  alt=""
                  width={26}
                  height={26}
                />
              </button>
            ))}
          </div>
        </>
      )}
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
      <div className="brush-add-row">
        <button
          type="button"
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
        <button
          type="button"
          title={t(
            "Add brushes from Photoshop (.abr) or Procreate (.brush, .brushset) files: tips, spacing, jitter, scatter, texture, dual brush and wet mixing come along",
          )}
          onClick={() => setInput.current?.click()}
        >
          {t("Import brushes (.abr, .brushset)…")}
        </button>
        <input
          ref={setInput}
          type="file"
          accept=".abr,.brush,.brushset"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importSet(file);
          }}
        />
      </div>
      {error && <p className="hint warn">{error}</p>}
      {message && <p className="hint">{message}</p>}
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
        <div
          className="brush-name-row"
          title={t("Brushes you import are saved inside the project file")}
        >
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

      <section className="brush-section">
        <h4>{t("Stamps")}</h4>
        <div className="brush-grid">
          <div title={t("Gap between brush stamps, as % of the stroke width")}>
            <NumberField
              className="axis-field"
              label={t("Spacing%")}
              value={settings.spacing}
              min={1}
              max={1000}
              onCommit={(spacing) => set({ spacing })}
            />
          </div>
          <div title={t("Random shift of every stamp away from the stroke, as % of its width")}>
            <NumberField
              className="axis-field"
              label={t("Scatter%")}
              value={percent(settings.scatter)}
              min={0}
              max={500}
              onCommit={(v) => set({ scatter: v / 100 })}
            />
          </div>
        </div>
      </section>

      <section className="brush-section" title={t("Random variation for every stamp")}>
        <h4>{t("Jitter")}</h4>
        <div className="brush-grid">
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
          <NumberField
            className="axis-field"
            label={t("Opacity%")}
            value={percent(settings.opacityJitter)}
            min={0}
            max={100}
            onCommit={(v) => set({ opacityJitter: v / 100 })}
          />
        </div>
      </section>

      <section
        className="brush-section"
        title={t("Thin ends of open strokes, as % of the stroke length")}
      >
        <h4>{t("Taper")}</h4>
        <div className="brush-grid">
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
      </section>

      <section className="brush-section">
        <h4>{t("Options")}</h4>
        <div className="brush-checks">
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
        </div>
      </section>

      <GrainFields
        doc={doc}
        store={store}
        grain={settings.grain}
        onChange={(grain) => setSettings(withGrain(settings, grain))}
      />
      <DualFields
        doc={doc}
        dual={settings.dual}
        onChange={(dual) => setSettings(withDual(settings, dual))}
      />
      <WetFields wet={settings.wet} onChange={(wet) => setSettings(withWet(settings, wet))} />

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

interface GrainFieldsProps {
  doc: KareDocument;
  store: DocumentStore;
  grain: BrushGrain | undefined;
  onChange: (grain: BrushGrain | undefined) => void;
}

/** İsteğe bağlı fırça özelliğinin kartı: başlıkta aç/kapat kutusu, açıksa ayarları. */
function BrushCard({
  title,
  hint,
  on,
  onToggle,
  children,
}: {
  title: string;
  hint: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className={on ? "brush-card on" : "brush-card"}>
      <label className="check-row brush-card-title" title={hint}>
        <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} />
        {title}
      </label>
      {on && <div className="brush-grid">{children}</div>}
    </div>
  );
}

/**
 * Fırça dokusu (v2.26): çizgi bir doku resmiyle maskelenir. Yerleşik dokular ya da projenin
 * dokuları (dolgu dokularıyla ortak; resimden yüklenebilir).
 */
function GrainFields({ doc, store, grain, onChange }: GrainFieldsProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<BrushGrain>) => grain && onChange({ ...grain, ...patch });

  const importTexture = async (file: File) => {
    setError(null);
    try {
      const texture = await readTextureFile(file);
      store.execute(addTexture(store.getState().doc, texture));
      set({ textureId: texture.id });
    } catch {
      setError(t("Couldn't read {file} as an image.", { file: file.name }));
    }
  };

  return (
    <BrushCard
      title={t("Grain")}
      hint={t(
        "Mask the stroke with a texture: light parts of the texture take paint away, like paper or canvas showing through",
      )}
      on={grain !== undefined}
      onToggle={(on) => onChange(on ? DEFAULT_GRAIN : undefined)}
    >
      {grain && (
        <>
          <div className="axis-field full">
            <span>{t("Texture")}</span>
            <select
              aria-label={t("Grain texture")}
              value={grain.textureId}
              onChange={(e) => set({ textureId: e.target.value })}
            >
              {BUILTIN_GRAINS.map((g) => (
                <option key={g.id} value={g.id}>
                  {t(g.name)}
                </option>
              ))}
              {(doc.textures ?? []).map((texture) => (
                <option key={texture.id} value={texture.id}>
                  {texture.name}
                </option>
              ))}
              {/* Silinmiş ya da bilinmeyen doku: seçim boş görünmesin. */}
              {!BUILTIN_GRAINS.some((g) => g.id === grain.textureId) &&
                !(doc.textures ?? []).some((x) => x.id === grain.textureId) && (
                  <option value={grain.textureId}>{t("Missing texture")}</option>
                )}
            </select>
            <button
              type="button"
              title={t("Use an image as the grain texture (it tiles); light parts take paint away")}
              onClick={() => fileInput.current?.click()}
            >
              {t("Load…")}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/webp,image/gif,image/jpeg"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void importTexture(file);
              }}
            />
          </div>
          <div
            className="axis-field full"
            title={t(
              "On the paper: the texture stays put and strokes pass over it. With each stamp: every stamp carries the texture",
            )}
          >
            <span>{t("Grain moves")}</span>
            <select
              aria-label={t("How the grain moves")}
              value={grain.mode}
              onChange={(e) => set({ mode: e.target.value === "stamp" ? "stamp" : "paper" })}
            >
              <option value="paper">{t("On the paper")}</option>
              <option value="stamp">{t("With each stamp")}</option>
            </select>
          </div>
          <NumberField
            className="axis-field"
            label={t("Scale%")}
            value={Math.round(grain.scale * 100)}
            min={5}
            max={1000}
            onCommit={(v) => set({ scale: v / 100 })}
          />
          <NumberField
            className="axis-field"
            label={t("Depth%")}
            value={percent(grain.depth)}
            min={0}
            max={100}
            onCommit={(v) => set({ depth: v / 100 })}
          />
          <div title={t("Positive: the texture takes more paint away; negative: less")}>
            <NumberField
              className="axis-field"
              label={t("Brightness%")}
              value={percent(grain.brightness ?? 0)}
              min={-100}
              max={100}
              onCommit={(v) => set({ brightness: v / 100 })}
            />
          </div>
          <div title={t("Positive: sharper texture with harder edges; negative: softer")}>
            <NumberField
              className="axis-field"
              label={t("Contrast%")}
              value={percent(grain.contrast ?? 0)}
              min={-100}
              max={300}
              onCommit={(v) => set({ contrast: v / 100 })}
            />
          </div>
          <label
            className="check-row full"
            title={t("Dark parts of the texture take paint away instead")}
          >
            <input
              type="checkbox"
              checked={grain.invert}
              onChange={(e) => set({ invert: e.target.checked })}
            />
            {t("Invert texture")}
          </label>
          {error && <p className="hint warn full">{error}</p>}
        </>
      )}
    </BrushCard>
  );
}

interface DualFieldsProps {
  doc: KareDocument;
  dual: BrushDual | undefined;
  onChange: (dual: BrushDual | undefined) => void;
}

/**
 * İkili fırça (v2.26): ikinci bir uç aynı yol boyunca kendi boyu, aralığı ve saçılmasıyla basılır
 * ve çizgiyi maskeler. Uç yerleşik fırçalardan ya da projeye yüklenenlerden seçilir.
 */
function DualFields({ doc, dual, onChange }: DualFieldsProps) {
  const set = (patch: Partial<BrushDual>) => dual && onChange({ ...dual, ...patch });
  const choices = [...listBrushes(), ...doc.brushes];
  return (
    <BrushCard
      title={t("Dual brush")}
      hint={t(
        "Stamp a second brush along the same stroke and use it to shape the stroke: dry brush, broken or torn edges",
      )}
      on={dual !== undefined}
      onToggle={(on) => onChange(on ? DEFAULT_DUAL : undefined)}
    >
      {dual && (
        <>
          <div className="axis-field full">
            <span>{t("Second tip")}</span>
            <select
              aria-label={t("Second brush tip")}
              value={dual.brushId}
              onChange={(e) => set({ brushId: e.target.value })}
            >
              {choices.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id.startsWith("builtin:") ? t(b.name) : b.name}
                </option>
              ))}
              {/* Silinmiş fırça: seçim boş görünmesin. */}
              {!choices.some((b) => b.id === dual.brushId) && (
                <option value={dual.brushId}>{t("Missing brush")}</option>
              )}
            </select>
          </div>
          <div
            className="axis-field full"
            title={t(
              "Keep where both: paint stays only where the second tip also stamps. Cut out: the second tip removes paint",
            )}
          >
            <span>{t("Combine")}</span>
            <select
              aria-label={t("How the second tip shapes the stroke")}
              value={dual.mode}
              onChange={(e) =>
                set({ mode: e.target.value === "subtract" ? "subtract" : "intersect" })
              }
            >
              <option value="intersect">{t("Keep where both")}</option>
              <option value="subtract">{t("Cut out")}</option>
            </select>
          </div>
          <NumberField
            className="axis-field"
            label={t("Tip size%")}
            value={percent(dual.size)}
            min={5}
            max={500}
            onCommit={(v) => set({ size: v / 100 })}
          />
          <NumberField
            className="axis-field"
            label={t("Tip spacing%")}
            value={dual.spacing}
            min={1}
            max={1000}
            onCommit={(spacing) => set({ spacing })}
          />
          <NumberField
            className="axis-field"
            label={t("Tip scatter%")}
            value={percent(dual.scatter)}
            min={0}
            max={500}
            onCommit={(v) => set({ scatter: v / 100 })}
          />
          <NumberField
            className="axis-field"
            label={t("Tip angle°")}
            value={dual.angleJitter}
            min={0}
            max={180}
            onCommit={(angleJitter) => set({ angleJitter })}
          />
          <NumberField
            className="axis-field"
            label={t("Tip size jitter%")}
            value={percent(dual.sizeJitter)}
            min={0}
            max={100}
            onCommit={(v) => set({ sizeJitter: v / 100 })}
          />
        </>
      )}
    </BrushCard>
  );
}

/**
 * Islak boya (v2.26, yalnızca raster Paint Brush): fırça alttaki rengi alır, boya sulandırılır
 * ve iz boyunca tükenebilir.
 */
function WetFields({
  wet,
  onChange,
}: {
  wet: BrushWet | undefined;
  onChange: (wet: BrushWet | undefined) => void;
}) {
  const set = (patch: Partial<BrushWet>) => wet && onChange({ ...wet, ...patch });
  return (
    <BrushCard
      title={t("Wet paint (Paint Brush)")}
      hint={t(
        "Paint Brush on raster layers picks up the colors under it and mixes them into its paint. Brushed lines ignore it",
      )}
      on={wet !== undefined}
      onToggle={(on) => onChange(on ? DEFAULT_WET : undefined)}
    >
      {wet && (
        <>
          <NumberField
            className="axis-field"
            label={t("Mix%")}
            value={percent(wet.mix)}
            min={0}
            max={100}
            onCommit={(v) => set({ mix: v / 100 })}
          />
          <NumberField
            className="axis-field"
            label={t("Water%")}
            value={percent(wet.dilution)}
            min={0}
            max={100}
            onCommit={(v) => set({ dilution: v / 100 })}
          />
          <div
            className="full"
            title={t(
              "Mix: how much of the color under the brush is picked up. Water: thins the paint. Lasts: how many brush widths the paint goes before it runs out (0: never)",
            )}
          >
            <NumberField
              className="axis-field"
              label={t("Lasts ×")}
              value={wet.charge}
              min={0}
              max={1000}
              onCommit={(charge) => set({ charge })}
            />
          </div>
        </>
      )}
    </BrushCard>
  );
}
