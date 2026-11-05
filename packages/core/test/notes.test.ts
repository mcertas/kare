import { describe, expect, it } from "vitest";
import {
  createDocument,
  createNoteLayer,
  evaluate,
  layerLocalBounds,
  noteBoxSize,
  noteLines,
  setLayerNote,
  withAutoPivot,
  DEFAULT_NOTE,
  NOTE_LINE_HEIGHT,
  NOTE_PADDING,
  type KareDocument,
  type NoteContent,
} from "../src";

const note = (content: string, width = 200, size = 20): NoteContent => ({
  ...DEFAULT_NOTE,
  content,
  x: 0,
  y: 0,
  width,
  size,
});

describe("not katmanı", () => {
  it("satırlar genişliğe göre sözcük sözcük kaydırılır; satır sonları korunur", () => {
    // İç genişlik 200 − 2 × 12 = 176; harf 11 → satıra 16 harf.
    expect(noteLines(note("call the client before friday please"))).toEqual([
      "call the client",
      "before friday",
      "please",
    ]);
    expect(noteLines(note("a\n\nb"))).toEqual(["a", "", "b"]);
    // Satıra sığmayan sözcük bölünür.
    expect(noteLines(note("x".repeat(20)))).toEqual(["x".repeat(16), "x".repeat(4)]);
  });

  it("kutu yüksekliği satır sayısından; pivot notun ortasında", () => {
    const n = note("one\ntwo");
    expect(noteBoxSize(n)).toEqual({
      width: 200,
      height: (2 * NOTE_PADDING + 2 * NOTE_LINE_HEIGHT) * 20,
    });
    const layer = createNoteLayer("Note 1", "Note", { x: 100, y: 50 });
    const size = noteBoxSize(layer.note ?? n);
    expect(layer.transform.pivotX).toBeCloseTo(100 + size.width / 2);
    expect(layer.transform.pivotY).toBeCloseTo(50 + size.height / 2);
    expect(layerLocalBounds(layer)).toEqual({ x: 100, y: 50, ...size });
  });

  it("setLayerNote anahtar oluşturmaz, pivot notu izler; geçersiz genişlik hata", () => {
    const layer = { ...createNoteLayer("Note 1", "Note", { x: 0, y: 0 }), id: "n" };
    const doc: KareDocument = { ...createDocument(), layers: [layer] };
    const command = withAutoPivot(doc, setLayerNote(doc, "n", { x: 300, y: 40 }), "n");
    const next = command.apply(doc);
    expect(next.animation).toBe(doc.animation);
    const moved = next.layers[0];
    expect(moved?.type === "vector" && moved.note).toMatchObject({ x: 300, y: 40 });
    expect(moved?.transform.pivotX).toBeCloseTo(300 + DEFAULT_NOTE.width / 2);
    expect(command.revert(next)).toEqual(doc);
    expect(() => setLayerNote(doc, "n", { width: 0 })).toThrow();
    expect(() => setLayerNote({ ...doc, layers: [] }, "n", {})).toThrow();
  });

  it("çözülmüş sahnede not taşınır (çizici yalnızca editörde çizer)", () => {
    const layer = { ...createNoteLayer("Note 1", "Hello", { x: 10, y: 20 }), id: "n" };
    const doc: KareDocument = { ...createDocument(), layers: [layer] };
    const resolved = evaluate(doc, 0).layers.find((l) => l.id === "n");
    expect(resolved?.kind === "vector" && resolved.note).toMatchObject({ content: "Hello" });
  });
});
