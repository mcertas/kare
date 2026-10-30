import { createToolRegistry, type ToolRegistry } from "./registry";
import { createAddPointTool } from "./tools/add-point";
import { createCurveTool } from "./tools/curve";
import { createMoveTool } from "./tools/move";
import { createPaintBucketTool } from "./tools/paint-bucket";
import { createPencilTool } from "./tools/pencil";
import { createSelectTool } from "./tools/select";
import { createTransformLayerTool } from "./tools/transform-layer";

export * from "./tool";
export * from "./registry";
export * from "./editor";
export * from "./points";
export {
  createAddPointTool,
  createCurveTool,
  createMoveTool,
  createPaintBucketTool,
  createPencilTool,
  createSelectTool,
  createTransformLayerTool,
};

/** Varsayılan araçlar, araç çubuğundaki sırayla. */
export function createDefaultTools(): ToolRegistry {
  return createToolRegistry([
    createSelectTool(),
    createAddPointTool(),
    createPencilTool(),
    createCurveTool(),
    createMoveTool(),
    createPaintBucketTool(),
    createTransformLayerTool(),
  ]);
}
