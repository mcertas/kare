import { createToolRegistry, type ToolRegistry } from "./registry";
import { createAddPointTool } from "./tools/add-point";
import { createMoveTool } from "./tools/move";
import { createSelectTool } from "./tools/select";

export * from "./tool";
export * from "./registry";
export * from "./editor";
export * from "./points";
export { createAddPointTool, createMoveTool, createSelectTool };

/** Varsayılan araçlar, araç çubuğundaki sırayla. */
export function createDefaultTools(): ToolRegistry {
  return createToolRegistry([createSelectTool(), createAddPointTool(), createMoveTool()]);
}
