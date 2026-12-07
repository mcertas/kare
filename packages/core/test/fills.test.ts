import { describe, expect, it } from "vitest";
import {
  addTexture,
  addBrush,
  createDocumentBrush,
  DEFAULT_DUAL,
  DEFAULT_BRUSH_SETTINGS,
  packageLayer,
  createDocument,
  createDocumentTexture,
  createPoint,
  createShape,
  defaultGradient,
  evaluate,
  setShapeStyle,
  shapeBounds,
  type ResolvedVectorLayer,
} from "../src";
import { docWithShapes } from "./fixtures";

const rect = createShape(
  [createPoint(10, 20), createPoint(110, 20), createPoint(110, 70), createPoint(10, 70)],
  { fill: "#ff0000" },
  true,
);

describe("gradyan ve doku", () => {
  it("varsayılan gradyan şeklin kutusuna oturur", () => {
    const box = shapeBounds(rect);
    expect(box?.x).toBeCloseTo(10, 9);
    expect(box?.y).toBeCloseTo(20, 9);
    expect(box?.width).toBeCloseTo(100, 9);
    expect(box?.height).toBeCloseTo(50, 9);
    const linear = defaultGradient(rect, "linear", "#ff0000");
    expect(linear.from.x).toBeCloseTo(10, 9);
    expect(linear.to.x).toBeCloseTo(110, 9);
    expect(linear.to.y).toBeCloseTo(45, 9);
    expect(linear).toMatchObject({
      stops: [
        { offset: 0, color: "#ff0000" },
        { offset: 1, color: "#ffffff" },
      ],
    });
    const radial = defaultGradient(rect, "radial", "#ffffff");
    expect(radial.from.x).toBeCloseTo(60, 9);
    expect(radial.to.x).toBeCloseTo(110, 9);
    expect(radial.stops.map((s) => s.color)).toEqual(["#ffffff", "#000000"]);
  });

  it("gradyan ve doku stile yazılır; sahne dokuları taşır; doku eklemek geri alınır", () => {
    const { doc, layerId } = docWithShapes(rect);
    const texture = createDocumentTexture("Paper", "data:image/png;base64,AA==", 4, 4);
    const command = addTexture(doc, texture);
    let next = command.apply(doc);
    next = setShapeStyle(next, layerId, new Set([rect.id]), {
      fillGradient: defaultGradient(rect, "linear", "#ff0000"),
      fillTexture: { textureId: texture.id, scale: 2, angle: 30, x: 4, y: -6 },
    }).apply(next);
    const scene = evaluate(next, 0);
    expect(scene.textures.get(texture.id)).toBe(texture.src);
    const shape = (scene.layers[0] as ResolvedVectorLayer).shapes[0];
    expect(shape?.style.fillTexture).toEqual({
      textureId: texture.id,
      scale: 2,
      angle: 30,
      x: 4,
      y: -6,
    });
    expect(command.revert(command.apply(doc)).textures).toBeUndefined();
    expect(createDocument().textures).toBeUndefined();
  });

  it("katman paketi fırça dokusunun resmini de taşır (v2.26)", () => {
    const { doc, layerId } = docWithShapes(rect);
    const texture = createDocumentTexture("Canvas", "data:image/png;base64,AA==", 4, 4);
    let next = addTexture(doc, texture).apply(doc);
    next = setShapeStyle(next, layerId, new Set([rect.id]), {
      stroke: "#000000",
      brush: {
        id: "builtin:ink",
        settings: {
          ...DEFAULT_BRUSH_SETTINGS,
          grain: { textureId: texture.id, mode: "paper", scale: 1, depth: 1, invert: false },
        },
      },
    }).apply(next);
    expect(packageLayer(next, layerId)?.textures).toEqual([texture]);
  });

  it("katman paketi ikili fırçanın ikinci ucunu da taşır (v2.26)", () => {
    const { doc, layerId } = docWithShapes(rect);
    const leaf = createDocumentBrush("Leaf", "data:image/png;base64,AA==", 4, 4);
    let next = addBrush(doc, leaf).apply(doc);
    next = setShapeStyle(next, layerId, new Set([rect.id]), {
      stroke: "#000000",
      brush: {
        id: "builtin:ink",
        settings: { ...DEFAULT_BRUSH_SETTINGS, dual: { ...DEFAULT_DUAL, brushId: leaf.id } },
      },
    }).apply(next);
    expect(packageLayer(next, layerId)?.brushes).toEqual([leaf]);
  });
});
