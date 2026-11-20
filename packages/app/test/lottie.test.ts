import {
  addLayer,
  createDocument,
  createImageLayer,
  createPoint,
  createShape,
  createTextLayer,
  createVectorLayer,
  setLayerValues,
  type KareDocument,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import { buildPlayerHtml } from "../src/export/html";
import { exportLottie } from "../src/export/lottie";

type Json = Record<string, unknown> & { layers: Record<string, unknown>[] };

/** "Still" duran üçgen, "Mover" 0→10. karede 100 birim sağa giden kare; ikincisi üstte. */
function scene(): KareDocument {
  const triangle = createShape(
    [createPoint(0, 0, "a"), createPoint(100, 0, "b"), createPoint(50, 80, "c")],
    { fill: "#ff0000", stroke: null, strokeWidth: 0 },
    true,
  );
  const square = createShape(
    [createPoint(0, 0), createPoint(10, 0), createPoint(10, 10), createPoint(0, 10)],
    { fill: "#00ff00", stroke: "#000000", strokeWidth: 2 },
    true,
  );
  const still = { ...createVectorLayer("Still"), id: "still", shapes: [triangle] };
  const mover = { ...createVectorLayer("Mover"), id: "mover", shapes: [square] };
  let doc: KareDocument = {
    ...createDocument({ name: "Test", duration: 11, fps: 12 }),
    layers: [still, mover],
  };
  doc = setLayerValues(doc, "mover", { x: 100 }, 10, "Move", "linear").apply(doc);
  return doc;
}

const frames = Array.from({ length: 11 }, (_, i) => i);

describe("Lottie çıktısı", () => {
  it("kök bilgiler ve katman sırası (Lottie'de ilk katman üstte)", () => {
    const { json } = exportLottie(scene(), frames);
    const out = json as Json;
    expect(out).toMatchObject({ fr: 12, ip: 0, op: 11, w: 1920, h: 1080, nm: "Test" });
    expect(out.layers.map((l) => l["nm"])).toEqual(["Mover", "Still"]);
    expect(out.layers.every((l) => l["ty"] === 4)).toBe(true);
  });

  it("duran şekil sabit yol; dolgu rengi ve kural", () => {
    const out = exportLottie(scene(), frames).json as Json;
    const still = out.layers[1] as { shapes: { it: Record<string, unknown>[] }[] };
    const [path, fill] = still.shapes[0]?.it ?? [];
    expect(path).toMatchObject({
      ty: "sh",
      ks: {
        a: 0,
        k: {
          v: [
            [0, 0],
            [100, 0],
            [50, 80],
          ],
          c: true,
        },
      },
    });
    expect(fill).toMatchObject({ ty: "fl", c: { a: 0, k: [1, 0, 0, 1] }, r: 2 });
  });

  it("hareket her karede tutmalı anahtar; çizgi dolgunun üstünde", () => {
    const out = exportLottie(scene(), frames).json as Json;
    const mover = out.layers[0] as { shapes: { it: Record<string, unknown>[] }[] };
    const items = mover.shapes[0]?.it ?? [];
    expect(items.map((i) => i["ty"])).toEqual(["sh", "st", "fl", "tr"]);
    const ks = (items[0] as { ks: { a: number; k: { t: number; s: { v: number[][] }[] }[] } }).ks;
    expect(ks.a).toBe(1);
    expect(ks.k).toHaveLength(11);
    expect(ks.k[0]?.s[0]?.v[0]).toEqual([0, 0]);
    expect(ks.k[10]?.s[0]?.v[0]).toEqual([100, 0]);
    expect(ks.k[5]?.s[0]?.v[0]).toEqual([50, 0]);
  });

  it("gizli katman saydamlık 0; resim ve metin uyarıyla dışarıda", () => {
    let doc = scene();
    doc = {
      ...doc,
      layers: doc.layers.map((l) => (l.id === "still" ? { ...l, visible: false } : l)),
    };
    doc = addLayer(doc, createImageLayer("Pic", "data:image/png;base64,AA==", 1, 1), null, 0).apply(
      doc,
    );
    doc = addLayer(doc, createTextLayer("Title", "Hi", { x: 0, y: 0 }), null, 0).apply(doc);
    const { json, warnings } = exportLottie(doc, frames);
    const still = (json as Json).layers.find((l) => l["nm"] === "Still") as {
      ks: { o: unknown };
    };
    expect(still.ks.o).toEqual({ a: 0, k: 0 });
    expect(warnings.join(" ")).toMatch(/Image and raster layers/);
    expect(warnings.join(" ")).toMatch(/Text layers/);
  });

  it("kare aralığı: Lottie zamanı aralığın başından", () => {
    const out = exportLottie(scene(), [5, 6, 7]).json as Json;
    expect(out["op"]).toBe(3);
    const mover = out.layers[0] as { shapes: { it: { ks: { k: { t: number }[] } }[] }[] };
    expect(mover.shapes[0]?.it[0]?.ks.k.map((k) => k.t)).toEqual([0, 1, 2]);
  });
});

describe("tek dosyalık HTML", () => {
  it("proje gömülü JSON, kod ve stil sayfada; </script> ve başlık kaçırılır", () => {
    const doc = { ...scene(), meta: { ...scene().meta, name: 'A <b>"x"</b> </script>' } };
    const html = buildPlayerHtml(doc, "console.log('</script>')", ".player{}");
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<title>A &lt;b&gt;&quot;x&quot;&lt;/b&gt; &lt;/script&gt;</title>");
    expect(html).toContain("<style>.player{}</style>");
    // Sayfada yalnızca iki gerçek </script> kapanışı var.
    expect(html.match(/<\/script>/g)).toHaveLength(2);
    const json = /<script type="application\/json" id="kare-project">([\s\S]*?)<\/script>/.exec(
      html,
    )?.[1];
    const parsed = JSON.parse(json ?? "") as KareDocument;
    expect(parsed.meta.name).toBe(doc.meta.name);
  });
});
