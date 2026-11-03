import { useState } from "react";

interface NumberFieldProps {
  label: string;
  /** Varsayılan `field` (etiket solda, geniş). `axis-field`: satır içi kısa X/Y alanı. */
  className?: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}

/** Sayı alanı; yazarken değil, Enter'a basınca veya alandan çıkınca uygular (tek undo adımı). */
export function NumberField({
  label,
  className = "field",
  value,
  min,
  max,
  onCommit,
}: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const parsed = Number(draft);
    setDraft(null);
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      if (clamped !== value) onCommit(clamped);
    }
  };

  return (
    <label className={className}>
      <span>{label}</span>
      <input
        type="number"
        step="any"
        min={min}
        max={max}
        value={draft ?? value}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setDraft(null);
        }}
      />
    </label>
  );
}
