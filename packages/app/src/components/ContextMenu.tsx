import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isCommand, isGroup, type ContextMenuItem } from "../menus/menu";
import { menuPlacement, submenuPlacement, type MenuPlacement } from "../menuPlacement";

export type { ContextMenuItem } from "../menus/menu";

interface ContextMenuProps {
  /** Menünün açıldığı nokta, ekran koordinatında. */
  readonly x: number;
  readonly y: number;
  readonly label: string;
  readonly items: readonly ContextMenuItem[];
  readonly onClose: () => void;
}

const enabledItems = (list: HTMLElement) =>
  [...list.querySelectorAll<HTMLButtonElement>(":scope > [role^=menuitem]")].filter(
    (b) => !b.disabled,
  );

/**
 * Sağ tık menüsü (v2.23; alt menüler ve ok tuşları ADR 0083): tıklanan noktada açılır, sığdığı
 * yöne; dışarı tıklayınca, Esc, kaydırma ya da pencere boyutu değişince kapanır. Açıkken
 * klavye menünündür; kısayollar ve araç harfleri çalışmaz.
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
  }, [x, y, items]);

  useEffect(() => {
    const outside = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", outside, true);
    window.addEventListener("resize", onClose);
    const previous = document.activeElement;
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("scroll", outside, true);
      window.removeEventListener("resize", onClose);
      // Odak menüde kaldıysa açılmadan önceki yere döner (ör. zaman çizelgesinin tuşları sürsün).
      const lost = document.activeElement === document.body || document.activeElement === null;
      if (lost && previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [onClose]);

  useEffect(() => {
    const menu = ref.current;
    if (placement && menu) enabledItems(menu)[0]?.focus({ preventScroll: true });
  }, [placement]);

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
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || e.key === "Tab") {
          e.preventDefault();
          onClose();
          return;
        }
        const button = (e.target as HTMLElement).closest<HTMLElement>("[role^=menuitem]");
        const list = button?.parentElement ?? ref.current;
        if (!list) return;
        const buttons = enabledItems(list);
        const index = buttons.indexOf(button as HTMLButtonElement);
        const go = (i: number) => {
          e.preventDefault();
          buttons[(i + buttons.length) % buttons.length]?.focus();
        };
        if (e.key === "ArrowDown") go(index + 1);
        else if (e.key === "ArrowUp") go(index < 0 ? -1 : index - 1);
        else if (e.key === "Home") go(0);
        else if (e.key === "End") go(-1);
        else if (e.key === "ArrowRight" && button?.getAttribute("aria-haspopup")) button.click();
        else if (e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
          // Harf: o harfle başlayan sonraki satır.
          const rest = [...buttons.slice(index + 1), ...buttons.slice(0, index + 1)];
          const letter = e.key.toLocaleLowerCase();
          rest.find((b) => b.dataset["label"]?.toLocaleLowerCase().startsWith(letter))?.focus();
        }
      }}
    >
      <MenuItems items={items} onClose={onClose} />
    </div>
  );
}

/** Menünün ya da alt menünün satırları; aynı anda tek alt menü açıktır. */
function MenuItems({
  items,
  onClose,
}: {
  readonly items: readonly ContextMenuItem[];
  readonly onClose: () => void;
}) {
  const [open, setOpen] = useState<{ index: number; focus: boolean } | null>(null);
  return (
    <>
      {items.map((item, i) => {
        if (item === "separator")
          return <div key={i} className="menu-separator" role="separator" />;
        if (isGroup(item)) {
          const expanded = open?.index === i;
          return (
            <Submenu
              key={i}
              label={item.label}
              title={item.title}
              items={item.items}
              expanded={expanded}
              focusFirst={expanded && open.focus}
              onHover={() => setOpen({ index: i, focus: false })}
              onOpen={() => setOpen({ index: i, focus: true })}
              onCollapse={() => setOpen(null)}
              onClose={onClose}
            />
          );
        }
        if (!isCommand(item)) {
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
            data-label={item.label}
            disabled={item.disabled}
            title={item.title}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") setOpen(null);
            }}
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
    </>
  );
}

interface SubmenuProps {
  readonly label: string;
  readonly title?: string | undefined;
  readonly items: readonly ContextMenuItem[];
  readonly expanded: boolean;
  /** Klavye ya da tıkla açıldıysa ilk satır odaklanır; fare gezinirken odak yerinde kalır. */
  readonly focusFirst: boolean;
  readonly onHover: () => void;
  readonly onOpen: () => void;
  readonly onCollapse: () => void;
  readonly onClose: () => void;
}

/** Alt menülü satır; menü çubuğu da kullanır (File → Import). */
export function Submenu(props: SubmenuProps) {
  const { label, title, items, expanded, focusFirst, onHover, onOpen, onCollapse, onClose } = props;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<{
    top: number;
    left: number;
    maxHeight: number;
  } | null>(null);

  useLayoutEffect(() => {
    const anchor = buttonRef.current?.getBoundingClientRect();
    const list = listRef.current;
    if (!expanded || !anchor || !list) {
      setPlacement(null);
      return;
    }
    setPlacement(
      submenuPlacement(
        { top: anchor.top, left: anchor.left, right: anchor.right },
        { width: list.scrollWidth, height: list.scrollHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [expanded]);

  const focusList = useCallback(() => {
    if (listRef.current) enabledItems(listRef.current)[0]?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (placement && focusFirst) focusList();
  }, [placement, focusFirst, focusList]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={expanded}
        className={`menu-item ${expanded ? "open" : ""}`}
        data-label={label}
        title={title}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse" && !expanded) onHover();
        }}
        onClick={() => {
          if (expanded) focusList();
          else onOpen();
        }}
      >
        <span className="context-check" />
        <span className="context-label">{label}</span>
        <span className="context-arrow" aria-hidden="true">
          ▸
        </span>
      </button>
      {expanded && (
        <div
          ref={listRef}
          className="menu-popup context-menu"
          role="menu"
          aria-label={label}
          style={placement ?? { visibility: "hidden", top: 0, left: 0 }}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft") return;
            e.preventDefault();
            e.stopPropagation();
            onCollapse();
            buttonRef.current?.focus();
          }}
        >
          <MenuItems items={items} onClose={onClose} />
        </div>
      )}
    </>
  );
}
