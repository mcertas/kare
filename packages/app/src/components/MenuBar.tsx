import { useEffect, useRef, useState } from "react";
import { translate } from "../i18n";

export type MenuEntry =
  | {
      readonly label: string;
      /** Gösterilen kısayol metni (ör. "Ctrl+S"); kısayolun kendisi başka yerde işlenir. */
      readonly shortcut?: string;
      readonly disabled?: boolean;
      /** Aç/kapat öğesinin durumu: verilirse onay işaretli menü öğesi. */
      readonly checked?: boolean;
      readonly onSelect: () => void;
    }
  | "separator";

export interface Menu {
  readonly label: string;
  readonly entries: readonly MenuEntry[];
}

/**
 * Masaüstü uygulamalarındaki gibi menü çubuğu. Tıklayınca açılır; bir menü açıkken diğer
 * başlığın üzerine gelmek ona geçer. Klavye: ↑/↓ öğeler arasında, ←/→ menüler arasında,
 * Enter seçer, Esc kapatır.
 */
export function MenuBar({ menus }: { menus: readonly Menu[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  // Dışarı tıklayınca kapat.
  useEffect(() => {
    if (open === null) return;
    const close = (e: PointerEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpen(null);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);

  // Menü açılınca ilk etkin öğeye odaklan.
  useEffect(() => {
    if (open === null) return;
    barRef.current
      ?.querySelector<HTMLButtonElement>(
        `[data-menu="${open}"] .menu-popup :is([role="menuitem"], [role="menuitemcheckbox"]):not(:disabled)`,
      )
      ?.focus();
  }, [open]);

  const items = (index: number) => [
    ...(barRef.current?.querySelectorAll<HTMLButtonElement>(
      `[data-menu="${index}"] .menu-popup :is([role="menuitem"], [role="menuitemcheckbox"]):not(:disabled)`,
    ) ?? []),
  ];

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (open === null) return;
    const list = items(open);
    const current = list.indexOf(document.activeElement as HTMLButtonElement);
    const move = (delta: number) => list[(current + delta + list.length) % list.length]?.focus();
    switch (e.key) {
      case "Escape":
        setOpen(null);
        barRef.current?.querySelector<HTMLButtonElement>(`[data-title="${open}"]`)?.focus();
        break;
      case "ArrowDown":
        move(1);
        break;
      case "ArrowUp":
        move(-1);
        break;
      case "ArrowRight":
        setOpen((open + 1) % menus.length);
        break;
      case "ArrowLeft":
        setOpen((open - 1 + menus.length) % menus.length);
        break;
      default:
        return;
    }
    e.preventDefault();
    // Uygulamanın kısayolları (ör. ok tuşlarıyla nokta kaydırma) tetiklenmesin.
    e.stopPropagation();
  };

  return (
    <div className="menubar" role="menubar" ref={barRef} onKeyDown={onKeyDown}>
      {menus.map((menu, index) => (
        <div key={menu.label} className="menu" data-menu={index}>
          <button
            type="button"
            className="menu-title"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={open === index}
            data-title={index}
            onClick={() => setOpen(open === index ? null : index)}
            onPointerEnter={() => {
              if (open !== null) setOpen(index);
            }}
          >
            {translate(menu.label)}
          </button>
          {open === index && (
            <div className="menu-popup" role="menu" aria-label={translate(menu.label)}>
              {menu.entries.map((entry, i) =>
                entry === "separator" ? (
                  <div key={`sep-${i}`} className="menu-separator" role="separator" />
                ) : (
                  <button
                    key={entry.label}
                    type="button"
                    role={entry.checked === undefined ? "menuitem" : "menuitemcheckbox"}
                    aria-checked={entry.checked}
                    className="menu-item"
                    disabled={entry.disabled}
                    onClick={() => {
                      setOpen(null);
                      entry.onSelect();
                    }}
                  >
                    <span className="menu-check" aria-hidden="true">
                      {entry.checked ? "✓" : ""}
                    </span>
                    <span>{translate(entry.label)}</span>
                    {entry.shortcut && <kbd>{entry.shortcut}</kbd>}
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
