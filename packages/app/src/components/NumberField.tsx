import { createId } from "@kare/core";
import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import type { MaybeItem } from "../menus/menu";
import { useMenu } from "./MenuHost";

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
  /** Alanın sağ tık menüsüne eklenen satırlar (varsayılana dön, anahtar ekle / sil). */
  menuItems?: () => readonly MaybeItem[];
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
  menuItems,
}: NumberFieldProps) {
  const menu = useMenu();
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

  /** Canlandırılan değerin menüsü; kopyala / yapıştır alanın kendi menüsünün yerini tutar. */
  const openMenu = (e: React.MouseEvent<HTMLElement>) => {
    if (!menuItems) return;
    menu.open(
      e,
      title ?? label,
      () => [
        ...menuItems(),
        "separator",
        {
          label: t("Copy value"),
          onSelect: () => void navigator.clipboard.writeText(String(value)).catch(() => undefined),
        },
        {
          label: t("Paste value"),
          onSelect: () =>
            void navigator.clipboard
              .readText()
              .then((text) => {
                const parsed = Number(text.trim().replace(",", "."));
                if (text.trim() !== "" && Number.isFinite(parsed))
                  onCommit(Math.min(max, Math.max(min, parsed)));
              })
              .catch(() => undefined),
        },
      ],
      { inTextField: true },
    );
  };

  return (
    <label className={className} title={title} onContextMenu={openMenu}>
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
