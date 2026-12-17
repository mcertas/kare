import {
  addBrush,
  addLayer,
  createDocumentBrush,
  DEFAULT_BRUSH_SETTINGS,
  createDocument,
  createDocumentStore,
  createRasterLayer,
  findLayer,
  type RasterLayer,
} from "@kare/core";
import { describe, expect, it } from "vitest";
import {
  createDefaultTools,
  createEditor,
  rasterBrushOf,
  type EditorPointerEvent,
  type RasterEdit,
  type RasterPainter,
  type RasterSampler,
  type RasterStroke,
} from "../src";

function setup(painter?: RasterPainter, sampler?: RasterSampler) {
  const base = createDocument({ width: 100, height: 100 });
  const layer = createRasterLayer("Paint", base.meta);
  const store = createDocumentStore(addLayer(base, layer, null, 1).apply(base));
  const editor = createEditor(store, createDefaultTools(), {
    ...(painter ? { rasterPainter: painter } : {}),
    ...(sampler ? { rasterSampler: sampler } : {}),
  });
  editor.setActiveLayer(layer.id);
  const event = (x: number, y: number, extra: Partial<EditorPointerEvent> = {}) => ({
    point: { x, y },
    pixelSize: 1,
    shiftKey: false,
    altKey: false,
    modKey: false,
    ...extra,
  });
  const drag = (points: [number, number][], extra?: Partial<EditorPointerEvent>) => {
    const [first, ...rest] = points;
    if (!first) return;
    editor.pointerDown(event(...first, extra));
    for (const p of rest) editor.pointerMove(event(...p, extra));
    editor.pointerUp(event(...(rest.at(-1) ?? first), extra));
  };
  const raster = () => findLayer(store.getState().doc, layer.id) as RasterLayer;
  return { store, editor, layer, drag, raster, event };
}

// Paket DOM ve Node tiplerini içermez; testler Node'da çalışır (vitest 4 artık Node tiplerini getirmiyor).
declare function setTimeout(callback: () => void, ms: number): unknown;

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("Paint Brush ve Raster Eraser (v2.0)", () => {
  it("iz katman pikselinde toplanır, boyayıcının sonucu tek undo adımıyla kaydedilir", async () => {
    const strokes: RasterStroke[] = [];
    const painter: RasterPainter = (src, width, height, stroke) => {
      if ("kind" in stroke) throw new Error("dolgu beklenmiyordu");
      strokes.push(stroke);
      return Promise.resolve(`${src}|${width}x${height}:${stroke.erase ? "erase" : stroke.color}`);
    };
    const h = setup(painter);
    h.editor.setTool("paint-brush");
    const steps = h.store.getState().past.length;
    // Sayfa ortası (50, 50) katmanın pikseli (50, 50); katman sayfanın üstünde.
    h.drag([
      [10, 10],
      [20, 10],
      [30, 15],
    ]);
    await flush();
    expect(strokes).toHaveLength(1);
    expect(strokes[0]?.points[0]).toMatchObject({ x: 10, y: 10 });
    expect(strokes[0]?.erase).toBe(false);
    expect(h.raster().drawings[0]?.src).toBe("|100x100:#16171b");
    expect(h.store.getState().past.length).toBe(steps + 1);

    h.editor.setTool("raster-eraser");
    h.drag([[40, 40]]);
    await flush();
    expect(h.raster().drawings[0]?.src).toBe("|100x100:#16171b|100x100:erase");
    h.store.undo();
    expect(h.raster().drawings[0]?.src).toBe("|100x100:#16171b");
  });

  it("kalem basıncı örneklere yazılır; [ ve ] fırça boyunu değiştirir", async () => {
    const strokes: RasterStroke[] = [];
    const h = setup((src, _w, _h, stroke) => {
      if (!("kind" in stroke)) strokes.push(stroke);
      return Promise.resolve(src);
    });
    h.editor.setTool("paint-brush");
    h.editor.keyDown({ key: "]", shiftKey: false, altKey: false, modKey: false });
    h.drag(
      [
        [10, 10],
        [20, 20],
      ],
      { pressure: 0.3, tilt: 0.5 },
    );
    await flush();
    expect(strokes[0]?.points[0]?.pressure).toBe(0.3);
    // Yatıklık da örneğe yazılır (v2.9); boyayıcı çapı ona göre büyütür.
    expect(strokes[0]?.points[0]?.tilt).toBe(0.5);
    expect(strokes[0]?.size).toBeCloseTo(6.5);
    expect(h.editor.getState().rasterSizes["paint-brush"]).toBe(6.5);
  });

  it("her raster aracının boyu editör durumunda ayrı; alan sınırlar ve yuvarlar", async () => {
    const strokes: RasterStroke[] = [];
    const h = setup((src, _w, _h, stroke) => {
      if (!("kind" in stroke)) strokes.push(stroke);
      return Promise.resolve(src);
    });
    h.editor.setRasterSize("raster-eraser", 42.4);
    expect(h.editor.getState().rasterSizes).toEqual({
      "paint-brush": 5,
      "raster-eraser": 42,
      smudge: 30,
    });
    h.editor.setRasterSize("paint-brush", 0.1);
    expect(h.editor.getState().rasterSizes["paint-brush"]).toBe(1);
    h.editor.setRasterSize("paint-brush", 9000);
    expect(h.editor.getState().rasterSizes["paint-brush"]).toBe(500);
    h.editor.setRasterSize("paint-brush", Number.NaN);
    expect(h.editor.getState().rasterSizes["paint-brush"]).toBe(500);
    h.editor.setTool("raster-eraser");
    h.drag([[10, 10]]);
    await flush();
    expect(strokes[0]?.size).toBe(42);
    // Fırça dairesi de aynı boyda (katman ölçeği 1).
    h.editor.pointerMove(h.event(20, 20));
    expect(h.editor.getOverlay().brush?.radius).toBe(21);
  });

  it("raster olmayan katmanda boyamaz; ayrıca bildirim çıkmaz (uyarı seçenek çubuğunda)", () => {
    const h = setup(() => Promise.resolve("x"));
    const notices: string[] = [];
    h.editor.subscribeNotice((t) => notices.push(t));
    const vectorId = h.store.getState().doc.layers[0]?.id as string;
    h.editor.setActiveLayer(vectorId);
    h.editor.setTool("paint-brush");
    const steps = h.store.getState().past.length;
    h.drag([[10, 10]]);
    expect(h.store.getState().past.length).toBe(steps);
    expect(notices).toEqual([]);
  });

  it("boyayıcı yoksa bildirir", () => {
    const h = setup();
    const notices: string[] = [];
    h.editor.subscribeNotice((t) => notices.push(t));
    h.editor.setTool("paint-brush");
    h.drag([[10, 10]]);
    expect(notices[0]).toMatch(/not available/);
  });
});

describe("Paint Bucket raster katmanda (v2.24)", () => {
  it("tıklanan pikseli, dolgu rengini ve katman pikseli cinsinden boşluk payını gönderir", async () => {
    const edits: RasterEdit[] = [];
    const h = setup((src, _w, _h, edit) => {
      edits.push(edit);
      return Promise.resolve(`${src}|fill`);
    });
    h.editor.setTool("paint-bucket");
    const steps = h.store.getState().past.length;
    h.editor.pointerDown(h.event(30, 40));
    h.editor.pointerUp(h.event(30, 40));
    await flush();
    expect(edits).toEqual([{ kind: "fill", x: 30, y: 40, color: "#ffc83d", gap: 6 }]);
    expect(h.raster().drawings[0]?.src).toBe("|fill");
    expect(h.store.getState().past.length).toBe(steps + 1);
    expect(h.store.getState().past.at(-1)?.label).toBe("Fill");
  });

  it("değişmeyen resim geri alma adımı olmaz; katmanın dışına tıklamak bildirir", async () => {
    const h = setup((src) => Promise.resolve(src));
    const notices: string[] = [];
    h.editor.subscribeNotice((t) => notices.push(t));
    h.editor.setTool("paint-bucket");
    const steps = h.store.getState().past.length;
    h.editor.pointerDown(h.event(30, 40));
    await flush();
    expect(h.store.getState().past.length).toBe(steps);
    expect(notices).toEqual(["This area already has that color."]);
    h.editor.pointerDown(h.event(150, 40));
    await flush();
    expect(notices[1]).toBe("Click inside the raster layer's area.");
  });
});

describe("Paint Bucket Alt+tık raster katmanda (v2.25)", () => {
  it("pikselin rengi dolgu rengi olur; boş pikselde bildirir, dolgu değişmez", async () => {
    const calls: [number, number][] = [];
    const h = setup(
      () => Promise.resolve("x"),
      (_src, _w, _h, x, y) => {
        calls.push([x, y]);
        return Promise.resolve(x < 50 ? "#123456" : null);
      },
    );
    const notices: string[] = [];
    h.editor.subscribeNotice((t) => notices.push(t));
    h.editor.setTool("paint-bucket");
    const steps = h.store.getState().past.length;
    h.editor.pointerDown(h.event(20, 30, { altKey: true }));
    await flush();
    expect(calls).toEqual([[20, 30]]);
    expect(h.editor.getState().style.fill).toBe("#123456");
    h.editor.pointerDown(h.event(70, 30, { altKey: true }));
    await flush();
    expect(h.editor.getState().style.fill).toBe("#123456");
    expect(notices).toEqual(["No color here: this pixel is empty."]);
    // Renk almak belgeyi değiştirmez (geri alma adımı yok).
    expect(h.store.getState().past.length).toBe(steps);
  });

  it("seçili fırça izle boyayıcıya ve önizlemeye gider; silgi de onunla siler (v2.26)", async () => {
    const strokes: RasterStroke[] = [];
    const painter: RasterPainter = (src, _w, _h, stroke) => {
      if (!("kind" in stroke)) strokes.push(stroke);
      return Promise.resolve(src + "|x");
    };
    const h = setup(painter);
    const pencil = { id: "builtin:pencil", settings: { ...DEFAULT_BRUSH_SETTINGS, spacing: 30 } };
    h.editor.perform({ type: "style", patch: { brush: pencil } });
    h.editor.setTool("paint-brush");
    h.editor.pointerDown(h.event(10, 10, { pressure: 0.5 }));
    h.editor.pointerMove(h.event(30, 10, { pressure: 0.5 }));
    const preview = h.editor.getOverlay().paintStroke;
    expect(preview?.brush).toMatchObject({ id: "builtin:pencil", settings: pencil.settings });
    expect(preview?.brush?.scales).toHaveLength(preview?.points.length ?? -1);
    expect(preview?.brush?.scales[0]).toBeCloseTo(0.6);
    h.editor.pointerUp(h.event(30, 10, { pressure: 0.5 }));
    await flush();
    expect(strokes[0]?.brush).toMatchObject({ id: "builtin:pencil", settings: pencil.settings });
    expect(strokes[0]?.brush?.seed).toBe(preview?.brush?.seed);

    // Sonraki iz farklı tohumla (aynı rastgele desen tekrar etmesin).
    h.drag([
      [10, 20],
      [30, 20],
    ]);
    await flush();
    expect(strokes[1]?.brush?.seed).not.toBe(strokes[0]?.brush?.seed);

    h.editor.setTool("raster-eraser");
    h.drag([[40, 40]]);
    await flush();
    expect(strokes[2]?.erase).toBe(true);
    expect(strokes[2]?.brush?.id).toBe("builtin:pencil");
  });

  it("Silgi ve Smudge kendi fırçalarını seçebilir; seçmedilerse Boya Fırçası'nınki (v2.26)", async () => {
    const strokes: RasterStroke[] = [];
    const painter: RasterPainter = (src, _w, _h, stroke) => {
      if (!("kind" in stroke)) strokes.push(stroke);
      return Promise.resolve(src + "|x");
    };
    const h = setup(painter);
    const pencil = { id: "builtin:pencil", settings: DEFAULT_BRUSH_SETTINGS };
    const chalk = { id: "builtin:chalk", settings: DEFAULT_BRUSH_SETTINGS };
    h.editor.perform({ type: "style", patch: { brush: pencil } });
    h.editor.setRasterBrush("raster-eraser", chalk);
    h.editor.setRasterBrush("smudge", null);
    expect(h.editor.getState().rasterBrushes).toEqual({ "raster-eraser": chalk, smudge: null });

    for (const tool of ["paint-brush", "raster-eraser", "smudge"] as const) {
      h.editor.setTool(tool);
      h.drag([
        [10, 10],
        [20, 10],
      ]);
      await flush();
    }
    expect(strokes.map((s) => s.brush?.id)).toEqual([
      "builtin:pencil",
      "builtin:chalk",
      // Smudge düz uçta yumuşak yuvarlakla yayar.
      "builtin:soft-round",
    ]);
    // Seçim kalkınca yeniden Boya Fırçası'nınki.
    h.editor.setRasterBrush("raster-eraser", undefined);
    expect(h.editor.getState().rasterBrushes).toEqual({ smudge: null });
    h.editor.setTool("raster-eraser");
    h.drag([[40, 40]]);
    await flush();
    expect(strokes[3]?.brush?.id).toBe("builtin:pencil");
    expect(rasterBrushOf("paint-brush", pencil, chalk)).toBe(pencil);
    expect(rasterBrushOf("smudge", pencil, undefined)).toBe(pencil);
    expect(rasterBrushOf("smudge", pencil, null)).toBeUndefined();
  });

  it("içe aktarılmış fırçanın görüntüsü de gider", async () => {
    const strokes: RasterStroke[] = [];
    const painter: RasterPainter = (src, _w, _h, stroke) => {
      if (!("kind" in stroke)) strokes.push(stroke);
      return Promise.resolve(src);
    };
    const h = setup(painter);
    const brush = createDocumentBrush("Leaf", "data:image/png;base64,AAAA", 10, 10);
    h.store.execute(addBrush(h.store.getState().doc, brush));
    h.editor.perform({
      type: "style",
      patch: { brush: { id: brush.id, settings: brush.defaults } },
    });
    h.editor.setTool("paint-brush");
    h.drag([
      [10, 10],
      [20, 10],
    ]);
    await flush();
    expect(strokes[0]?.brush?.src).toBe("data:image/png;base64,AAAA");
  });

  it("Smudge (v2.26): iz gücüyle gider; fırça yoksa yumuşak yuvarlak; güç sınırlanır", async () => {
    const strokes: RasterStroke[] = [];
    const painter: RasterPainter = (src, _w, _h, stroke) => {
      if (!("kind" in stroke)) strokes.push(stroke);
      return Promise.resolve(src + "|s");
    };
    const h = setup(painter);
    h.editor.setTool("smudge");
    h.editor.setSmudgeStrength(0.3);
    h.drag([
      [10, 10],
      [30, 10],
    ]);
    await flush();
    expect(strokes[0]?.smudge).toBe(0.3);
    expect(strokes[0]?.brush?.id).toBe("builtin:soft-round");
    // Önizleme çizimin kopyasında karışımı gösterir: çizimin resmi, katman pikselinde iz, güç.
    h.editor.pointerDown(h.event(10, 30));
    h.editor.pointerMove(h.event(20, 30));
    const wet = h.editor.getOverlay().paintStroke?.wet;
    expect(wet).toMatchObject({ width: 100, height: 100, smudge: 0.3 });
    expect(wet?.points.map((p) => [p.x, p.y])).toEqual([
      [10, 30],
      [20, 30],
    ]);
    h.editor.pointerUp(h.event(20, 30));
    h.editor.setSmudgeStrength(7);
    expect(h.editor.getState().smudgeStrength).toBe(1);
  });
});

describe("raster izinin kalitesi (ADR 0090)", () => {
  it("hızlı çizilen ikinci iz birincinin sonucunun üstüne basılır", async () => {
    const waiting: (() => void)[] = [];
    const h = setup(
      (src, _w, _h, stroke) =>
        new Promise((resolve) =>
          waiting.push(() => resolve(`${src}|${"kind" in stroke ? "" : stroke.color}`)),
        ),
    );
    h.editor.setTool("paint-brush");
    h.editor.perform({ type: "style", patch: { stroke: "#111111" } });
    h.drag([
      [10, 10],
      [40, 10],
    ]);
    h.editor.perform({ type: "style", patch: { stroke: "#222222" } });
    h.drag([
      [10, 30],
      [40, 30],
    ]);
    // İşlenene dek ikisi de ekranda.
    expect(h.editor.getOverlay().pendingStrokes).toHaveLength(2);
    expect(waiting).toHaveLength(1);
    waiting[0]?.();
    await flush();
    waiting[1]?.();
    await flush();
    expect(h.raster().drawings).toHaveLength(1);
    expect(h.raster().drawings[0]?.src).toBe("|#111111|#222222");
    expect(h.editor.getOverlay().pendingStrokes).toHaveLength(0);
  });

  it("hafif basınç izi soluklaştırır; Fade kapalıyken ve silgide hep tam", async () => {
    const strokes: RasterStroke[] = [];
    const h = setup((src, _w, _h, stroke) => {
      if (!("kind" in stroke)) strokes.push(stroke);
      return Promise.resolve(`${src}|x`);
    });
    const line: [number, number][] = [
      [10, 10],
      [40, 10],
    ];
    h.editor.setTool("paint-brush");
    h.drag(line, { pressure: 0.2 });
    h.drag(line, { pressure: 0.9 });
    h.drag(line);
    h.editor.setPen({ ...h.editor.getState().pen, fade: false });
    h.drag(line, { pressure: 0.2 });
    h.editor.setPen({ ...h.editor.getState().pen, fade: true });
    h.editor.setTool("raster-eraser");
    h.drag(line, { pressure: 0.2 });
    await flush();
    const opacity = strokes.map((s) => s.points[0]?.opacity);
    expect(opacity[0]).toBeLessThan(0.3);
    expect(opacity[1]).toBe(1);
    expect(opacity.slice(2)).toEqual([undefined, undefined, undefined]);
  });
});
