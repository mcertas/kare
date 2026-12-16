import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AppAction, ShortcutOverrides } from "../actions/actions";
import { createLongPress } from "../longPress";
import { actionCommand, type MenuEnv, type MenuServices } from "../menus/env";
import { tidyMenu, type ContextMenuItem, type MaybeItem } from "../menus/menu";
import { ContextMenu } from "./ContextMenu";

/** Menüyü açan olay ya da ekran noktası. */
export type MenuAnchor =
  | { readonly x: number; readonly y: number }
  | Pick<
      React.MouseEvent<Element>,
      "clientX" | "clientY" | "preventDefault" | "stopPropagation" | "currentTarget" | "target"
    >;

export interface MenuOptions {
  /** Yazı alanında da bu menü açılsın (sayı alanları); yoksa tarayıcının kendi menüsü kalır. */
  readonly inTextField?: boolean;
}

const isTextField = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest("input, textarea, [contenteditable=true]") !== null;

export interface MenuApi {
  /**
   * Menüyü açar; satırlar açılırken `build` ile kurulur. Gösterilecek satır yoksa menü açılmaz
   * (tarayıcının menüsü yine engellenir).
   */
  open(
    at: MenuAnchor,
    label: string,
    build: (env: MenuEnv) => readonly MaybeItem[],
    options?: MenuOptions,
  ): void;
}

const NO_MENU: MenuApi = { open: () => undefined };
const MenuContext = createContext<MenuApi>(NO_MENU);

/** Sağ tık menüsü açmak için (ADR 0083). `MenuHost` dışında etkisizdir. */
export const useMenu = (): MenuApi => useContext(MenuContext);

interface MenuHostProps {
  /** Değişmeyen nesne: menüler açıldıkları anda okur. */
  readonly services: MenuServices;
  readonly actions: readonly AppAction[];
  readonly overrides: ShortcutOverrides;
  readonly children: ReactNode;
}

/**
 * Bütün sağ tık menülerinin tek evi (ADR 0083): paneller `useMenu().open` ile menü açar, aynı
 * anda tek menü görünür. Dokunmatikte uzun basmak sağ tıkla aynıdır; iPad'de tarayıcı bunu
 * kendisi yapmadığından burada `contextmenu` olayı üretilir.
 */
export function MenuHost({ services, actions, overrides, children }: MenuHostProps) {
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    label: string;
    items: readonly ContextMenuItem[];
  } | null>(null);
  const close = useCallback(() => setMenu(null), []);

  const latest = useRef({ services, actions, overrides });
  latest.current = { services, actions, overrides };

  const open = useCallback<MenuApi["open"]>((at, label, build, { inTextField = false } = {}) => {
    if ("target" in at && !inTextField && isTextField(at.target)) {
      // Satırın içindeki yazı alanı: kopyala / yapıştır için tarayıcının menüsü.
      at.stopPropagation();
      return;
    }
    let point: { x: number; y: number };
    if ("clientX" in at) {
      at.preventDefault();
      at.stopPropagation();
      point = { x: at.clientX, y: at.clientY };
      // Menü tuşu bazı tarayıcılarda (0, 0) verir: öğenin kenarında aç.
      if (point.x === 0 && point.y === 0) {
        const box = at.currentTarget.getBoundingClientRect();
        point = { x: box.left + 12, y: box.top + Math.min(24, box.height) };
      }
    } else point = at;
    const now = latest.current;
    const items = tidyMenu(
      build({
        ...now.services,
        action: (id, name) => actionCommand(now.actions, now.overrides, id, name),
      }),
    );
    setMenu(items.length > 0 ? { ...point, label, items } : null);
  }, []);

  const api = useMemo<MenuApi>(() => ({ open }), [open]);

  useEffect(() => createLongPress(window), []);

  // Menüsü olmayan yerde tarayıcının menüsü (Yenile, Geri…) açılmaz; yazı alanlarında ve seçili
  // yazıda kopyala / yapıştır için kalır.
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      if (!isTextField(e.target) && !window.getSelection()?.toString()) e.preventDefault();
    };
    window.addEventListener("contextmenu", onContextMenu);
    return () => window.removeEventListener("contextmenu", onContextMenu);
  }, []);

  return (
    <MenuContext.Provider value={api}>
      {children}
      {menu && <ContextMenu key={`${menu.x},${menu.y},${menu.label}`} {...menu} onClose={close} />}
    </MenuContext.Provider>
  );
}
