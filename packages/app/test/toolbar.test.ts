import { createDefaultTools } from "@kare/tools";
import { describe, expect, it } from "vitest";
import { arrangeTools } from "../src/components/Toolbar";

describe("araç çubuğu düzeni", () => {
  it("ilişkili araçlar yan yana; her varsayılan araç bir kez yer alır", () => {
    const tools = createDefaultTools().list();
    const cells = arrangeTools(tools).map((t) => t?.id ?? null);
    const rows = Array.from({ length: cells.length / 2 }, (_, i) => cells.slice(2 * i, 2 * i + 2));
    expect(rows).toContainEqual(["rectangle", "ellipse"]);
    expect(rows).toContainEqual(["add-bone", "manipulate-bones"]);
    expect(cells.filter((id) => id !== null).sort()).toEqual(tools.map((t) => t.id).sort());
  });

  it("listede olmayan araçlar sona eklenir; tek kalanın yanı boş", () => {
    const tools = createDefaultTools().list();
    const extra = { ...tools[0], id: "extra", label: "Extra", shortcut: "q" };
    const cells = arrangeTools([...tools, extra as (typeof tools)[number]]);
    expect(cells.at(-2)?.id).toBe("extra");
    expect(cells.at(-1)).toBeNull();
  });
});
