import { useEffect, useRef } from "react";

interface ColorFieldProps {
  label: string;
  /** `null` = renk yok. */
  value: string | null;
  onChange: (value: string | null) => void;
}

/**
 * Renk seçici ve "yok" düğmesi. Değer seçici kapanınca (native `change`) bildirilir; React'in
 * `onChange`'i her fare hareketinde tetiklendiği için kullanılmaz, yoksa her ara renk ayrı
 * bir undo adımı olurdu.
 */
export function ColorField({ label, value, onChange }: ColorFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const commit = () => onChangeRef.current(input.value);
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, []);

  // Kontrolsüz input: dışarıdan gelen değer değişince elle güncellenir.
  useEffect(() => {
    if (inputRef.current && value !== null) inputRef.current.value = value;
  }, [value]);

  return (
    <div className="field">
      <span>{label}</span>
      <div className="color-field">
        <input
          ref={inputRef}
          type="color"
          defaultValue={value ?? "#ffffff"}
          aria-label={label}
          className={value === null ? "is-none" : undefined}
        />
        <button
          type="button"
          aria-pressed={value === null}
          title={value === null ? `${label} ekle` : `${label} yok`}
          onClick={() => onChange(value === null ? (inputRef.current?.value ?? "#ffffff") : null)}
        >
          {value === null ? "Yok" : value}
        </button>
      </div>
    </div>
  );
}
