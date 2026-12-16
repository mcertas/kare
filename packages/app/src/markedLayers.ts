import { topLayers, type DocumentStore, type Id } from "@kare/core";
import type { Editor } from "@kare/tools";
import { useSyncExternalStore } from "react";

// Katman listesinde çoklu seçim (ADR 0086). Çizim araçları hep tek etkin katmanla çalışır; bu
// liste yalnızca gruplama, silme, gizleme gibi işlerin birlikte yapılacağı katmanlardır. Etkin
// katman listede değilse (başka yerden katman seçildiyse) seçim geçersizdir.

let marked: ReadonlySet<Id> = new Set();
const listeners = new Set<() => void>();

export function setMarkedLayers(ids: Iterable<Id>): void {
  marked = new Set(ids);
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const NONE: ReadonlySet<Id> = new Set();

/** Listede işaretli katmanlar; tek katman seçiliyken boş. */
export function useMarkedLayers(activeLayerId: Id | null): ReadonlySet<Id> {
  const ids = useSyncExternalStore(subscribe, () => marked);
  return ids.size > 1 && activeLayerId !== null && ids.has(activeLayerId) ? ids : NONE;
}

/** İşlerin yapılacağı katmanlar: birlikte seçilenler, yoksa yalnızca etkin katman. */
export function chosenLayers(store: DocumentStore, editor: Editor): ReadonlySet<Id> {
  const active = editor.getState().activeLayerId;
  if (active === null) return NONE;
  if (marked.size <= 1 || !marked.has(active)) return new Set([active]);
  return new Set(topLayers(store.getState().doc, marked));
}

/**
 * Ctrl ya da Shift ile tıklamanın yeni seçimi: Ctrl ekler/çıkarır, Shift etkin katmandan
 * tıklanana kadar olan satırları seçer. Yeni etkin katmanı da döndürür.
 */
export function clickLayerSelection(
  rows: readonly Id[],
  marks: ReadonlySet<Id>,
  active: Id | null,
  clicked: Id,
  range: boolean,
): { marks: Set<Id>; active: Id } {
  const next = new Set(marks);
  if (active !== null) next.add(active);
  if (range) {
    const from = active === null ? -1 : rows.indexOf(active);
    const to = rows.indexOf(clicked);
    if (from !== -1 && to !== -1) {
      for (const id of rows.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(id);
    }
    next.add(clicked);
    return { marks: next, active: clicked };
  }
  if (next.has(clicked) && next.size > 1) {
    next.delete(clicked);
    return {
      marks: next,
      active: clicked === active ? ([...next][0] ?? clicked) : (active ?? clicked),
    };
  }
  next.add(clicked);
  return { marks: next, active: clicked };
}
