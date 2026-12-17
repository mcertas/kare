import { createToolRegistry, type ToolRegistry } from "./registry";
import { createAddBoneTool } from "./tools/add-bone";
import { createAddPointTool } from "./tools/add-point";
import { createBoneStrengthTool } from "./tools/bone-strength";
import { createCurveTool } from "./tools/curve";
import { createDeleteEdgeTool, createHideEdgeTool } from "./tools/edges";
import { createGradientTool } from "./tools/gradient";
import { createLineWidthTool } from "./tools/line-width";
import { createMagnetTool, createSimplifyTool, createWeldTool } from "./tools/point-tools";
import { createBlobTool, createEraseTool } from "./tools/region-brush";
import { createManipulateBonesTool } from "./tools/manipulate-bones";
import { createMoveTool } from "./tools/move";
import { createPaintBucketTool } from "./tools/paint-bucket";
import { createPaintWeightsTool } from "./tools/paint-weights";
import { createPencilTool } from "./tools/pencil";
import { createSelectTool } from "./tools/select";
import { createShapeTool } from "./tools/shapes";
import { createTextTool } from "./tools/text";
import { createLiquifyTool } from "./tools/liquify";
import { createTransformLayerTool } from "./tools/transform-layer";
import { createDrawMeshTool } from "./tools/draw-mesh";
import { createWarpMeshTool } from "./tools/warp-mesh";
import { createCameraTool } from "./tools/camera";
import { createPerspectiveTool } from "./tools/perspective";
import { createScaleBoneTool } from "./tools/scale-bone";
import { createTranslateBoneTool } from "./tools/translate-bone";
import {
  createPaintBrushTool,
  createRasterEraserTool,
  createSmudgeTool,
} from "./tools/raster-brush";
import { createPivotTool, createRotateTool } from "./tools/pivot-rotate";
import { createScaleTool } from "./tools/scale";
import { createLassoTool } from "./tools/lasso";

export * from "./tool";
export * from "./registry";
export * from "./editor";
export * from "./editing-store";
export * from "./points";
export * from "./bones";
export { NEW_TEXT } from "./tools/text";
export { createLiquifyTool, liquifyFalloff, liquifyStep } from "./tools/liquify";
export { createPerspectiveTool, dragPerspective, perspectivePartAt } from "./tools/perspective";
export { PERSPECTIVE_LOCK_PX } from "./editor-perspective";
export {
  createAddBoneTool,
  createAddPointTool,
  createBoneStrengthTool,
  createBlobTool,
  createCurveTool,
  createDeleteEdgeTool,
  createEraseTool,
  createGradientTool,
  createHideEdgeTool,
  createLineWidthTool,
  createMagnetTool,
  createManipulateBonesTool,
  createMoveTool,
  createPaintBucketTool,
  createPaintWeightsTool,
  createPencilTool,
  createSelectTool,
  createShapeTool,
  createSimplifyTool,
  createTransformLayerTool,
  createWarpMeshTool,
  createDrawMeshTool,
  createCameraTool,
  createWeldTool,
  createPaintBrushTool,
  createRasterEraserTool,
  createSmudgeTool,
  createPivotTool,
  createRotateTool,
  createScaleTool,
  createLassoTool,
};
export {
  dragBox,
  ellipsePoints,
  polygonPoints,
  rectanglePoints,
  trianglePoints,
  type ShapeKind,
} from "./tools/shapes";

/** Varsayılan araçlar, araç çubuğundaki sırayla. */
export function createDefaultTools(): ToolRegistry {
  return createToolRegistry([
    createSelectTool(),
    createLassoTool(),
    createPivotTool(),
    createAddPointTool(),
    createPencilTool(),
    createCurveTool(),
    createShapeTool("rectangle"),
    createShapeTool("ellipse"),
    createShapeTool("triangle"),
    createShapeTool("polygon"),
    createTextTool(),
    createMoveTool(),
    createRotateTool(),
    createScaleTool(),
    createPaintBucketTool(),
    createGradientTool(),
    createBlobTool(),
    createEraseTool(),
    createPaintBrushTool(),
    createRasterEraserTool(),
    createSmudgeTool(),
    createLineWidthTool(),
    createHideEdgeTool(),
    createDeleteEdgeTool(),
    createWeldTool(),
    createMagnetTool(),
    createLiquifyTool(),
    createSimplifyTool(),
    createTransformLayerTool(),
    createAddBoneTool(),
    createManipulateBonesTool(),
    createTranslateBoneTool(),
    createScaleBoneTool(),
    createBoneStrengthTool(),
    createPaintWeightsTool(),
    createWarpMeshTool(),
    createDrawMeshTool(),
    createCameraTool(),
    createPerspectiveTool(),
  ]);
}
