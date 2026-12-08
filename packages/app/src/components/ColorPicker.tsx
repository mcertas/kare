import { createId } from "@kare/core";
import { useEffect, useRef, useState } from "react";
import { hexToHsv, hsvToHex, normalizeHex, type Hsv } from "../color";
import { readRecentColors, rememberRecentColor } from "../recentColors";
import type { PaletteChoice } from "../palette";
import { FillEditor, fillPreview, type FillOptions } from "./FillEditor";
import { Icon } from "./Icon";

import { getLanguage, t } from "../i18n";
/** Tarayıcının ekrandan renk alma aracı (Chrome ve Edge); yoksa damlalık düğmesi gizlenir. */
interface EyeDropperApi {
  open(): Promise<{ sRGBHex: string }>;
}
function eyeDropper(): EyeDropperApi | null {
  const ctor = (window as unknown as { EyeDropper?: new () => EyeDropperApi }).EyeDropper;
  return ctor ? new ctor() : null;
}

interface ColorSwatchProps {
  label: string;
  /** `null` = renk yok. */
  value: string | null;
  /**
   * `transaction` verilirse aynı sürükleme boyunca gelen değişiklikler tek undo adımı
   * olmalıdır.
   */
  onChange: (value: string | null, transaction?: string) => void;
  /** Verilirse (dolgu kutusu) seçicinin üstünde Solid / Linear / Radial / Texture sekmeleri. */
  fill?: FillOptions;
  /** Renk paleti (v2.26): seçicide örnekler; kutucuk bağlıysa işaretli. */
  palette?: PaletteChoice | undefined;
  /** Seçicide "None" düğmesi (varsayılan var; palet örneğinde yok). */
  allowNone?: boolean;
  /** Etiket kutucuğun yanında yazılsın mı (palet satırında ad zaten yanda). */
  showLabel?: boolean;
}

export interface ColorPickerProps {
  label: string;
  value: string | null;
  onChange: (value: string | null, transaction?: string) => void;
  /** "None" düğmesi (gradyan durağında yok). */
  allowNone?: boolean;
  /** Renk paleti (v2.26): son renklerin üstünde örnekler. */
  palette?: PaletteChoice | undefined;
}

/**
 * Renk kutucuğu; tıklayınca renk seçici açılır. Seçici: doygunluk/parlaklık alanı, ton
 * çubuğu ve en altta hex kodu ile "Yok" düğmesi. Sürüklerken renk canlı uygulanır.
 */
export function ColorSwatch({
  label,
  value,
  onChange,
  fill,
  palette,
  allowNone = true,
  showLabel = true,
}: ColorSwatchProps) {
  const linked = palette?.entries.find((e) => e.id === palette.linked);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Yakalama aşamasında (v2.16): seçici kapanırken tıklama tuvaldeki araca, Escape de
    // uygulamanın kısayollarına (ör. seçimi bırakma) gitmesin.
    const close = (e: PointerEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      setOpen(false);
      if ((e.target as Element | null)?.closest?.(".canvas-area")) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", escape, true);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  return (
    <div className="color-swatch-field" ref={rootRef}>
      {showLabel && <span>{label}</span>}
      <button
        type="button"
        className={`color-swatch ${value === null ? "none" : ""} ${linked ? "linked" : ""}`}
        style={value === null ? undefined : { background: fill ? fillPreview(fill, value) : value }}
        aria-label={`${label}: ${value ?? t("none")}`}
        aria-expanded={open}
        title={
          linked
            ? t("{color}, palette color {name}", { color: value ?? "", name: linked.name })
            : (value ?? t("No {name}", { name: label.toLocaleLowerCase(getLanguage()) }))
        }
        onClick={() => setOpen(!open)}
      />
      {open &&
        (fill ? (
          <FillEditor
            label={label}
            value={value}
            onChange={onChange}
            fill={fill}
            palette={palette}
          />
        ) : (
          <div
            className="color-picker"
            role="dialog"
            aria-label={t("{name} color", { name: label })}
          >
            <ColorPicker
              label={label}
              value={value}
              onChange={onChange}
              palette={palette}
              allowNone={allowNone}
            />
          </div>
        ))}
    </div>
  );
}

/** Renk seçicinin içi: doygunluk/parlaklık alanı, ton çubuğu, hex kodu ve "None". */
export function ColorPicker({
  label,
  value,
  onChange,
  allowNone = true,
  palette,
}: ColorPickerProps) {
  // Gri tonlarda ton bilgisi kaybolmasın diye HSV ayrıca tutulur.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value ?? "#ffffff"));
  const [draft, setDraft] = useState<string | null>(null);
  const [recent, setRecent] = useState<string[]>(readRecentColors);
  const transaction = useRef<string | undefined>(undefined);
  const areaRef = useRef<HTMLDivElement>(null);
  const hex = hsvToHex(hsv);
  // Sürükleme bitince eklenecek renk: işaretçi bırakıldığında henüz yeniden çizilmemiş olabilir.
  const lastHex = useRef(hex);
  lastHex.current = hex;

  // Dışarıdan (ör. undo) değişen değeri izle; kendi ürettiğimiz değeri tekrar çevirme.
  useEffect(() => {
    if (value !== null && value !== hsvToHex(hsv)) setHsv(hexToHsv(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnızca dış değer değişince
  }, [value]);

  const apply = (next: Hsv) => {
    setHsv(next);
    lastHex.current = hsvToHex(next);
    onChange(lastHex.current, transaction.current);
  };

  /** Kullanılan rengi son renklere ekler (sürükleme bitince, kod girilince, seçilince). */
  const remember = (color: string) => setRecent(rememberRecentColor(color));

  /** Hazır bir rengi uygular (son renkler, damlalık). */
  const choose = (color: string) => {
    const normalized = normalizeHex(color);
    if (!normalized) return;
    setHsv(hexToHsv(normalized));
    onChange(normalized);
    remember(normalized);
  };

  const dropper = typeof window !== "undefined" && "EyeDropper" in window;
  const linkedName = palette?.entries.find((e) => e.id === palette.linked)?.name;

  const pickFromArea = (clientX: number, clientY: number) => {
    const rect = areaRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    apply({
      h: hsv.h,
      s: clamp((clientX - rect.left) / rect.width),
      v: clamp(1 - (clientY - rect.top) / rect.height),
    });
  };

  const commitDraft = () => {
    if (draft === null) return;
    const normalized = normalizeHex(draft);
    setDraft(null);
    if (normalized) {
      setHsv(hexToHsv(normalized));
      onChange(normalized);
      remember(normalized);
    }
  };

  return (
    <>
      <div
        ref={areaRef}
        className="sv-area"
        style={{ background: `hsl(${hsv.h} 100% 50%)` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          transaction.current = createId("tx");
          pickFromArea(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) pickFromArea(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          transaction.current = undefined;
          remember(lastHex.current);
        }}
      >
        <span
          className="sv-cursor"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }}
        />
      </div>
      <input
        type="range"
        className="hue-slider"
        min={0}
        max={359}
        value={Math.round(hsv.h)}
        aria-label={t("Hue")}
        onPointerDown={() => (transaction.current = createId("tx"))}
        onPointerUp={() => {
          transaction.current = undefined;
          remember(lastHex.current);
        }}
        onChange={(e) => apply({ ...hsv, h: Number(e.target.value) })}
      />
      {palette && linkedName && (
        <p className="palette-linked">{t("Palette color: {name}", { name: linkedName })}</p>
      )}
      {palette && (
        <div className="palette-colors" role="group" aria-label={t("Palette")}>
          {/* Örnekler adlarıyla (v2.26): renk körlüğünde yalnızca renk yetmez. */}
          {palette.entries.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="palette-color"
              aria-pressed={palette.linked === entry.id}
              aria-label={t("Use palette color {name}", { name: entry.name })}
              title={t("{name}: shapes using it change when you edit it in the Palette", {
                name: entry.name,
              })}
              onClick={() => {
                setHsv(hexToHsv(entry.color));
                palette.onPick(entry);
              }}
            >
              <span className="palette-color-dot" style={{ background: entry.color }} />
              <span className="palette-color-name">{entry.name}</span>
            </button>
          ))}
          <button
            type="button"
            className="palette-add"
            aria-label={t("Add this color to the palette")}
            title={t("Add this color to the palette and link it")}
            disabled={value === null}
            onClick={() => palette.onAdd(hex)}
          >
            +
          </button>
        </div>
      )}
      {recent.length > 0 && (
        <div className="recent-colors" role="group" aria-label={t("Recent colors")}>
          {recent.map((color) => (
            <button
              key={color}
              type="button"
              className="recent-color"
              style={{ background: color }}
              aria-label={t("Use {color}", { color })}
              title={color}
              onClick={() => choose(color)}
            />
          ))}
        </div>
      )}
      <div className="picker-footer">
        <span className="picker-preview" style={{ background: value === null ? undefined : hex }} />
        <input
          className="hex-input"
          aria-label={t("Hex code")}
          spellCheck={false}
          value={draft ?? (value === null ? "" : hex)}
          placeholder={t("none")}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitDraft();
            if (e.key === "Escape") setDraft(null);
            // Yazarken uygulama kısayolları çalışmasın.
            e.stopPropagation();
          }}
        />
        {dropper && (
          <button
            type="button"
            className="icon-button"
            aria-label={t("Pick a color from the screen")}
            title={t(
              "Pick a color from the screen: click anywhere, on the canvas or elsewhere (Esc cancels)",
            )}
            onClick={() => {
              void eyeDropper()
                ?.open()
                .then((result) => choose(result.sRGBHex))
                .catch(() => {
                  // Vazgeçildi.
                });
            }}
          >
            <Icon name="eyedropper" size={16} />
          </button>
        )}
        {allowNone && (
          <button
            type="button"
            aria-pressed={value === null}
            title={
              value === null
                ? t("Add {name}", { name: label.toLocaleLowerCase(getLanguage()) })
                : t("No {name}", { name: label.toLocaleLowerCase(getLanguage()) })
            }
            onClick={() => onChange(value === null ? hex : null)}
          >
            {t("None")}
          </button>
        )}
      </div>
    </>
  );
}
