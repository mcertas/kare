import { useRef } from "react";

interface SplitterProps {
  /** "vertical": sola/sağa sürüklenir (panel genişliği); "horizontal": yukarı/aşağı. */
  orientation: "vertical" | "horizontal";
  label: string;
  value: number;
  min: number;
  max: number;
  /** Sürüklemenin pozitif yönü değeri azaltıyorsa (sağdaki panel, alttaki çizelge) -1. */
  direction: 1 | -1;
  onChange: (value: number) => void;
  className?: string;
}

const KEY_STEP = 16;

/** Panelleri yeniden boyutlandırma tutamacı; fare ile sürüklenir, ok tuşlarıyla da ayarlanır. */
export function Splitter({
  orientation,
  label,
  value,
  min,
  max,
  direction,
  onChange,
  className = "",
}: SplitterProps) {
  const drag = useRef<{ start: number; value: number } | null>(null);
  const clamp = (v: number) => Math.round(Math.min(max, Math.max(min, v)));
  const position = (e: React.PointerEvent) => (orientation === "vertical" ? e.clientX : e.clientY);

  return (
    <div
      className={`splitter ${orientation} ${className}`}
      role="separator"
      aria-label={label}
      aria-orientation={orientation}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { start: position(e), value };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        onChange(clamp(drag.current.value + direction * (position(e) - drag.current.start)));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        const back = orientation === "vertical" ? "ArrowLeft" : "ArrowUp";
        const forward = orientation === "vertical" ? "ArrowRight" : "ArrowDown";
        if (e.key !== back && e.key !== forward) return;
        e.preventDefault();
        e.stopPropagation();
        onChange(clamp(value + direction * (e.key === forward ? KEY_STEP : -KEY_STEP)));
      }}
    />
  );
}
