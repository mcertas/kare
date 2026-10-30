import type { Command } from "./command";
import type { KareDocument } from "./document";
import * as history from "./history";
import type { HistoryState } from "./history";

/**
 * Geçmişi tutan ve değişiklikleri dinleyicilere bildiren küçük depo.
 * Arayüzden bağımsızdır; React tarafında `useSyncExternalStore` ile kullanılır.
 */
export interface DocumentStore {
  getState(): HistoryState;
  execute(command: Command, transaction?: string): void;
  undo(): void;
  redo(): void;
  /** Dokümanı tümüyle değiştirir ve geçmişi temizler (ör. dosya açınca); geri alınamaz. */
  reset(doc: KareDocument): void;
  subscribe(listener: () => void): () => void;
}

export function createDocumentStore(doc: KareDocument): DocumentStore {
  let state = history.createHistory(doc);
  const listeners = new Set<() => void>();

  const update = (next: HistoryState): void => {
    if (next === state) return;
    state = next;
    for (const listener of listeners) listener();
  };

  return {
    getState: () => state,
    execute: (command, transaction) => update(history.execute(state, command, transaction)),
    undo: () => update(history.undo(state)),
    redo: () => update(history.redo(state)),
    reset: (doc) => update(history.createHistory(doc)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
