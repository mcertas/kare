import { describe, expect, it } from "vitest";
import {
  createDocument,
  createGroupLayer,
  createVectorLayer,
  evaluate,
  setLayerGuide,
  type KareDocument,
} from "../src";

function docWithGroup(): KareDocument {
  const inner = { ...createVectorLayer("Inner"), id: "inner" };
  const group = { ...createGroupLayer("Group"), id: "group", children: [inner] };
  const plain = { ...createVectorLayer("Plain"), id: "plain" };
  return { ...createDocument(), layers: [group, plain] };
}

describe("taslak katmanı (v1.14)", () => {
  it("setLayerGuide alanı ekler ve kaldırır; geri alınır", () => {
    const doc = docWithGroup();
    const command = setLayerGuide(doc, "plain", true);
    expect(command.label).toBe("Make guide layer");
    const next = command.apply(doc);
    expect(next.layers[1]?.guide).toBe(true);
    expect(command.revert(next)).toEqual(doc);
    const back = setLayerGuide(next, "plain", false).apply(next);
    expect(back.layers[1] && "guide" in back.layers[1]).toBe(false);
  });

  it("çözülmüş sahnede taslak işareti gruptan alt katmanlara geçer", () => {
    const doc = setLayerGuide(docWithGroup(), "group", true).apply(docWithGroup());
    const byId = new Map(evaluate(doc, 0).layers.map((l) => [l.id, l.guide]));
    expect(byId.get("group")).toBe(true);
    expect(byId.get("inner")).toBe(true);
    expect(byId.get("plain")).toBe(false);
  });

  it("olmayan katmanda hata verir", () => {
    expect(() => setLayerGuide(createDocument(), "nope", true)).toThrow();
  });
});
