import type { Id } from "@kare/core";
import { useSyncExternalStore } from "react";

// Katman listesinde kapalı duran gruplar. Liste ve sağ tık menüleri (Expand / Collapse all)
// birlikte kullandığı için bileşenin dışında durur; sayfa yenilenince hepsi açıktır.

let collapsed: ReadonlySet<Id> = new Set();
const listeners = new Set<() => void>();

export function setCollapsedLayers(ids: Iterable<Id>): void {
  collapsed = new Set(ids);
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useCollapsedLayers = (): ReadonlySet<Id> =>
  useSyncExternalStore(subscribe, () => collapsed);
