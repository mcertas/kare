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

  it("iç içe düzenleme: sembolde Convert to symbol, içteki sembole gir, Done bir üste döner (v2.7)", () => {
    const h = createHarness();
    const layerId = h.editor.getState().activeLayerId as string;
    const outer = convertToSymbol(h.store.getState().doc, layerId);
    h.store.execute(outer.command);
    h.editor.setActiveLayer(outer.instanceId);
    h.editor.setFrame(5);
    h.editor.setEditingSymbol(outer.symbolId);
    h.editor.setFrame(3);

    // Sembolün içindeki katman, editörden geçen komutla yeni sembole çevrilir.
    const inner = convertToSymbol(h.editor.document(), layerId);
    expect(h.editor.execute(inner.command)).toBe(true);
    const doc = h.store.getState().doc;
    expect(findSymbol(doc, inner.symbolId)?.layers.map((l) => l.id)).toEqual([layerId]);
    expect(findSymbol(doc, outer.symbolId)?.layers.map((l) => l.id)).toEqual([inner.instanceId]);

    h.editor.setActiveLayer(inner.instanceId);
    h.editor.setEditingSymbol(inner.symbolId);
    expect(h.editor.symbolTrail()).toEqual([outer.symbolId]);
    expect(h.editor.getState()).toMatchObject({ symbolId: inner.symbolId, frame: 0 });

    h.editor.exitSymbol();
    expect(h.editor.getState()).toMatchObject({
      symbolId: outer.symbolId,
      frame: 3,
      activeLayerId: inner.instanceId,
    });
    expect(h.editor.symbolTrail()).toEqual([]);
    h.editor.exitSymbol();
    expect(h.editor.getState()).toMatchObject({
      symbolId: null,
      frame: 5,
      activeLayerId: outer.instanceId,
    });

    // Doğrudan ana animasyona dönüş bütün düzeyleri bırakır.
    h.editor.setEditingSymbol(outer.symbolId);
    h.editor.setEditingSymbol(inner.symbolId);
    h.editor.setEditingSymbol(null);
    expect(h.editor.getState().symbolId).toBeNull();
    expect(h.editor.symbolTrail()).toEqual([]);
  });

  it("içteki sembol undo ile kalkarsa dıştaki sembole dönülür (v2.7)", () => {
    const h = createHarness();
    const layerId = h.editor.getState().activeLayerId as string;
    const outer = convertToSymbol(h.store.getState().doc, layerId);
    h.store.execute(outer.command);
    h.editor.setEditingSymbol(outer.symbolId);
    const inner = convertToSymbol(h.editor.document(), layerId);
    h.editor.execute(inner.command);
    h.editor.setEditingSymbol(inner.symbolId);
    h.store.undo();
    expect(h.editor.getState().symbolId).toBe(outer.symbolId);
    expect(h.editor.document().layers.map((l) => l.id)).toEqual([layerId]);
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
