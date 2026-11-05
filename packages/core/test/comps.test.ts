import { describe, expect, it } from "vitest";
import {
  addComp,
  applyComp,
  compMatches,
  createDocument,
  createGroupLayer,
  createVectorLayer,
  deleteComp,
  evaluate,
  renameComp,
  updateComp,
  updateLayer,
  withComp,
  type KareDocument,
} from "../src";

/** Arka plan, karakter grubu (gövde, gölge) ve ön plan. */
function scene(): KareDocument {
  const back = { ...createVectorLayer("Background"), id: "back" };
  const body = { ...createVectorLayer("Body"), id: "body" };
  const shadow = { ...createVectorLayer("Shadow"), id: "shadow" };
  const hero = { ...createGroupLayer("Hero"), id: "hero", children: [body, shadow] };
  const front = { ...createVectorLayer("Foreground"), id: "front" };
  return { ...createDocument(), layers: [back, hero, front] };
}

const shown = (doc: KareDocument) =>
  evaluate(doc, 0)
    .layers.filter((l) => l.visible)
    .map((l) => l.id);

describe("katman düzenleri", () => {
  it("yeni düzen şu anki görünürlüğü kaydeder; geri alınabilir", () => {
    let doc = scene();
    doc = updateLayer(doc, "back", { visible: false }).apply(doc);
    const command = addComp(doc, "Characters", "c1");
    const next = command.apply(doc);
    expect(next.comps).toEqual([
      { id: "c1", name: "Characters", layers: ["hero", "body", "shadow", "front"] },
    ]);
    expect(command.revert(next).comps).toBeUndefined();
  });

  it("düzeni göstermek görünürlüğü düzendeki gibi yapar, tek undo adımı", () => {
    let doc = scene();
    doc = updateLayer(doc, "back", { visible: false }).apply(doc);
    doc = updateLayer(doc, "shadow", { visible: false }).apply(doc);
    doc = addComp(doc, "Hero only", "c1").apply(doc);
    // Hepsini yeniden göster, sonra düzeni uygula.
    let all = updateLayer(doc, "back", { visible: true }).apply(doc);
    all = updateLayer(all, "shadow", { visible: true }).apply(all);
    expect(compMatches(all, "c1")).toBe(false);
    const command = applyComp(all, "c1");
    const applied = command.apply(all);
    expect(command.label).toBe("Show layer comp");
    expect(shown(applied)).toEqual(["hero", "body", "front"]);
    expect(compMatches(applied, "c1")).toBe(true);
    expect(command.revert(applied)).toEqual(all);
  });

  it("sonradan eklenen katman düzende gizlidir; silinen katman yok sayılır", () => {
    let doc = scene();
    doc = addComp(doc, "All", "c1").apply(doc);
    const extra = { ...createVectorLayer("Extra"), id: "extra" };
    const withExtra = { ...doc, layers: [...doc.layers, extra] };
    expect(shown(withComp(withExtra, "c1"))).not.toContain("extra");
    const without = { ...doc, layers: doc.layers.filter((l) => l.id !== "front") };
    expect(compMatches(without, "c1")).toBe(true);
  });

  it("withComp belgeyi değiştirmez; zaten uyuyorsa aynı nesneyi döndürür", () => {
    let doc = scene();
    doc = addComp(doc, "All", "c1").apply(doc);
    expect(withComp(doc, "c1")).toBe(doc);
    const hidden = updateLayer(doc, "front", { visible: false }).apply(doc);
    const out = withComp(hidden, "c1");
    expect(shown(out)).toContain("front");
    expect(shown(hidden)).not.toContain("front");
  });

  it("güncelle, yeniden adlandır, sil", () => {
    let doc = scene();
    doc = addComp(doc, "A", "c1").apply(doc);
    doc = updateLayer(doc, "front", { visible: false }).apply(doc);
    doc = updateComp(doc, "c1").apply(doc);
    expect(doc.comps?.[0]?.layers).not.toContain("front");
    doc = renameComp(doc, "c1", "No foreground").apply(doc);
    expect(doc.comps?.[0]?.name).toBe("No foreground");
    doc = deleteComp(doc, "c1").apply(doc);
    expect(doc.comps).toEqual([]);
    expect(() => applyComp(doc, "c1")).toThrow();
  });
});
