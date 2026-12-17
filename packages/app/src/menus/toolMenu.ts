import type { Tool } from "@kare/tools";
import { t, translate } from "../i18n";
import { openGuidePage } from "../updates";
import type { MenuEnv } from "./env";
import type { MaybeItem } from "./menu";

/** Aracı anlatan kılavuz sayfası (`docs/guide` altında). */
export const TOOL_PAGES: Readonly<Record<string, string>> = {
  select: "drawing/select-and-move.md",
  lasso: "drawing/select-and-move.md",
  move: "layers/transform-layers.md",
  rotate: "layers/transform-layers.md",
  scale: "drawing/select-and-move.md",
  "transform-layer": "layers/transform-layers.md",
  pivot: "layers/transform-layers.md",
  "add-point": "drawing/points-and-curves.md",
  curve: "drawing/points-and-curves.md",
  simplify: "drawing/points-and-curves.md",
  weld: "drawing/points-and-curves.md",
  magnet: "drawing/points-and-curves.md",
  liquify: "drawing/points-and-curves.md",
  pencil: "drawing/pencil-blob-erase.md",
  blob: "drawing/pencil-blob-erase.md",
  erase: "drawing/pencil-blob-erase.md",
  "paint-bucket": "drawing/fill-and-stroke.md",
  gradient: "drawing/gradients-and-textures.md",
  "line-width": "drawing/line-styles.md",
  "hide-edge": "drawing/line-styles.md",
  "delete-edge": "drawing/line-styles.md",
  rectangle: "drawing/drawing-basics.md",
  ellipse: "drawing/drawing-basics.md",
  triangle: "drawing/drawing-basics.md",
  polygon: "drawing/drawing-basics.md",
  text: "layers/text-and-notes.md",
  "paint-brush": "drawing/raster-painting.md",
  "raster-eraser": "drawing/raster-painting.md",
  smudge: "drawing/raster-painting.md",
  "draw-mesh": "rigging/draw-mesh.md",
  "warp-mesh": "rigging/smart-warp.md",
  camera: "animation/camera-and-parallax.md",
  perspective: "drawing/grid-and-perspective.md",
  "add-bone": "rigging/bones-basics.md",
  "manipulate-bones": "rigging/pose-bones.md",
  "translate-bone": "rigging/pose-bones.md",
  "scale-bone": "rigging/pose-bones.md",
  "bone-strength": "rigging/strength-and-weights.md",
  "paint-weights": "rigging/strength-and-weights.md",
};

/** Araç düğmesinin menüsü: kılavuz sayfası ve kısayol. */
export function toolMenu(env: MenuEnv, tool: Tool): MaybeItem[] {
  const page = TOOL_PAGES[tool.id];
  return [
    { heading: translate(tool.label) },
    page !== undefined && {
      label: t("How to use it"),
      title: t("Opens this tool's page in the online guide"),
      onSelect: () => void openGuidePage(page).catch(() => undefined),
    },
    {
      label: t("Change shortcut…"),
      onSelect: () => env.editShortcut(translate(tool.label)),
    },
  ];
}
