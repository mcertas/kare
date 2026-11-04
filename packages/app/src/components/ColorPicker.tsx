import { createId } from "@kare/core";
import { useEffect, useRef, useState } from "react";
import { hexToHsv, hsvToHex, normalizeHex, type Hsv } from "../color";
import { FillEditor, fillPreview, type FillOptions } from "./FillEditor";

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
}

export interface ColorPickerProps {
  label: string;
  value: string | null;
  onChange: (value: string | null, transaction?: string) => void;
  /** "None" düğmesi (gradyan durağında yok). */
  allowNone?: boolean;
}

/**
 * Renk kutucuğu; tıklayınca renk seçici açılır. Seçici: doygunluk/parlaklık alanı, ton
 * çubuğu ve en altta hex kodu ile "Yok" düğmesi. Sürüklerken renk canlı uygulanır.
 */
export function ColorSwatch({ label, value, onChange, fill }: ColorSwatchProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="color-swatch-field" ref={rootRef}>
      <span>{label}</span>
      <button
        type="button"
        className={`color-swatch ${value === null ? "none" : ""}`}
        style={value === null ? undefined : { background: fill ? fillPreview(fill, value) : value }}
        aria-label={`${label}: ${value ?? "none"}`}
        aria-expanded={open}
        title={value ?? `No ${label.toLowerCase()}`}
        onClick={() => setOpen(!open)}
      />
      {open &&
        (fill ? (
          <FillEditor label={label} value={value} onChange={onChange} fill={fill} />
        ) : (
          <div className="color-picker" role="dialog" aria-label={`${label} color`}>
            <ColorPicker label={label} value={value} onChange={onChange} />
          </div>
        ))}
    </div>
  );
}

/** Renk seçicinin içi: doygunluk/parlaklık alanı, ton çubuğu, hex kodu ve "None". */
export function ColorPicker({ label, value, onChange, allowNone = true }: ColorPickerProps) {
  // Gri tonlarda ton bilgisi kaybolmasın diye HSV ayrıca tutulur.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value ?? "#ffffff"));
  const [draft, setDraft] = useState<string | null>(null);
  const transaction = useRef<string | undefined>(undefined);
  const areaRef = useRef<HTMLDivElement>(null);
  const hex = hsvToHex(hsv);

  // Dışarıdan (ör. undo) değişen değeri izle; kendi ürettiğimiz değeri tekrar çevirme.
  useEffect(() => {
    if (value !== null && value !== hsvToHex(hsv)) setHsv(hexToHsv(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnızca dış değer değişince
  }, [value]);

  const apply = (next: Hsv) => {
    setHsv(next);
    onChange(hsvToHex(next), transaction.current);
  };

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
        onPointerUp={() => (transaction.current = undefined)}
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
        aria-label="Hue"
        onPointerDown={() => (transaction.current = createId("tx"))}
        onPointerUp={() => (transaction.current = undefined)}
        onChange={(e) => apply({ ...hsv, h: Number(e.target.value) })}
      />
      <div className="picker-footer">
        <span className="picker-preview" style={{ background: value === null ? undefined : hex }} />
        <input
          className="hex-input"
          aria-label="Hex code"
          spellCheck={false}
          value={draft ?? (value === null ? "" : hex)}
          placeholder="none"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitDraft();
            if (e.key === "Escape") setDraft(null);
            // Yazarken uygulama kısayolları çalışmasın.
            e.stopPropagation();
          }}
        />
        {allowNone && (
          <button
            type="button"
            aria-pressed={value === null}
            title={value === null ? `Add ${label.toLowerCase()}` : `No ${label.toLowerCase()}`}
            onClick={() => onChange(value === null ? hex : null)}
          >
            None
          </button>
        )}
      </div>
    </>
  );
}
