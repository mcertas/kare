// Sağ tık menülerinin ortak türleri (ADR 0083). Menüler düz veridir: her bölgenin menüsünü
// `src/menus` içindeki saf işlevler kurar, `MenuHost` gösterir.

/** Komut satırı. */
export interface MenuCommand {
  readonly label: string;
  readonly onSelect: () => void;
  /** Verilirse satır seçenektir (onay işaretli gösterilir). */
  readonly checked?: boolean;
  readonly disabled?: boolean;
  /** Sağda gösterilen kısayol. */
  readonly shortcut?: string;
  readonly title?: string;
}

/** Alt menü açan satır. */
export interface MenuGroup {
  readonly label: string;
  readonly items: readonly ContextMenuItem[];
  readonly title?: string;
}

/** Sağ tık menüsünün bir satırı. */
export type ContextMenuItem = "separator" | { readonly heading: string } | MenuCommand | MenuGroup;

/** Menü kurarken koşullu satırlar `cond && {...}` yazılabilsin. */
export type MaybeItem = ContextMenuItem | null | undefined | false;

export const isGroup = (item: ContextMenuItem): item is MenuGroup =>
  typeof item === "object" && "items" in item;
export const isCommand = (item: ContextMenuItem): item is MenuCommand =>
  typeof item === "object" && "onSelect" in item;

/**
 * Boş ve o an çalışmayan (`disabled`) satırları atar; baştaki, sondaki ve art arda gelen çizgileri, altında komut kalmayan
 * başlıkları ve boş alt menüleri kaldırır.
 */
export function tidyMenu(items: readonly MaybeItem[]): ContextMenuItem[] {
  const kept = items.flatMap((item): ContextMenuItem[] => {
    if (!item) return [];
    if (typeof item === "object" && "items" in item) {
      const inner = tidyMenu(item.items);
      return inner.length > 0 ? [{ ...item, items: inner }] : [];
    }
    // İşe yaramayan satır görünmez: menü kısa kalır.
    return typeof item === "object" && "onSelect" in item && item.disabled ? [] : [item];
  });
  const real = (item: ContextMenuItem | undefined) =>
    item !== undefined && item !== "separator" && !("heading" in item);
  return kept.filter((item, i) => {
    const before = kept.slice(0, i);
    const after = kept.slice(i + 1);
    if (item === "separator") {
      // Önünde (son çizgiden sonra) ve ardında komut olan çizgi kalır.
      const last = before.lastIndexOf("separator");
      return before.slice(last + 1).some(real) && after.some(real);
    }
    if ("heading" in item) {
      const end = after.findIndex((x) => x === "separator" || "heading" in x);
      return after.slice(0, end === -1 ? undefined : end).some(real);
    }
    return true;
  });
}
