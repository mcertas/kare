import { describe, expect, it } from "vitest";
import {
  createBone,
  createBoneLayer,
  createDocument,
  createGroupLayer,
  createVectorLayer,
  deleteLayers,
  isContainer,
  moveLayers,
  moveLayersIntoRig,
  topLayers,
  wrapLayers,
  type Command,
  type KareDocument,
  type Layer,
} from "../src";

// Birkaç katmanla birlikte çalışma (ADR 0086).

const v = (id: string) => ({ ...createVectorLayer(id), id });
const doc: KareDocument = {
  ...createDocument(),
  layers: [
    v("a"),
    { ...createGroupLayer("G", [v("x"), v("y")]), id: "g" },
    v("b"),
    { ...createBoneLayer("Rig"), id: "rig", bones: [createBone({}, "bone")] },
    v("c"),
  ],
};
const tree = (layers: readonly Layer[]): unknown[] =>
  layers.map((l) => (isContainer(l) ? [l.id, ...tree(l.children)] : l.id));
const run = (command: Command | null) => {
  if (!command) throw new Error("komut yok");
  const next = command.apply(doc);
  expect(command.revert(next)).toEqual(doc);
  return tree(next.layers);
};

describe("çoklu katman", () => {
  it("üst katmanı da seçili olan ayrıca işlenmez", () => {
    expect(topLayers(doc, new Set(["x", "g", "c", "yok"]))).toEqual(["g", "c"]);
  });
  it("siler", () => {
    expect(run(deleteLayers(doc, new Set(["a", "x", "c"])))).toEqual([["g", "y"], "b", ["rig"]]);
  });
  it("gruplar: en üsttekinin yerine, aynı sırada", () => {
    const group = { ...createGroupLayer("N"), id: "n" };
    expect(run(wrapLayers(doc, new Set(["a", "b", "y"]), group, "Group layers"))).toEqual([
      ["g", "x"],
      ["n", "a", "y", "b"],
      ["rig"],
      "c",
    ]);
  });
  it("taşır: hedefin üstüne, altına ve içine, kendi sırasıyla", () => {
    const ids = new Set(["a", "b"]);
    expect(run(moveLayers(doc, ids, "c", "above", null))).toEqual([
      ["g", "x", "y"],
      ["rig"],
      "c",
      "a",
      "b",
    ]);
    expect(run(moveLayers(doc, ids, "c", "below", null))).toEqual([
      ["g", "x", "y"],
      ["rig"],
      "a",
      "b",
      "c",
    ]);
    expect(run(moveLayers(doc, ids, "g", "into", null))).toEqual([
      ["g", "x", "y", "a", "b"],
      ["rig"],
      "c",
    ]);
  });
  it("iskelete koyar ve bağlar", () => {
    const command = moveLayersIntoRig(doc, new Set(["a", "c"]), "rig", true);
    expect(run(command)).toEqual([["g", "x", "y"], "b", ["rig", "a", "c"]]);
    const rig = command.apply(doc).layers.find((l) => l.id === "rig");
    expect(rig?.type === "bone" && rig.flexiBindings).toEqual({ a: null, c: null });
  });
});
