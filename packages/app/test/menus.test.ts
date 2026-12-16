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
  type Layer,
  type VectorLayer,
} from "@kare/core";
import { createDefaultTools, createEditor } from "@kare/tools";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createClipboard } from "../src/clipboard";
import { createLayerOps } from "../src/layerOps";
import { createLongPress, LONG_PRESS_MS } from "../src/longPress";
import { submenuPlacement } from "../src/menuPlacement";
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
    const on = { rename: run, visible: true, toggleVisible: run, keyed: false, toggleLock: run };
    choose(layerMenu(env, a, on), "Copy");
    env.clipboard.paste();
    expect((store.getState().doc.layers[0] as typeof rig).children).toHaveLength(2);
    choose(layerMenu(env, a, on), "Arm");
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
