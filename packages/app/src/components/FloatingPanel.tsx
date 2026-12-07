import { createContext, useRef, type ReactNode } from "react";
import { useFocusOnOpen } from "./focusOnOpen";

import { t } from "../i18n";
/**
 * Bileşen yüzen panelin içinde mi (v2.2)? İçindeyse katlanır bölümler (PanelSection, details)
 * başlıksız ve hep açık gösterilir; başlık pencerenin kendisindedir.
 */
export const InFloatingPanel = createContext(false);

export interface PanelPosition {
  readonly x: number;
  readonly y: number;
}

interface FloatingPanelProps {
  id: string;
  title: string;
  position: PanelPosition;
  /** Üstteki panel öne çıkar. */
  z: number;
  onMove: (position: PanelPosition) => void;
  onFocus: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** Ekranda kalmayan konumu görünür alana çeker (başlık her zaman tutulabilsin). */
function clamp(position: PanelPosition): PanelPosition {
  const maxX = Math.max(0, window.innerWidth - 120);
  const maxY = Math.max(0, window.innerHeight - 40);
  return {
    x: Math.min(maxX, Math.max(0, position.x)),
    y: Math.min(maxY, Math.max(0, position.y)),
  };
}

/**
 * Taşınabilir, kapatılabilir, modal olmayan panel (v2.2): menüden açılır, açık kalır; tuval ve
 * zaman çizelgesi kullanılmaya devam eder. Başlığından sürüklenir; Esc ya da × kapatır.
 */
export function FloatingPanel({
  id,
  title,
  position,
  z,
  onMove,
  onFocus,
  onClose,
  children,
}: FloatingPanelProps) {
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useFocusOnOpen(root);
  const { x, y } = clamp(position);

  return (
    <div
      ref={root}
      tabIndex={-1}
      className={`floating-panel floating-panel-${id}`}
      role="dialog"
      aria-label={title}
      data-panel={id}
      style={{ left: x, top: y, zIndex: 50 + z }}
      onPointerDown={onFocus}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div
        className="floating-panel-header"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          drag.current = { dx: e.clientX - x, dy: e.clientY - y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          onMove(clamp({ x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <span className="floating-panel-title">{title}</span>
        <button
          type="button"
          className="icon-button"
          aria-label={t("Close {name}", { name: title })}
          title={t("Close")}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="floating-panel-body">
        <InFloatingPanel.Provider value={true}>{children}</InFloatingPanel.Provider>
      </div>
    </div>
  );
}
