import type { DocumentStore, HistoryState } from "@kare/core";
import type { Editor } from "./editor";

/**
 * Düzenlenen dokümanı gösteren depo: aksiyon düzenlenirken `getState().doc` aksiyon görünümü
 * olur ve `execute` komutu aksiyona yazar (`Editor.execute`). Geçmiş, geri alma ve abonelik
 * asıl depoyla ortaktır. Paneller ve zaman çizelgesi bu depoyla çalışınca aksiyonu da ek kod
 * olmadan düzenler.
 */
export function createEditingStore(store: DocumentStore, editor: Editor): DocumentStore {
  let cached: { state: HistoryState; view: HistoryState } | null = null;
  return {
    getState() {
      const state = store.getState();
      const doc = editor.document();
      if (doc === state.doc) return state;
      // Aynı durum için aynı nesne (React'in useSyncExternalStore'u buna dikkat eder).
      if (cached?.state !== state || cached.view.doc !== doc) {
        cached = { state, view: { ...state, doc } };
      }
      return cached.view;
    },
    execute: (command, transaction) => {
      editor.execute(command, transaction);
    },
    undo: () => store.undo(),
    redo: () => store.redo(),
    reset: (doc) => store.reset(doc),
    subscribe: (listener) => {
      const offStore = store.subscribe(listener);
      const offEditor = editor.subscribe(listener);
      return () => {
        offStore();
        offEditor();
      };
    },
  };
}
