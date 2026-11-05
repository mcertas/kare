import { addLayer, createNoteLayer, findLayer } from "@kare/core";
import { describe, expect, it } from "vitest";
import { createHarness } from "./helpers";

describe("notu seçme ve taşıma", () => {
  function withNote() {
    const h = createHarness();
    const first = h.editor.getState().activeLayerId ?? "";
    const layer = { ...createNoteLayer("Note 1", "Note", { x: 300, y: 400 }), id: "note" };
    h.store.execute(addLayer(h.store.getState().doc, layer, null, 1));
    h.editor.setActiveLayer(first);
    // Anahtar oluşmadığını görmek için 0 dışında bir karede.
    h.editor.setFrame(12);
    return h;
  }
  const noteOf = (h: ReturnType<typeof createHarness>) => {
    const layer = findLayer(h.store.getState().doc, "note");
    return layer?.type === "vector" ? layer.note : undefined;
  };

  it("Select: nota tıklamak seçer, sürüklemek yerini değiştirir; anahtar yok, tek undo", () => {
    const h = withNote();
    h.editor.setTool("select");
    const before = h.undoSteps();
    const animation = h.store.getState().doc.animation;
    h.drag([320, 420], [370, 450]);
    expect(h.editor.getState().activeLayerId).toBe("note");
    expect(noteOf(h)).toMatchObject({ x: 350, y: 430 });
    expect(findLayer(h.store.getState().doc, "note")?.transform).toMatchObject({ x: 0, y: 0 });
    expect(h.store.getState().doc.animation).toBe(animation);
    expect(h.undoSteps()).toBe(before + 1);
    expect(h.store.getState().past.at(-1)?.label).toBe("Move note");
  });

  it("Move: not katmanında her yerden sürükleme notu taşır", () => {
    const h = withNote();
    h.editor.setActiveLayer("note");
    h.editor.setTool("move");
    h.drag([900, 900], [910, 920]);
    expect(noteOf(h)).toMatchObject({ x: 310, y: 420 });
  });
});
