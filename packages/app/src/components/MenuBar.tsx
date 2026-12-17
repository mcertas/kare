import { useEffect, useRef, useState } from "react";
import { translate } from "../i18n";
import { isGroup, type MenuCommand, type MenuGroup } from "../menus/menu";
import { Submenu } from "./ContextMenu";

/** Komut (kısayolun kendisi başka yerde işlenir) ya da ayırıcı. */
export type MenuLeaf = MenuCommand | "separator";
/** Menü satırı; alt menü yana açılır (ör. File → Import). */
export type MenuEntry = MenuLeaf | MenuGroup;

/** Bir menü listesinin kendi etkin satırları; açık alt menününkiler sayılmaz. */
const enabledItems = (list: Element | null | undefined) =>
  [...(list?.querySelectorAll<HTMLButtonElement>(":scope > [role^=menuitem]") ?? [])].filter(
    (button) => !button.disabled,
  );

export interface Menu {
  readonly label: string;
  readonly entries: readonly MenuEntry[];
}

/**
 * Masaüstü uygulamalarındaki gibi menü çubuğu. Tıklayınca açılır; bir menü açıkken diğer
 * başlığın üzerine gelmek ona geçer. Klavye: ↑/↓ öğeler arasında, ←/→ menüler arasında
 * (alt menülü satırda → alt menüyü açar, ← kapatır), Enter seçer, Esc kapatır.
 */
export function MenuBar({ menus }: { menus: readonly Menu[] }) {
  const [open, setOpen] = useState<number | null>(null);
  /** Açık alt menü; `focus`: klavye ya da tıkla açıldıysa ilk satırı odaklanır. */
  const [submenu, setSubmenu] = useState<{ index: number; focus: boolean } | null>(null);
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
    setSubmenu(null);
    if (open === null) return;
    enabledItems(barRef.current?.querySelector(`[data-menu="${open}"] > .menu-popup`))[0]?.focus();
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (open === null) return;
    const focused = document.activeElement as HTMLButtonElement;
    // Odak alt menüdeyse ok tuşları onun satırlarında gezer.
    const list = enabledItems(
      focused.closest("[role=menu]") ??
        barRef.current?.querySelector(`[data-menu="${open}"] > .menu-popup`),
    );
    const current = list.indexOf(focused);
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
        if (current >= 0 && focused.getAttribute("aria-haspopup")) focused.click();
        else setOpen((open + 1) % menus.length);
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
                ) : isGroup(entry) ? (
                  <Submenu
                    key={entry.label}
                    label={translate(entry.label)}
                    items={entry.items.map((item) =>
                      typeof item === "object" && "label" in item
                        ? { ...item, label: translate(item.label) }
                        : item,
                    )}
                    expanded={submenu?.index === i}
                    focusFirst={submenu?.index === i && submenu.focus}
                    onHover={() => setSubmenu({ index: i, focus: false })}
                    onOpen={() => setSubmenu({ index: i, focus: true })}
                    onCollapse={() => setSubmenu(null)}
                    onClose={() => setOpen(null)}
                  />
                ) : (
                  <button
                    key={entry.label}
                    type="button"
                    role={entry.checked === undefined ? "menuitem" : "menuitemcheckbox"}
                    aria-checked={entry.checked}
                    className="menu-item"
                    disabled={entry.disabled}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse") setSubmenu(null);
                    }}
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
