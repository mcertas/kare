// @vitest-environment happy-dom
import {
  addTexture,
  createDocument,
  createDocumentTexture,
  DEFAULT_DUAL,
  DEFAULT_GRAIN,
  DEFAULT_WET,
  strokeBrush,
  createDocumentStore,
  createParticleLayer,
  createShape,
  createPoint,
  createVectorLayer,
  findLayer,
  type DocumentStore,
  type KareDocument,
  type ParticleLayer,
  type StrokeBrush,
} from "@kare/core";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrushesPanel } from "../src/components/BrushesPanel";
import { PalettePanel } from "../src/components/PalettePanel";
import { addPaletteSet as addSet, addSwatch } from "@kare/core";
import { createDefaultTools, createEditor, type Editor, type EditorState } from "@kare/tools";
import { BrushSetDialog } from "../src/components/BrushSetDialog";
import { DEFAULT_BRUSH_SETTINGS } from "@kare/core";
import { NumberField } from "../src/components/NumberField";
import { ParticlePanel } from "../src/components/ParticlePanel";
import { askVideoImport } from "../src/components/VideoImportDialog";

// Arayüz bileşenleri (v2.25): React bileşenleri tarayıcı benzetiminde (happy-dom) kullanıcı gibi
// sürülür.

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("NumberField", () => {
  it("yazdıkça uygular; bir düzenleme tek işlem kimliği taşır, yenisi yeni kimlik", () => {
    const onCommit = vi.fn();
    render(<NumberField label="Size" value={5} min={0} max={100} onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "12" } });
    fireEvent.change(input, { target: { value: "13" } });
    expect(onCommit.mock.calls.map((c) => c[0])).toEqual([12, 13]);
    const [first, second] = onCommit.mock.calls.map((c) => c[1]);
    expect(first).toBe(second);
    fireEvent.blur(input);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "20" } });
    expect(onCommit.mock.calls[2]?.[1]).not.toBe(first);
  });

  it("aralık dışı değer yazarken uygulanmaz, Enter'da sınıra kırpılır; yarım değer yok sayılır", () => {
    const onCommit = vi.fn();
    render(<NumberField label="Size" value={5} min={0} max={100} onCommit={onCommit} />);
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "-" } });
    fireEvent.change(input, { target: { value: "999" } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCommit).toHaveBeenCalledWith(100, expect.any(String));
  });

  it("live={false}: yalnızca Enter'da uygular; Esc vazgeçer", () => {
    const onCommit = vi.fn();
    render(
      <NumberField label="Frames" value={24} min={1} max={9999} onCommit={onCommit} live={false} />,
    );
    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "48" } });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Escape" });
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "30" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCommit).toHaveBeenCalledWith(30, expect.any(String));
  });
});

describe("Video içe aktarma penceresi", () => {
  it("özet seçeneklere göre değişir; boş aralıkta Import kapalı; seçenekler döner", async () => {
    let result: Promise<unknown> = Promise.resolve();
    act(() => {
      result = askVideoImport("walk", { duration: 2, width: 640, height: 360 }, 24, 0, 240);
    });
    // 0. karedeyken 1. kareden başlar (kurulum karesi, v2.27).
    expect(screen.getByText(/48 drawings of 640 × 360 on frames 1–48/)).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "2" } });
    expect(screen.getByText(/24 drawings of 640 × 360 on frames 1–48/)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: /Half size/ }));
    expect(screen.getByText(/24 drawings of 320 × 180/)).toBeTruthy();
    const [from, to] = screen.getAllByRole("spinbutton");
    if (!from || !to) throw new Error("alan yok");
    fireEvent.change(to, { target: { value: "0" } });
    const importButton = screen.getByRole("button", { name: "Import" });
    expect((importButton as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Nothing to import/)).toBeTruthy();
    fireEvent.change(to, { target: { value: "1" } });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Import" }));
    });
    await expect(result).resolves.toEqual({
      from: 0,
      to: 1,
      step: 2,
      startFrame: 1,
      half: true,
      guide: true,
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Parçacık paneli", () => {
  /** Paneli belgedeki parçacık katmanıyla, belge değiştikçe yeniden çizer. */
  function Harness({ store }: { store: DocumentStore }) {
    const doc = useSyncExternalStore(store.subscribe, () => store.getState().doc);
    const layer = findLayer(doc, "p") as ParticleLayer;
    return <ParticlePanel doc={doc} store={store} layer={layer} frame={0} interpolation="linear" />;
  }

  function setup(withLeaf: boolean) {
    const base = createDocument({ width: 800, height: 600 });
    const particles: ParticleLayer = { ...createParticleLayer("P", "snow", base.meta), id: "p" };
    const leaf = {
      ...createVectorLayer("Leaf"),
      id: "leaf",
      shapes: [
        createShape(
          [createPoint(0, 0), createPoint(20, 0), createPoint(20, 10)],
          { fill: "#00aa00" },
          true,
        ),
      ],
    };
    const doc: KareDocument = { ...base, layers: withLeaf ? [leaf, particles] : [particles] };
    const store = createDocumentStore(doc);
    render(<Harness store={store} />);
    return store;
  }

  const shapeSelect = () => screen.getByRole("combobox", { name: "Particle shape" });
  const drawingOption = () => screen.getByRole("option", { name: "Drawing" }) as HTMLOptionElement;

  it("çizilecek katman yokken Drawing seçilemez", () => {
    setup(false);
    expect(drawingOption().disabled).toBe(true);
  });

  it("Drawing seçilince parçacıklar katmana bağlanır; Dots geri alır", () => {
    const store = setup(true);
    expect(drawingOption().disabled).toBe(false);
    fireEvent.change(shapeSelect(), { target: { value: "drawing" } });
    const sprite = () => (findLayer(store.getState().doc, "p") as ParticleLayer).particles.sprite;
    expect(sprite()).toEqual({ layerId: "leaf", align: "spin" });
    // Katman seçimi ve dönüş seçenekleri görünür; dönüş değişince kaydedilir.
    expect(screen.getByRole("combobox", { name: "Particle drawing" })).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "How particles turn" }), {
      target: { value: "heading" },
    });
    expect(sprite()?.align).toBe("heading");
    fireEvent.change(shapeSelect(), { target: { value: "dot" } });
    expect(sprite()).toBeUndefined();
    expect(store.getState().past.length).toBe(3);
  });
});

/** Fırçalar paneli gerçek bir editörle (canlı: her değişiklik hemen stile uygulanır). */
function brushesPanel(store: DocumentStore, brush?: StrokeBrush) {
  const editor = createEditor(store, createDefaultTools());
  if (brush) editor.perform({ type: "style", patch: { brush } });
  const Panel = () => {
    const doc = useSyncExternalStore(store.subscribe, () => store.getState().doc);
    const editorState = useSyncExternalStore(editor.subscribe, editor.getState);
    return (
      <BrushesPanel
        doc={doc}
        store={store}
        editDoc={doc}
        editor={editor}
        editorState={editorState}
      />
    );
  };
  render(<Panel />);
  return { editor, settings: () => editor.getState().style.brush?.settings };
}

describe("Fırçalar paneli: doku (v2.26)", () => {
  it("doku açılır, dokusu ve derinliği seçilir, hemen uygulanır; kapatınca alan kalkar", () => {
    const base = createDocument();
    const texture = createDocumentTexture("Linen", "data:image/png;base64,AA==", 4, 4);
    const store = createDocumentStore(addTexture(base, texture).apply(base));
    const pencil = strokeBrush("builtin:pencil");
    if (!pencil) throw new Error("pencil yok");
    const panel = brushesPanel(store, pencil);
    // Uygula düğmesi yok: panel canlıdır.
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Grain" }));
    expect(panel.settings()?.grain).toEqual(DEFAULT_GRAIN);
    // Projenin dokuları da listede.
    fireEvent.change(screen.getByRole("combobox", { name: "Grain texture" }), {
      target: { value: texture.id },
    });
    const depth = screen.getByRole("spinbutton", { name: "Depth%" });
    fireEvent.focus(depth);
    fireEvent.change(depth, { target: { value: "3" } });
    fireEvent.change(depth, { target: { value: "30" } });
    expect(panel.settings()?.grain).toEqual({
      ...DEFAULT_GRAIN,
      textureId: texture.id,
      depth: 0.3,
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Grain" }));
    expect(panel.settings()).not.toHaveProperty("grain");
  });
});

describe("Fırçalar paneli: ikili fırça (v2.26)", () => {
  it("açılır, ucu ve kipi seçilir, hemen uygulanır", () => {
    const store = createDocumentStore(createDocument());
    const ink = strokeBrush("builtin:ink");
    if (!ink) throw new Error("ink yok");
    const panel = brushesPanel(store, ink);
    fireEvent.click(screen.getByRole("checkbox", { name: "Dual brush" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Second brush tip" }), {
      target: { value: "builtin:pencil" },
    });
    fireEvent.change(
      screen.getByRole("combobox", { name: "How the second tip shapes the stroke" }),
      { target: { value: "subtract" } },
    );
    fireEvent.change(screen.getByRole("spinbutton", { name: "Tip size%" }), {
      target: { value: "50" },
    });
    expect(panel.settings()?.dual).toEqual({
      ...DEFAULT_DUAL,
      brushId: "builtin:pencil",
      mode: "subtract",
      size: 0.5,
    });
  });
});

describe("Fırçalar paneli: ıslak boya (v2.26)", () => {
  it("açılır, karışımı ayarlanır, hemen uygulanır", () => {
    const store = createDocumentStore(createDocument());
    const ink = strokeBrush("builtin:ink");
    if (!ink) throw new Error("ink yok");
    const panel = brushesPanel(store, ink);
    fireEvent.click(screen.getByRole("checkbox", { name: "Wet paint (Paint Brush)" }));
    fireEvent.change(screen.getByRole("spinbutton", { name: "Mix%" }), {
      target: { value: "80" },
    });
    expect(panel.settings()?.wet).toEqual({ ...DEFAULT_WET, mix: 0.8 });
  });
});

describe("Fırçalar paneli: seçim ve bilgi düğmeleri", () => {
  it("listeden fırça seçer, Reset settings varsayılana döner; ? açıklamayı gösterir", () => {
    const store = createDocumentStore(createDocument());
    const panel = brushesPanel(store);
    expect(screen.getByText("Brush for new strokes")).toBeTruthy();
    fireEvent.click(
      screen
        .getByRole("group", { name: "Built-in brushes" })
        .querySelectorAll("button")[1] as Element,
    );
    const chosen = panel.editor.getState().style.brush;
    expect(chosen).toBeDefined();
    fireEvent.click(screen.getByRole("checkbox", { name: "Follow stroke direction" }));
    expect(panel.settings()?.align).toBe(!chosen?.settings.align);
    fireEvent.click(screen.getByRole("button", { name: "Reset settings" }));
    expect(panel.settings()).toEqual(chosen?.settings);
    // Bilgi düğmesi: dokununca açıklama görünür, yeniden dokununca kapanır.
    const [tip] = screen.getAllByRole("button", { name: "More about this" });
    if (!tip) throw new Error("bilgi düğmesi yok");
    fireEvent.click(tip);
    expect(tip.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("note").textContent).toContain("Ready-made settings");
    fireEvent.click(tip);
    expect(screen.queryByRole("note")).toBeNull();

    // Hazır ayar: yerleşik uç ve birleşik ayarlar (doku, ıslak boya) birden seçilir.
    fireEvent.click(screen.getByTitle(/^Watery paint/));
    const preset = panel.editor.getState().style.brush;
    expect(preset?.id).toBe("builtin:soft-round");
    expect(preset?.settings.wet).toEqual({ mix: 0.35, dilution: 0.5, charge: 40 });
    expect(preset?.settings.grain?.textureId).toBe("builtin:paper");
  });

  it("Silgide panel kendi fırçasını gösterir; Boya Fırçası'yla aynı kutusu ayırır", () => {
    const store = createDocumentStore(createDocument());
    const panel = brushesPanel(store);
    const pencil = { id: "builtin:pencil", settings: DEFAULT_BRUSH_SETTINGS };
    act(() => {
      panel.editor.perform({ type: "style", patch: { brush: pencil } });
      panel.editor.setTool("raster-eraser");
    });
    expect(screen.getByText("Brush of the Raster Eraser (the same as Paint Brush)")).toBeTruthy();
    const same = screen.getByRole("checkbox", { name: "Same brush as Paint Brush" });
    expect((same as HTMLInputElement).checked).toBe(true);
    fireEvent.click(same);
    // Ayrılınca o anki fırçayla başlar; seçim yalnızca silginin fırçasını değiştirir.
    expect(panel.editor.getState().rasterBrushes["raster-eraser"]).toEqual(pencil);
    fireEvent.click(screen.getByRole("button", { name: "Plain line" }));
    expect(panel.editor.getState().rasterBrushes["raster-eraser"]).toBeNull();
    expect(panel.editor.getState().style.brush).toEqual(pencil);
    expect(screen.getByText("Brush of the Raster Eraser")).toBeTruthy();
  });
});

describe("Fırça seti içe aktarma penceresi (v2.26)", () => {
  it("hepsi seçili başlar; biri kaldırılınca kalanlar alınır; notlar yazılır", () => {
    const tip = { width: 1, height: 1, alpha: new Uint8Array([255]) };
    const brushes = ["A", "B", "C"].map((name) => ({
      name,
      tip,
      settings: DEFAULT_BRUSH_SETTINGS,
      notes: name === "B" ? ["Wet edges"] : [],
    }));
    const onClose = vi.fn();
    render(<BrushSetDialog name="set.abr" brushes={brushes} onClose={onClose} />);
    expect(screen.getByText("Differs from the original: Wet edges")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "B" }));
    fireEvent.click(screen.getByRole("button", { name: "Import 2" }));
    expect(onClose).toHaveBeenCalledWith([0, 2]);

    fireEvent.click(screen.getByRole("button", { name: "Select none" }));
    expect((screen.getByRole("button", { name: "Import 0" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});

describe("Renk paleti paneli (v2.26)", () => {
  it("geçerli dolguyu renk olarak ekler, takım değiştirir, örneği dolgu olarak uygular", () => {
    const store = createDocumentStore(createDocument());
    const perform = vi.fn();
    const editor = { perform } as unknown as Editor;
    const editorState = {
      style: { fill: "#ff8800", stroke: "#000000", strokeWidth: 2 },
      activeLayerId: null,
      selection: { points: [] },
    } as unknown as EditorState;
    const Panel = () => {
      const doc = useSyncExternalStore(store.subscribe, () => store.getState().doc);
      return (
        <PalettePanel
          doc={doc}
          store={store}
          editDoc={doc}
          editor={editor}
          editorState={editorState}
        />
      );
    };
    render(<Panel />);
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    const palette = store.getState().doc.palette;
    expect(palette?.swatches.map((s) => s.name)).toEqual(["Color 1"]);
    const id = palette?.swatches[0]?.id ?? "";
    expect(palette?.sets[0]?.colors[id]).toBe("#ff8800");

    fireEvent.click(screen.getByRole("button", { name: "Fill" }));
    expect(perform).toHaveBeenCalledWith({
      type: "style",
      patch: { fill: "#ff8800", fillSwatch: id },
    });

    act(() => {
      store.execute(addSet(store.getState().doc, "Night", "night"));
    });
    expect((screen.getByRole("combobox", { name: "Color set" }) as HTMLSelectElement).value).toBe(
      "night",
    );

    // Takım adı yalnızca Rename ile düzenlenir; Escape vazgeçer, Enter kaydeder.
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    const name = screen.getByRole("textbox", { name: "New name for the color set Night" });
    fireEvent.change(name, { target: { value: "Moonlight" } });
    fireEvent.keyDown(name, { key: "Enter" });
    expect(store.getState().doc.palette?.sets[1]?.name).toBe("Moonlight");
    expect(screen.getByRole("combobox", { name: "Color set" })).toBeTruthy();

    // Örneğin rengi kare'nin seçicisiyle değişir (hex kodu).
    fireEvent.click(screen.getByRole("button", { name: /^Color of Color 1/ }));
    const hex = screen.getByRole("textbox", { name: "Hex code" });
    fireEvent.change(hex, { target: { value: "#112233" } });
    fireEvent.keyDown(hex, { key: "Enter" });
    expect(store.getState().doc.palette?.sets[1]?.colors[id]).toBe("#112233");
    // Palet örneğinin "None" düğmesi yok.
    expect(screen.queryByRole("button", { name: "None" })).toBeNull();
  });

  it("seçili şeklin (ya da yeni şekillerin) bağlı olduğu rengi işaretler", () => {
    const store = createDocumentStore(createDocument());
    store.execute(addSwatch(store.getState().doc, "Skin", "#ffccaa"));
    const id = store.getState().doc.palette?.swatches[0]?.id ?? "";
    const editorState = {
      style: { fill: "#ffccaa", stroke: null, strokeWidth: 2, fillSwatch: id },
      activeLayerId: null,
      selection: { points: [] },
    } as unknown as EditorState;
    const doc = store.getState().doc;
    render(
      <PalettePanel
        doc={doc}
        store={store}
        editDoc={doc}
        editor={{ perform: vi.fn() } as unknown as Editor}
        editorState={editorState}
      />,
    );
    expect(screen.getByRole("button", { name: "Fill" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Stroke" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(screen.getByRole("listitem").className).toContain("in-use");
  });
});
