import { createToolRegistry, type ToolRegistry } from "./registry";
import { createAddBoneTool } from "./tools/add-bone";
import { createAddPointTool } from "./tools/add-point";
import { createCurveTool } from "./tools/curve";
import { createManipulateBonesTool } from "./tools/manipulate-bones";
import { createMoveTool } from "./tools/move";
import { createPaintBucketTool } from "./tools/paint-bucket";
import { createPencilTool } from "./tools/pencil";
import { createSelectTool } from "./tools/select";
import { createShapeTool } from "./tools/shapes";
import { createTransformLayerTool } from "./tools/transform-layer";

export * from "./tool";
export * from "./registry";
export * from "./editor";
export * from "./points";
export * from "./bones";
export {
  createAddBoneTool,
  createAddPointTool,
  createCurveTool,
  createManipulateBonesTool,
  createMoveTool,
  createPaintBucketTool,
  createPencilTool,
  createSelectTool,
  createShapeTool,
  createTransformLayerTool,
};
export { dragBox, ellipsePoints, rectanglePoints, type ShapeKind } from "./tools/shapes";

/** Varsayılan araçlar, araç çubuğundaki sırayla. */
export function createDefaultTools(): ToolRegistry {
  return createToolRegistry([
    createSelectTool(),
    createAddPointTool(),
    createPencilTool(),
    createCurveTool(),
    createShapeTool("rectangle"),
    createShapeTool("ellipse"),
    createMoveTool(),
    createPaintBucketTool(),
    createTransformLayerTool(),
    createAddBoneTool(),
    createManipulateBonesTool(),
  ]);
}
