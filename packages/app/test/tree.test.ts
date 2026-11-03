import { describe, expect, it } from "vitest";
import { treeRows } from "../src/tree";

interface Node {
  id: string;
  children?: Node[];
}

describe("treeRows", () => {
  it("derinlik, son çocuk ve süren çizgileri hesaplar", () => {
    const tree: Node[] = [
      {
        id: "a",
        children: [
          { id: "a1", children: [{ id: "a1x" }] },
          { id: "a2", children: [{ id: "a2x" }] },
        ],
      },
      { id: "b" },
    ];
    const rows = treeRows(tree, (n) => n.children ?? []);
    expect(rows.map((r) => [r.item.id, r.depth, r.last, r.lines])).toEqual([
      ["a", 0, false, []],
      ["a1", 1, false, []],
      // a1 son çocuk değil: a'nın çizgisi a1x'in yanında sürer.
      ["a1x", 2, true, [true]],
      ["a2", 1, true, []],
      ["a2x", 2, true, [false]],
      ["b", 0, true, []],
    ]);
  });
});
