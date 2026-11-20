import { convertToSymbol, findSymbol, insertSymbolInstance } from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

describe("Edit Symbol (v2.0)", () => {
  it("sembolün içinde çizmek sembole yazar; bütün örnekler değişir; çıkınca geri döner", () => {
    const h = createHarness();
    const layerId = h.editor.getState().activeLayerId as string;
    const { command, symbolId, instanceId } = convertToSymbol(h.store.getState().doc, layerId);
    h.store.execute(command);
    h.store.execute(insertSymbolInstance(h.store.getState().doc, symbolId, null, 1).command);
    h.editor.setActiveLayer(instanceId);
    h.editor.setFrame(7);

    h.editor.setEditingSymbol(symbolId);
    expect(h.editor.getState()).toMatchObject({ symbolId, frame: 0, activeLayerId: layerId });
    expect(h.editor.document().layers.map((l) => l.id)).toEqual([layerId]);

    h.editor.setTool("rectangle");
    h.drag([10, 10], [60, 40]);
    const def = findSymbol(h.store.getState().doc, symbolId);
    const inner = def?.layers[0];
    expect(inner?.type === "vector" ? inner.shapes.length : 0).toBe(1);
    // Ana dokümanda çizim yok; iki örnek de yeni şekli gösterir.
    const vectors = h.editor
      .getScene()
      .layers.filter((l) => l.kind === "vector" && l.shapes.length === 1);
    expect(vectors).toHaveLength(1); // görünümde sembolün kendisi
    h.editor.setEditingSymbol(null);
    expect(h.editor.getState()).toMatchObject({
      symbolId: null,
      frame: 7,
      activeLayerId: instanceId,
    });
    const scene = h.editor.getScene();
    expect(scene.layers.filter((l) => l.kind === "vector" && l.shapes.length === 1)).toHaveLength(
      2,
    );

    h.store.undo();
    const undone = findSymbol(h.store.getState().doc, symbolId)?.layers[0];
    expect(undone?.type === "vector" ? undone.shapes.length : -1).toBe(0);
  });

  it("sembol silinirse düzenlemeden çıkılır; sembol düzenlenirken aksiyona girilmez", () => {
    const h = createHarness();
    const layerId = h.editor.getState().activeLayerId as string;
    const { command, symbolId } = convertToSymbol(h.store.getState().doc, layerId);
    h.store.execute(command);
    h.editor.setEditingSymbol(symbolId);
    h.editor.setEditingAction("missing");
    expect(h.editor.getState().actionId).toBeNull();
    h.store.undo();
    expect(h.editor.getState().symbolId).toBeNull();
  });
});
