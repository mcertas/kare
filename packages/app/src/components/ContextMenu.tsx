import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { menuPlacement, type MenuPlacement } from "../menuPlacement";

/** Sağ tık menüsünün bir satırı (v2.22). */
export type ContextMenuItem =
  | "separator"
  | { readonly heading: string }
  | {
      readonly label: string;
      readonly onSelect: () => void;
      readonly checked?: boolean;
      readonly disabled?: boolean;
      /** Sağda gösterilen kısayol. */
      readonly shortcut?: string;
      readonly title?: string;
    };

interface ContextMenuProps {
  /** Menünün açıldığı nokta, ekran koordinatında. */
  readonly x: number;
  readonly y: number;
  readonly label: string;
  readonly items: readonly ContextMenuItem[];
  readonly onClose: () => void;
}

/**
 * Sağ tık menüsü (v2.22): tıklanan noktada açılır, sığdığı yöne; dışarı tıklayınca, Esc, kaydırma
 * ya da pencere boyutu değişince kapanır.
 */
export function ContextMenu({ x, y, label, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    setPlacement(
      menuPlacement(
        { top: y, bottom: y, left: x },
        { width: menu.scrollWidth, height: menu.scrollHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [x, y]);

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    const dismiss = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", onClose);
    ref.current?.querySelector<HTMLElement>("[role^=menuitem]:not(:disabled)")?.focus();
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="menu-popup context-menu"
      role="menu"
      aria-label={label}
      style={
        placement
          ? { top: placement.top, left: placement.left, maxHeight: placement.maxHeight }
          : { visibility: "hidden", top: y, left: x }
      }
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, i) => {
        if (item === "separator")
          return <div key={i} className="menu-separator" role="separator" />;
        if ("heading" in item) {
          return (
            <div key={i} className="context-heading">
              {item.heading}
            </div>
          );
        }
        return (
          <button
            key={i}
            type="button"
            role={item.checked === undefined ? "menuitem" : "menuitemradio"}
            aria-checked={item.checked}
            className="menu-item"
            disabled={item.disabled}
            title={item.title}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            <span className="context-check">{item.checked ? "✓" : ""}</span>
            <span className="context-label">{item.label}</span>
            {item.shortcut && <kbd>{item.shortcut}</kbd>}
          </button>
        );
      })}
    </div>
  );
}
