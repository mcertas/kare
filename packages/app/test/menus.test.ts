// @vitest-environment happy-dom
import {
  createDocument,
  createDocumentStore,
  createPoint,
  createShape,
  createVectorLayer,
  createBone,
  createBoneLayer,
  findLayer,
  setBoneValues,
  type Layer,
  type VectorLayer,
} from "@kare/core";
import { createDefaultTools, createEditor } from "@kare/tools";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createClipboard } from "../src/clipboard";
import { createLayerOps } from "../src/layerOps";
import { createLongPress, LONG_PRESS_MS } from "../src/longPress";
import { submenuPlacement } from "../src/menuPlacement";
import { existsSync, readFileSync } from "node:fs";
import { ACTION_KEYWORDS, keywordScore } from "../src/actions/keywords";
import { TOOL_PAGES } from "../src/menus/toolMenu";
import { clickLayerSelection } from "../src/markedLayers";
import { playedRange } from "../src/usePlayback";
import { boneMenu } from "../src/menus/boneMenu";
import { canvasMenu } from "../src/menus/canvasMenu";
import { actionCommand, type MenuEnv } from "../src/menus/env";
import { layerMenu } from "../src/menus/layerMenu";
import {
  isCommand,
  isGroup,
  tidyMenu,
  type ContextMenuItem,
  type MaybeItem,
} from "../src/menus/menu";

// Sağ tık menüleri (ADR 0083): satırların düzeni ve menülerin yaptığı iş.

const run = () => undefined;
const names = (items: readonly MaybeItem[]) =>
  tidyMenu(items).map((i) =>
    i === "separator" ? "—" : "heading" in i ? `# ${i.heading}` : i.label,
  );
const find = (items: readonly MaybeItem[], label: string): ContextMenuItem => {
  const all = tidyMenu(items).flatMap((i) =>
    i !== "separator" && isGroup(i) ? [i, ...i.items] : [i],
  );
  const item = all.find((i) => i !== "separator" && "label" in i && i.label === label);
  if (!item) throw new Error(`satır yok: ${label}`);
  return item;
};
const choose = (items: readonly MaybeItem[], label: string) => {
  const item = find(items, label);
  if (!isCommand(item)) throw new Error(`komut değil: ${label}`);
  item.onSelect();
};

describe("menü satırlarının düzeni", () => {
  it("boş satır, fazla çizgi, sahipsiz başlık ve boş alt menü kalmaz", () => {
    expect(
      names([
        "separator",
        { heading: "Boş" },
        "separator",
        { label: "A", onSelect: run },
        null,
        "separator",
        false,
        "separator",
        { label: "Alt", items: ["separator"] },
        { heading: "Dolu" },
        { label: "B", onSelect: run },
        "separator",
      ]),
    ).toEqual(["A", "—", "# Dolu", "B"]);
  });

  it("alt menü sağa, sığmazsa sola açılır ve pencerede kalır", () => {
    const view = { width: 800, height: 600 };
    const size = { width: 200, height: 300 };
    expect(submenuPlacement({ top: 100, left: 100, right: 300 }, size, view).left).toBe(300);
    expect(submenuPlacement({ top: 100, left: 560, right: 780 }, size, view).left).toBe(360);
    expect(submenuPlacement({ top: 550, left: 100, right: 300 }, size, view).top).toBe(292);
  });

  it("eylem satırı kullanıcının kısayolunu ve etkinliğini gösterir", () => {
    const action = {
      id: "x",
      label: "Copy",
      category: "Edit",
      shortcuts: ["Ctrl+C"],
      run,
      enabled: () => false,
    };
    expect(actionCommand([action], { x: ["F5"] }, "x")).toMatchObject({
      label: "Copy",
      shortcut: "F5",
      disabled: true,
    });
    expect(actionCommand([action], {}, "yok")).toBeNull();
  });
});

const square = (id: string, x: number): VectorLayer => {
  const points = [
    [x, 0],
    [x + 100, 0],
    [x + 100, 100],
    [x, 100],
  ].map(([px, py], i) => createPoint(px ?? 0, py ?? 0, `${id}${i}`));
  return {
    ...createVectorLayer(id),
    id,
    shapes: [createShape(points, { fill: "#ff0000", stroke: "#000000" }, true)],
  };
};

function setup(layers: Layer[]) {
  const store = createDocumentStore({ ...createDocument(), layers });
  const editor = createEditor(store, createDefaultTools(), { shortcuts: false });
  const env: MenuEnv = {
    store,
    mainStore: store,
    editor,
    layers: createLayerOps(store, editor),
    clipboard: createClipboard(store, editor),
    notify: vi.fn(),
    openPanel: vi.fn(),
    stopPlayback: vi.fn(),
    editShortcut: vi.fn(),
    action: (id) => ({ label: id, onSelect: run }),
  };
  const at = (x: number, y: number) =>
    canvasMenu(
      env,
      editor.pick({ point: { x, y }, pixelSize: 1, shiftKey: false, altKey: false, modKey: false }),
    );
  const layer = (id: string) => findLayer(store.getState().doc, id);
  return { store, editor, env, at, layer };
}

describe("tuval menüsü", () => {
  it("şekli seçer; seçim zaten onu içeriyorsa korur", () => {
    const { editor, at } = setup([square("a", 0)]);
    editor.setActiveLayer("a");
    at(50, 50);
    expect([...editor.getState().selection]).toEqual(["a0", "a1", "a2", "a3"]);
    editor.setSelection(["a1"]);
    at(50, 50);
    expect([...editor.getState().selection]).toEqual(["a1"]);
  });

  it("çizgide nokta ekler, çizgiyi gizler; bütün şekil seçiliyken noktanın işleri ayrı", () => {
    const { store, editor, at, layer } = setup([square("a", 0)]);
    editor.setActiveLayer("a");
    choose(at(50, 0), "Add point here");
    const contour = () => (layer("a") as VectorLayer).shapes[0]?.contours[0];
    expect(contour()?.points).toHaveLength(5);
    choose(at(100, 50), "Hide this line");
    expect(contour()?.hiddenEdges).toEqual(["a1"]);
    expect(names(at(100, 50))).toContain("Show this line");
    store.undo();
    editor.selectAll();
    expect(names(at(0, 0))).toContain("This point");
    choose(at(0, 0), "Delete");
    expect(contour()?.points.map((p) => p.id)).not.toContain("a0");
    expect(contour()?.points).toHaveLength(4);
  });

  it("başka katmandaki çizim için katmanı seçmeyi önerir", () => {
    const { editor, at } = setup([square("alt", 0), square("ust", 50)]);
    editor.setActiveLayer("alt");
    choose(at(120, 50), 'Select layer "ust"');
    expect(editor.getState().activeLayerId).toBe("ust");
  });

  it("kilitli katmanda kilidi açmayı önerir", () => {
    const { editor, at, layer } = setup([{ ...square("a", 0), locked: true }]);
    editor.setActiveLayer("a");
    choose(at(50, 50), 'Unlock layer "a"');
    expect(layer("a")?.locked).toBe(false);
  });

  it("iskeletin içindeki şeklin noktalarını kemiğe bağlar", () => {
    const rig = {
      ...createBoneLayer("Rig", [square("a", 0)]),
      id: "rig",
      bones: [createBone({ name: "Arm", length: 50 }, "arm")],
    };
    const { editor, at, layer } = setup([rig]);
    editor.setActiveLayer("a");
    choose(at(50, 50), "Arm");
    expect(layer("rig")).toMatchObject({
      pointBindings: { a0: "arm", a1: "arm", a2: "arm", a3: "arm" },
    });
  });
});

describe("katman menüsü", () => {
  it("şekil seçiliyken de katmanın tamamını kopyalar ve kemiğe bağlar", () => {
    const rig = {
      ...createBoneLayer("Rig", [square("a", 0)]),
      id: "rig",
      bones: [createBone({ name: "Arm", length: 50 }, "arm")],
    };
    const { env, editor, layer, store } = setup([rig]);
    editor.setActiveLayer("a");
    editor.setSelection(["a0"]);
    const a = layer("a");
    if (!a) throw new Error("katman yok");
    choose(layerMenu(env, a), "Copy");
    env.clipboard.paste();
    expect((store.getState().doc.layers[0] as typeof rig).children).toHaveLength(2);
    choose(layerMenu(env, a), "Arm");
    expect(layer("rig")).toMatchObject({ layerBindings: { a: "arm" } });
  });
});

describe("uzun basma", () => {
  afterEach(() => vi.useRealTimers());
  const touch = (type: string, x: number, y: number, id = 1) =>
    Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), {
      pointerId: id,
      pointerType: "touch",
    });

  it("kıpırdamayan parmak sağ tık olayı üretir; sürükleme ve ikinci parmak üretmez", () => {
    vi.useFakeTimers();
    const target = document.createElement("div");
    document.body.append(target);
    const seen = vi.fn();
    target.addEventListener("contextmenu", (e) => seen(e.clientX, e.clientY));
    const stop = createLongPress(window);
    target.dispatchEvent(touch("pointerdown", 30, 40));
    vi.advanceTimersByTime(LONG_PRESS_MS + 1);
    expect(seen).toHaveBeenCalledExactlyOnceWith(30, 40);

    target.dispatchEvent(touch("pointerdown", 30, 40));
    target.dispatchEvent(touch("pointermove", 60, 40));
    vi.advanceTimersByTime(LONG_PRESS_MS + 1);
    target.dispatchEvent(touch("pointerdown", 30, 40));
    target.dispatchEvent(touch("pointerdown", 90, 40, 2));
    vi.advanceTimersByTime(LONG_PRESS_MS + 1);
    expect(seen).toHaveBeenCalledTimes(1);
    stop();
  });
});

describe("menüyle gelen komutlar (ADR 0084)", () => {
  it("stil kopyalanır; hedefte olmayan seçenek kalkar, gradyan hedefe oturur", () => {
    const source = square("a", 0);
    const shape = source.shapes[0];
    if (!shape) throw new Error("şekil yok");
    const gradient = {
      type: "linear" as const,
      from: { x: 0, y: 0 },
      to: { x: 100, y: 0 },
      stops: [
        { offset: 0, color: "#000000" },
        { offset: 1, color: "#ffffff" },
      ],
    };
    const layers: Layer[] = [
      { ...source, shapes: [{ ...shape, style: { ...shape.style, fillGradient: gradient } }] },
      square("b", 300),
    ];
    const { editor, env, layer, store } = setup(layers);
    editor.setActiveLayer("a");
    editor.selectAll();
    env.clipboard.copyStyle();
    editor.setActiveLayer("b");
    editor.selectAll();
    expect(env.clipboard.pasteStyle()).toBe(true);
    const style = (layer("b") as VectorLayer).shapes[0]?.style;
    expect(style?.fillGradient?.from.x).toBe(300);
    expect(style?.fillGradient?.to.x).toBe(400);
    store.undo();
    expect((layer("b") as VectorLayer).shapes[0]?.style.fillGradient).toBeUndefined();
  });

  it("poz kopyalanır ve aynalı yapıştırılır; hedef kemik IK hedefi olur", () => {
    const rig: Layer = {
      ...createBoneLayer("Rig"),
      id: "rig",
      bones: [
        createBone({ name: "Left Arm", angle: 120 }, "l"),
        createBone({ name: "Right Arm", angle: 60, x: 200 }, "r"),
      ],
    };
    const { editor, env, store } = setup([rig]);
    editor.setActiveLayer("rig");
    editor.setSelectedBone("l");
    editor.setFrame(5);
    store.execute(setBoneValues(store.getState().doc, "rig", "l", { angle: 150 }, 5));
    choose(boneMenu(env), "Copy pose");
    editor.setFrame(10);
    choose(boneMenu(env), "Paste mirrored pose");
    const bones = store.getState().doc.animation.bones;
    expect(bones["r"]?.angle?.keys.at(-1)).toMatchObject({ frame: 10, value: 30 });
    expect(bones["l"]?.angle?.keys.at(-1)).toMatchObject({ frame: 10, value: 120 });
    choose(boneMenu(env), "Right Arm");
  });

  it("katman yeni iskelete konur, kare kare çizime çevrilir, gruptan çıkarılır", () => {
    const { editor, env, store, layer } = setup([square("a", 0), square("b", 200)]);
    editor.setActiveLayer("a");
    const a = layer("a");
    if (!a) throw new Error("katman yok");
    choose(layerMenu(env, a), "New bone layer");
    expect(store.getState().doc.layers[0]).toMatchObject({ type: "bone", children: [{ id: "a" }] });
    editor.setActiveLayer("b");
    env.layers.putInBoneLayer(store.getState().doc.layers[0]?.id ?? "", true);
    expect(store.getState().doc.layers).toHaveLength(1);
    store.undo();
    expect(store.getState().doc.layers).toHaveLength(2);
    env.layers.toFrameByFrame();
    expect(store.getState().doc.layers[1]).toMatchObject({
      type: "switch",
      children: [{ id: "b" }],
    });
  });

  it("oynatma aralığı animasyonun içinde kalır", () => {
    expect(playedRange(null, 24)).toEqual({ from: 1, to: 24 });
    expect(playedRange({ from: 5, to: 40 }, 24)).toEqual({ from: 5, to: 24 });
    expect(playedRange({ from: 30, to: 40 }, 24)).toEqual({ from: 1, to: 24 });
  });
});

describe("araç menüsü", () => {
  it("her aracın kılavuz sayfası var", () => {
    for (const tool of createDefaultTools().list()) {
      const page = TOOL_PAGES[tool.id];
      expect(page, tool.id).toBeDefined();
      expect(existsSync(`../../docs/guide/${page}`), page).toBe(true);
    }
  });
});

describe("komut paletinde eş anlamlılar", () => {
  it("yalnızca var olan eylem ve araçlara bağlı; sözcük başından eşleşir", () => {
    const source = readFileSync("src/actions/appActions.ts", "utf8");
    const tools = new Set(
      createDefaultTools()
        .list()
        .map((x) => `tool.${x.id}`),
    );
    for (const id of Object.keys(ACTION_KEYWORDS)) {
      expect(tools.has(id) || source.includes(`id: "${id}"`), id).toBe(true);
    }
    expect(keywordScore("bind", "layer.bendWithBones")).not.toBeNull();
    expect(keywordScore("lip", "file.importAudio")).not.toBeNull();
    expect(keywordScore("ik", "tool.manipulate-bones")).not.toBeNull();
    expect(keywordScore("ind", "layer.bendWithBones")).toBeNull();
    expect(keywordScore("b", "layer.bendWithBones")).toBeNull();
  });
});

describe("katman listesinde çoklu seçim (ADR 0086)", () => {
  const rows = ["a", "b", "c", "d"];
  it("Ctrl ekler ve çıkarır, Shift aradakileri alır", () => {
    const one = clickLayerSelection(rows, new Set(), "a", "c", false);
    expect([[...one.marks], one.active]).toEqual([["a", "c"], "c"]);
    const off = clickLayerSelection(rows, one.marks, "c", "c", false);
    expect([[...off.marks], off.active]).toEqual([["a"], "a"]);
    const range = clickLayerSelection(rows, new Set(), "d", "b", true);
    expect([[...range.marks].sort(), range.active]).toEqual([["b", "c", "d"], "b"]);
  });
});
