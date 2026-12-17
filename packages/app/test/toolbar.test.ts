import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { hasIcon, Icon, ICON_NAMES } from "../src/components/Icon";
import { createDefaultTools } from "@kare/tools";
import { describe, expect, it } from "vitest";
import { arrangeTools } from "../src/components/Toolbar";

describe("araç çubuğu düzeni", () => {
  it("ilişkili araçlar yan yana; şekiller tek düğmede", () => {
    const tools = createDefaultTools().list();
    const cells = arrangeTools(tools).map((t) => (t === "separator" ? "|" : (t?.id ?? null)));
    // Gruplar çizgiyle ayrılır; her grupta satırlar ikişer hücre.
    const groups = cells
      .join(" ")
      .split(" | ")
      .map((g) => g.split(" "));
    expect(groups).toEqual([
      ["select", "lasso", "move", "rotate", "scale", "transform-layer"],
      ["add-point", "curve", "pencil", "blob", "paint-bucket", "gradient", "erase", "simplify"],
      ["line-width", "hide-edge", "delete-edge", "weld", "magnet", ""],
      ["rectangle", "text"],
      ["paint-brush", "raster-eraser"],
      ["pivot", "warp-mesh"],
      ["camera", "perspective"],
      [
        "add-bone",
        "manipulate-bones",
        "translate-bone",
        "scale-bone",
        "bone-strength",
        "paint-weights",
      ],
    ]);
  });

  it("şekil düğmesinde en son kullanılan şekil durur; öbürleri ayrıca eklenmez", () => {
    const ids = arrangeTools(createDefaultTools().list(), "polygon").flatMap((c) =>
      c && c !== "separator" ? [c.id] : [],
    );
    expect(
      ids.filter((id) => ["rectangle", "ellipse", "triangle", "polygon"].includes(id)),
    ).toEqual(["polygon"]);
    // Şekiller dışındaki her araç bir kez yer alır.
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(createDefaultTools().list().length - 3);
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

  it("ikinci tasarım: geri al/yinele de sette; her ikon çizgi olarak çizilir ve boş değil", () => {
    expect(hasIcon("undo")).toBe(true);
    expect(hasIcon("redo")).toBe(true);
    for (const name of ICON_NAMES) {
      const svg = renderToStaticMarkup(createElement(Icon, { name }));
      expect(svg, name).toMatch(/<path d="M[^"]+"/);
      expect(svg, name).toContain('stroke="currentColor"');
      expect(svg, name).toContain('fill="none"');
    }
  });
});
