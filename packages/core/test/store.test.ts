import { describe, expect, it, vi } from "vitest";
import { createDocument, createDocumentStore, renameDocument } from "../src";

describe("createDocumentStore", () => {
  it("değişiklikte dinleyicileri bilgilendirir", () => {
    const store = createDocumentStore(createDocument({ name: "A" }));
    const listener = vi.fn();
    store.subscribe(listener);

    store.execute(renameDocument(store.getState().doc, "B"));
    store.undo();
    store.redo();

    expect(listener).toHaveBeenCalledTimes(3);
    expect(store.getState().doc.meta.name).toBe("B");
  });

  it("değişiklik yoksa bildirmez ve aboneliği kaldırabilir", () => {
    const store = createDocumentStore(createDocument());
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.undo();
    expect(listener).not.toHaveBeenCalled();

    unsubscribe();
    store.execute(renameDocument(store.getState().doc, "X"));
    expect(listener).not.toHaveBeenCalled();
  });

  it("reset dokümanı değiştirir ve geçmişi temizler", () => {
    const store = createDocumentStore(createDocument({ name: "A" }));
    store.execute(renameDocument(store.getState().doc, "B"));
    const listener = vi.fn();
    store.subscribe(listener);
    const opened = createDocument({ name: "Açılan" });
    store.reset(opened);
    expect(store.getState()).toEqual({ doc: opened, past: [], future: [] });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
