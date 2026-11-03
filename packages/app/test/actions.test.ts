import { describe, expect, it } from "vitest";
import { findConflict, fuzzyScore, shortcutMap, type AppAction } from "../src/actions/actions";

const action = (id: string, shortcuts: string[]): AppAction => ({
  id,
  label: id,
  category: "Test",
  shortcuts,
  run: () => {},
});

describe("shortcutMap", () => {
  const actions = [action("save", ["Ctrl+S"]), action("redo", ["Ctrl+Y", "Ctrl+Shift+Z"])];

  it("her kısayolu eylemine eşler, birden çok kısayolu destekler", () => {
    const map = shortcutMap(actions, {});
    expect(map.get("Ctrl+S")?.id).toBe("save");
    expect(map.get("Ctrl+Shift+Z")?.id).toBe("redo");
  });

  it("kullanıcı değişikliği varsayılanın yerine geçer", () => {
    const map = shortcutMap(actions, { save: ["Ctrl+Alt+S"] });
    expect(map.get("Ctrl+S")).toBeUndefined();
    expect(map.get("Ctrl+Alt+S")?.id).toBe("save");
  });

  it("çakışmayı bulur", () => {
    expect(findConflict(actions, {}, "Ctrl+Y", "save")?.id).toBe("redo");
    expect(findConflict(actions, {}, "Ctrl+Y", "redo")).toBeUndefined();
  });
});

describe("fuzzyScore", () => {
  it("doğrudan eşleşmeyi, başta olanı en yüksek puanlar", () => {
    expect(fuzzyScore("save", "Save As…")).toBeGreaterThan(fuzzyScore("as", "Save As…") ?? 0);
  });

  it("harfler sırayla geçiyorsa eşleşir, geçmiyorsa null", () => {
    expect(fuzzyScore("tgl", "Toggle Timeline")).not.toBeNull();
    expect(fuzzyScore("xyz", "Toggle Timeline")).toBeNull();
  });
});
