import { describe, expect, it } from "vitest";
import {
  canRedo,
  canUndo,
  createDocument,
  createHistory,
  execute,
  redo,
  renameDocument,
  undo,
  type HistoryState,
} from "../src";

function rename(state: HistoryState, name: string, transaction?: string): HistoryState {
  return execute(state, renameDocument(state.doc, name), transaction);
}

describe("history", () => {
  it("doküman adını değiştirir, geri alır ve yineler", () => {
    const initial = createHistory(createDocument({ name: "A" }));

    const renamed = rename(initial, "B");
    expect(renamed.doc.meta.name).toBe("B");
    expect(canUndo(renamed)).toBe(true);

    const undone = undo(renamed);
    expect(undone.doc.meta.name).toBe("A");
    expect(canRedo(undone)).toBe(true);

    const redone = redo(undone);
    expect(redone.doc.meta.name).toBe("B");
    expect(canRedo(redone)).toBe(false);
  });

  it("eski dokümanı değiştirmez", () => {
    const initial = createHistory(createDocument({ name: "A" }));
    rename(initial, "B");
    expect(initial.doc.meta.name).toBe("A");
  });

  it("yeni komut redo yığınını temizler", () => {
    let state = createHistory(createDocument({ name: "A" }));
    state = rename(state, "B");
    state = undo(state);
    state = rename(state, "C");
    expect(canRedo(state)).toBe(false);
    expect(undo(state).doc.meta.name).toBe("A");
  });

  it("boş geçmişte undo/redo hiçbir şey yapmaz", () => {
    const state = createHistory(createDocument());
    expect(undo(state)).toBe(state);
    expect(redo(state)).toBe(state);
  });

  it("aynı transaction'daki komutları tek adımda birleştirir", () => {
    let state = createHistory(createDocument({ name: "A" }));
    state = rename(state, "B", "tx_1");
    state = rename(state, "C", "tx_1");
    state = rename(state, "D", "tx_1");
    expect(state.past).toHaveLength(1);

    state = undo(state);
    expect(state.doc.meta.name).toBe("A");

    state = redo(state);
    expect(state.doc.meta.name).toBe("D");
  });

  it("farklı transaction'lar ayrı adımlardır", () => {
    let state = createHistory(createDocument({ name: "A" }));
    state = rename(state, "B", "tx_1");
    state = rename(state, "C", "tx_2");
    expect(state.past).toHaveLength(2);
    expect(undo(state).doc.meta.name).toBe("B");
  });
});
