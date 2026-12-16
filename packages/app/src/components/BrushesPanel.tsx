import {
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
  type DocumentBrush,
  type DocumentStore,
  type KareDocument,
  type StrokeBrush,
} from "@kare/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { BRUSH_PRESETS, presetBrush } from "../brushPresets";
import { addLibraryBrush, LIBRARY_URL, loadLibrary, type LibraryBrush } from "../brushLibrary";
import {
  libraryBrushInProject,
  libraryPreviewDoc,
  libraryPreviewId,
  matchesBrush,
  splitHelperBrushes,
} from "../brushList";
import { readTextureFile } from "../brushImport";
import {
  BRUSH_IMAGE_ACCEPT,
  BRUSH_SET_ACCEPT,
  importBrushFile,
  importBrushImage,
  importBrushSet,
} from "../brushImportFlow";
import { BrushPreview, SWATCH_SIZE, swatchInk } from "./BrushPreview";
import { Icon } from "./Icon";
import { useMenu } from "./MenuHost";
import { NumberField } from "./NumberField";
import { InfoTip } from "./InfoTip";
import { selectedStyleShapes } from "./StyleFields";
import {
  hasOwnBrush,
  isRasterBrushTool,
  rasterBrushOf,
  type Editor,
  type EditorState,
} from "@kare/tools";

import { t } from "../i18n";
interface BrushesPanelProps {
  /** Asıl doküman ve depo: fırçalar, dokular ve içe aktarılanlar ana dokümana aittir. */
  doc: KareDocument;
  store: DocumentStore;
  /** Düzenlenen doküman (sembol ya da aksiyon düzenlenirken onun görünümü): seçili şekiller. */
  editDoc: KareDocument;
  editor: Editor;
  editorState: EditorState;
}

const percent = (n: number) => Math.round(n * 100);
/** Fırça kartındaki çizgi önizlemesinin boyutu. */
const TILE_SIZE = { width: 80, height: 26 };
/** Bu kadar fırçadan sonra arama kutusu çıkar. */
const SEARCH_FROM = 12;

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
 * Fırçalar paneli (yüzen panel; önceden Uygula/İptal isteyen bir pencereydi): fırça seçimi,
 * kütüphane, içe aktarma ve seçili fırçanın ayarları. kare'nin geri kalanı gibi canlıdır: her
 * değişiklik hemen seçili şekillere ve yeni çizgilere uygulanır, alan düzenlemesi tek undo adımı.
 * Tek şekil seçiliyse onun fırçası, değilse yeni çizgilerin fırçası gösterilir.
 */
export function BrushesPanel({ doc, store, editDoc, editor, editorState }: BrushesPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  // Raster Eraser ve Smudge kendi fırçalarını seçebilir (v2.26); o araçlarda panel onu gösterir.
  const ownTool = hasOwnBrush(editorState.toolId) ? editorState.toolId : null;
  const own = ownTool ? editorState.rasterBrushes[ownTool] : undefined;
  const separate = ownTool !== null && own !== undefined;
  const shapes = ownTool ? [] : selectedStyleShapes(editDoc, editorState);
  const style = (shapes.length === 1 ? shapes[0]?.style : undefined) ?? editorState.style;
  const brush = ownTool ? rasterBrushOf(ownTool, style.brush, own) : style.brush;
  const color = style.stroke;
  // Raster araçlarında önizleme fırça boyuyla (çizgi kalınlığı orada etkisiz).
  const rasterTool = isRasterBrushTool(editorState.toolId) ? editorState.toolId : null;
  const width = rasterTool ? editorState.rasterSizes[rasterTool] : style.strokeWidth;
  const menu = useMenu();
  const onSelect = (next: StrokeBrush | undefined, transaction?: string) => {
    if (ownTool && separate) editor.setRasterBrush(ownTool, next ?? null);
    else editor.perform({ type: "style", patch: { brush: next }, transaction });
  };
  const toolName = ownTool ? (ownTool === "smudge" ? t("Smudge") : t("Raster Eraser")) : "";
  const target = ownTool
    ? separate
      ? t("Brush of the {tool}", { tool: toolName })
      : t("Brush of the {tool} (the same as Paint Brush)", { tool: toolName })
    : shapes.length === 0
      ? t("Brush for new strokes")
      : shapes.length === 1
        ? t("Brush of the selected shape")
        : t("Brush of the {n} selected shapes", { n: shapes.length });
  const sameAsPaint = ownTool && (
    <label className="check-row brush-same">
      <input
        type="checkbox"
        checked={!separate}
        onChange={(e) =>
          // Ayrılırken o anki fırçayla başlar; birleşince Paint Brush'ınkini yeniden kullanır.
          editor.setRasterBrush(ownTool, e.target.checked ? undefined : (brush ?? null))
        }
      />
      {t("Same brush as Paint Brush")}
    </label>
  );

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
   * Fırça dosyası (v2.26): Photoshop (.abr), Procreate (.brush, .brushset) ya da görüntü; eklenen
   * ilk fırça seçilir. Panelin düğmeleri ve üstüne bırakılan dosyalar bu yolu kullanır.
   */
  const importFile = async (file: File, as: "set" | "image" | "any" = "any") => {
    setError(null);
    setMessage(null);
    const result =
      as === "set"
        ? await importBrushSet(store, file)
        : as === "image"
          ? await importBrushImage(store, file)
          : await importBrushFile(store, file);
    if (!result) return;
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const first = result.brushes[0];
    if (first) onSelect(first);
    if (result.brushes.length > 1) setMessage(result.text);
  };
  const [dropping, setDropping] = useState(false);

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
  // Kütüphane ve projenin fırçaları kart olarak: çizgi önizlemesi ve ad (v2.26).
  const tile = (
    key: string,
    name: string,
    preview: StrokeBrush,
    previewDoc: KareDocument,
    pressed: boolean,
    onClick: () => void,
    extra?: { note?: string; title?: string; onDelete?: () => void },
  ) => (
    <button
      key={key}
      type="button"
      className="brush-tile"
      aria-pressed={pressed}
      title={extra?.title ?? name}
      onClick={onClick}
      onContextMenu={(e) =>
        menu.open(e, name, () => [
          { label: t("Use this brush"), onSelect: onClick },
          "separator",
          extra?.onDelete && {
            label: t("Delete from the project"),
            title: t("Strokes that use it become plain lines"),
            onSelect: extra.onDelete,
          },
        ])
      }
    >
      <BrushPreview
        doc={previewDoc}
        brush={preview}
        color={ink}
        width={8}
        size={TILE_SIZE}
        label={name}
      />
      <span className="brush-tile-name">{name}</span>
      {extra?.note && <span className="brush-tile-note">{extra.note}</span>}
    </button>
  );
  const libraryDoc = useMemo(() => libraryPreviewDoc(doc, shipped, LIBRARY_URL), [doc, shipped]);
  const [query, setQuery] = useState("");
  const { main: ownBrushes, helpers } = splitHelperBrushes(doc.brushes);
  const searchable = shipped.length + doc.brushes.length > SEARCH_FROM;
  const shownLibrary = shipped.filter((e) => matchesBrush(e.name, query));
  const shownOwn = ownBrushes.filter((b) => matchesBrush(b.name, query));
  const shownHelpers = helpers.filter((b) => matchesBrush(b.name, query));
  const ownTile = (b: DocumentBrush) =>
    tile(
      b.id,
      b.name,
      { id: b.id, settings: b.defaults },
      doc,
      brush?.id === b.id,
      () => onSelect({ id: b.id, settings: b.defaults }),
      {
        onDelete: () => {
          // Seçili fırça silinirse seçim de düz çizgiye döner (tek undo adımı).
          const transaction = createId("tx");
          store.execute(deleteBrush(store.getState().doc, b.id), transaction);
          if (brush?.id === b.id) onSelect(undefined, transaction);
        },
      },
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
      <details className="brush-presets">
        <summary>
          {t("Presets")}
          <InfoTip
            text={t(
              "Ready-made settings to start from: a built-in tip with texture, a second tip or wet paint. Change anything afterwards. Wet paint (Watercolor, Oil paint) mixes colors only with Paint Brush on a raster layer.",
            )}
          />
        </summary>
        <div className="brush-tiles" role="group" aria-label={t("Presets")}>
          {BRUSH_PRESETS.map((preset) =>
            tile(
              preset.id,
              t(preset.name),
              presetBrush(preset),
              doc,
              false,
              () => onSelect(presetBrush(preset)),
              { title: t(preset.description) },
            ),
          )}
        </div>
      </details>
      {searchable && (
        <input
          type="search"
          className="brush-search"
          placeholder={t("Find a brush")}
          aria-label={t("Find a brush")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {shownLibrary.length > 0 && (
        <>
          <h3 className="brush-library-title">
            {t("Brush library")}
            <InfoTip
              text={t(
                "Free brushes that come with kare (public domain, CC0): by Catherine (Cat's Basics) and Kenney. Picking one adds it to this project.",
              )}
            />
          </h3>
          <div className="brush-tiles" role="group" aria-label={t("Brush library")}>
            {shownLibrary.map((entry) => {
              const inProject = libraryBrushInProject(doc, entry);
              return tile(
                entry.id,
                entry.name,
                {
                  id: libraryPreviewId(entry),
                  settings:
                    libraryDoc.brushes.find((b) => b.id === libraryPreviewId(entry))?.defaults ??
                    entry.settings,
                },
                libraryDoc,
                inProject !== undefined && brush?.id === inProject.id,
                () => void pickShipped(entry),
                inProject
                  ? {
                      note: t("In project"),
                      title: t("{name} (already in this project)", { name: entry.name }),
                    }
                  : { title: t("{name} (adds it to this project)", { name: entry.name }) },
              );
            })}
          </div>
        </>
      )}
      {shownOwn.length > 0 && (
        <>
          <h3 className="brush-library-title">{t("Loaded brushes")}</h3>
          <div className="brush-tiles" role="group" aria-label={t("Loaded brushes")}>
            {shownOwn.map(ownTile)}
          </div>
        </>
      )}
      {shownHelpers.length > 0 && (
        <details className="brush-helpers">
          <summary>
            {t("Second tips ({n})", { n: shownHelpers.length })}
            <InfoTip
              text={t(
                "Tips that other brushes use as their second tip (dual brush, or the second part of a Procreate brush). You rarely pick them on their own.",
              )}
            />
          </summary>
          <div className="brush-tiles" role="group" aria-label={t("Second tips")}>
            {shownHelpers.map(ownTile)}
          </div>
        </details>
      )}
      {searchable &&
        query.trim() !== "" &&
        shownLibrary.length + shownOwn.length + shownHelpers.length === 0 && (
          <p className="hint">{t("No brush matches “{query}”.", { query: query.trim() })}</p>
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
          accept={BRUSH_IMAGE_ACCEPT}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importFile(file, "image");
          }}
        />
        <button
          type="button"
          title={t(
            "Add brushes from Photoshop (.abr) or Procreate (.brush, .brushset) files: tips, spacing, jitter, scatter, texture, dual brush and wet mixing come along. You can also drop the files on kare.",
          )}
          onClick={() => setInput.current?.click()}
        >
          {t("Import brushes (.abr, .brush, .brushset)…")}
        </button>
        <input
          ref={setInput}
          type="file"
          accept={BRUSH_SET_ACCEPT}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void importFile(file, "set");
          }}
        />
      </div>
      {error && <p className="hint warn">{error}</p>}
      {message && <p className="hint">{message}</p>}
    </>
  );

  return (
    <div
      className={dropping ? "brush-dialog brush-panel dropping" : "brush-dialog brush-panel"}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setDropping(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(e) => {
        const file = e.dataTransfer.files[0];
        setDropping(false);
        if (!file) return;
        // Pencerenin genel bırakma işleyicisi bunu ikinci kez almasın.
        e.preventDefault();
        e.stopPropagation();
        void importFile(file);
      }}
    >
      <p className="floating-panel-layer">{target}</p>
      {sameAsPaint}
      {library}
      {brush ? (
        <BrushSettingsForm
          // Fırça değişince ad kutusu onunla yeniden başlar.
          key={brush.id}
          doc={doc}
          store={store}
          brush={brush}
          color={color}
          width={width}
          raster={rasterTool !== null}
          importer={importer}
          onChange={onSelect}
        />
      ) : (
        <>
          <p className="hint">
            {t(
              "The stroke is a plain line. Pick a brush above, or make one from an image: a black shape on a transparent background works best.",
            )}
          </p>
          {importer}
        </>
      )}
    </div>
  );
}

interface BrushSettingsFormProps {
  doc: KareDocument;
  store: DocumentStore;
  brush: StrokeBrush;
  color: string | null;
  width: number;
  /** Raster aracı etkin: boyu seçenek çubuğundaki Size ayarlar (Width değil). */
  raster: boolean;
  /** Görüntüden fırça yapma düğmesi (panelin ortak parçası). */
  importer: React.ReactNode;
  /** Ayarları hemen uygular (`undefined`: düz çizgi); alan düzenlemesi tek transaction. */
  onChange: (brush: StrokeBrush | undefined, transaction?: string) => void;
}

/** Seçili fırçanın önizlemesi, adı (içe aktarılmışsa) ve ayarları; değişiklikler canlıdır. */
function BrushSettingsForm({
  doc,
  store,
  brush,
  color,
  width,
  raster,
  importer,
  onChange,
}: BrushSettingsFormProps) {
  const { settings } = brush;
  const own = doc.brushes.find((b) => b.id === brush.id);
  const [name, setName] = useState(own?.name ?? "");
  const definition = findBrush(doc, brush.id);
  const apply = (next: BrushSettings, transaction?: string) =>
    onChange({ ...brush, settings: next }, transaction);
  const set = (patch: Partial<BrushSettings>, transaction?: string) =>
    apply({ ...settings, ...patch }, transaction);

  /** İçe aktarılan fırçanın adı: kutudan çıkınca ya da Enter ile. */
  const rename = () => {
    const trimmed = name.trim();
    if (!own) return;
    if (!trimmed) setName(own.name);
    else if (trimmed !== own.name)
      store.execute(updateBrush(store.getState().doc, own.id, { name: trimmed }, "Rename brush"));
  };

  return (
    <>
      <h3 className="brush-library-title">
        {t("Settings · {name}", { name: definition?.name ?? t("Missing brush") })}
      </h3>

      <BrushPreview doc={doc} brush={brush} color={color ?? "#16171b"} width={width} />
      <p className="hint">
        {raster
          ? t("The brush size is set with Size in the options bar.")
          : t("The stroke width is set with Width in the options bar.")}
      </p>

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
            onBlur={rename}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                setName(own.name);
                e.currentTarget.blur();
              }
            }}
          />
          <button
            type="button"
            title={t("Delete this brush from the project; strokes that use it become plain lines")}
            onClick={() => {
              // Fırça gidince seçim de düz çizgiye döner (tek undo adımı).
              const transaction = createId("tx");
              store.execute(deleteBrush(store.getState().doc, own.id), transaction);
              onChange(undefined, transaction);
            }}
          >
            {t("Delete brush")}
          </button>
        </div>
      )}

      <section className="brush-section">
        <h4>
          {t("Stamps")}
          <InfoTip
            text={t(
              "Spacing: gap between brush stamps, as % of the stroke width. Scatter: random shift of every stamp away from the stroke, as % of its width",
            )}
          />
        </h4>
        <div className="brush-grid">
          <div title={t("Gap between brush stamps, as % of the stroke width")}>
            <NumberField
              className="axis-field"
              label={t("Spacing%")}
              value={settings.spacing}
              min={1}
              max={1000}
              onCommit={(spacing, tx) => set({ spacing }, tx)}
            />
          </div>
          <div title={t("Random shift of every stamp away from the stroke, as % of its width")}>
            <NumberField
              className="axis-field"
              label={t("Scatter%")}
              value={percent(settings.scatter)}
              min={0}
              max={500}
              onCommit={(v, tx) => set({ scatter: v / 100 }, tx)}
            />
          </div>
        </div>
      </section>

      <section className="brush-section" title={t("Random variation for every stamp")}>
        <h4>
          {t("Jitter")}
          <InfoTip text={t("Random variation for every stamp")} />
        </h4>
        <div className="brush-grid">
          <NumberField
            className="axis-field"
            label={t("Angle°")}
            value={settings.angleJitter}
            min={0}
            max={180}
            onCommit={(angleJitter, tx) => set({ angleJitter }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("Size%")}
            value={percent(settings.sizeJitter)}
            min={0}
            max={100}
            onCommit={(v, tx) => set({ sizeJitter: v / 100 }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("Opacity%")}
            value={percent(settings.opacityJitter)}
            min={0}
            max={100}
            onCommit={(v, tx) => set({ opacityJitter: v / 100 }, tx)}
          />
        </div>
      </section>

      <section
        className="brush-section"
        title={t("Thin ends of open strokes, as % of the stroke length")}
      >
        <h4>
          {t("Taper")}
          <InfoTip text={t("Thin ends of open strokes, as % of the stroke length")} />
        </h4>
        <div className="brush-grid">
          <NumberField
            className="axis-field"
            label={t("Start%")}
            value={percent(settings.taperStart)}
            min={0}
            max={50}
            onCommit={(v, tx) => set({ taperStart: v / 100 }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("End%")}
            value={percent(settings.taperEnd)}
            min={0}
            max={50}
            onCommit={(v, tx) => set({ taperEnd: v / 100 }, tx)}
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
          <div className="info-row">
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
            <InfoTip
              text={t(
                "Paint the brush in the stroke color: dark parts become the stroke color, light and transparent parts disappear",
              )}
            />
          </div>
          <div className="info-row">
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
            <InfoTip
              text={t(
                "On: the stroke looks the same on every frame. Off: the random variation changes every frame (a hand-drawn 'boiling' line)",
              )}
            />
          </div>
        </div>
      </section>

      <GrainFields
        doc={doc}
        store={store}
        grain={settings.grain}
        onChange={(grain, tx) => apply(withGrain(settings, grain), tx)}
      />
      <DualFields
        doc={doc}
        dual={settings.dual}
        onChange={(dual, tx) => apply(withDual(settings, dual), tx)}
      />
      <WetFields wet={settings.wet} onChange={(wet, tx) => apply(withWet(settings, wet), tx)} />

      <div className="brush-import">{importer}</div>

      <div className="modal-actions">
        <button
          type="button"
          disabled={!definition}
          title={t("Go back to this brush's own settings")}
          onClick={() => definition && apply(definition.defaults)}
        >
          {t("Reset settings")}
        </button>
      </div>
    </>
  );
}

interface GrainFieldsProps {
  doc: KareDocument;
  store: DocumentStore;
  grain: BrushGrain | undefined;
  onChange: (grain: BrushGrain | undefined, transaction?: string) => void;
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
      <div className="info-row">
        <label className="check-row brush-card-title" title={hint}>
          <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} />
          {title}
        </label>
        <InfoTip text={hint} />
      </div>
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
  const set = (patch: Partial<BrushGrain>, tx?: string) =>
    grain && onChange({ ...grain, ...patch }, tx);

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
            <InfoTip
              text={t(
                "On the paper: the texture stays put and strokes pass over it. With each stamp: every stamp carries the texture",
              )}
            />
          </div>
          <NumberField
            className="axis-field"
            label={t("Scale%")}
            value={Math.round(grain.scale * 100)}
            min={5}
            max={1000}
            onCommit={(v, tx) => set({ scale: v / 100 }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("Depth%")}
            value={percent(grain.depth)}
            min={0}
            max={100}
            onCommit={(v, tx) => set({ depth: v / 100 }, tx)}
          />
          <div title={t("Positive: the texture takes more paint away; negative: less")}>
            <NumberField
              className="axis-field"
              label={t("Brightness%")}
              value={percent(grain.brightness ?? 0)}
              min={-100}
              max={100}
              onCommit={(v, tx) => set({ brightness: v / 100 }, tx)}
            />
          </div>
          <div title={t("Positive: sharper texture with harder edges; negative: softer")}>
            <NumberField
              className="axis-field"
              label={t("Contrast%")}
              value={percent(grain.contrast ?? 0)}
              min={-100}
              max={300}
              onCommit={(v, tx) => set({ contrast: v / 100 }, tx)}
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
  onChange: (dual: BrushDual | undefined, transaction?: string) => void;
}

/**
 * İkili fırça (v2.26): ikinci bir uç aynı yol boyunca kendi boyu, aralığı ve saçılmasıyla basılır
 * ve çizgiyi maskeler. Uç yerleşik fırçalardan ya da projeye yüklenenlerden seçilir.
 */
function DualFields({ doc, dual, onChange }: DualFieldsProps) {
  const set = (patch: Partial<BrushDual>, tx?: string) =>
    dual && onChange({ ...dual, ...patch }, tx);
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
            <InfoTip
              text={t(
                "Keep where both: paint stays only where the second tip also stamps. Cut out: the second tip removes paint",
              )}
            />
          </div>
          <NumberField
            className="axis-field"
            label={t("Tip size%")}
            value={percent(dual.size)}
            min={5}
            max={500}
            onCommit={(v, tx) => set({ size: v / 100 }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("Tip spacing%")}
            value={dual.spacing}
            min={1}
            max={1000}
            onCommit={(spacing, tx) => set({ spacing }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("Tip scatter%")}
            value={percent(dual.scatter)}
            min={0}
            max={500}
            onCommit={(v, tx) => set({ scatter: v / 100 }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("Tip angle°")}
            value={dual.angleJitter}
            min={0}
            max={180}
            onCommit={(angleJitter, tx) => set({ angleJitter }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("Tip size jitter%")}
            value={percent(dual.sizeJitter)}
            min={0}
            max={100}
            onCommit={(v, tx) => set({ sizeJitter: v / 100 }, tx)}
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
  onChange: (wet: BrushWet | undefined, transaction?: string) => void;
}) {
  const set = (patch: Partial<BrushWet>, tx?: string) => wet && onChange({ ...wet, ...patch }, tx);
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
            onCommit={(v, tx) => set({ mix: v / 100 }, tx)}
          />
          <NumberField
            className="axis-field"
            label={t("Water%")}
            value={percent(wet.dilution)}
            min={0}
            max={100}
            onCommit={(v, tx) => set({ dilution: v / 100 }, tx)}
          />
          <div
            className="full info-row"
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
              onCommit={(charge, tx) => set({ charge }, tx)}
            />
            <InfoTip
              text={t(
                "Mix: how much of the color under the brush is picked up. Water: thins the paint. Lasts: how many brush widths the paint goes before it runs out (0: never)",
              )}
            />
          </div>
        </>
      )}
    </BrushCard>
  );
}
