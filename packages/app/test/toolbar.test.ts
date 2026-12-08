import { hasIcon } from "../src/components/Icon";
import { createDefaultTools } from "@kare/tools";
import { describe, expect, it } from "vitest";
import { arrangeTools } from "../src/components/Toolbar";

describe("araç çubuğu düzeni", () => {
  it("ilişkili araçlar yan yana; her varsayılan araç bir kez yer alır", () => {
    const tools = createDefaultTools().list();
    const cells = arrangeTools(tools).map((t) => (t === "separator" ? "|" : (t?.id ?? null)));
    // Gruplar çizgiyle ayrılır; her grupta satırlar ikişer hücre.
    const groups = cells
      .join(" ")
      .split(" | ")
      .map((g) => g.split(" "));
    expect(groups).toEqual([
      ["select", "lasso", "move", "rotate"],
      ["add-point", "curve", "pencil", "blob", "paint-bucket", "gradient", "erase", "simplify"],
      ["line-width", "hide-edge", "delete-edge", "weld", "magnet", "liquify"],
      ["rectangle", "ellipse", "triangle", "polygon", "text", ""],
      ["paint-brush", "raster-eraser", "smudge", ""],
      ["transform-layer", "pivot", "warp-mesh", ""],
      ["camera", "perspective"],
      ["add-bone", "manipulate-bones", "scale-bone", "bone-strength", "paint-weights", ""],
    ]);
  });

  it("listede olmayan araçlar sona eklenir; tek kalanın yanı boş", () => {
    const tools = createDefaultTools().list();
    const extra = { ...tools[0], id: "extra", label: "Extra", shortcut: "q" };
    const cells = arrangeTools([...tools, extra as (typeof tools)[number]]);
    expect(cells.slice(-3).map((c) => (c && c !== "separator" ? c.id : c))).toEqual([
      "separator",
      "extra",
      null,
    ]);
  });
});

describe("araç ikonları", () => {
  it("her varsayılan aracın ve katman türünün kendi ikonu var", () => {
    for (const tool of createDefaultTools().list()) expect(hasIcon(tool.id), tool.id).toBe(true);
    for (const kind of [
      "vector",
      "group",
      "image",
      "raster",
      "symbol",
      "bone",
      "switch",
      "warp",
      "text",
      "note",
      "guide",
    ]) {
      expect(hasIcon(`layer-${kind}`), kind).toBe(true);
    }
  });
});
