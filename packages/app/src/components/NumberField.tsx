import { createId } from "@kare/core";
import { useEffect, useRef, useState } from "react";

interface NumberFieldProps {
  label: string;
  /** Varsayılan `field` (etiket solda, geniş). `axis-field`: satır içi kısa X/Y alanı. */
  className?: string;
  value: number;
  min: number;
  max: number;
  /**
   * Değer değişince çağrılır. `transaction`: aynı düzenleme oturumunda (alana girip çıkana
   * kadar) gelen değişiklikler aynı kimliği taşır; çağıran bunu komuta verirse hepsi tek undo
   * adımı olur.
   */
  onCommit: (value: number, transaction?: string) => void;
  /**
   * `true` (varsayılan): yazarken ve oklarla değiştirirken değer anında uygulanır. `false`:
   * yalnızca Enter'a basınca veya alandan çıkınca (ör. süre, ızgara boyutu gibi her ara
   * değerin bir şeyi bozacağı alanlar).
   */
  live?: boolean;
  /** Üstüne gelince görünen açıklama. */
  title?: string;
}

/** Sayı alanı; değer anında (canlı) ya da Enter/çıkışta uygulanır, tek undo adımıyla. */
export function NumberField({
  label,
  className = "field",
  value,
  min,
  max,
  onCommit,
  live = true,
  title,
}: NumberFieldProps) {
  const [draft, setDraftState] = useState<string | null>(null);
  // Taslak bir ref'te de tutulur: değer dışarıdan değişip taslak bırakıldığında (ör. kare
  // değişti), odak kaybı eski taslağı yeni yere uygulamasın.
  const draftRef = useRef<string | null>(null);
  const setDraft = (next: string | null) => {
    draftRef.current = next;
    setDraftState(next);
  };
  const transaction = useRef<string | null>(null);
  /** Bu oturumda en son uygulanan değer (aynı değeri tekrar uygulama). */
  const applied = useRef<number | null>(null);

  const session = () => (transaction.current ??= createId("tx"));

  const inputRef = useRef<HTMLInputElement>(null);

  // Değer dışarıdan değişirse (ör. geri alma, başka bir araç) yazılan metin bırakılır. Yazarken
  // uyguladığımız değer yuvarlanmış dönebilir (33.33 → 33.3); alan odaktayken bu bizim
  // değişikliğimizdir: yazı ve undo adımı korunur.
  useEffect(() => {
    if (applied.current !== null && value === applied.current) return;
    if (applied.current !== null && document.activeElement === inputRef.current) return;
    setDraft(null);
    transaction.current = null;
    applied.current = null;
  }, [value]);

  const apply = (next: number) => {
    if (next === (applied.current ?? value)) return;
    applied.current = next;
    onCommit(next, session());
  };

  const commit = () => {
    const current = draftRef.current;
    if (current !== null) {
      const parsed = Number(current);
      if (current.trim() !== "" && Number.isFinite(parsed))
        apply(Math.min(max, Math.max(min, parsed)));
    }
    setDraft(null);
    transaction.current = null;
    applied.current = null;
  };

  return (
    <label className={className} title={title}>
      <span>{label}</span>
      <input
        ref={inputRef}
        type="number"
        step="any"
        min={min}
        max={max}
        value={draft ?? value}
        onChange={(e) => {
          setDraft(e.target.value);
          if (!live) return;
          // Yazılırken yarım kalan değerler ("-", "") ya da aralık dışı değerler beklenir.
          const parsed = Number(e.target.value);
          if (
            e.target.value.trim() !== "" &&
            Number.isFinite(parsed) &&
            parsed >= min &&
            parsed <= max
          ) {
            apply(parsed);
          }
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            setDraft(null);
            transaction.current = null;
            applied.current = null;
          }
        }}
      />
    </label>
  );
}
