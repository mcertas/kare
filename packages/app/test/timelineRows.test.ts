import {
  addShape,
  createDocument,
  createGroupLayer,
  createPoint,
  createShape,
  createVectorLayer,
  setShapeStyle,
  setLayerValues,
  setCameraValues,
  setLayerVisibility,
  setBoneVisibility,
  createBone,
  createBoneLayer,
  type KareDocument,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { cameraRows, timelineTree } from "../src/components/timelineRows";

/** Kök: "Arka" (anahtarsız) ve "Karakter" grubu; grubun içinde canlandırılmış "Kol". */
function scene(): KareDocument {
  const arm = { ...createVectorLayer("Kol"), id: "kol" };
  const character = { ...createGroupLayer("Karakter", [arm]), id: "karakter" };
  const back = { ...createVectorLayer("Arka"), id: "arka" };
  let doc: KareDocument = { ...createDocument(), layers: [back, character] };
  doc = setLayerValues(doc, "kol", { rotation: 45, x: 10 }, 12).apply(doc);
  return doc;
}

const labels = (doc: KareDocument, open: string[]) =>
  timelineTree(doc, new Set(open)).map((r) => "  ".repeat(r.depth) + r.item.row.label);

describe("zaman çizelgesi ağacı", () => {
  it("görünürlük anahtarları (v2.23): katmanda Visibility satırı, kemikte kemiğin satırında", () => {
    const bone = createBone({ name: "Hand" }, "hand");
    const skeleton = { ...createBoneLayer("Skeleton"), id: "skel", bones: [bone] };
    let doc: KareDocument = { ...createDocument(), layers: [skeleton] };
    doc = setLayerVisibility(doc, "skel", false, 6).apply(doc);
    doc = setBoneVisibility(doc, "skel", "hand", false, 4).apply(doc);
    const rows = timelineTree(doc, new Set(["skel"])).map((r) => r.item.row);
    expect(rows.map((r) => r.label)).toEqual(["Skeleton", "Visibility", "Hand"]);
    expect(rows[2]?.channels).toEqual([{ kind: "visibility", id: "hand" }]);
  });

  it("kapalıyken yalnızca kök katmanlar; kapalı grup altındakilerin anahtarlarını özetler", () => {
    const doc = scene();
    const rows = timelineTree(doc, new Set());
    expect(rows.map((r) => r.item.row.label)).toEqual(["Karakter", "Arka"]);
    expect(rows[0]?.item.row.channels).toHaveLength(2);
    expect(rows[1]?.item.kind === "layer" && rows[1].item.expandable).toBe(false);
  });

  it("açılan katmanın altında önce kanalları, sonra alt katmanları", () => {
    expect(labels(scene(), ["karakter"])).toEqual(["Karakter", "  Kol", "Arka"]);
    expect(labels(scene(), ["karakter", "kol"])).toEqual([
      "Karakter",
      "  Kol",
      "    Position X",
      "    Angle",
      "Arka",
    ]);
  });

  it("açık grubun kendi satırı yalnızca kendi kanallarını gösterir", () => {
    const rows = timelineTree(scene(), new Set(["karakter"]));
    expect(rows[0]?.item.row.channels).toEqual([]);
  });
});

describe("stil satırları", () => {
  it("canlanan dolgu ve kalınlık katmanın altında satır olur", () => {
    let doc: KareDocument = {
      ...createDocument(),
      layers: [{ ...createVectorLayer("Top"), id: "top" }],
    };
    const shape = createShape([createPoint(0, 0), createPoint(10, 0)]);
    doc = addShape(doc, "top", shape).apply(doc);
    doc = setShapeStyle(
      doc,
      "top",
      new Set([shape.id]),
      { fill: "#ff0000", strokeWidth: 8 },
      6,
    ).apply(doc);
    expect(labels(doc, ["top"])).toEqual(["Top", "  Fill color", "  Line width"]);
  });
});

describe("kamera satırları", () => {
  it("canlandırılmış kamera özellikleri en üstte birer satır", () => {
    let doc = createDocument();
    doc = setCameraValues(doc, { zoom: 2, x: 10 }, 12).apply(doc);
    expect(cameraRows(doc).map((r) => r.label)).toEqual(["Camera X", "Camera zoom"]);
    const tree = timelineTree(doc, new Set());
    expect(tree.slice(0, 2).map((e) => e.item.row.label)).toEqual(["Camera X", "Camera zoom"]);
    expect(cameraRows(createDocument())).toEqual([]);
  });
});
