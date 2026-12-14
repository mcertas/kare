import {
  addAction,
  createAction,
  createDocument,
  createDocumentStore,
  updateMeta,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { createDefaultTools, createEditingStore, createEditor } from "../src";

describe("düzenleme deposu", () => {
  it("aksiyon düzenlenirken görünümü verir ve komutu aksiyona yazar; geçmiş ortak", () => {
    const store = createDocumentStore(createDocument());
    const editor = createEditor(store, createDefaultTools());
    const editing = createEditingStore(store, editor);
    const action = { ...createAction("Kırp", null, 12), id: "a" };
    store.execute(addAction(store.getState().doc, action));
    expect(editing.getState()).toBe(store.getState());

    editor.setEditingAction("a");
    const view = editing.getState();
    // Görünümün son karesi aksiyonun süresi (v2.27).
    expect(view.doc.meta.duration).toBe(12);
    expect(editing.getState()).toBe(view);
    // Zaman çizelgesindeki süre alanı aksiyonun uzunluğunu değiştirir.
    editing.execute(updateMeta(view.doc, { duration: 21 }));
    expect(store.getState().doc.actions[0]?.duration).toBe(21);
    expect(store.getState().doc.meta.duration).toBe(createDocument().meta.duration);
    editing.undo();
    expect(store.getState().doc.actions[0]?.duration).toBe(12);
  });
});
