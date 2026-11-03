import {
  createDocument,
  createGroupLayer,
  createVectorLayer,
  setLayerValues,
  type KareDocument,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { timelineTree } from "../src/components/timelineRows";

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
