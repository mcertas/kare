import { describe, expect, it } from "vitest";
import { createDocument, createId, evaluate, FORMAT_VERSION } from "../src";

describe("createId", () => {
  it("önekli ve benzersiz kimlik üretir", () => {
    const ids = new Set(Array.from({ length: 1000 }, () => createId("lyr")));
    expect(ids.size).toBe(1000);
    for (const id of ids) expect(id).toMatch(/^lyr_[0-9a-z]{12}$/);
  });
});

describe("createDocument", () => {
  it("varsayılanları kullanır ve JSON'a kayıpsız dönüşür", () => {
    const doc = createDocument({ name: "Deneme", fps: 30 });
    expect(doc.formatVersion).toBe(FORMAT_VERSION);
    expect(doc.meta).toMatchObject({ name: "Deneme", fps: 30, width: 1920, height: 1080 });
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc);
  });
});

describe("evaluate", () => {
  it("doküman boyutunda, katmanlarıyla sahne üretir", () => {
    const doc = createDocument({ width: 800, height: 600 });
    const layer = doc.layers[0];
    expect(evaluate(doc, 12)).toMatchObject({
      frame: 12,
      width: 800,
      height: 600,
      layers: [
        {
          kind: "vector",
          id: layer?.id,
          parentId: null,
          visible: true,
          opacity: 1,
          matrix: [1, 0, 0, 1, 0, 0],
          shapes: [],
        },
      ],
    });
  });
});
