import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";

/**
 * Küçük "?" bilgi düğmesi: dokununca (ya da tıklayınca) açıklamayı düğmenin altında gösterir,
 * yeniden dokununca, Esc ile ya da başka yere dokununca kapanır. Fareyle üzerine gelince çıkan
 * ipuçları (title) tablette ve kalemle görünmüyordu; uzun açıklamalar bununla da okunur.
 */
export function InfoTip({ text }: { text: string }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!at) return;
    const close = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (button.current?.contains(target) || bubble.current?.contains(target)) return;
      setAt(null);
    };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [at]);

  const toggle = () => {
    if (at) {
      setAt(null);
      return;
    }
    // Yüzen panelin kaydırılan gövdesi kırpmasın diye ekrana göre konumlanır.
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.min(260, window.innerWidth - 16);
    setAt({ x: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), y: r.bottom + 4 });
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className="info-tip"
        aria-label={t("More about this")}
        aria-expanded={at !== null}
        title={text}
        onClick={(e) => {
          // Etiketin içindeyse kutuyu işaretlemesin.
          e.preventDefault();
          e.stopPropagation();
          toggle();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && at) {
            e.stopPropagation();
            setAt(null);
          }
        }}
      >
        ?
      </button>
      {at && (
        <span ref={bubble} role="note" className="info-tip-text" style={{ left: at.x, top: at.y }}>
          {text}
        </span>
      )}
    </>
  );
}
