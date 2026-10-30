import { describe, expect, it } from "vitest";
import { createToolRegistry, type Tool } from "../src";

const tool = (id: string, shortcut: string): Tool => ({
  id,
  label: id,
  shortcut,
  cursor: "default",
  hint: "",
});

describe("createToolRegistry", () => {
  it("araçları kayıt sırasıyla listeler", () => {
    const registry = createToolRegistry([tool("a", "x"), tool("b", "y")]);
    expect(registry.list().map((t) => t.id)).toEqual(["a", "b"]);
    expect(registry.get("b")?.shortcut).toBe("y");
  });

  it("aynı kimliği veya kısayolu iki kez kabul etmez", () => {
    const registry = createToolRegistry([tool("a", "x")]);
    expect(() => registry.register(tool("a", "z"))).toThrow();
    expect(() => registry.register(tool("b", "x"))).toThrow();
  });
});
